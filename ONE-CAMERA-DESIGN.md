# ARS: one camera for an entrance, laptop POC first

This replaces the earlier three-camera proposal. Hardware is not purchased or delivered. Do the laptop POC before ordering equipment. One camera can cover the entrance and its visible sector; it cannot establish security coverage of an entire construction site.

## Immediate POC: existing laptop only

Laptop webcam → manually selected plate region → Tesseract OCR in the browser → operator review and direction → `/api/poc/events` → durable SQLite/D1 → dashboard, unknown alerts and CSV.

The same webcam supplies live local security preview and an optional video-only clip of up to 30 seconds, downloaded locally. No extra camera, cloud OCR account, camera gateway, solar kit or cellular subscription is required for this test. This is guided general OCR, not unattended plate detection/tracking. Start with a printed synthetic plate, then stationary real plates in daylight. Never interpret three successful synthetic crops as real-world LPR accuracy.

Record exact-match results and corrections for a representative set of plates, distances, viewing angles, glare and shadows. Keep a failure list and a manual ground truth. A plate detector and a dedicated ALPR engine will be needed if unattended reading from arbitrary wide scenes becomes the requirement.

## Proposed physical pilot: one fixed camera model

**AXIS P1487-LE + AXIS License Plate Verifier software/license**, mounted at a controlled entry/exit capture zone, with supported local memory-card recording. This is a proposed pilot, not an instruction to buy before a vendor demonstration.

Axis lists this model as supporting License Plate Verifier, with Object Analytics included, built-in IR, outdoor ratings and a local memory card slot. The manufacturer lists 6.4 W average and 13 W maximum camera power. Sources checked November 15, 2026: [camera product page](https://www.axis.com/products/axis-p1487-le), [License Plate Verifier supported products](https://www.axis.com/products/axis-license-plate-verifier/support).

Use one fixed view: plate characters must be large enough at the capture line while the same image provides the desired gate/security context. A wider field trades away plate pixels. Night-time plate exposure may darken surrounding security detail. Do not pan away from the capture zone. Ask the vendor to demonstrate simultaneous LPR, required security analytics, recording and streams on the exact firmware/license combination: Axis warns that concurrent applications and streams can affect performance ([manual](https://help.axis.com/en-us/axis-p1487-le)). Licensing is separate unless the seller's exact bundle explicitly includes it.

## How physical events will reach ARS — still to implement

One Axis camera does plate recognition on the camera through License Plate Verifier. Axis documents JSON event delivery over HTTP POST or TCP, including New, Update and Lost detections, conditional pushes, optional images and an event buffer. New is not automatically a completed vehicle passage; Update can correct a plate or add direction, and Lost contains final tracking context. See [official integration instructions](https://help.axis.com/en-us/axis-license-plate-verifier#push-event-information-to-third-party-software).

Camera → private LAN HTTP event receiver / trusted gateway → verified vendor adapter, final-event policy and durable outbox → authenticated ARS normalized ingest → dashboard. The receiver/gateway is software on an existing site PC/router if supported, or a small always-on gateway; one camera does not eliminate networking equipment. No public inbound camera port is required. Keep both hosted credentials on the gateway. The camera's vendor JSON is not the ARS mock JSON: capture a real Test/physical payload, confirm schema/version, stable IDs, timestamp, direction, retries and corrections before implementing or claiming compatibility.

Security video → camera local recording first; a later authenticated RTSP-to-WebRTC/HLS bridge or supported VMS provides remote/browser playback. No physical security video is connected to the website today. Keep continuous high-bitrate video off cellular uplink; transmit event text/thumbnails and fetch clips when needed.

## Power and internet for the later Heatherwilde pilot

First preference when site power exists: protected mains supply → UPS → PoE supply and cellular router/gateway → camera. Have the installer confirm the exact supported PoE supply, cable length, grounding, surge protection, mounting and enclosure heat performance. The laptop POC needs none of these purchases.

If mains is absent, size a solar/battery system from measured camera + router + gateway + conversion loads, night IR demand, winter solar/shading and required outage autonomy. The 6.4 W camera average alone is not a full-system design load. Do not reuse the previous three-camera solar sizing or order a solar kit from that calculation.

At the actual mounting point, test at least two cellular networks for uplink, latency, stability and outages, including evening load. Street name alone cannot verify site reception. Select the better result; use a router with an external antenna and outbound secure connection. Local event buffering and recording should continue during loss of internet, then replay without duplicate events. Data plan and provider remain unselected until measurement.

## Acceptance before purchase/rollout

1. Laptop: recognize/review/save/export test plates, create an unknown alert, retry without duplication, and download a local security clip on the user's browser.
2. Vendor loan/demo: same physical camera must produce readable day/night plates and useful agreed security context in the proposed geometry. Measure misses, wrong reads and duplicates against manually logged passages; agree targets before scoring.
3. Field: prove payload replay, corrected/final event handling, offline recovery, power autonomy, access controls and retention. Do not claim whole-site security coverage from one entrance view.
