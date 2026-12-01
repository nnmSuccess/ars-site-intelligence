# ARS demo checklist — v0.5.3

Prepared November 30, 2026. Demo scope: assisted license-plate capture, operator review, durable Save and searchable event history.

## Open before the presentation

- Full demo: https://ars-site-intelligence.nvnmysore.workers.dev/dashboard?view=camera
- Public camera-only reader: https://ars-site-intelligence.nvnmysore.workers.dev/camera
- Source release: https://github.com/nnmSuccess/ars-site-intelligence/tree/v0.5.3

Use a full Chrome window. Sign in to the full demo as an operator or administrator before presenting. Public visitors can preview/read/correct; database Save and history require sign-in.

Select Microsoft LifeCam Cinema and check its name and live video. On this workstation the accepted preview is 1280 × 720. Reserve that camera for ARS; if a meeting app is using it, turn off the meeting's camera video while demonstrating plate capture. ARS does not request microphone access.

## Primary demonstration

1. Open Camera Lab. Start the camera and frame a printed plate so every character is inside the guide and sharply focused.
2. Choose **Read detected plate**. It scans fresh frames for a bounded period and pauses for review while the preview continues.
3. Compare **OCR text before correction**, the plate crop and the **Reviewed license plate** field. Correct any missing or wrong character. For an uncertain result, inspect the crop and reframe if it does not contain readable characters.
4. Choose Entry or Exit, check **I checked the plate against the captured image**, then click **Save reviewed test event**. Wait for **Saved …** on the page.
5. Open **View event history**, search the saved plate and reload. Show the persistent record, original recognition, correction audit and webcam source label.
6. Click **Export CSV** with that filter still applied.

Backgrounding the page stops camera access and preserves an existing captured plate crop for review and Save. Returning to the page does not automatically restart the camera. A full reload starts a fresh capture session; save the event before reloading.

## Tested backup

Open **Optional sample / photo tests** and choose **Load synthetic ARS204 sample**. Read it, review/correct if demonstrating that action, check the review box and Save. Describe it as a synthetic example. The app labels sample and selected-photo sources separately from real webcam events.

Use this backup if the physical camera is occupied or room lighting makes the plate unreadable. The full Save/history/CSV workflow is the same. Generated sample records are QA/examples rather than site traffic.

## How to describe the MVP

“ARS captures a detected plate, suggests its text, asks an operator to verify it, and stores an auditable vehicle event. The dashboard provides history, unknown-vehicle review, filters and CSV export.”

Actual webcam recognition can miss characters. Operator correction is part of this MVP. The intended region is United States/Texas. Moving entrance traffic, specific vehicle speeds and night conditions require field acceptance using the intended camera. Cameras & API describes that separate site-camera integration.

## Release and recovery

Use the tested `v0.5.3` release and the `demo-2026-11-30` freeze tag. GitHub is the source of truth; the maintained URL is the Cloudflare Worker above. Release checks are recorded in VERIFICATION.md. Source remains in `G:\AI\Site Intelligence\workspace`.

Previous `v0.5.2`, `v0.5.1`, `v0.5.0` and `v0.4.0` tags and full-history bundles are preserved. `docs/ROLLBACK.md` describes code recovery without resetting D1. Keep the rehearsed signed-in window ready for the presentation.
