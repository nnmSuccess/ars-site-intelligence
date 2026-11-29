# OCR regression images

`handwritten-tilted.pgm` is the paper-only pixel region (915 × 309) cropped from the user's supplied failing screenshot, converted to grayscale for deterministic tests. It contains a hand-drawn TEXAS header and ARS-5678. No dashboard, capture timestamp, face or unrelated desktop pixels are included. The original screenshot remains outside this repository. `handwritten-lowcontrast.pgm` changes only the grayscale contrast of that crop.

The other `*-scene.pgm` files are generated printed plates with a smaller header/footer, border and different tilt. They test that preprocessing selects a text row from pixels and reads different plate strings; they are not runtime sample assets. The difficult CON482 scene currently requires review because OCR passes disagree. It is retained to test abstention rather than claimed as a successful automatic reading.

The runtime code contains no mapping from these images to expected strings. Tests use the same pixel preprocessing and recognition orchestrator as the browser. Node consumes the grayscale PGM bytes; browser canvas pixels are converted to the same bytes before the self-hosted OCR worker. Unit media tests mock the DOM/media boundary and do not constitute a physical webcam test.
