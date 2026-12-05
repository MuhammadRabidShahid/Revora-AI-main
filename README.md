# Revora

**AI prospecting and personalised outreach for B2B teams.** Revora finds companies that fit your ideal customer,
researches them, scores them and drafts personalised emails. You approve every message.

This repository holds the Revora website and a **working product demo**:

- **`/app`**: try the workflow: ideal customer profile → find & score prospects (with plain-English reasons) → email drafts you edit and approve → do-not-contact list → plan usage limits.
- **`/roadmap`**: an honest list of what is live, what is demo-only and what is still needed (backend, real AI, real data, sending, legal review, billing).

The demo uses **fictional sample companies** (`.example` domains) and rule-based scoring/drafts in place of AI. Nothing is sent, and data stays in the visitor's browser. Demo logic lives in [`src/demo/engine.ts`](src/demo/engine.ts).

**🔗 Live site:** https://muhammadrabidshahid.github.io/Revora-AI-main/

## Plans

| Plan | Price | For |
| --- | --- | --- |
| Starter | $15 / month | Freelancers and solo founders |
| Growth | $30 / month | Small agencies (most popular) |
| Scale | $100 / month | Growing teams |

All plans include a 14-day free trial (when early access opens) and human approval before any email is sent.
Plan limits are launch targets. Edit them in [`src/data/plans.ts`](src/data/plans.ts); the pricing cards,
comparison table and FAQ read from that one file.

## Stack

Vite, React, TypeScript, Tailwind CSS, shadcn/ui, React Router.

## Run locally

```bash
npm install
npm run dev        # http://localhost:8080
```

## Collect early-access sign-ups (important)

The site has no backend, so the sign-up form needs one of these set. Until you set one, the form shows an honest
"not connected yet" message and sends nothing.

1. **Formspree (recommended):** create a free form at formspree.io, then set the repository variable
   `VITE_WAITLIST_ENDPOINT` to its URL (`https://formspree.io/f/...`).
2. **Email:** set `VITE_CONTACT_EMAIL` and the form opens the visitor's email app, addressed to you.

Set variables in **Settings > Secrets and variables > Actions > Variables**, then re-run the deploy workflow.
For local testing copy `.env.example` to `.env`.

## Deploy to GitHub Pages

1. **Settings > Pages > Source: GitHub Actions.**
2. Open **Actions > Deploy to GitHub Pages > Run workflow** on `main`. `.github/workflows/deploy.yml` builds with the right base path and publishes the site.

## Demo improvements

The workspace includes summary metrics, prospect search, score filters, and CSV export of fictional sample prospects. Run `npm test` for engine checks. Deployment is manual from Actions so the repository owner controls publishing.

## Stakeholder demo

Open /app and load the presentation scenario. The workspace supports saved ICP and rescoring, CSV import of your own leads, source labeling, shortlists, score filters, batch drafting, status filters, approval and approved-draft CSV export. All data and processing remain browser-local. No live discovery, AI, sending or verified contact enrichment. An unconfigured early-access form downloads a request rather than falsely recording a signup.

## Brand theme

Sand & Espresso: warm sand, ivory, espresso brown and caramel accents, with the original charcoal-and-green dark theme restored. Shared CSS tokens control light and dark mode; green, amber and red retain semantic meanings for status.
