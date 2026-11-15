# ARS Site Intelligence · Version 0.3.0

An executable vehicle monitoring product for ARS Developers. Version 0 replaces the event-history, dashboard and review portion of a monitoring workflow using simulated camera events. It does **not** yet replace a live camera monitoring service.

## Run locally

Requires Node.js 24.2 or later. The local server uses Node built-ins. Browser OCR assets are included in the source package, so running the app needs no package installation. OCR uses Tesseract.js; see THIRD-PARTY-NOTICES.md.

```powershell
cd "C:\Users\nvnmy\Documents\Codex\2026-11-15\i-want-you-to-act-as\outputs\ars-site-intelligence"
node server.mjs
```

You can also double-click `Start-ARS.cmd` from this folder. Open **http://127.0.0.1:4317**. The first dashboard visit loads 96 clearly marked simulated events and six illustrative vehicle registrations. Reloading does not duplicate them. Use **Simulate event** to create known, unknown or unreadable-plate events. The dashboard refreshes every five seconds and refreshes immediately after your own changes.

The local server binds only to loopback. It is an authenticated-user desktop demo boundary, not a server for exposing directly to the Internet. Stop with Ctrl+C. Local data persists at `data/ars.sqlite`; restarting the process preserves events, registrations and reviews.

Optional settings: `PORT` (default `4317`), `DB_PATH` (default `data/ars.sqlite`), `INGEST_API_KEY`. An ignored `.env` file is supported, but setting secrets in the process environment avoids writing them to disk.

## Laptop camera POC — start here

Open **http://127.0.0.1:4317/camera** after starting the server, or use **Camera lab** on the private hosted Site. Open in a full current desktop browser if an embedded preview blocks camera access.

1. Click **Start laptop camera** and allow camera access yourself in the browser. No microphone is requested. Select another webcam if needed.
2. Hold a printed test plate (download **Print test plate**) or a stationary plate in good light in front of the webcam. Keep all characters inside the selected region. The reader automatically isolates the large text row and corrects moderate tilt.
3. Click **Read live** for repeated readings, then **Pause live reading** to review the latest frame. Or click **Capture one camera frame** for a single reading. The first read initializes the self-hosted OCR engine/model and can take several seconds. Review the captured crop, raw text and score; correct the plate if needed.
4. Choose Entry or Exit yourself, check the review box, and **Save reviewed test event**. Open event history. The record and any unknown alert persist in SQLite locally or D1 on the hosted Site. CSV includes source, raw OCR, original candidate and correction flag.
5. Use **Record 30s security clip** to test video from this same camera. Download the clip locally. This does not create a server video archive or a remote monitoring stream.
6. **Stop** releases the webcam. Leaving Camera lab or hiding the tab also stops the webcam. Captured OCR can still be reviewed.

Without a camera, use **Load synthetic ARS204 sample** then Read synthetic sample, or open a local JPEG/PNG/WebP plate photo. Synthetic sample events are `sample-poc` and simulated; real webcam/photo tests are `webcam-poc` / `image-poc`. Both are test sources, not physical site-camera integration. The `source=poc` filter includes webcam/photo records; simulated includes synthetic samples and seeded events.

This is **guided plate-region OCR**, using a general English OCR model, with mandatory human review. It does not detect plates across a wide scene, infer direction, track vehicles, run unattended or establish outdoor/night recognition accuracy. OCR score is not a calibrated accuracy measurement. No paid OCR service is required. Pixels and local clips stay in the browser; saving transmits only reviewed text and metadata to this app. Test provenance is client-reported, not cryptographically verified evidence. Crops disappear on reload; retained image evidence is a future feature.

