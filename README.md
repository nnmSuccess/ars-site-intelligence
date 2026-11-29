# ARS Site Intelligence — Webcam MVP v0.4

**Recovery note:** This is a reconstructed webcam capture workflow, not the original private v0.3.0 source. Built on top of the public v0.1 dashboard.

## What works
- Browser laptop camera permission and live video preview (requires HTTPS or localhost).
- Capture camera frame and request OCR using Tesseract.js 5.1.1, downloaded over HTTPS from jsDelivr when recognition is first invoked.
- Suggested plate is editable; **a human must review and explicitly save**.
- Saved reviewed plate events appear in the dashboard, vehicle logs, alerts, search and CSV export.
- Captured plate text survives browser reload via per-device localStorage. Captured **images are not saved or uploaded**.
- Existing seeded sample records remain labeled `simulated` in exported CSV; captured events use `webcam-reviewed`.

## Key limitations
- Real camera OCR accuracy **has not been validated** across daylight, nighttime, angles or plates. Test with real samples before use.
- The first OCR attempt needs internet access to load the recognition runtime and English model. If loading fails, the human can type the plate from the captured frame.
- This is **not** a physical-site security camera integration or a continuously recording service.
- No remote database, API, user login, role-based access or Cloudflare D1. Browser-local storage isn't multiuser or durable in a production sense.
- Don't store real sensitive details in a shared demo browser; get consent where required. No source image storage.

## Run
`python3 -m http.server 8080` then open `http://localhost:8080`. To test remotely, serve over HTTPS. Click **Camera capture** → **Start camera** → **Capture & recognize plate** → review/correct → **Save event**.

## Tests
`node --test tests/*.test.mjs` tests app state, simulated events, filtering and exports. Browser permission and real hardware OCR must be tested manually on a camera-equipped device.

## Deployment
The existing Cloudflare Workers GitHub integration must be configured to publish the root `index.html`, `app.js`, and `styles.css` as **static assets**. A GitHub commit alone does not prove these files are served. If the Worker serves no static assets, set the build configuration to publish the repo root or create a separate Cloudflare Pages Git integration. Verify the actual public URL before sharing.

## Security / production work
Implement hosted storage, authenticated backend, RBAC, camera health, log retention and vendor event integration before using real sites. Never embed API credentials in public JavaScript.

## Cloudflare Workers static assets
`wrangler.jsonc` declares static assets in `./public`. The deployment command is `npx wrangler deploy`. Connect the existing Worker build to `main`, enter that deployment command, and verify the actual deployed version in Cloudflare. A GitHub commit alone does not guarantee deployment.
