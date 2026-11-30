# License plate model provenance

The current plate detector is the official YOLOv9-t512 end-to-end license-plate model distributed by `ankandrew/open-image-models`. The plate recognizer is the official CCT-Sv2 global model distributed by `ankandrew/fast-plate-ocr`. The upstream project license files are preserved in PLATE-DETECTOR-LICENSE and PLATE-OCR-LICENSE. Model filenames, source release URLs, byte sizes and SHA-256 hashes are recorded in alpr-assets.json. The recognizer maintainer explicitly confirms code and weights are MIT in https://github.com/ankandrew/fast-plate-ocr/issues/98.

ONNX Runtime Web is the existing pinned 1.31.1 runtime, under MIT, with runtime license/notices already preserved alongside the Paddle vendor assets. No third-party model service receives camera pixels. Public regression image provenance is recorded separately in test/fixtures/alpr/sources.json; user-supplied private camera images are not distributed.

Upstream sources:
- https://github.com/ankandrew/open-image-models
- https://github.com/ankandrew/fast-plate-ocr
- https://github.com/ankandrew/fast-alpr