Browser access requires HTTPS or loopback localhost. Camera denied/busy/missing errors show recovery guidance. Camera access, actual webcam quality, browser WASM compatibility and clip recording require a hands-on check on the user's device; automated OCR checks use generated images, not this laptop's camera.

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
node --test test/*.test.mjs
node scripts/backup.mjs
```

The build produces a self-contained Cloudflare Worker at `dist/server/index.js`; it serves the HTML, CSS, JS and shared API. Automated tests cover authentication, validation, concurrent idempotency, filters, CSV safety, review persistence, registration snapshots, SQLite reopen and the built Worker boundary.

Backup creates a consistent SQLite snapshot in `data/backups/`. `DB_PATH` selects the source database. Stop the server before restoring a snapshot, and restore into a new database filename, then start with `DB_PATH` pointing to that file. Keep the original database until verification succeeds. A local backup does not back up the separately hosted D1 database.

## Deploy

See [DEPLOYMENT.md](DEPLOYMENT.md) for the exact Sites publishing workflow and trusted-identity requirements. The project uses the already registered Site ID in `.openai/hosting.json`; reuse it for updates. Hosted storage and local storage are separate. Publication does not upload local runtime data or secrets.

## Hardware boundary

The revised design is **one fixed entrance camera**, used for plate reading and security context. No hardware is purchased or connected. See [ONE-CAMERA-DESIGN.md](ONE-CAMERA-DESIGN.md) for the proposed AXIS P1487-LE + License Plate Verifier pilot, network/power approach, verified vendor capabilities and remaining adapter work. This supersedes the former Linovision plus two Reolink inventory; those are not required for this pilot.

The app currently has no physical camera adapter, RTSP-to-browser bridge, continuous site video recording, camera heartbeat or external alert delivery. The existing ingest endpoint remains an ARS-normalized contract. No vendor payload compatibility is claimed. Unknown means absent from the register (or unreadable), not a security verdict.

## Next three engineering priorities

1. **Measure the laptop POC.** Test printed plates, stationary real plates and phone photos across distance/light/angle. Record exact match, corrections and failures against ground truth. Add a plate detector and dedicated ALPR model/service if guided general OCR is inadequate.
2. **Commission one physical camera and its adapter.** Borrow/demo the proposed model before purchase. Validate day/night plates and usable security context simultaneously. Capture actual vendor payloads; implement normalized IDs, direction, correction/final events, an offline outbox and retries. Add local recording and an authenticated video bridge when remote video is needed.
3. **Harden operations for site use.** Add actor-aware roles/audit, retention, tested backups/restore, gateway rate limits and offline alerts. Test cellular outages and power autonomy at the actual mounting point before expanding.

## Source map

`public/`: responsive UI. `lib/app.mjs`: shared API/domain logic. `lib/sqlite.mjs`: local D1-compatible adapter. `server.mjs`: loopback host. `drizzle/`: immutable hosted schema migration. `scripts/build.mjs`: dependency-free Worker build. `test/`: automated checks.

## Develop and redistribute

The complete source, schema migrations, tests and vendored OCR assets can be handed to partners as a source ZIP; exclude `.git`, `node_modules`, `.pnpm-store`, `data`, `.env`, backups and build artifacts. Keep the `licenses/` files and THIRD-PARTY-NOTICES.md. The private Site does not automatically grant partners access; a source package lets them run their own local instance.

To run all tests or refresh vendored assets, install Node 24.2+ and pnpm 11.25.0, then `pnpm install --frozen-lockfile`. Run `node scripts/build.mjs` and `node --test test/*.test.mjs`. `node scripts/vendor-ocr.mjs` refreshes pinned open-source browser assets over the network and regenerates the SHA-256 manifest; it is not needed for ordinary app startup. The browser and Node OCR engines are third-party open-source components; this app has no paid recognition API dependency.

## Version 0.2.1: live source and capture fix

Live camera reading is now explicit: Start laptop camera → Read live. It processes a fresh frame, then schedules the next read 2.5 seconds after completion. Pause to review/save; there is no automatic saving. Each result shows its source and capture time. Expand Full frame used for this reading to inspect the exact source image or download it as a local PNG. These frames are not uploaded or persisted by the app; this chat has no automatic access to the webcam. Attach a downloaded frame to the chat if you want the assistant to visually inspect it.

Fixed a source-state defect: after loading a sample, a failed attempt to start the webcam could leave the sample selected. Starting the camera now discards sample input before requesting media. A failed camera has no selected input and cannot run OCR. Delayed photo decoding or OCR results cannot replace a later source. A live read requires an active, playing video track and a fresh video frame; unavailable or stalled video reports an error without falling back to a sample or old plate.

Synthetic samples are under Optional sample / photo tests, with explicit source-specific read labels. The recognition output is never taken from the vehicle register or a previous result. A blank read clears the old plate. The synthetic ARS204 asset is intentionally fixed test content; it is only read when explicitly selected.

OCR now permits hyphens: the result display preserves a recognized hyphen/space where it matches the candidate, while stored plate keys still normalize separators (ARS-5678 → ARS5678). This is a character configuration improvement, not a guarantee of accuracy on a real webcam. Low-score output is marked Uncertain.

Verification: 32 automated checks pass, including six source/async/live-loop regression checks and actual OCR on four generated plate crops, one of which is ARS-5678. The source/async checks run the shipped module against controlled DOM/media boundaries, not a physical browser camera. User-device webcam capture and visual QA remain a hands-on acceptance step.

## Version 0.3.0: screenshot-backed OCR fix

The supplied failing screenshot clearly contains handwritten ARS-5678, but single-line OCR misread the tilted image and TEXAS header. See OCR-FIX.md for the reproduction and results. The live reader now processes pixels through text-row detection, deskew, grayscale/threshold/enlarged variants and a bounded set of up to seven OCR passes. It selects a supported reading without querying registrations or using a target plate. This still runs in the browser with the existing self-hosted engine and model.

The large result displays a plate only when sufficiently supported. Weak, incomplete or conflicting readings show No reliable reading / review needed; raw output and possible candidates remain available for manual review. How this frame was read shows the corrected input image, estimated tilt and individual passes. The full original captured frame remains available separately. A hidden/stopped camera cancels remaining passes.

The corrected paper-only screenshot and its lower-contrast variant both read ARS-5678. Two different generated plates also read correctly. A difficult rotated CON482 scene remains ambiguous and is explicitly treated as needing review. These are bounded regression results, not a promise of general handwriting or field ALPR accuracy. Handwritten paper, motion blur, clipped characters, glare and extreme perspective can still fail; operator review remains mandatory. No physical camera integration or paid OCR service was added.
