# FileMaker implementation

Proposed design, not yet implemented. Align with the existing CRM architecture; reuse existing scripts and fields wherever possible. Implement only after every API operation the scripts depend on has been tested in Postman and its observed behavior recorded in [EXACT_API.md](../docs/EXACT_API.md). Do not encode assumptions as behavior.

The [interaction overview](EXACT_INTERACTION_CONTRACT.md) shows the token check and customer sync sequence. The [request details](EXACT_INTERACTION_DETAILS.md) define endpoints, responses and recovery. This page tracks proposed script responsibilities and the data model.

## Minimal script suite

| Proposed name | Responsibility |
|---|---|
| `OAuth.Authorize` | One-time interactive authorization/code exchange; preferably reuse the existing Gmail infrastructure if suitable. |
| `OAuth.Refresh` | Provider-specific refresh with secure token storage. May be part of an existing script. |
| `Exact.API.Request` | One generic script for HTTP GET/POST/PUT; obtain a token, execute a native cURL call and return a compact result. |
| `Exact.Account.Sync` | Sync one CRM record: check existing code, create new or update exact item, verification and sync status update. |
| `Exact.Account.SyncPending` | Server schedule; select changed, unblocked records and call Sync serially. |

Target: three new Exact-specific scripts plus at most two OAuth scripts if existing OAuth code cannot be reused. Treat this as a ceiling, not a quota: reuse existing scripts/calculations and add only what a concrete requirement needs. No separate Account.Find/Create/Update scripts unless a documented limitation proves they are necessary. A payload calculation may be an existing calculation or shared custom function if that avoids duplication. Follow existing script naming and result conventions. Keep each script focused and avoid duplicate validation, logging, or request construction across scripts.

The account scripts run from table occurrence `T02_KLANTEN`. `Exact.Account.Sync` uses `T02_KLANTEN::id` as the permanent record key. The approved Number field `T02_KLANTEN::exact_sync_actief` still needs to be created and populated. Only value `1` makes a record eligible.

## Proposed minimal fields in the CRM customer table

| Field | Type | Purpose |
|---|---|---|
| `Exact_ID` | Text | Confirmed Exact GUID in division `2611356`. |
| `Exact_SyncedHash` | Text | Fingerprint of mapped values returned by Exact at the last successful verification. |
| `Exact_SyncIssue` | Text | Empty or compact recovery status, including create-in-progress, candidate GUID, expected/actual code and concise error. |
| `Exact_SyncLast` | Timestamp | Filemaker timestamp of the last sync. |
| `exact_UpdateRequired` | Stored calculation (Number) | Derived 0/1: Exact GUID or verified hash is missing, or the current FileMaker payload hash differs from `Exact_SyncedHash`. Recalculates when any mapped source field changes. Find records with value 1, then apply eligibility and blocking checks before processing. |

Reuse the existing CRM customer code. Do not add a separate Exact code field. `exact_UpdateRequired` is a stored calculation, not a manually maintained queue flag.

Fingerprint: native SHA-256 via CryptDigest and consistent text encoding (e.g. Base64), over a canonical representation containing all transmitted managed values. The stored calculation must depend on every mapped source field and configured value used by the payload so their edits recalculate it; do not make it depend on an unstored helper that would make the flag unstored. Use the same canonical field order, types, code normalization and empty-value representation for the FileMaker payload and the mapped Exact readback. Save the verified Exact-side fingerprint as `Exact_SyncedHash`.

`Exact_SyncIssue` also acts as a small persistent creation guard: commit before sending POST, store the candidate GUID as soon as available, and clear only after confirmed sync or controlled manual resolution. Use existing locking to prevent parallel runs. If a crash occurs between POST and saving the GUID, the guard remains in place and blocks another creation attempt.

## Script storage

- `scripts/` contains native script steps as filemaker XML, one file per script.
- `scripts/gmail-scripts/individual/` contains sanitized one-script reference exports; consult `scripts/gmail-scripts/INDEX.md` before assessing reuse. The raw combined export is local-only and ignored by Git.
- For each script, record only its purpose, execution context, parameter/result and script steps. Explicitly state whether it has been installed/tested in FileMaker.
- Install scripts in FileMaker after review; text files are not automatically importable FileMaker scripts.

## Script test cases

Every new or changed FileMaker script must have copy/paste-ready test cases in [tests/TEST_CASES.md](tests/TEST_CASES.md) before it is presented for installation. Include success, unchanged/boundary, and error/recovery paths for the script's actual contract. Each case must give the exact preconditions, parameter or complete clipboard-ready input, action, expected result/state, and fields for actual result and pass/fail. Use fictional fixture values and explicit placeholders only where a real test record or credential is required. Give a ready-to-paste setup block for those placeholders; never ask the user to type a test case or construct test data from prose. Test script behavior in FileMaker and label it untested until the user reports the run; Postman tests do not count as FileMaker script tests.

Do not create a separate test harness script or test framework unless the existing FileMaker environment requires one. Prefer a compact test matrix and manual execution steps that use the production script with a designated test record, with controlled fixtures and cleanup instructions.

See the [development plan](../docs/DEVELOPMENT.md) for decision logic and acceptance criteria.
