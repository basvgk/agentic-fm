# FileMaker script test cases

Status: API-01 passed in FileMaker on 8 December 2026, as reported by the user; account `999999` data was obtained. Other cases remain pending unless marked otherwise. Do not mark a case passed based on a Postman result. Run FileMaker tests only with a designated test customer in Exact division `2611356`; no live write is authorized by this file.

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

### Completed cycle: API-01 — account 999999 lookup

Use [Exact.API.Test.AccountLookup](../scripts/new-and-updated/Exact.API.Test.AccountLookup.txt)
([pasteable XML](../scripts/new-and-updated/Exact.API.Test.AccountLookup.xml)). This calls
the installed worker once with the all-Accounts GET from Postman request 02:
division `2611356`, `$filter=trim(Code) eq '999999'`,
`$select=ID,Code,Name,IsSales,Status`, `$top=5`.

1. Create `Exact.API.Test.AccountLookup` in the test file and paste its XML steps.
2. Select the existing `Exact.API.Request` in the empty **Perform Script** step,
   then set `$isRequestBound` to `True`. Keep the installed OAuth configuration and authorization.
3. Run manually in FileMaker Pro with no parameter. Expect
   `PASS: account 999999 found once (HTTP 200).` The test requires a complete top-level
   `d` array, exactly one account, a nonempty string ID and the expected string Code
   after removing only leading spaces. It returns a safe summary through `Response.Make`.
4. Record the dialog outcome in API-01 below with the run date. Report Pass / Fail / Blocked
   and, on failure, the displayed error code, error ID and numeric diagnostics.
   Keep tokens and customer response bodies out of the report.

Prepared and successfully run in FileMaker on 8 December 2026 (user-reported).
This cycle checks one account read; authentication recovery and writes retain their separate cases.

8 December 2026 observation: the user ran the lookup and reported `$queryString = ?`
with the expected `$filter`, `$select` and numeric `$top` in `$query`.
The worker constructed double-quoted JSON bracket selectors through `Quote ( ~key )`.
Corrected the selector to `"['" & ~key & "']"`, matching FileMaker's single-quoted
bracket notation. The subsequent run reached EnsureToken, confirming progress past
the query-string validation.

Final observation, 8 December 2026: user reported, “Test successfull. Account 999999 data obtained.”
API-01 is **Pass** based on this FileMaker run. The ordinary authenticated account-read
path succeeded after the corrections. This result does not establish which cache or
refresh path was used, nor prove automatic 401 recovery or account writes.

### Request fixtures and acceptance cases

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
| API-01 | Confirmed GET | Run `Exact.API.Test.AccountLookup` for account `999999` through the installed worker. | Compact result contains observed HTTP status, response body, and no transport error. | **Pass — 2026-12-08, user-reported FileMaker run:** test successful; account `999999` data obtained. |
| API-02 | Confirmed write | Use the designated test record and the Postman-verified request. Include `Prefer: return=representation` for POST. | POST returns HTTP status code `201` with `d.ID`; PUT returns `204` with an empty body. Both require GET verification. Only the observed 401 authentication rejection permits one recovery/retry; no replay on uncertain transport. | Pending FileMaker run |
| API-03 | HTTP error response | Use an exact failure fixture/response behavior already observed in Postman. | HTTP status is returned distinctly from FileMaker transport/script errors; business response may contain sensitive data; error snapshots contain fingerprints, not plaintext. | Pending FileMaker run |
| API-04 | Transport/invalid response | Use a safe local simulation if available; otherwise use a controlled, documented endpoint failure. | Transport failure is distinguishable; no response is treated as a successful empty result. No automatic POST retry. | Pending FileMaker run |
| API-05 | Invalid method/path/body contract | Paste an intentionally invalid local fixture only if safe to execute. | Clear error result; no unintended write; no credentials logged. | Pending FileMaker run |

## `Exact.OAuth.Authorize`

