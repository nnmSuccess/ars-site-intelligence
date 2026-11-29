# Verification record — v0.4.0

Date: November 29, 2026 (America/Chicago).

## Source recovery

Recovered the original private Site source at `62cb2f84123a6661db7df488da61590a0b02d8b0` from the November 15 project `appgprj_6afa05e4ad3081918d35e4471a08d834`. Its complete five-commit history is merged with the public GitHub history. Original saved source SHAs: `c862c81f6d1e4d55a5a7125b123af0eb24acca44`, `a0a14bb99628b240dfb417935ef75db6219ebb3c`, `25bfd51f8a5299e8092049923d346a7282aae9c4`, and recovered HEAD above. The intermediate Git commit `e1df14a` is also retained in ancestry.

## Automated checks

- 53/53 Node tests passed. Real Tesseract reads multiple generated and handwritten fixtures; blank and ambiguous observations abstain. API tests cover additive schema upgrade, SQLite restart persistence, concurrent duplicate deliveries, conflicting retries, search/date/source filters, CSV escaping, saved acknowledgements, authentication, session expiry/logout, spoofed-header rejection, role changes and disabled users, last-admin protection, and password-change session revocation.
- Original browser baseline: 19 passed, 2 explicitly skipped. The replacement primary model additionally reads the private failing camera crop correctly in Chromium, Firefox and WebKit; the final expanded suite passed 22 tests with 2 explicitly skipped Chromium-only fake-video cases on the other engines. Chromium, Firefox and WebKit exercise real self-hosted OCR, multiple uploaded plates, correction, required review, Save, duplicate replay, reload, search, alerts, CSV, logout, viewer denial, OCR-download failure/manual recovery, and failed-Save retry. Chromium additionally runs continuous file-backed fake video through capture/OCR/Save. That Chromium-specific fixture is skipped on Firefox/WebKit. Windows WebKit's actual media API is not validated; its photo/OCR workflow is tested.
- Cloudflare deployment build passed. Worker code uses the assets binding rather than embedding OCR binaries.

## Live checks

The original restoration was deployed to the existing Cloudflare URL with D1. Independent Chrome testing verified sign-in, real sample OCR, human correction, Save, and persistence after reload. Live testing found and fixed the /camera canonical-redirect issue. The replacement primary model was published successfully. Live Chrome subsequently read the real temporary plate correctly and saved it as a webcam event. A remote D1 query independently confirmed identical recognized and saved plate values with no character edit.

## Actual laptop webcam acceptance

Actual Chrome camera permission and continuous 1280×720 video from a Microsoft LifeCam Cinema were verified. The recovered Tesseract reader misread the printed temporary plate, so it was not accepted. A new self-hosted PaddleOCR primary engine reads that same frozen crop correctly on all three browser engines. Fresh actual-camera acceptance passed with the replacement engine: the user confirmed the exact reading in the real Chrome page and saved it after review. A direct remote D1 query confirmed source_kind=webcam-poc, recognized_plate equal to plate, and plate_edited=0. The identifying plate text and private image are omitted from this public record. Synthetic fixtures and simulated video do not satisfy this requirement. No field-camera or outdoor/night accuracy claim is made.

## Final live record checks

A separate fresh Chrome session signed in, reloaded, found the real webcam event through search, exported its source-labeled CSV, and replayed the exact observation. The server returned duplicate=true without creating another event. Original OCR equaled the saved plate, with no character edit. Bootstrap secrets were removed after account creation.
