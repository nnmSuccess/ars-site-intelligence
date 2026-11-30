# ARS Site Intelligence User Guide

Version 0.5.1 · November 29 2026

This guide explains how to test plate recognition and use the dashboard. The camera reader is open without a password. Saving records and using the dashboard require an account issued by the administrator. Camera observations are test records until the actual site installation has passed field acceptance.

## Start with the camera

Open https://ars-site-intelligence.nvnmysore.workers.dev/camera in a full browser. Click **Start laptop camera** and allow camera access. The microphone is not used. Check the device name under Capture. If the preview is blank, select the intended camera from the dropdown. This browser remembers your explicit selection for later visits. The app waits for advancing video frames before displaying Live; a pending permission request can be cancelled. Place the plate inside the guide, then choose **Read live**.

The blue detection box shows a plate the model has found. A confirmed reading requires three matching observations from fresh camera frames. The reader chooses a sharp plate crop and displays its characters in **What the camera read**. Pause scanning to compare the text with that crop and correct any errors.

**Read detected plate** scans for a short period and then pauses. **Read live** continues scanning until you pause or stop it. The reader does not automatically save events. If more than one substantial plate is visible, pause and draw a smaller capture zone around one lane.

To save, follow **Sign in for saved events**. After signing in as an operator or administrator, capture a plate, correct its text, choose Entry or Exit, check the review box and click Save. The selected direction is your input; the software does not determine direction from the video. A saved confirmation means the event reached persistent storage.

### Reading the status

| Status | Meaning and next action |
| --- | --- |
| Waiting for a license plate | No suitable plate is detected. No new still is captured. Bring the plate into the zone. |
| Plate too small | The available plate image is too small. Move closer, adjust the camera lens or narrow the capture zone. |
| Plate blurred or out of focus | Character detail is inadequate. Improve focus, lighting or exposure; try again. |
| Checking successive frames | The model is comparing fresh observations before accepting a reading. |
| Characters uncertain | A plate was found but its text is not sufficiently supported. Pause and review or reframe. |
| Plate confirmed across frames | Matching observations support the displayed text. Human review is still required. |
| Multiple plates | Narrow the zone so the reader can follow one vehicle. |
| Detection unavailable | A model/runtime could not load. Check the connection and retry. The app does not fall back to scanning arbitrary text. |

## What each dashboard tab means

Open https://ars-site-intelligence.nvnmysore.workers.dev/dashboard and sign in to see the navigation tabs. These tabs are not part of the public camera-only page.

| Tab | What it shows | When to use it |
| --- | --- | --- |
| Overview | Summary counts and activity charts for the selected filters and period. Entries, exits and unknown events are separate measures. | Get a quick picture of the recorded activity. Check the date range and source labels before interpreting totals. |
| Event history | Individual saved vehicle events, including plate, time, movement, classification and source. Search, filters, details and CSV apply to these records. | Find a plate, check what was saved, compare recognized text with a correction, or export matching records. |
| Unknown alerts | Events whose plate was unreadable or was not registered when the event was recorded. Authorized staff can acknowledge/review them. | Investigate an event that needs attention. An unknown alert is a review prompt, not proof of a security incident. |
| Vehicle register | The plates and vehicle/organization names that administrators have registered, with Staff, Contractor or Delivery categories. | Register approved vehicles. Registration affects future classifications; it does not rewrite historical events. |
| Camera lab | The laptop preview, plate detector, recognition, crop review and authenticated Save workflow. Samples/photos are labeled separately. | Test the camera and inspect each character before saving. The public reader provides camera testing without dashboard access. |
| Cameras and API | Integration status and information about the external-camera event interface. The physical site-camera adapter remains unverified until connected and tested. | Check whether a real site-camera feed has been configured. A working laptop preview does not mean a site camera is connected. |

## Understand the saved records