Use the designated test app, FileMaker session and Exact account. Exercise failures with controlled fixtures where possible. See the [interactive authorization design](../Exact%20Online%20OAuth%20authorization%20flow.md#interactive-authorization).

| ID | Scenario | Setup and action | Expected result | Actual result / pass-fail / run date |
|---|---|---|---|---|
| CODE-01 | Complete browser round-trip | Start as `exact-online`, authorize the app and return to FileMaker through the tested production callback. | `ProcessAuthExternal` routes `eo1.` state to the worker in the same session. The worker consumes the state and commits the encrypted pair. A separate server session uses it for the ledger check and Accounts GET. | Pending FileMaker run |
| CODE-02 | Invalid or replayed callback | Exercise missing, duplicate, mismatched and superseded state. Repeat from another FileMaker account or session and submit two copies concurrently. | No invalid callback triggers a token POST. Only one valid callback can claim the attempt. | Pending FileMaker run |
| CODE-03 | Denial and code expiry | Deny consent, abandon the browser, and simulate a callback whose code expires before exchange. | A matching denial clears the session attempt without accessing the credential layout or sending a token POST. Abandoned state persists until replaced, consumed or the session closes; there is no local expiry. An expired code requires a fresh attempt. None activates a new credential. | Pending FileMaker run |
| CODE-04 | Invalid credentials or division | Simulate malformed token HTTP `200` and a valid pair whose Exact user lacks access to `2611356`. | The malformed response is never saved as usable. The division-scoped acceptance read fails with the permission issue and sync stops. | Pending FileMaker run |
| CODE-05 | Persistence failure and restart | Simulate an interrupted exchange and a commit failure after token receipt. Check the documented restriction against overlapping refreshes. | A replay in the same initiating session is rejected after state consumption. Save failure clears the session cache and blocks that session until fresh authorization. No durable marker or refresh serialization exists; restart cannot detect an interrupted exchange. Do not overlap token exchanges. | Pending FileMaker run |
| CODE-06 | Log and result inspection | Exercise success, invalid callback and request failure with synthetic sensitive values. Inspect web, proxy and FileMaker logs, traces and script results. | The Exact callback payload and accessToken result are plaintext. Error.Safe hashes the sensitive snapshots and native HTTP details are cleared. No plaintext state, code, client secret or tokens appear in log output. | Pending FileMaker run |
| CODE-07 | Shared callback and Gmail regression | Complete Google authorization both on the accounts layout and on another layout. Compare request and result with the original callback. | Google still calls its original token script with only accessCode, refreshes the accounts layout under the original condition, and returns the legacy result. An Exact state mismatch fails in the Exact route. | Pending FileMaker run |
| CODE-09 | Session-local authorization start | Start consent twice while on a normal Users layout. Close the browser on the first attempt and retry its callback after the second attempt starts. | Each start produces prefix plus UUID and stores one state string without a local expiry in `$$EXACT.OAUTH.PENDING`. Starting consent calls no worker, changes no Users record and makes the older state unusable in that session. | Pending FileMaker run |

## `Exact.OAuth.EnsureToken`

Do not expire or rotate production credentials to test. Provide a dedicated test account/token fixture and paste-ready Postman-verified input. Avoid putting token values in this committed file.

| ID | Scenario | Setup and action | Expected result | Actual result / pass-fail / run date |
|---|---|---|---|---|
| AUTH-01 | Valid refresh | Use the latest stored refresh token from a dedicated test authorization and run refresh once. | Both replacement tokens are persisted together. Subsequent refreshes use only the latest stored token. Plaintext tokens occur only in intended business results; logs contain sanitized fingerprints. | Pending FileMaker run |
| AUTH-01A | Check before the refresh deadline | Use a controlled token younger than 570 seconds and call the normal API entry point. | Use a valid encrypted session cache without navigating to the credential layout; on empty/invalid cache load the record once. Send no token POST before the nominal deadline. | Pending FileMaker run |
| AUTH-01B | Exact rejects refresh as too early | Simulate the documented early-refresh response when the local check considers refresh due. Repeat with a missing or invalid `Retry-After`. | Persist the applicable deadline, keep the current pair and send no second token POST before the deadline. REST proceeds only while the current access token is usable. | Pending FileMaker run |
| AUTH-02 | Denied/expired refresh | Use a dedicated invalid/expired test credential with known Postman behavior. | Authorization failure is returned; sync is blocked and no API write follows. | Pending FileMaker run |
| AUTH-03 | Sequential session refresh | Use a second session with an older cache after the first completes refresh. Simulate an API authentication rejection locally. | Recovery reloads the record and uses a different usable saved token. Concurrent exchanges are unsupported by the agreed design. | Pending FileMaker run |
| AUTH-04 | Unreadable user-record package | Simulate a missing package and a package that fails decryption. | Both require authorization or storage recovery. No REST request is sent. | Pending FileMaker run |
| AUTH-05 | Client and server token check | With a usable pair, call `ensure` once from a normal Users layout in FileMaker Pro and once from FileMaker Server. | Both load the record only on a cache miss and return plaintext `data.accessToken`. In FileMaker Pro the original layout and found set are preserved. | Pending FileMaker run |
| AUTH-06 | Malformed callback data | Call ExchangeCode using a wrong/missing state or an empty code. | `INVALID_CALLBACK`. The pending attempt is preserved and the worker sends no token POST. | Pending FileMaker run |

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

## Cache, recovery and Error.Safe acceptance — source revision 6 December 2026

All cases below are pending FileMaker execution. Use synthetic values and the test app. Live
customer writes still require separate approval. The HTTP draft's shared pause binding must be
completed first; never bypass it unconditionally in production.

| ID | Action / fixture | Expected | Actual / pass-fail / date |
|---|---|---|---|
| CACHE-01 | Call EnsureToken with `Param.Make ( "{}" )` twice with a valid saved pair; observe Script Debugger. | First empty-cache call reads the Users record; second cache hit makes no record call. | Pending |
| CACHE-02 | Put encrypted `{}` in the global; keep a valid saved package. | Reload once from record; return a usable plaintext accessToken. | Pending |
| CACHE-03 | Make both cache and saved package invalid/missing in a test copy. | AUTHORIZATION_REQUIRED; Pro displays a manual-authorization message, Server returns userMessage with no UI. | Pending |
| CACHE-04 | Complete fresh browser authorization while saved JSON is invalid. | Existing JSON is never parsed as a prerequisite; new pair replaces global and record. | Pending |
| RECOVERY-01 | Simulate the captured 401 AuthenticationRequired response in a controlled HTTP fixture. | One recovery call with rejectedAccessToken, reload saved package, at most one retry. A second confirmed authentication rejection stops. A 401 missing the observed signature does not get replayed. | Pending |
| RECOVERY-02 | Simulate 400 invalid_grant with the recorded description and duplicate Reason headers. | Cache/record invalidation; manual authorization, no error-description token leaks. | Pending |
| RECOVERY-03 | Simulate 400 access_denied/TooEarlyToRefreshTokens with Retry-After 454. | Save refreshNotBefore; keep pair, no new token POST before deadline; never reuse an API-rejected token. | Pending |
| RECOVERY-04 | Simulate missing/invalid Retry-After. | Retain future saved override, otherwise Max(expires_at, receipt+60); a new pair removes override. | Pending |
| RECOVERY-05 | Simulate timeout, malformed successful token pair, encryption failure, or failed commit. | No API request uses an unconfirmed pair. Block current session after an uncertain exchange/save and require manual recovery; restart detection is not provided. | Pending |
| SAFE-01 | Run the synthetic Error.Safe calculation below. | Both snapshots are replaced in Error.Get. Known safe fields, error code, ID and context stay readable. The same sensitive field value yields the same fingerprint. | Pending |
| SAFE-02 | Successful token child followed by a simulated parent failure. | Parent fingerprints only accessToken. A refresh response keeps its outcome and numeric expiry readable. The business result remains plaintext. | Pending |
| SAFE-03 | Test safe values `{}`, `[]`, booleans, numbers, plain text, empty text and malformed JSON text. | JSON values retain type; plain/invalid/empty text is safely JSON-escaped. | Pending |
| SAFE-04 | In a fresh script with no Error.Make call, evaluate Response.Make ( "{}" ). | With corrected Error.Get, ok=true. After SAFE-01, Response.Make has ok=false and the expected stable error. | Pending |

Synthetic SAFE-01 calculation (creates framework error state; use a dedicated test script):

```filemaker
Let ( [
	~safe = JSONSetElement ( "{}" ; "accessToken" ;
		"[hashed] " & HexEncode ( CryptDigest ( "SYNTHETIC-TOKEN" ; "SHA256" ) ) ; JSONString ) ;
	~error = Error.Safe ( "SYNTHETIC_FAILURE" ; "Synthetic test" ; "" ;
		JSONSetElement ( "{}" ; "operation" ; "ensure" ; JSONString ) ; ~safe ; ~safe )
] ;
	~error
)
```

Do not treat static lint, structural checks or Postman results as FileMaker execution evidence.
