# ARS mock LPR API · v0

## Authentication and contract

`POST /api/ingest/lpr` accepts JSON up to 16 KiB. It requires `Authorization: Bearer <INGEST_API_KEY>`. The configured key must have at least 32 characters; generate 32 random bytes or more. Missing configuration disables ingest with 503. Dashboard sign-in alone does not authorize ingest. Hosted private Sites additionally require their service-access header for non-user callers.

```json
{
  "eventId": "vendor-stable-event-0001",
  "cameraId": "lpr-gate-01",
  "plate": "ARS101",
  "direction": "entry",
  "occurredAt": "2026-11-15T14:30:00Z",
  "confidence": 0.97,
  "isSimulated": true
}
```

- `eventId`: required stable identifier, 1–100 letters, numbers, `_ . : -`. The adapter must preserve it on retries.
- `cameraId`: `lpr-gate-01` or `mock-gate-01`; these are application identifiers, not vendor serials.
- `plate`: optional/null for unreadable, otherwise 1–16 letters, numbers, spaces or hyphens. Normalization removes spaces/hyphens and uppercases. Other jurisdictions' plate characters need adapter/schema work.
- `direction`: `entry` or `exit`; the producer supplies this value. Do not invent a direction for a camera that provides no direction signal.
- `occurredAt`: ISO 8601 timestamp with seconds and explicit timezone. Stored as UTC; at most five minutes into the future. Historical delivery is accepted.
- `confidence`: required finite number from 0 through 1, supplied by the adapter.
- `isSimulated`: optional boolean, defaults to false. Set true for every test or generated event. False means external/unverified, not physical camera compatibility verified.

Response 201: `{ "duplicate": false, "event": { ... } }` after durable insertion. Exact retries return 200 with `duplicate: true` and the existing event. Application errors use `{ "error": "..." }`.

Duplicate protection has two unique database constraints:

1. `(camera_id, external_id)`: the same stable identifier cannot create a second record; conflicting content returns 409.
2. SHA-256 of normalized `(cameraId, UTC occurredAt, normalized plate, direction, simulation flag)`: equivalent same-observation payloads with another event ID are deduplicated. A conflicting confidence returns 409. This is exact timestamp deduplication, not a time-window suppression heuristic.

Retry 5xx/network failures using the original event ID and original timestamp. Do not generate a fresh timestamp for each retry. Investigate 4xx errors instead of blind retry. These are ARS sender recommendations; actual Linovision delivery behavior remains unverified.

| Status | Meaning |
| --- | --- |
| 200 | Duplicate observation accepted, existing record returned |
| 201 | New durable record created |
| 400 | Invalid schema/value |
| 401 | Missing/incorrect bearer credential |
| 409 | Identifier or observation conflicts with existing content |
| 413 | Payload exceeds 16 KiB |
| 415 | JSON content type required |
| 503 | Ingest credential not configured |
| 500 | Server/storage error; retry original observation |

## Dashboard API

Hosted dashboard APIs require the platform-supplied `oai-authenticated-user-id`. The private Sites gateway authenticates visitors and controls access. A service-access token alone intentionally does not authorize dashboard reads/writes. Local access trusts only the loopback host. Dashboard writes additionally require a matching `Origin` and `X-ARS-Request: dashboard`.

| Method / path | Function |
| --- | --- |
| GET `/api/health` | Storage readiness, version and explicit mock/unverified state |
| GET `/api/summary` | Filtered entries, exits, unknown events, provenance, distinct plates and hourly UTC activity |
| GET `/api/events` | Filtered paginated event history |
| GET `/api/export` | CSV for the same filters; at most 50,000 rows |
| GET / POST `/api/vehicles` | Read register / register a plate for future events |
| POST `/api/demo/seed` | Idempotent simulated fixture initialization |
| POST `/api/demo/simulate` | Create a simulated event with server-generated ID and current timestamp |
| POST `/api/alerts/:id/acknowledge` | Save idempotent unknown-alert review |
| GET `/api/status` | Camera integration and ingest-configuration state |

Shared query parameters: `q`, `from` (inclusive), `to` (exclusive), `direction=entry|exit`, `vehicle=known|unknown|Staff|Contractor|Delivery`, `source=simulated|external|poc`, `alert=open|reviewed`. Event pagination: `page` starts at 1, `pageSize` defaults to 12 and has maximum 100. Summaries and exports cover **all** matching rows, not just a page. Search treats SQL wildcards literally. CSV includes `is_simulated` (1=synthetic/simulated; 0 also includes webcam/photo tests, so inspect `source_kind`) and `is_unknown`; it preserves event IDs and UTC timestamps.

Unknown classifications and vehicle names/categories are snapshots at ingest. Registering a plate later does not rewrite historical events. Acknowledgement records a timestamp; actor attribution and full audit history are a production priority.

## Reviewed browser OCR events

`POST /api/poc/events` uses the dashboard identity, matching Origin and `X-ARS-Request: dashboard`; it is not a camera webhook. Example:

```json
{
  "eventId": "poc-9e01a1d5-2703-4018-b893-27fd6c5c44e3",
  "source": "webcam",
  "plate": "ARS204",
  "recognizedPlate": "ARS204",
  "ocrText": "ARS204\n",
  "confidence": 0.91,
  "direction": "entry",
  "occurredAt": "2026-11-15T14:30:00Z",
  "reviewed": true
}
```

`source` is webcam/image/sample, mapped server-side to laptop-webcam/image-test/sample-plate and webcam-poc/image-poc/sample-poc. Sample sets `is_simulated=1`. Webcam/image set it to 0 but remain explicitly POC sources. `recognizedPlate` may be null when OCR found no candidate. `ocrText` is required, maximum 500 characters. `plate` must be nonempty and reviewed. Direction is operator-selected; confidence is OCR score / 100, not calibrated accuracy.

201 inserts; an identical ID/content retry returns 200/duplicate. Changed content, OCR text or candidate with a reused event ID returns 409. A frozen payload and stable capture ID make a save retry safe. `plate_edited=1` records a changed candidate or manual entry after no candidate. These fields record the client's assertions; there is no server-side pixel verification.

Summary adds `poc` (webcam/photo count). `source=poc` selects webcam/photo tests; simulated includes the synthetic sample; external excludes all POC kinds. CSV adds `source_kind`, `recognized_plate`, `ocr_text` and `plate_edited`. Legacy sources use `is_simulated` as before. External ingest cannot submit POC camera IDs or set trusted POC provenance.
