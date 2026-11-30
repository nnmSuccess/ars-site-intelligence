# v0.5.0: plate detection and successive-frame recognition

The current camera path uses YOLOv9-t512 to detect license plates and CCT-Sv2 to recognize only those crops. Both official upstream model/code licenses are MIT; weights are self-hosted and covered by the asset hash manifest. The page sends no images to an outside recognition provider.

General document OCR was too willing to read unrelated lettering and did not provide plate tracking. The new worker rejects absent, too-small, blurred, low-contrast and ambiguous multi-plate scenes before recognition. It returns only a detected plate crop, never a full-scene still. The live reader requires three matching, fresh-frame observations associated with a nearby plate position. It expires lost tracks, clears stale text and never saves automatically. No expected plate string or character replacement table participates in inference.

Recognition is not guaranteed: the recognizer has ten Latin letter/digit slots, and its published region list does not include India. Country-specific field validation is required. A quality threshold or repeated agreement can still accept a consistent wrong reading; human correction and explicit Save remain required. Camera blur cannot be repaired by swapping the OCR model.

Regression tests use independent, real public plate images, a private failing crop supplied only through environment variables, blank/person-only scenes, controlled moving video, source changes, interrupted model loading and authenticated correction/Save. Test and acceptance results are recorded in VERIFICATION.md. The earlier full-frame capture/fallback descriptions below are historical and do not describe v0.5.0.

## Historical v0.4.0 implementation

# v0.4.0 primary model replacement

A real printed temporary plate exposed a recognition failure in the recovered Tesseract-only reader. The replacement uses the official PaddleOCR.js 0.4.2 SDK with PP-OCRv5 mobile detector/recognizer and ONNX Runtime Web 1.31.1, all self-hosted. Two image views, geometric line joining, and a secondary Tesseract completeness check handle the tested font variations. No known plate string or character replacement table participates in inference.

The private failing camera crop is kept only in ignored local test artifacts. `e2e/private-regression.spec.mjs` accepts a local crop and independently supplied expected text through environment variables. It verifies the real browser model and asserts no external requests. The plate image and identifying text are not committed. Fresh actual-camera testing remains separate from this fixed-frame regression.

## Recovered v0.3.0 preprocessing history

# Version 0.3.0: tilted handwritten plate OCR

## Reproduced problem

The user supplied a screenshot showing `Uncertain: ARSS6`, with a clearly visible hand-drawn **ARS-5678** and a smaller TEXAS header. The previous code sent this entire selected region to a single-line English OCR configuration. It had no deskew or geometric text-row selection. On a paper-only, grayscale crop of the supplied screenshot, that path returned `ARSS` at engine score 0.

## Implementation

`public/plate-image.mjs` converts canvas RGBA pixels to bounded grayscale, extracts connected dark components, groups similarly sized components along a fitted baseline, selects the dominant text row by geometry and straightens its tilt. The screenshot's row is detected at approximately 11.2 degrees. No expected plate string, database register or sample image is involved in region selection.

`public/plate-ocr.mjs` runs up to nine bounded passes over grayscale, thresholded, nearby-angle and enlarged versions, using the existing local Tesseract engine. It compares actual OCR strings across passes, applies a soft completeness check against component count and requires support/score separation before showing a confident result. It never substitutes S/5, O/0 or I/1 to force a plate. OCR scores and repeated passes are heuristics, not calibrated accuracy or independent statistical samples.

The UI shows the original captured frame, original selected crop and, under How this frame was read, the corrected input and each raw OCR attempt. Weak/incomplete/conflicting results show a review message instead of a claimed reading. A reviewed plate may still be entered/corrected and saved; automatic saving remains disabled. Saved raw text/score describe the selected OCR pass. The full diagnostic pass list and images remain browser-local.

## Regression results

| Input | Result | Treatment |
| --- | --- | --- |
| Supplied paper-only screenshot | ARS-5678, best engine score 87/100; six of seven passes agree | Supported suggestion; human review still required |
| Same screenshot with lower contrast | ARS-5678 | Supported suggestion |
| Generated tilted XYZ9123 scene with header/footer | XYZ9123 | Supported suggestion |
| Generated QZ7491 scene with header/footer | QZ7491 | Supported suggestion |
| Difficult generated tilted CON482 scene | CON482 / CONA482 disagree | Abstain; require review |
| Blank image | No readable plate | No suggestion |

Tests exercise the exact runtime preprocessing/orchestrator with the actual OCR engine, plus UI source/abstention logic under controlled media/DOM boundaries. The paper-only regression crop is documented in test/fixtures/README.md. The original full screenshot is not shipped in the app. These tests do not exercise a physical webcam or establish night-time, moving-vehicle, handwriting-generalization or site-camera accuracy.

## Run and deploy

Run locally with Node 24.2+: `node server.mjs`, then open `/camera`. Install locked development dependencies with `pnpm install --frozen-lockfile`; validate with `node scripts/build.mjs` and `node --test test/*.test.mjs`. All new modules are served from the same origin. No schema migration, hosted secret, paid OCR provider or external image upload is required. Existing Sites deployment retains its private audience and D1 data. Refresh an open camera tab after publication.
