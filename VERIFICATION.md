# Verification record — v0.5.3 demo candidate

Date: November 30, 2026 (America/Chicago).

## Rehearsal finding and repair

The signed-in production rehearsal displayed actual Microsoft LifeCam Cinema video at 1280 × 720 and a complete eight-character model reading matching the user's known printed plate. The reported trailing-character failure is intermittent rather than resolved as a general accuracy result. Human review remains required.

The rehearsal exposed a separate lifecycle defect: hiding the page stopped the camera and cleared the unsaved captured crop. The patch stops the stream while retaining an existing detected plate crop, correction and Save state. Returning does not restart camera access. Page close/reload cleanup and explicit navigation behavior remain as before. This is the only application behavior change in v0.5.3; detector, recognizer, database schema and authentication policy are unchanged.

## Fresh checks

- 64 Node checks passed; Worker build and Cloudflare dry-run passed.
- The complete v0.5.2 baseline browser run passed 45 cases with 12 explicit video skips. After the lifecycle repair, the full v0.5.3 candidate run passed 46 cases with 14 explicit Chromium-only video skips on Firefox/WebKit. The new real-browser case checks capture, camera-track shutdown on backgrounding, crop/correction retention, explicit review/Save and reload persistence. Native Windows WebKit webcam acceptance remains separate.
- Production v0.5.2 source matched GitHub main before this repair. Independent production Chrome checks passed sample and real-photo OCR, correction, person-only rejection and unauthenticated access restrictions.
- The user signed into a dedicated production Chrome rehearsal. The agent then verified real sample OCR, a clearly labeled sample correction/Save, exact duplicate replay, reload, filtered history and source-labeled CSV. A separate read-only D1 query confirmed the original recognition and correction audit on that sample record. No passwords or session tokens were read or printed.
- Pre-demo procedure is recorded in docs/DEMO-CHECKLIST.md. Publication gates are a green GitHub/Cloudflare build, independent live Chrome checks, matching deployed code, and a final signed-in rehearsal. The demo freeze tag identifies the source selected after those checks.

## Acceptance scope

The demo is assisted plate capture with human correction and persistent event history. A fresh complete real-camera reading is evidence for that observed frame, not a measured Texas traffic accuracy rate. Moving-road/day/night performance remains outside this acceptance. Existing version tags, full-history backups, user accounts and events are preserved.

## Historical v0.5.2 verification

# Verification record — v0.5.2

Date: November 30, 2026 (America/Chicago).

## Readable OCR text and ending confidence

The user reported that a fresh real-camera reading omitted the final character and showed trailing underscores in Raw OCR output. The user confirmed this was the raw field. The underscores are the recognizer's padding/end markers; they are not literal license-plate characters. The existing saved private camera image still reads all characters correctly, so it does not reproduce the newly reported frame. The newly failed crop has been requested via the app's local download control. Recognition of that new case remains unresolved until those pixels can be tested.

The decoder now separates human-readable, uncorrected text from internal model tokens. Trailing padding is omitted from the readable field and new saved OCR text. Interior blanks appear as question marks and remain invalid confirmation candidates. Internal tokens are retained under clearly labeled expandable diagnostics. Existing database records are preserved.

The prior acceptance score ignored confidence in the first padding/end slot. The score now includes that slot; a weak end prediction prevents confirmation of a confident prefix. Live UI also clears an earlier confirmed prefix and its cached best image when the current ending becomes uncertain. Pausing retains the current uncertain crop for human review. No expected plate, suffix insertion, state-length rule or character-substitution table is used. Detector bounds and capture privacy remain unchanged.

## Observed validation

- 64 Node checks passed, including weak-ending rejection, suppression of confirmation across repeated weak-ending frames, decoded padding display and interior unknown slots. Published worker hashes were regenerated and verified.
- Full Chromium/Firefox/WebKit run: 44 passed, 10 explicit Chromium-only video skips. The real-model workflow now explicitly checks readable text without padding and separately labeled internal tokens. Existing private crop, real plate photographs, moving replay, person/blank rejection, camera selection, correction/Save/persistence, duplicate protection, CSV and access-control regressions passed.
- A subsequent focused Chromium run passed four tests after the stale-confirmation guard: real plates/person rejection, moving replay, stop-during-load, and confirmed-prefix to uncertain-ending to paused-review state. This state test first reproduced stale confirmed text before the UI guard was applied. Its synthetic model boundary is separate from real model tests.
- Worker build and Cloudflare deployment dry-run passed. There is no database schema or authentication-policy change.

These results verify the display/confidence repairs. They do not establish that the user's newly missed final character is fixed. The exact failed crop is the remaining reproduction dependency, and outdoor Texas speed/day/night acceptance remains separate.

## Historical v0.5.1 verification

# Verification record — v0.5.1

Date: November 29, 2026 (America/Chicago).

## Camera preview and selection repair

The user reported Live status with a blank preview. Windows reported both an HD Webcam and Microsoft LifeCam Cinema. Selecting the LifeCam restored the preview, which the user confirmed. The application had left the selector on Default camera rather than displaying the device actually opened. It also did not retain an explicit camera choice across visits.

The patch displays the active device name and dimensions, selects the actual device in the dropdown, stores only an explicitly selected device ID in this origin's localStorage, and restores it on later visits. No camera permission is granted automatically. Permission requests can be cancelled; a late stream is stopped. Playback and advancing-frame checks are bounded before Live appears, with device-specific recovery messages. Startup keeps the prior resolution preferences without the added frame-rate request. The detector/recognizer and plate-only capture policy are unchanged.

