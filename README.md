# ARS Site Intelligence — Demo MVP v0.1

Interactive construction-site vehicle monitoring demonstration for ARS Crossings.

## Features
- Responsive dashboard with total entries, exits, unknown-vehicle alerts, and seven-day activity
- Search/filter vehicle events by license plate, company, direction and classification
- Simulated event creation and detail view; CSV export
- Browser-local persistence, demo reset, and responsive design
- No dependencies, no build step, no cloud charges for the static demo

## Important limits
**This is a demo, not a deployed camera security service.** All sample records are fictional. No live Linovision or Reolink integration exists. There is no backend, API endpoint, shared database, authentication, server alerts, real-time video, or guaranteed persistence beyond one browser. Do not enter real plate numbers or personal data. Do not use for physical security decisions.

## Run
Open `index.html` in a modern browser. Or serve locally:

```sh
python3 -m http.server 8080
# http://localhost:8080/
```

Automated smoke tests (Node 20+, no external packages):

```sh
node --test tests/*.test.mjs
```

## Publish free with Cloudflare Pages
1. Sign in to Cloudflare and open **Workers & Pages**.
2. Create a **Pages** project from an existing GitHub repository.
3. Authorize GitHub and select `nnmSuccess/ars-site-intelligence`.
4. Set branch `main`, framework **None**, build command **empty**, output directory **.** (repository root).
5. Deploy and use the exact `*.pages.dev` URL assigned by Cloudflare.

**Cloudflare deployment is not automatically created by committing this code.** Someone with Cloudflare account authorization must configure it. The site will be public, not password-protected.

## Next engineering milestones
1. Validate Linovision's actual HTTP event format and offline delivery behavior with hardware/vendor.
2. Implement authenticated event ingestion (e.g., Cloudflare Worker) and idempotent shared storage (e.g., D1).
3. Add user authentication, role-based permissions, retention, monitoring and alert escalation before real operational data.

**No open-source license is granted by this public repository.** Do not commit secrets or actual vehicle records.
