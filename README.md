# ARS Site Intelligence v0.5.3

Live laptop camera preview, dedicated plate detection, on-device recognition, human review and durable vehicle-event history. Source history includes the recovered November 15 v0.3.0 application. The existing Cloudflare URL remains the maintained deployment target.

## Open the application

- Public camera reader: https://ars-site-intelligence.nvnmysore.workers.dev/camera
- Dashboard and authenticated Save: https://ars-site-intelligence.nvnmysore.workers.dev/dashboard?view=camera
- Demo procedure: [docs/DEMO-CHECKLIST.md](docs/DEMO-CHECKLIST.md)
- Operator guide: [PDF](docs/ARS-Site-Intelligence-User-Guide-v0.5.1.pdf), [Markdown](docs/USER-GUIDE.md)
- Deployment and recovery: [DEPLOYMENT.md](DEPLOYMENT.md), [docs/ROLLBACK.md](docs/ROLLBACK.md)

Camera preview, plate recognition and correction require no sign-in. Saved records, CSV, alerts and administration require an account. The public reader cannot save events or read database records. Microsoft/Google sign-in and email password recovery are not enabled; the earlier recovery experiment remains paused outside this release.

## Plate detection and moving frames

1. Start the laptop camera and allow the browser's camera permission. Check the active camera name; use the dropdown if a different device opens. An explicit camera selection is remembered on this browser. Live status requires advancing video frames; a pending request can be cancelled. Microphone access is disabled.
2. Keep the plate inside the capture zone; drag the zone while scanning is paused to select one vehicle lane.
3. Choose **Read live**. The detector finds license plates before character recognition runs. Small, low-contrast and blurred plate crops are rejected. Comparable plates from multiple vehicles require a narrower zone.
4. The reader compares fresh observations from the same tracked region. It requires three agreeing, sufficiently confident readings before displaying a confirmed camera reading. It selects a sharp crop from the current observations.
5. Pause scanning, check every character against the retained plate crop, and correct the text. Signed-in operators/admins may check the review box and Save.

**Read detected plate** performs a bounded fresh-frame scan and then pauses. A detected plate whose text remains uncertain can be reviewed manually; scenes without a detected plate do not become captures. Sample and photo tests are labeled separately and use the same detector and recognizer.

The current pipeline uses the MIT-licensed **YOLOv9-t 512 license-plate detector** and **CCT-S v2 global plate recognizer**, running in a dedicated ONNX Runtime Web worker. Assets are self-hosted; camera pixels never go to a model provider. Cross-origin isolation enables up to four WASM threads where supported, with a one-thread fallback. Asset sources, sizes, hashes and licenses are recorded in `licenses/alpr-assets.json`. Upstream confirms that OCR code and weights are MIT: https://github.com/ankandrew/fast-plate-ocr/issues/98.

PaddleOCR/Tesseract source and regression assets remain available for historical comparison and rollback. They are not an unrestricted fallback in the live scanner: failure of plate detection must not turn a person's clothing or background text into a capture.

The readable OCR field omits internal padding markers. Model tokens remain in the expandable diagnostics. A weak end-of-plate prediction prevents confirmation of a shortened reading; it does not automatically supply a missing character.

## Capture privacy and data

The live preview shows the camera's scene. The app samples the selected zone transiently to locate a plate; it retains only a detected plate crop for review. When no plate is found, character OCR is not run and no new still is retained. Old results expire when the track is lost. Backgrounding the page stops the camera and keeps an already captured plate crop available for review and Save; it does not restart the camera automatically. Full-scene snapshots and security-video recording are disabled in plate-only mode. There is no face recognition.

Detection can still produce false positives or misses. Human review is required. Public browsing does not upload images or create records. Authenticated Save sends reviewed text, original recognition, model score, source and timestamp; images are not stored in D1. Direction is selected by the operator. Exact retries are deduplicated and changed retries conflict.

## What the tests establish

