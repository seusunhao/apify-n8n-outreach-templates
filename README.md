# Free n8n Outreach Templates: Podcast Leads + Bulk Domain SEO/GEO/DMARC Audit

Three zero-plugin, importable **n8n** workflow templates that turn Apple Podcasts RSS feeds and bulk domain technical audits into clean, routed **Google Sheets**—with explicit email hygiene (`named_business` vs `role_inbox` vs `freemail`), provenance tracking, and zero headless-browser bloat.

Built on standard core n8n nodes only (`HTTP Request`, `Code`, `If`, `Set`, `Google Sheets`) — **no community node installs required**.

---

## Included Workflows (`/workflows`)

| Template | What It Does | Apify Actor(s) Used |
| :--- | :--- | :--- |
| [`01-podcast-outreach-to-sheets.json`](./workflows/01-podcast-outreach-to-sheets.json) | Searches Apple Podcasts by 1–2 word keywords, filters out zombie shows (>90d) and no-email feeds at **$0 cost**, classifies `named_business` vs `role_inbox` (`info@`, `podcast@`, `media@`) vs `freemail`, and routes into **`Sponsor_Leads`** vs **`Guest_Pitch_Leads`** Google Sheets tabs. | [Podcast Outreach Leads](https://apify.com/seusunhao/podcast-outreach-leads) (`$0.005`/qualified lead; dead & no-email free) |
| [`02-domain-seo-geo-audit-to-sheets.json`](./workflows/02-domain-seo-geo-audit-to-sheets.json) | Audits a batch of domains for liveness, CMS/tech stack, SEO defects, `/llms.txt` & `Content-Signal`, AI crawler blocks, and MX/SPF/DMARC (with Cloudflare DoH fallback). Routes live high-priority gaps (`leadPriorityScore >= 45`) + `icebreakerHook` to **`Audit_Priority_Leads`**, and logs healthy/WAF-blocked rows separately. | [Bulk Domain SEO, GEO & Tech Audit](https://apify.com/seusunhao/bulk-domain-seo-geo-audit) (`$0.002`/live domain; WAF & dead free) |
| [`03-chained-podcast-to-domain-audit.json`](./workflows/03-chained-podcast-to-domain-audit.json) | **Chained pipeline:** discovers active podcasts → strips hosting/social URLs (`podbean.com`, `simplecast.com`, `spotify.com`, `art19.com`, `linkedin.com`) → audits each show's custom website domain → joins podcast sponsor/episode signals with technical SEO/GEO/DMARC findings into one enriched Google Sheet. | Both Actors chained via `run-sync-get-dataset-items` |

### Pipeline Overview (Workflow 3)

```text
[Manual / Schedule Trigger]
        │
        ▼
[Configure Niche Keywords]
        │
        ▼
[Step 1: Apify Podcast Outreach Leads]  ──► dead shows & no-email feeds = $0
        │
        ▼
[Code: Classify Emails + Extract Custom Domains]
   ├── emailBucket: named_business | role_inbox | freemail
   ├── emailProvenanceTier: high (itunes_email) | medium | low
   ├── smtpVerified: false  (explicit reminder before sending)
   └── skips hosting/social domains (podbean, simplecast, spotify, linkedin, art19)
        │
        ▼
[Step 2: Apify Bulk Domain SEO/GEO/DMARC Audit]  ──► WAF/403 & dead = $0
        │
        ▼
[Code: Join Podcast + Domain Audit by Domain]
        │
        ▼
[Google Sheets: Enriched_Podcast_Domain_Leads]
```

---

## Quick Start (2 Minutes)

1. **Download** any `.json` file from [`workflows/`](./workflows/).
2. In **n8n**, click **`+` → Import from File** and select the JSON.
3. **Add your Apify token:**
   - Set `APIFY_TOKEN` in your n8n environment variables (recommended), **or**
   - Replace the `Authorization` header in the HTTP Request node(s) with an n8n **Header Auth** credential (`Authorization: Bearer <your_token>`).
   - *(Apify's Free plan includes `$5/month` in platform credit — enough to run hundreds of podcast leads or 2,000+ live domain audits without a credit card.)*
4. **Connect Google Sheets:** Open the Google Sheets node(s), select your OAuth2 credential, paste your Spreadsheet ID, and create tabs matching the node names (`Sponsor_Leads`, `Guest_Pitch_Leads`, `Audit_Priority_Leads`, `Healthy_Or_Blocked_Log`, or `Enriched_Podcast_Domain_Leads`).
5. Click **Test Workflow**.

> **Want to test the data in your browser before importing n8n?** Try the two pre-configured public Apify Preset Tasks (1 click, no setup):
> - [Longevity Podcast Sponsor Leads (Preset Task)](https://apify.com/seusunhao/podcast-outreach-leads/examples/longevity-podcast-sponsor-leads)
> - [SaaS SEO, GEO & DMARC Audit (Preset Task)](https://apify.com/seusunhao/bulk-domain-seo-geo-audit/examples/saas-seo-geo-dmarc-audit)

---

## Honest Data Quality Caveats (Read Before Sending Outreach)

Most lead-gen templates hide the messy parts of real-world data. Here is what our actual cloud runs produced so you know exactly what to expect:

1. **Role-based inboxes are the majority in podcast RSS feeds.**
   In our real 58-feed cloud run (`longevity`, `marketing`, `investing`), **42 shows** came back active with a contact email (16 were dead/no-email and cost `$0`). Classifying those 42 addresses with the exact Code node in this repo:
   - **`26 / 42 (61.9%)`** were **role/team inboxes** (`podcast@`, `podcasts@`, `info@`, `media@`, `hello@`, `support@`, `ask@`, etc.)
   - **`13 / 42 (31.0%)`** were **named business contacts** (`first@company.com`, `first.last@company.com`)
   - **`3 / 42 (7.1%)`** were **freemail** (`gmail.com`)
   - **`15 / 42 (35.7%)`** had explicit **sponsor / promo-code signals** in recent episode show notes
   - **`34` unique custom websites** remained after stripping 5 hosting/social URLs and 2 missing links.
2. **No SMTP email verification is performed by the Actor.**
   The podcast Actor extracts real addresses published inside RSS XML (`<itunes:email>`, `<managingEditor>`, channel descriptions), not guessed addresses—and sets `smtpVerified: false` in the n8n Code node so you remember to run an external verifier (MillionVerifier, NeverBounce, ZeroBounce, etc.) before sending cold email.
3. **High-WAF sites return `403`/`429` on pure HTTP (and are billed `$0`).**
   In our 50-domain benchmark (`12.12s` total, `$0.000796` compute), `41 / 50 (82%)` were audited end-to-end as `live`, `7 / 50 (14%)` hit WAF blocks (mostly enterprise retail/media like `nytimes.com`, `ikea.com`, `etsy.com`), and `2 / 50 (4%)` were dead/expired TLS. Non-live rows are never charged (`charged: false`), yet DNS/DMARC and `robots.txt` diagnostics are still captured when reachable.
4. **Bring your own target domain list for Workflow 2.**
   `bulk-domain-seo-geo-audit` audits domains you supply (from your CRM, CSV, Clay table, or Workflow 3's podcast output); it is an enrichment/audit engine, not a company-discovery directory.

---

## Real Sanitized Samples (`/samples`)

Every sample file comes directly from real Apify Cloud runs (no synthetic placeholder rows):

- **Podcast Outreach (10 rows):** [`samples/podcast-outreach-10-sample.json`](./samples/podcast-outreach-10-sample.json) · [`CSV`](./samples/podcast-outreach-10-sample.csv)
- **Bulk Domain Audit (10 rows):** [`samples/domain-audit-10-sample.json`](./samples/domain-audit-10-sample.json) · [`CSV`](./samples/domain-audit-10-sample.csv)

*Privacy redaction rule: personal/named email local parts and freemail local parts are masked (`m***@singlegrain.com`) in this public repo; role-based inboxes (`podcast@drshah.com`, `info@foundmyfitness.com`, `podcasts@hubspot.com`) are kept unmasked so you can see how `emailBucket` routing behaves. Live Actor runs return the exact RSS email.*

### Preview: Podcast Outreach Sample (10 of 42 qualified rows)

| Podcast | Email (Sanitized) | Bucket | Source | Sponsors / Codes | Cadence | Custom Domain |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Marketing School | `m***@singlegrain.com` | `named_business` | `itunes_email` | Yes (`MARKETINGSCHOOL`) | daily | `marketingschool.io` |
| LONGEVITY with Nathalie Niddam | `n***@nathalieniddam.com` | `named_business` | `itunes_email` | Yes (`NAT15`, `NAT20`) | multi_weekly | `nathalieniddam.com` |
| Extend Podcast w/ Darshan Shah | `podcast@drshah.com` | `role_inbox` | `itunes_email` | Yes (`DRSHAH`) | multi_weekly | `drshah.com` |
| Your Longevity Blueprint | `d***@gmail.com` | `freemail` | `itunes_email` | Yes (`STEPHANIEGRAY`) | weekly | `yourlongevityblueprint.com` |
| Marketing Against The Grain | `podcasts@hubspot.com` | `role_inbox` | `itunes_email` | Yes | multi_weekly | `hubspot.com` |
| Simple SEO and Marketing | `info@faithhanan.com` | `role_inbox` | `channel_description` | No | weekly | *(podbean skipped)* |
| The Investor's Podcast | `s***@theinvestorspodcast.com` | `named_business` | `itunes_email` | No | multi_weekly | `theinvestorspodcast.com` |
| The Digital Marketing Podcast | `d***@targetinternet.com` | `named_business` | `itunes_email` | No | monthly | `targetinternet.com` |
| FoundMyFitness | `info@foundmyfitness.com` | `role_inbox` | `itunes_email` | No | irregular | `foundmyfitness.com` |
| Moody's Talks - Inside Economics | `podcasts@moodys.com` | `role_inbox` | `itunes_email` | No | weekly | *(simplecast skipped)* |

### Preview: Bulk Domain Audit Sample (10 of 50 audited rows)

| Domain | Status | Charged | Priority | DMARC | `/llms.txt` | AI Bots Blocked / `Content-Signal` | Top Issues |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| `patagonia.com` | `live` | Yes | `70` | `none` | No | — | DMARC `p=none` on M365; missing `/llms.txt`, JSON-LD, canonical |
| `smashingmagazine.com` | `live` | Yes | `64` | `reject` | No | — | Missing `/llms.txt`, JSON-LD, meta description, canonical |
| `techcrunch.com` | `live` | Yes | `63` | `reject` | No | Blocks 5 (`GPTBot`, `ClaudeBot`, `CCBot`…) | Blocks AI crawlers; missing `/llms.txt`, homepage H1 |
| `github.com` | `live` | Yes | `63` | `quarantine` | Yes | Blocks `Bytespider` | Blocks `Bytespider`; missing JSON-LD, homepage H1 |
| `bellroy.com` | `live` | Yes | `61` | `none` | No | — | DMARC `p=none` on Google Workspace; missing `/llms.txt`, JSON-LD |
| `posthog.com` | `live` | Yes | `49` | `quarantine` | Yes | — | Missing JSON-LD, canonical, homepage H1 |
| `backlinko.com` | `live` | Yes | `48` | `none` | No | — | DMARC `p=none` on Google Workspace; missing `/llms.txt` |
| `cal.com` | `live` | Yes | `35` | `quarantine` | Yes | `Content-Signal: ai-train=no` | Healthy (`98/100`) |
| `nytimes.com` | `blocked` | **No (`$0`)** | `15` | `reject` | No | Blocks all 10 AI bots (`robots.txt`) | HTTP `403` WAF (robots.txt & DNS still parsed free) |
| `expired.badssl.com` | `unreachable` | **No (`$0`)** | `0` | — | No | — | TLS verification failed (`$0`) |

---

## Local Validation

You can verify all workflow JSON connections, embedded Code node logic, and sample privacy checks locally with Node.js 18+:

```bash
node scripts/validate-templates.mjs
```

---

## Related Apify Actors & Write-Ups

- **Actor 1:** [Podcast Outreach Leads — Apple Podcasts Host Emails & Sponsors](https://apify.com/seusunhao/podcast-outreach-leads)
- **Actor 2:** [Bulk Domain Audit: Tech Stack Detector, SEO, GEO & SPF/DMARC](https://apify.com/seusunhao/bulk-domain-seo-geo-audit)
- **Engineering Benchmarks:**
  - [I Audited 150 Podcasts With Node.js RSS Streaming](https://dev.to/seusunhao/i-audited-150-podcasts-with-nodejs-rss-streaming-31-were-zombies-66-exposed-real-business-425)
  - [Auditing 50 Real Domains in 12s With Node.js: UDP SPF Truncation & Fake CSR Shells](https://dev.to/seusunhao/auditing-50-real-domains-in-12s-with-nodejs-udp-spf-truncation-fake-csr-shells-and-2l45)

## License

[MIT](./LICENSE)
