# ARS Site Intelligence v0.4.0

Restored from the actual November 15, 2026 v0.3.0 source, not the simplified dashboard reconstruction. The recovered Site HEAD is `62cb2f84123a6661db7df488da61590a0b02d8b0`. GitHub is the maintained source of truth: https://github.com/nnmSuccess/ars-site-intelligence.

## Camera workflow

1. Sign in and open `/camera` in a full browser on HTTPS or localhost.
2. Select **Start laptop camera** and allow browser camera permission. Video only; no microphone. Choose the laptop camera in the selector.
3. Keep the plate inside the guide; drag to adjust the region. **Capture one camera frame** freezes a frame for OCR while preview continues. **Read live** repeatedly reads fresh frames; pause it before review.
4. Review the frozen crop and raw OCR. Correct every character, choose Entry or Exit, check the review box, then **Save reviewed test event**.
5. Open event history. Search, dates, movement, classification, source filters, unknown alerts and CSV use the same server database. Saved events survive reload and server restart. Retry uses the same observation ID; conflicting retries return 409.

The primary recognizer is self-hosted PaddleOCR PP-OCRv5, using an on-device detector and recognition model in a dedicated browser worker. It compares the detected text row with a second view that suppresses red border decoration. Detected character fragments join by row geometry. Tesseract remains a secondary completeness check when the primary result omits visible characters or the primary runtime is unavailable. The first reading loads roughly 45 MiB of local model/runtime assets; later frames reuse the initialized worker. Uncertain results remain suggestions. OCR-download failures allow manual entry from the captured frame. No image or video is uploaded; reviewed plate text, raw OCR, score, timestamp and correction metadata are stored. Direction is chosen by the operator.

Sample/photo tests are explicitly labeled. General OCR on guided crops does not establish unattended outdoor, moving-vehicle or night-time plate accuracy. Physical site-camera integration remains unverified.

## Login and roles

`/` and `/camera` open the laptop camera reader without sign-in. Preview, capture, real OCR, review/correction and local clip downloads use the same camera module as the authenticated app. Public camera testing does not save events or load database records. Open `/dashboard?view=camera` to sign in for Save, history, alerts, CSV and administration.

- **Viewer:** dashboard, history, filters, alerts and CSV; no event writes.
- **Operator:** viewer permissions plus camera Save, simulation and alert acknowledgement.
- **Admin:** operator permissions plus vehicle registration, demo seeding and user management.

All API permissions are enforced on the server. A forged Sites identity header grants no access. Passwords use salted PBKDF2-SHA256; sessions are opaque, hashed in the database, expire after 12 hours and use HttpOnly/SameSite cookies, Secure on HTTPS. Writes require matching Origin and the dashboard request header. Login attempts are rate limited. Disabling or changing a user's role affects existing sessions. Password change revokes every session. The last enabled administrator cannot be disabled or demoted.

Admin: **Manage users** creates accounts and changes roles/enabled state. All signed-in users can **Change password**.

## Run locally

Requires Node 24.2+. Start needs no dependency install because browser OCR assets are tracked.

Set `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` (8+ characters) in the server process environment, then run `node server.mjs`. Open http://127.0.0.1:4317/camera. The first administrator is created only if the users table is empty. Remove the bootstrap environment values after provisioning. An ignored `.env` is supported; see `.env.example`.

SQLite persists at `data/ars.sqlite` (override `DB_PATH`). The server binds only to loopback. `ARS_LOCAL_TRUSTED=1` is an explicit local developer bypass and must remain off for acceptance testing. No default production password or automatic sample records are shipped. Administrators can simulate events or call `/api/demo/seed` for labeled demo data.

## Tests

```text
pnpm install --frozen-lockfile
pnpm test
python scripts/create-test-video.py
pnpm exec playwright install chromium firefox webkit
pnpm test:e2e
pnpm exec wrangler deploy --dry-run
```

To rebuild the pinned OCR browser assets, run `pnpm vendor:paddle`. The video fixture generator uses Pillow and Windows Arial. On other systems supply the font path in that helper or use equivalent generated Y4M. Browser tests cover Chromium, Firefox and WebKit. File-backed continuous fake-video testing is Chromium-specific; it is explicitly skipped on the other engines. Tests use temporary SQLite databases and never production credentials. Playwright reports and traces are ignored.

**Actual laptop webcam acceptance is separate:** a person must allow the camera and hold a known plate in front of the real device. Synthetic images or fake video do not satisfy that acceptance. See `VERIFICATION.md` for observed results and outstanding checks.

## Cloudflare deployment

Target: https://ars-site-intelligence.nvnmysore.workers.dev

`worker.mjs` serves the API and security headers. Cloudflare's static-assets service serves the self-hosted OCR files without inflating Worker code. `wrangler.jsonc` retains the existing Worker name and declares D1 binding `DB`. `pnpm deploy` resolves or creates the named account database, records its returned ID, applies additive migrations, then deploys. It refuses a mismatch with an already configured database ID.

Run `pnpm exec wrangler login` first. Bootstrap `ADMIN_EMAIL` and `ADMIN_PASSWORD` through Wrangler's secret input, never source or shell arguments. Remove bootstrap secrets after the first account is created; the database keeps the password hash. Keep the returned D1 ID in source. Subsequent deployments keep the same database. The original private Sites database is separate and is not silently migrated to Cloudflare.

For a Workers Git integration, use the locked pnpm install and `pnpm deploy`, then verify `/api/health` reports `0.4.0` and run the live browser workflow. The OCR worker has a separate, tightly scoped policy for OpenCV-generated invokers; the application page retains its strict script policy. All model inference and pixels remain local. A push alone is not deployment evidence. Migrations and deployments require authenticated Cloudflare access. Never deploy the old gateway-header trust model to workers.dev.

`INGEST_API_KEY` is optional and separate from dashboard login; external ingest stays disabled without a 32+ character key. See `API.md`, `DEPLOYMENT.md`, and `THIRD-PARTY-NOTICES.md`.