Tests exercise real model inference on generated plates, upstream actual plate images, the private previously failing camera crop, person-only scenes and controlled moving video. They check rejection/crop boundaries, changes between plates, fresh-frame agreement, camera-stop races, persistence, duplicate protection and role access. See [VERIFICATION.md](VERIFICATION.md) for observed results and remaining acceptance work.

The target deployment is United States/Texas. Texas-style generated samples supplement the real plate regressions; actual Texas field validation remains required.

Controlled replay is not a claim of field accuracy at any road speed. Motion blur, exposure, focus, viewing angle and plate pixel size limit recognition. Browser inference throughput varies by machine. Validate the actual entrance camera, lighting, plate styles and speeds before operational use. The recognizer supports Latin letters/digits with ten character slots; longer/non-Latin plates need further validation. The upstream model configuration includes United States; Texas field performance still requires independent validation. The app does not operate a gate or infer travel direction.

## Login and roles

- Viewer: read dashboard/history/alerts and export CSV.
- Operator: viewer permissions plus reviewed camera Save, simulation and alert acknowledgement.
- Administrator: operator permissions plus vehicle registration, demo seeding and user management.

The server enforces every permission and ignores spoofed identity headers. Passwords of 8–256 characters use salted PBKDF2-SHA256. Opaque sessions are hashed in D1, expire after 12 hours, and use HttpOnly/SameSite cookies with Secure on HTTPS. Writes require the same origin and dashboard request header. Login attempts are rate limited. Disabled users lose access; changing a password revokes sessions; the last enabled administrator cannot be disabled/demoted.

## Active Windows workspace and rollback copies

- Active Codex checkout: `G:\AI\Site Intelligence\workspace`.
- Git common repository/history: `G:\AI\Site Intelligence\ars-site-intelligence`.
- Pre-change bundle: `G:\AI\Site Intelligence\backups\ars-site-intelligence-d201338-before-detection.bundle`.
- GitHub rollback tag: `rollback/pre-plate-detection-d201338`.
- The former C: source checkout is retained as a rollback copy. The existing Word notes on G: were not replaced.

The G: drive maps to the Synology NAS. Its symlink restrictions affect npm packages, so build dependencies use the local per-user cache at `%USERPROFILE%\.cache\ars-site-intelligence\dependencies`. Code, Git history and build outputs remain on G:. `scripts/nas-dependencies.mjs` is an explicit Node loader bridge; normal Linux/Cloudflare builds do not load it. Local SQLite should also stay in a local cache, rather than on an SMB share.

On this workstation:

```powershell
Set-Location 'G:\AI\Site Intelligence\workspace'
# Once, or after changing locked dependencies:
pwsh -File scripts/setup-nas.ps1
pwsh -File scripts/run-on-nas.ps1 -Task dev
pwsh -File scripts/run-on-nas.ps1 -Task test
pwsh -File scripts/run-on-nas.ps1 -Task browser
```

On a conventional local filesystem or CI:

```text
pnpm install --frozen-lockfile
pnpm test
python scripts/create-test-video.py
pnpm exec playwright install
pnpm test:e2e
```

The NAS setup accepts `-Pnpm <full-command-path>` if pnpm is not on PATH. Browser tests also require the generated fake-video fixture and installed Playwright browsers; reuse a local `PLAYWRIGHT_BROWSERS_PATH` if necessary.

Requires Node 24.2+. Browser test fixtures use Pillow/Arial; physical-camera testing is separate. The public camera can be tested locally without an account. To create the first local administrator, supply `ADMIN_EMAIL` and `ADMIN_PASSWORD` through the process environment. Remove bootstrap values afterward. Do not commit credentials or enable `ARS_LOCAL_TRUSTED=1` in production.

## Deploy

`pnpm deploy` resolves the existing production D1 binding, applies additive migrations, and deploys `worker.mjs` with `public/` assets. On the NAS, use the corresponding launcher task. Production database `DB` and the branch-preview database are separate. This release adds no schema migration. Existing saved events and user accounts are preserved.

GitHub remains the source of truth. Deploy only a tested commit, verify the live reader in a real browser, and record actual hardware/field acceptance separately. Rollback changes code; it does not require deleting vehicle history.
