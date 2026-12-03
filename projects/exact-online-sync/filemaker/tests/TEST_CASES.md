# FileMaker script test cases

Status: planned test matrix; no Exact synchronization scripts have been implemented or run in FileMaker yet. These cases become executable acceptance checks as each script is built. Do not mark a case passed based on a Postman result. Run FileMaker tests only with a designated test customer in Exact division `2611356`; no live write is authorized by this file.

## How to use this file

For each implemented script, keep the matching cases and fill in `Actual result`, `Pass/fail`, and `Run date`. Add a case when a confirmed requirement is not covered. Give the user a complete copy/paste-ready parameter block or fixture in the script deliverable; the user should not need to type or assemble test inputs. Leave only actual credentials and the designated test-record key as explicit placeholders. Do not use real customer data in committed fixtures.

Test the production script with a designated record, controlled fixtures and cleanup instructions. Simulate risky outcomes locally where possible. Add a test harness only if the existing FileMaker environment requires one.

Before a case that calls Exact can run, the exact request must have a passing result in [Postman evidence](../../postman/results/PHASE2_STATUS.md). A Postman pass does not prove FileMaker script behavior; execute the corresponding FileMaker case separately.

## Shared test setup

Use the approved local FileMaker test file and a designated test record. Copy/paste this checklist into the run notes and fill only the bracketed facts from the environment:

```text
Test record primary key (T02_KLANTEN::id): [PASTE DESIGNATED TEST RECORD ID]
Exact test division: 2611356
T02_KLANTEN::exact_sync_actief: 1
Test record Exact customer code: [PASTE DESIGNATED TEST CODE]
Postman evidence request IDs: [PASTE TEST ROW IDS]
Run date/time: [PASTE DATE/TIME]
```

This checklist is not authorization to create or update a live Exact account. Do not run write cases until the designated record and administration are explicitly approved. Never use a production customer as a test fixture.

## `Exact.API.Request`

Parameter contract proposed in [FileMaker README](../README.md):

```json
{
  "method": "GET",
  "path": "/api/v1/current/Me",
  "query": { "$select": "CurrentDivision" },
  "body": null
}
```

The example is a read-only shape only. Replace the example with a request whose identical method, path/query, headers, body, and response behavior has already passed in Postman. Supply the completed input as one copy/paste block when asking the user to run a case.

| ID | Scenario | Setup and action | Expected result | Actual result / pass-fail / run date |
|---|---|---|---|---|
| API-01 | Confirmed GET | Paste a Postman-verified GET parameter; run request script. | Compact result contains observed HTTP status, response body, and no transport error. | Pending FileMaker run |
| API-02 | Confirmed write | Use the designated test record and the Postman-verified request. Include `Prefer: return=representation` for POST. | POST returns HTTP status code `201` with `d.ID`; PUT returns `204` with an empty body. Both require GET verification. No automatic retry. | Pending FileMaker run |
| API-03 | HTTP error response | Use an exact failure fixture/response behavior already observed in Postman. | HTTP status is returned distinctly from FileMaker transport/script errors; no secret appears in result or log. | Pending FileMaker run |
| API-04 | Transport/invalid response | Use a safe local simulation if available; otherwise use a controlled, documented endpoint failure. | Transport failure is distinguishable; no response is treated as a successful empty result. No automatic POST retry. | Pending FileMaker run |
| API-05 | Invalid method/path/body contract | Paste an intentionally invalid local fixture only if safe to execute. | Clear error result; no unintended write; no credentials logged. | Pending FileMaker run |

## `Exact.OAuth.Authorize`

