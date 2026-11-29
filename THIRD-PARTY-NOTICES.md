# Browser OCR components

ARS application source can be distributed with these vendored components, retaining their licenses and notices. No new license is assigned here to the ARS-specific source.

| Component | Included version | License / notice |
| --- | --- | --- |
| PaddleOCR.js and PP-OCRv5 mobile detection/recognition models | SDK 0.4.2 | Apache-2.0; licenses/PADDLEOCR-LICENSE |
| ONNX Runtime Web | 1.31.1 | MIT; licenses/ONNXRUNTIME-LICENSE |
| OpenCV.js | 4.10.0 | Apache-2.0; licenses/OPENCV-LICENSE |
| Clipper / clipper-lib | 6.4.2 | Copyright Angus Johnson 2010–2017; Boost Software License 1.0, licenses/BOOST-LICENSE |
| js-yaml | Lockfile version | MIT; licenses/dependencies/js-yaml-LICENSE |
| Tesseract.js | 6.0.1 | Apache-2.0; licenses/TESSERACT-JS-LICENSE |
| Tesseract.js-core | 6.1.2 (lockfile) | Apache-2.0; licenses/TESSERACT-CORE-LICENSE |
| English trained data | @tesseract.js-data/eng 1.0.0, 4.0.0_best_int | Apache-2.0; licenses/TESSDATA-LICENSE |
| Leptonica, compiled into core | Embedded upstream dependency | BSD-style; licenses/LEPTONICA-LICENSE |

Bundled JS dependency notices accompany `public/vendor/*.LICENSE.txt`. Dependency sources and versions are recorded in `pnpm-lock.yaml`; `licenses/ocr-assets.json` records exact asset sizes and SHA-256 hashes. Dev/test dependency packages carry their own notices in an installed node_modules tree. The package is not required to run the checked-in browser assets.

Upstream sources: https://github.com/naptha/tesseract.js/tree/v6.0.1, https://github.com/naptha/tesseract.js-core, https://github.com/naptha/tessdata, https://github.com/DanBloomberg/leptonica.
