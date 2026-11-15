# Version 0.3.0: tilted handwritten plate OCR

## Reproduced problem

The user supplied a screenshot showing `Uncertain: ARSS6`, with a clearly visible hand-drawn **ARS-5678** and a smaller TEXAS header. The previous code sent this entire selected region to a single-line English OCR configuration. It had no deskew or geometric text-row selection. On a paper-only, grayscale crop of the supplied screenshot, that path returned `ARSS` at engine score 0.

## Implementation

`public/plate-image.mjs` converts canvas RGBA pixels to bounded grayscale, extracts connected dark components, groups similarly sized components along a fitted baseline, selects the dominant text row by geometry and straightens its tilt. The screenshot's row is detected at approximately 11.2 degrees. No expected plate string, database register or sample image is involved in region selection.

`public/plate-ocr.mjs` runs up to seven bounded passes over grayscale, thresholded, nearby-angle and enlarged versions, using the existing local Tesseract engine. It compares actual OCR strings across passes, applies a soft completeness check against component count and requires support/score separation before showing a confident result. It never substitutes S/5, O/0 or I/1 to force a plate. OCR scores and repeated passes are heuristics, not calibrated accuracy or independent statistical samples.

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