Use the designated test app, FileMaker session and Exact account. Exercise failures with controlled fixtures where possible. See the [interactive authorization design](../Exact%20Online%20OAuth%20authorization%20flow.md#interactive-authorization).

| ID | Scenario | Setup and action | Expected result | Actual result / pass-fail / run date |
|---|---|---|---|---|
| CODE-01 | Complete browser round-trip | Start as `exact-online`, authorize the app and return to FileMaker through the tested production callback. | `ProcessAuthExternal` routes `eo1.` state to Exact. Server consumes the state and commits the encrypted pair. A separate server session uses it for the ledger check and Accounts GET. | Pending FileMaker run |
| CODE-02 | Invalid or replayed callback | Exercise missing, duplicate, mismatched, expired and superseded state. Repeat from another FileMaker account or session and submit two copies concurrently. | No invalid callback triggers a token POST. Only one valid callback can claim the attempt. | Pending FileMaker run |
| CODE-03 | Denial and code expiry | Deny consent, abandon the browser, and simulate a callback whose code expires before exchange. | Denial and abandonment send no token POST. An expired code requires a fresh attempt. None activates a new credential. | Pending FileMaker run |
| CODE-04 | Invalid credentials or division | Simulate malformed token HTTP `200` and a valid pair whose Exact user lacks access to `2611356`. | The malformed response is never saved as usable. The division-scoped acceptance read fails with the permission issue and sync stops. | Pending FileMaker run |
| CODE-05 | Persistence failure and restart | Simulate an interrupted exchange and a commit failure after token receipt. Exercise an overlapping refresh. | Only one token operation proceeds. The restart detects potentially changed credentials and blocks API work until recovery. | Pending FileMaker run |
| CODE-06 | Log and result inspection | Exercise success, invalid callback and request failure with synthetic sensitive values. Inspect web, proxy and FileMaker logs, traces and script results. | Sensitive values are absent, including from incoming parameter snapshots, native error details and child data. | Pending FileMaker run |
| CODE-07 | Shared callback routing and Gmail regression | Complete a normal Gmail callback. Try mismatched and unknown states and an invalid `eo1.` callback. | The valid Gmail callback retains its success behavior. Unmatched states trigger no exchange. An invalid Exact callback reaches no Google code. | Pending FileMaker run |

## `Exact.OAuth.EnsureToken`

Do not expire or rotate production credentials to test. Provide a dedicated test account/token fixture and paste-ready Postman-verified input. Avoid putting token values in this committed file.

| ID | Scenario | Setup and action | Expected result | Actual result / pass-fail / run date |
|---|---|---|---|---|
| AUTH-01 | Valid refresh | Use the latest stored refresh token from a dedicated test authorization and run refresh once. | Both replacement tokens are persisted together. Subsequent refreshes use only the latest stored token. Secrets are absent from logs/results. | Pending FileMaker run |
| AUTH-01A | Check before the refresh deadline | Use a controlled token younger than 570 seconds and call the normal API entry point. | Read and decrypt the user-record package, send no token POST and use the unexpired access token. | Pending FileMaker run |
| AUTH-01B | Exact rejects refresh as too early | Simulate the documented early-refresh response when the local check considers refresh due. Repeat with a missing or invalid `Retry-After`. | Persist the applicable deadline, keep the current pair and send no second token POST before the deadline. REST proceeds only while the current access token is usable. | Pending FileMaker run |
| AUTH-02 | Denied/expired refresh | Use a dedicated invalid/expired test credential with known Postman behavior. | Authorization failure is returned; sync is blocked and no API write follows. | Pending FileMaker run |
| AUTH-03 | Refresh serialization | Start two controlled requests if the runtime permits. | Only one refresh/persistence operation runs at a time; the second uses the resulting valid state or stops safely. | Pending FileMaker run |
| AUTH-04 | Unreadable user-record package | Simulate a missing package and a package that fails decryption. | Both require authorization or storage recovery. No REST request is sent. | Pending FileMaker run |

## `Exact.Account.Sync` (one customer)

Every API behavior below is gated on its Postman test. Use a designated test customer with reversible values and record the before-state. The exact paste-ready parameter/fixture block must accompany the implementation; this matrix names the required cases without inventing unknown field values.

| ID | Scenario | Setup and action | Expected result | Actual result / pass-fail / run date |
|---|---|---|---|---|
| SYNC-01 | Ineligible customer | Set `exact_sync_actief` to `0`; run sync for that record. | Record is excluded before any Exact request; no state is marked successfully synchronized. | Pending FileMaker run |
| SYNC-02 | Eligibility empty | Set `exact_sync_actief` empty; run sync. | Same exclusion behavior as SYNC-01; no Exact request. | Pending FileMaker run |
| SYNC-03 | Missing customer code | Eligible test record with empty `exact_klantnr`; run sync. | Block before lookup or write with concise recovery status. | Pending FileMaker run |
| SYNC-03A | Missing customer Name | Eligible test record with empty `exact_Naam`; run sync. | Block before every Exact request with concise recovery status; never send empty string or JSON null for Name. | Pending FileMaker run |
| SYNC-04 | Unchanged snapshot | Eligible, linked record whose current canonical fingerprint equals the last verified fingerprint. | Return unchanged; no POST/PUT. | Pending FileMaker run |
| SYNC-05 | Exactly one code match | No stored GUID; verified lookup returns exactly one matching account. | Automatically link only after identity checks; update only managed fields when needed. | Pending FileMaker run |
| SYNC-06 | No code match | No stored GUID; verified lookup returns a definitive empty result. | Persist create-in-progress guard before POST; create once; store candidate GUID; GET and verify expected code and managed values before success. | Pending FileMaker run |
| SYNC-07 | Multiple code matches | Simulate a complete lookup with two accounts in `d` for one originating CRM record. | The originating record’s `Exact_SyncIssue` records a multiple-match error. No account is linked or written. | Pending FileMaker run |
| SYNC-08 | Lookup incomplete/error | Lookup fails, is paginated/incomplete, or response cannot be parsed. | Block as ambiguous/error; never interpret as zero matches; no POST. | Pending FileMaker run |
| SYNC-09 | Stored GUID code mismatch | GET stored GUID and observe a different Exact code. | Block with expected/actual code; no PUT, relink, or POST. | Pending FileMaker run |
| SYNC-10 | Verified POST assigns different code | Controlled test reproduces a different returned/stored code. | Retain blocking state and candidate GUID/code; do not mark linked/synced; never delete or retry POST. | Pending FileMaker run |
| SYNC-11 | Uncertain POST outcome | Simulate timeout/crash after request send but before confirmed result. | Persistent create guard remains; later run reconciles and does not POST again. | Pending FileMaker run |
| SYNC-12 | PUT one managed field | Existing verified GUID; change one mapped value. | PUT only the canonical managed payload; GET confirms changed value and untouched fields remain unchanged. | Pending FileMaker run |
| SYNC-13 | Clear each optional managed field | For each of AddressLine1, Postcode, City, use a Postman-proven empty string or JSON null representation, one at a time; restore after each. Name is mandatory and must never be cleared. | GET confirms clearing for that specific field; unrelated fields remain unchanged. | Pending FileMaker run |
| SYNC-14 | CRM data changes during sync | Change a mapped CRM value after the payload snapshot is taken using a controlled test. | Successful fingerprint represents the transmitted snapshot; later CRM change remains out of sync. | Pending FileMaker run |
| SYNC-15 | Unmapped CRM field changes | Change a field outside `mapping/accounts.csv`. | No Exact write is triggered by that field alone. | Pending FileMaker run |
| SYNC-16 | HTTP/transport failure | Use a Postman-observed failure case or safe local simulation. | No successful sync marker/fingerprint; concise issue remains; no blind POST retry. | Pending FileMaker run |

## `Exact.Account.SyncPending` (scheduled wrapper)

| ID | Scenario | Setup and action | Expected result | Actual result / pass-fail / run date |
|---|---|---|---|---|
| BATCH-01 | Eligible changed records | Create a small designated test set containing changed, unchanged, excluded, and blocked records; run once. | Only eligible, changed, unblocked records are processed, serially. | Pending FileMaker run |
| BATCH-02 | Stop on authorization/rate limit | Use controlled Postman-observed response or safe simulation. | Batch stops; remaining records stay unsynced; no duplicate POST/retry. | Pending FileMaker run |
| BATCH-03 | Prevent parallel execution | Start manual and scheduled paths in a controlled test. | At most one sync process is active; second path exits or waits according to implemented lock behavior. | Pending FileMaker run |
| BATCH-04 | Recovery after restart | Leave a designated record in a documented blocking state and run again. | It is skipped/reconciled safely; no repeated uncertain POST. | Pending FileMaker run |

## Run record

Copy/paste once per test run and fill from the observed FileMaker result:

```text
Case ID:
Run date/time:
FileMaker version/client or Server:
Test record key (fictional or designated test record only):
Exact division: 2611356
Postman evidence row(s):
Actual result:
Pass/fail:
Issue/reference:
```
