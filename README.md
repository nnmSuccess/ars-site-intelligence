# ARS Site Intelligence · Version 0

An executable vehicle monitoring product for ARS Developers. Version 0 replaces the event-history, dashboard and review portion of a monitoring workflow using simulated camera events. It does **not** yet replace a live camera monitoring service.

## Run locally

Requires Node.js 24.2 or later. There are no third-party runtime dependencies and no install step.

```powershell
cd "C:\Users\nvnmy\Documents\Codex\2026-11-15\i-want-you-to-act-as\outputs\ars-site-intelligence"
node server.mjs
```

You can also double-click `Start-ARS.cmd` from this folder. Open **http://127.0.0.1:4317**. The first dashboard visit loads 96 clearly marked simulated events and six illustrative vehicle registrations. Reloading does not duplicate them. Use **Simulate event** to create known, unknown or unreadable-plate events. The dashboard refreshes every five seconds and refreshes immediately after your own changes.

The local server binds only to loopback. It is an authenticated-user desktop demo boundary, not a server for exposing directly to the Internet. Stop with Ctrl+C. Local data persists at `data/ars.sqlite`; restarting the process preserves events, registrations and reviews.

Optional settings: `PORT` (default `4317`), `DB_PATH` (default `data/ars.sqlite`), `INGEST_API_KEY`. An ignored `.env` file is supported, but setting secrets in the process environment avoids writing them to disk.

## Three-minute demonstration for Prasad

1. Open Overview and point out the demo banner, entries, exits, unknown event count, total activity and chart.
2. Click **Simulate event** → **Unknown vehicle**. Enter `DEMO999`, select Entry and create the event. The activity and unknown count increase and the new event appears first in history.
3. Search for `DEMO999`, then apply date, vehicle, event and source filters. Export the filtered CSV.
4. Open that event with its arrow and click **Mark alert as reviewed**. Its open alert disappears; its record remains in history. Use Unknown alerts → Reviewed to find it.
5. Open Vehicle register and register a new test plate. A future simulated event for that plate is classified as registered. Historical classifications remain unchanged.
6. Open Cameras & API to show the planned equipment, secure mock ingest contract and explicit physical integration limitations.

## Working today

- Responsive dashboard, summary counters and daily/grouped activity chart.
- Search by plate or vehicle/organization name, composable server-side date, event, vehicle/category, source and alert filters, pagination.
- Durable SQLite locally; provisioned D1 on the private hosted Site. No event records are stored in localStorage.
- Unknown and unreadable-plate alerts with durable acknowledgement.
- Vehicle register for classifying future events.
- CSV export of all matching events (maximum 50,000). CSV includes simulation provenance and escapes formula-like values.
- Same-origin protected simulator and registration/review actions.
- Bearer-authenticated, size-limited mock ingest endpoint with schema validation and database-enforced duplicate protection.
- Private hosted dashboard using Sites identity. No keys in frontend assets.

The unknown headline is a **count of unknown events**, including unreadable plates. Its subtext distinguishes distinct readable unknown plates and unreadable events. Total activity is entries + exits; it does not claim current site occupancy. Confidence is adapter-reported, not independently validated.

All displayed dates use the browser timezone (shown in the table header). Storage uses UTC. Date filters are start-inclusive and end-exclusive; a custom "Through" day includes the whole local calendar day.

## Secure mock ingest

This is an **ARS-defined normalized contract**, not verified Linovision compatibility. See [API.md](API.md) for exact requests, statuses and duplicate behavior.

To enable the local endpoint with a cryptographically random process-only secret:

```powershell
$env:INGEST_API_KEY = node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
node server.mjs
```

Run the example sender in a second terminal with the same secret set in its environment:

```powershell
node scripts/send-mock-event.mjs
```

The sender intentionally marks its event as simulated. It defaults to the loopback URL, an unknown plate and an entry event. Use `ARS_BASE_URL`, `ARS_PLATE`, `ARS_DIRECTION` and `ARS_EVENT_ID` to override. Retain the same event ID and timestamp to test retries: `ARS_EVENT_ID=...` and `ARS_OCCURRED_AT=...`.

In hosted operation `INGEST_API_KEY` is a managed secret. A private Site also requires `OAI-Sites-Authorization: Bearer <service access token>` for non-user callers. Keep both credentials in a trusted gateway, never in camera screenshots, browser code, source or chat messages. The mock simulator works without exposing either key.

## Build, test and back up

```powershell
node scripts/build.mjs
node --test test/api.test.mjs
node scripts/backup.mjs
```

The build produces a self-contained Cloudflare Worker at `dist/server/index.js`; it serves the HTML, CSS, JS and shared API. Automated tests cover authentication, validation, concurrent idempotency, filters, CSV safety, review persistence, registration snapshots, SQLite reopen and the built Worker boundary.

Backup creates a consistent SQLite snapshot in `data/backups/`. `DB_PATH` selects the source database. Stop the server before restoring a snapshot, and restore into a new database filename, then start with `DB_PATH` pointing to that file. Keep the original database until verification succeeds. A local backup does not back up the separately hosted D1 database.

## Deploy

See [DEPLOYMENT.md](DEPLOYMENT.md) for the exact Sites publishing workflow and trusted-identity requirements. The project uses the already registered Site ID in `.openai/hosting.json`; reuse it for updates. Hosted storage and local storage are separate. Publication does not upload local runtime data or secrets.

## Hardware boundary

Planned inventory: one Linovision GO SOLO LPR and two Reolink TrackMix LTE Plus 2 cameras. Purchases and connections have not been confirmed. No physical camera, LTE delivery, RTSP/video stream, snapshot, OCR model, camera health check or external alert notification has been integrated. Event direction is supplied by the mock adapter and is not inferred from video. Unknown means absent from the register (or unreadable), not a security verdict.

## Next three engineering priorities

1. **Validate and implement the physical LPR adapter.** Capture actual authenticated Linovision HTTP requests; verify stable identifiers, timestamp/timezone, plate format, direction detection, confidence and retry semantics. Replay sanitized fixtures through a gateway before a field pilot. Verify LTE reachability rather than assuming inbound camera connectivity.
2. **Harden operations for real site data.** Add operator/admin roles, actor-aware audit logs, retention, automated backups and a tested restore, rate limits, delivery retry/queue monitoring and offline-camera alerts. Confirm privacy/access needs before using real plates or images.
3. **Run a measured field pilot.** Compare recorded events with a manual ground truth; measure misses, duplicates and unreadable plates, tune alerts and test outages. Add Reolink video/snapshot context only after supported access is verified. Revisit Angular / ASP.NET Core / PostgreSQL when deployment, concurrency or integration requirements justify the migration.

## Source map

`public/`: responsive UI. `lib/app.mjs`: shared API/domain logic. `lib/sqlite.mjs`: local D1-compatible adapter. `server.mjs`: loopback host. `drizzle/`: immutable hosted schema migration. `scripts/build.mjs`: dependency-free Worker build. `test/`: automated checks.
