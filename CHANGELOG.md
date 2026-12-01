# Release history

## 0.5.3 — November 30, 2026

- Fixed an acceptance-rehearsal failure where hiding the camera page stopped its stream and discarded the unsaved plate crop. The stream still stops, while the existing plate crop and correction remain available for review and Save. Camera access does not restart automatically.
- Added a browser regression covering capture, background stop, crop/correction retention, explicit review, Save and reload persistence.
- Prepared the assisted camera/review/Save demo checklist. Recognition remains subject to human review; real entrance speed/day/night acceptance is separate.

## 0.5.2 — November 30, 2026

- Removed internal trailing padding from the readable OCR field and new saved OCR text. Model tokens remain explicitly labeled in expandable diagnostics; interior unknown slots appear as question marks and cannot become confirmed candidates.
- Included confidence in the first padding/end slot when deciding whether a plate is complete. A weak end prediction can no longer confirm a high-confidence prefix across live frames. No suffix or expected plate value is inserted.
- The newly reported missing final character has not been reproduced from a captured image. The older private camera crop still reads correctly. Display/confidence repairs do not establish that the new physical-camera failure is fixed; the exact failing crop is needed for that regression.

## 0.5.1 — November 29, 2026

- Corrected camera selection: show the actual opened device, remember explicit choices on this browser, and restore that choice on later visits. The reported blank preview was resolved when the user selected Microsoft LifeCam Cinema instead of the default HD Webcam.
- Wait for advancing video frames before showing Live. Allow cancellation while permission is pending, dispose of late streams, and provide specific device/startup errors.
- Kept camera startup at the previously working resolution preferences without adding a frame-rate request. Recognition and plate-only capture remain unchanged.
- Confirmed the target plate region is United States/Texas and updated operator guidance. Real road-speed/day/night acceptance remains separate.

## 0.5.0 — November 29, 2026

- Replaced general scene OCR in the camera workflow with plate detection followed by specialized plate recognition.
- Added sharpness/contrast/size checks, plate tracking, fresh-frame agreement and expired-reading protection for motion.
- Retained only detected plate crops; disabled full-scene stills/clips. No plate means no character OCR or new capture.
- Preserved human review, correction, authenticated Save, duplicate protection, dashboard, alerts, filters and CSV.
- Fixed photo readiness and stop-during-model-load races. Added real plate/person fixtures and controlled moving-video regressions across the supported test engines.
- Moved active development and Git history to G:, with an SSD dependency cache for NAS compatibility. Preserved the former source, a complete Git bundle, the old release tag and a named rollback tag.
- Added the camera/dashboard user guide, PDF, deployment guidance and rollback instructions.

No database schema change. This is a guided camera evaluation release; real entrance speed, weather, plate styles and day/night performance require field acceptance. Microsoft/Google SSO and automatic email recovery remain unconfigured.

## 0.4.0 — November 29, 2026

Restored the original camera-enabled application and merged the recovered November 15 source history. Added durable reviewed events, authentication/roles and self-hosted PaddleOCR. Verified a real laptop webcam reading and Save. Later changes reduced the password minimum to eight characters and opened the camera-only page while keeping database operations protected. Baseline public-camera commit: `d201338`.

## 0.3.0 — recovered November 15 source

Original ARS Site Intelligence camera/dashboard implementation. Recovered source and ancestry are preserved in Git; see VERIFICATION.md.
