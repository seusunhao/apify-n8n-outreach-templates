#!/usr/bin/env node
/**
 * Validates all n8n workflow templates in ./workflows and tests their embedded
 * JavaScript Code nodes directly against the real Apify cloud run datasets
 * (if present locally) or the sanitized 10-row samples in ./samples.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const workflowsDir = path.join(root, 'workflows');
const samplesDir = path.join(root, 'samples');

let failures = 0;
function assert(cond, msg) {
  if (!cond) {
    console.error(`FAIL: ${msg}`);
    failures++;
  } else {
    console.log(`PASS: ${msg}`);
  }
}

const wfFiles = fs.readdirSync(workflowsDir).filter((f) => f.endsWith('.json')).sort();
assert(wfFiles.length === 3, `Expected 3 workflow JSON files, found ${wfFiles.length}`);

const workflows = {};
for (const file of wfFiles) {
  const fullPath = path.join(workflowsDir, file);
  const raw = fs.readFileSync(fullPath, 'utf8');
  assert(!/apify_api_[A-Za-z0-9]+/.test(raw), `${file}: contains no hardcoded Apify API tokens`);

  const wf = JSON.parse(raw);
  workflows[file] = wf;

  assert(typeof wf.name === 'string' && wf.name.length > 5, `${file}: has valid workflow name`);
  assert(Array.isArray(wf.nodes) && wf.nodes.length >= 5, `${file}: has >= 5 nodes (${wf.nodes.length})`);
  assert(wf.active === false, `${file}: defaults to active=false`);

  const ids = new Set();
  const names = new Set();
  for (const n of wf.nodes) {
    assert(Boolean(n.id) && !ids.has(n.id), `${file}: unique node id '${n.id}'`);
    assert(Boolean(n.name) && !names.has(n.name), `${file}: unique node name '${n.name}'`);
    assert(String(n.type || '').startsWith('n8n-nodes-base.'), `${file}: core built-in node type '${n.type}'`);
    ids.add(n.id);
    names.add(n.name);
  }

  // Validate all connection edges point to real node names
  for (const [src, outputs] of Object.entries(wf.connections || {})) {
    assert(names.has(src), `${file}: connection source '${src}' exists`);
    for (const branchList of outputs.main || []) {
      for (const edge of branchList) {
        assert(names.has(edge.node), `${file}: connection target '${src}' -> '${edge.node}' exists`);
      }
    }
  }
}

function runN8nCodeNode(jsCode, inputItems, nodeLookup = {}) {
  const wrapped = `(function() {\n${jsCode}\n})()`;
  const context = {
    $input: { all: () => inputItems.map((j) => ({ json: j })) },
    $: (nodeName) => ({
      first: () => (nodeLookup[nodeName]?.[0] ? { json: nodeLookup[nodeName][0] } : undefined),
      all: () => (nodeLookup[nodeName] || []).map((j) => ({ json: j })),
    }),
    URL,
    Set,
    Map,
    Array,
    Object,
    Number,
    String,
    Boolean,
    Date,
    RegExp,
    JSON,
  };
  return vm.runInNewContext(wrapped, context);
}

// Load real cloud outputs if available on this machine, otherwise fall back to sanitized samples
const realPodcastPath = '/root/wangzhe/podcast-outreach-leads/cloud-run-60-results.json';
const realDomainPath = '/root/wangzhe/c5-validation/cloud-run-50-results.json';

const podItems = fs.existsSync(realPodcastPath)
  ? JSON.parse(fs.readFileSync(realPodcastPath, 'utf8')).items
  : JSON.parse(fs.readFileSync(path.join(samplesDir, 'podcast-outreach-10-sample.json'), 'utf8')).items;

const domItems = fs.existsSync(realDomainPath)
  ? JSON.parse(fs.readFileSync(realDomainPath, 'utf8')).items
  : JSON.parse(fs.readFileSync(path.join(samplesDir, 'domain-audit-10-sample.json'), 'utf8')).items;

// Test Workflow 1 Code node
{
  const node = workflows['01-podcast-outreach-to-sheets.json'].nodes.find((n) => n.id === 'code-classify-01');
  const res = runN8nCodeNode(node.parameters.jsCode, podItems);
  assert(res.length === podItems.length, `WF1 Code node processed all ${res.length} podcast rows`);
  const buckets = {};
  for (const r of res) buckets[r.json.emailBucket] = (buckets[r.json.emailBucket] || 0) + 1;
  assert(res.every((r) => r.json.smtpVerified === false), `WF1 Code node explicitly marks smtpVerified=false`);
  console.log('INFO: WF1 emailBuckets =', JSON.stringify(buckets));
}

// Test Workflow 2 Code node
{
  const node = workflows['02-domain-seo-geo-audit-to-sheets.json'].nodes.find((n) => n.id === 'code-format-domain-02');
  const res = runN8nCodeNode(node.parameters.jsCode, domItems, {
    'Configure Domains': [{ minLeadPriorityScore: 45 }],
  });
  assert(res.length === domItems.length, `WF2 Code node processed all ${res.length} domain rows`);
  const actionable = res.filter((r) => r.json.actionableLead).length;
  const freeSkipped = res.filter((r) => r.json.charged === false).length;
  assert(actionable > 0 && freeSkipped > 0, `WF2 split actionable=${actionable}, freeNonLive=${freeSkipped}`);
}

// Test Workflow 3 chained Code nodes (extract -> merge)
{
  const extractNode = workflows['03-chained-podcast-to-domain-audit.json'].nodes.find(
    (n) => n.id === 'code-extract-domains-03'
  );
  const mergeNode = workflows['03-chained-podcast-to-domain-audit.json'].nodes.find(
    (n) => n.id === 'code-merge-03'
  );
  const extracted = runN8nCodeNode(extractNode.parameters.jsCode, podItems);
  assert(extracted.length === 1 && extracted[0].json.customDomainCount > 0,
    `WF3 extracted ${extracted[0].json.customDomainCount} unique non-hosting custom domains from ${extracted[0].json.podcastCount} shows`
  );
  assert(!extracted[0].json.domains.some((d) => /podbean|simplecast|spotify|linkedin|art19/.test(d)),
    'WF3 filtered out podcast hosting and social domains'
  );

  // Simulate Step 2 returning real domain audits (including hubspot.com which overlaps both runs!)
  const merged = runN8nCodeNode(mergeNode.parameters.jsCode, domItems, {
    'Classify Podcasts & Extract Domains': [extracted[0].json],
  });
  assert(merged.length === extracted[0].json.podcastCount, `WF3 merged all ${merged.length} podcast rows cleanly`);
  const hubspotMerged = merged.find((r) => r.json.websiteDomain === 'hubspot.com');
  if (fs.existsSync(realDomainPath)) {
    assert(hubspotMerged && hubspotMerged.json.siteStatus === 'live',
      `WF3 joined real podcast 'Marketing Against The Grain' with real C5 audit for hubspot.com (siteStatus=${hubspotMerged?.json?.siteStatus})`
    );
  }
}

// Verify sample files exist and contain zero unredacted personal emails
for (const sampleFile of [
  'podcast-outreach-10-sample.json',
  'podcast-outreach-10-sample.csv',
  'domain-audit-10-sample.json',
  'domain-audit-10-sample.csv',
]) {
  const p = path.join(samplesDir, sampleFile);
  assert(fs.existsSync(p), `Sample file exists: ${sampleFile}`);
  const txt = fs.readFileSync(p, 'utf8');
  for (const leak of ['maya.harper', 'nathalie@', 'drsbgray', 'stig@', 'daniel@']) {
    assert(!txt.includes(leak), `${sampleFile}: no personal email leak ('${leak}')`);
  }
}

if (failures > 0) {
  console.error(`\nValidation failed with ${failures} error(s).`);
  process.exit(1);
}
console.log('\nAll workflow templates, Code nodes, and sanitized samples passed validation.');