## Verification

- 62 Node checks passed. The Worker build and Cloudflare dry-run passed.
- Complete Chromium/Firefox/WebKit browser run: 44 passed, 10 explicit Chromium-only video skips. A real canvas media-stream test covers two cameras, visible active identity, switching before frames arrive, rendered pixels, device restoration after reload and the correct requested device. All three engines exercise pending permission cancellation, late stream disposal, stalled playback and missing-frame recovery through injected media boundaries. Windows WebKit's native camera remains separately unverified.
- Existing recognition, private failing crop, real plate photos, moving replay, person/blank rejection, correction/Save/reload, duplicate protection, alerts, filters, CSV, authentication and roles continue to pass.
- The updated five-page guide was rendered and all pages visually inspected. The prior PDF remains preserved; the latest PDF is versioned v0.5.1 and linked from README.

Target region is confirmed as United States/Texas. The existing recognizer configuration includes United States; no plate-format substitutions or expected-character guesses were added. Texas-style generated tests and the private known crop supplement the independent real-plate fixtures. These are not a measured Texas road-speed benchmark.

The user's LifeCam preview confirmation is distinct from complete new-release hardware recognition/Save acceptance. Known-plate OCR feedback and actual entrance day/night/moving-vehicle acceptance remain separate. Source, rollback tags, the verified v0.5.0 bundle and the original checkout are preserved. There is no database schema or authentication-policy change.

## Historical v0.5.0 verification

# Verification record — v0.5.0

Date: November 29, 2026 (America/Chicago).

## Observed automated results

- 62/62 Node tests passed. These cover detector preprocessing and crop bounds, score/class rejection, quality checks, exact character decoding without substitutions, fresh-frame consensus, lost/changed plate tracks, worker crop-only/no-plate policy, model asset hashes, database persistence/deduplication, authentication/roles and scoped worker security headers. Earlier Paddle/Tesseract tests remain as historical regressions.
- The complete browser run passed 34 tests with 8 explicit Chromium-only video skips on Firefox/WebKit. Actual model inference, three upstream real plate photographs, multiple generated plates, the private previously failing crop, person-only/blank scenes, recognition/correction/Save, reload, duplicate replay, search, alerts, filters, CSV, model-download errors, failed-Save retry, password change and viewer restrictions passed. Chromium additionally exercised controlled moving canvas video, changing plates, person scenes before/after the plate, continuous fake video, and camera stop during model initialization.
- Testing found and fixed a photo readiness race visible in WebKit. A loading state now prevents reading the previous/not-yet-decoded photo. A former blank-image assertion was updated to require no capture, rather than permit manual entry without a detected plate.
- The production Worker build and Cloudflare dry-run passed. All assets are below Cloudflare's per-file limit. Cross-origin isolation and the ALPR worker's scoped WASM/blob-worker policy were tested. The application page still disallows JavaScript eval.
- The NAS build launcher works from G:. A complete pre-change Git bundle was verified, and the rollback tag was pushed. The five-page user-guide PDF was rendered and every page visually inspected.

## Boundaries of this result

The moving-video regression uses independent plate-image pixels translated through a canvas video stream. It is not real road footage or a measured vehicle-speed benchmark. Browser inference throughput varies by machine; observed warm Chromium samples on this workstation were approximately 0.2–0.4 seconds per analyzed zone, not a guaranteed frame rate.

The private fixed crop is supplied via ARS_REAL_CROP/ARS_REAL_PLATE, remains ignored and is not distributed. No expected plate value is passed to the reader. The public negative fixture is NASA's public-domain astronaut photograph, with provenance in test/fixtures/alpr/sources.json. A person-only test is not a guarantee of zero detector false positives.

Fresh v0.5.0 actual-camera and entrance field acceptance must be recorded separately. The v0.4.0 LifeCam acceptance below does not establish new-model hardware acceptance or performance on moving outdoor vehicles. The current recognizer has ten Latin letter/digit slots, and its upstream region list does not include India. Test the intended country's plates, lane, speed, angle and day/night conditions before operational reliance.

No database schema migration was introduced. Authenticated review/Save and role access remain required for persistent records; the camera-only page remains public. Microsoft/Google SSO and automated email recovery are not active.

## Release and live verification

Cloudflare preview and production builds both passed for PR #4. The functional release merge is `ecbbfaed3e4b387bfeb638bb2eda1d1d200d1bc4`. `/api/health` reports v0.5.0 at https://ars-site-intelligence.nvnmysore.workers.dev.

Independent real Chrome sessions tested both the branch preview and the production URL. Each read the generated sample and three independent upstream real plate images exactly, displayed CCT-S diagnostics, allowed human correction, rejected the person-only scene with no retained crop/text, and rejected unauthenticated history/CSV/user-list/Save requests. Both sessions reported zero page errors.

A read-only production D1 query confirmed the existing five events and one user remained present. The previously accepted real webcam event still has source_kind=webcam-poc and recognized text equal to saved text with no character edit. No database writes or migration were needed for this release.

The fresh v0.5.0 actual-webcam page was opened in Chrome without a fake stream or automatically granted camera permission. At this recording it awaits the user's permission/known-plate check. Fresh hardware and road-speed acceptance are therefore pending; they are not implied by the successful production photo/model checks.

## Historical v0.4.0 verification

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