**Known versus unknown.** A known event matched a registered plate at the time it was saved. Unknown can mean an unregistered vehicle or an unreadable plate. Acknowledging an alert records that someone reviewed it; it does not change the original recognition or classification.

**Source labels.** Webcam test events come from the laptop camera. Photo test events come from a selected image. Synthetic samples and demo/simulated events are examples, not actual site traffic. External camera events are a separate source. Filter by source when checking operational activity so test records do not distort the result.

**Filters and CSV.** Search finds matching plate/name records. Date range, direction, vehicle/category and source filters can be combined. Export CSV downloads the matching set for the current filters. It includes source and correction information. Verify the period and source before sharing a report.

**Recognition and correction.** Original recognized text and the reviewed saved plate are retained as separate audit fields. A corrected event is therefore distinguishable from an unchanged recognition. Displayed model scores are not a measured probability that a plate is correct. Duplicate retries of the same observation do not create another event; new captures are new observations.

### Who can do what

| Role | Permissions |
| --- | --- |
| Public camera visitor | Preview, detect, read and correct on this device. No database Save, history, CSV or administration. |
| Viewer | Read dashboard/history/alerts and export CSV. |
| Operator | Viewer permissions plus reviewed capture Save, simulation and alert acknowledgement. |
| Administrator | Operator permissions plus vehicle registration, demo-data seeding and Manage users. |

Manage users and Change password are account controls rather than dashboard tabs. Passwords currently require at least eight characters. Microsoft/Google sign-in and automated email recovery are not active in this release. Contact the application administrator if the local ARS password is lost.

## Moving vehicles and practical limits

The intended deployment is United States/Texas. Texas-style generated plate tests supplement the real plate regressions; actual Texas vehicles at the intended site still require acceptance testing.

The reader now detects plates first, rejects poor crops, follows nearby plate positions and compares successive frames. This improves the software path for motion. It cannot reconstruct characters that a camera failed to capture sharply.

For a real entrance, use a view where plates are large, in focus and visible for several sharp frames. Bright lighting and a short exposure help freeze movement. Camera placement, viewing angle, lens choice and night illumination matter. A laptop webcam is useful for development; its successful test does not establish performance at a particular road speed.

Controlled moving-video tests are separate from field acceptance. Before relying on the system, test the intended camera, lane, typical vehicle speeds, plate styles and day/night conditions. Record misses and incorrect readings as well as successes. The current recognizer uses Latin letters/digits and supports up to ten character slots; longer or non-Latin plates require additional validation and model work.

### Privacy and capture behavior

The live preview can show people in the camera's field of view. The detector samples the selected zone in memory. If no plate is detected, the app does not perform character OCR or retain a new still. The frozen review image contains the detected plate crop, rather than the full scene. Full-scene snapshots and video-clip recording are disabled in plate-only mode. No face recognition is performed.

Camera images are processed on the device using self-hosted models. They are not sent to an outside recognition provider. The database stores reviewed text and event metadata, not camera images. Downloading a crop saves that plate image locally on the user's device. Detection can still make mistakes; these controls reduce unrelated captures rather than guarantee perfect object classification.

## Versions and safe rollback

The active development checkout is `G:\AI\Site Intelligence\workspace`. The original C: checkout remains as a rollback copy. The G: backup bundle and the GitHub tag `rollback/pre-plate-detection-d201338` preserve the working version before the new detection pipeline. The existing Word notes file on G: was not overwritten.

A technician can restore the older application code without deleting vehicle history. See `docs/ROLLBACK.md` for the exact code/deployment identifiers and verification steps. Keep backups separate from editable development work.

## Useful links

- Public camera: https://ars-site-intelligence.nvnmysore.workers.dev/camera
- Dashboard: https://ars-site-intelligence.nvnmysore.workers.dev/dashboard
- Source and release history: https://github.com/nnmSuccess/ars-site-intelligence
- Camera capture guidance: https://whitepapers.axis.com/en-us/license-plate-capture
