# Deployment v0.5.3

The maintained target is the existing Cloudflare Worker `ars-site-intelligence`, served at https://ars-site-intelligence.nvnmysore.workers.dev. This deployment uses `worker.mjs`, assets in `public/`, and D1 `DB`. The recovered private Sites project is preserved separately; its source and database are not replaced by this deployment.

1. Install the locked dependencies with `pnpm install --frozen-lockfile`.
2. Run `pnpm test`, `pnpm test:e2e` (after generating/installing browser fixtures), and `pnpm exec wrangler deploy --dry-run`.
3. Sign into the intended Cloudflare account with Wrangler. Narrow scopes for this task: `account:read user:read workers_scripts:write d1:write`.
4. Set the first administrator's email and password via `wrangler secret bulk` on stdin or individual secret prompts. Values must never be committed. Bootstrap only runs on an empty users table.
5. Run `pnpm deploy`. The helper resolves the named database through the account API, records its actual ID in `wrangler.jsonc`, applies `drizzle/*.sql` remotely, then deploys the existing Worker. An existing configured ID must match. Commit any returned binding configuration.
6. Verify health and unauthorized access, then sign in in a real browser. Read real plate fixtures and multiple synthetic samples, correct and save one, reload, search/export it, review its alert, and verify roles.
7. Perform the actual laptop webcam permission/preview/capture/OCR/review/Save test separately. Record its observed result. Never substitute a fake-camera test for hardware acceptance.
8. Remove the two bootstrap secrets after the first admin has signed in. Add operators/viewers using Manage users. Change the initial password using the app.

Migrations are additive. Existing event, registration, alert and deduplication data is preserved. Local SQLite uses a migration ledger; D1 uses Wrangler's ledger. Back up before any future destructive migration. `scripts/backup.mjs` is for local SQLite; D1 uses Cloudflare's account backup/restore facilities.

Git-connected branch builds use `npx wrangler preview`. The `previews` block in `wrangler.jsonc` binds `DB` to the separate `ars-site-intelligence-preview` database. All branch previews share that staging database; they have no access to production records or users. Before deploying a schema change to previews, run `pnpm exec wrangler d1 migrations apply PREVIEW_DB --remote --config wrangler.preview-migrations.jsonc`. Production migrations remain part of `pnpm deploy`. Do not copy production credentials or bootstrap secrets into previews. An empty preview database intentionally has no administrator until a separate staging account is configured.

The app stores reviewed text and metadata, not source images or clips. OCR runs locally from same-origin assets. `Permissions-Policy` allows only this origin's camera and blocks microphones. CSP permits self-hosted WASM and workers. Every dashboard API requires a valid app session; unverified identity headers are ignored.

No automatic demo seeding occurs in production. External camera ingest remains off until its separate key is configured. No physical site camera is claimed to be integrated. The build and regression checks use the same Worker entry point as production. The recovered `.openai/hosting.json` is provenance for the separate original Site; Wrangler is the deployment configuration for this target.

The self-hosted PaddleOCR worker alone permits OpenCV dynamic JavaScript invokers and embedded WASM data. Its connections are restricted to this origin and embedded data, and it has no camera/microphone permission or DOM. The application page does not permit JavaScript eval. Models and runtime files are checked against `licenses/paddle-assets.json`; no camera pixels are sent to a model provider.

## v0.5.1 plate detection release

The public camera remains accessible without login; Save, history and CSV remain protected. The camera now uses the self-hosted YOLOv9 plate detector and CCT-S plate recognizer. There is no unrestricted general-text OCR fallback. Only detected plate crops are retained, and full-scene clips are disabled. The old Paddle/Tesseract assets remain for historical regression and rollback, not as a way around plate detection.

The ALPR worker permits self-hosted WASM, same-origin connections and blob workers for the runtime. Cross-Origin-Opener-Policy and Cross-Origin-Embedder-Policy enable isolated, threaded WASM where supported. The app page still forbids JavaScript eval. Asset hashes and upstream licenses are recorded in `licenses/alpr-assets.json`.

No D1 migration is added by this release. Preserve users and event history. The code and Worker rollback identifiers are in `docs/ROLLBACK.md`; do not reset D1 to roll back this release.

Active source: `G:\AI\Site Intelligence\workspace`. This Synology-backed drive cannot reliably host package symlinks or a live SQLite database. The documented NAS wrapper uses the locked SSD dependency cache and a local development database. Source, Git history, documentation and builds remain on G:. See README for commands. Cloudflare/Linux installs use the normal locked pnpm workflow.

Before a field installation is accepted, test the actual camera at the intended vehicle speeds, angles, plate styles, lighting and night conditions. Controlled canvas movement is a software regression, not a measured road-speed result.
