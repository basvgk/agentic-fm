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

## `ExactAccountHash` and `tag_exact_outOfSync`

Install the CF before replacing the tag calculation, as described in the
[hash contract](../README.md#hash-and-change-detection). These local calculation
checks need no Exact writes. Test in a copy with fictional customer values.

| ID | Setup and action | Expected result | Actual result / pass-fail / run date |
|---|---|---|---|
| HASH-01 | Evaluate `ExactAccountHash ( "00123" ; "Café Test" ; "" ; "1234 AB" ; "Teststad" )` twice in Pro and once on Server. | Identical lowercase 64-character hexadecimal text in all evaluations. | Pending FileMaker run |
| HASH-02 | Compare HASH-01 with code `"123"`, name `"café Test"`, a trailing space in Name and a change to each address field, one change at a time. | Each change produces a different hash. Significant zeroes, case and whitespace survive. | Pending FileMaker run |
| HASH-03 | Compare address/postcode pairs `"ab"`/`"c"` and `"a"`/`"bc"`; also compare an empty street with an empty postcode and test quotes, returns and non-ASCII text. | Boundaries and empty positions remain distinct; repeated identical input stays identical. | Pending FileMaker run |
| HASH-04 | Populate the five CRM values from HASH-01, set a fictional nonempty exact_UUID and set exact_hash to HASH-01's result. Change one source field, then restore it. Clear UUID and hash separately. | Tag is 0 initially, 1 after change, 0 after restore; 1 whenever UUID or hash is missing. | Pending FileMaker run |
| HASH-05 | With HASH-04 synchronized, change each financial global, exact_lastSync, an unrelated field and eligibility separately. | Hash and tag remain unchanged. Eligibility still independently blocks sync. A deliberate financial-default resync bypasses the unchanged-hash skip and verifies all settings. | Pending FileMaker run |
| HASH-06 | Feed account-hash.calc the canonical five-string snapshot, then a normalized simulated GET of the same values. Repeat with an optional property absent and with a numeric Code. | Same hash for valid equivalent objects. Absent property or wrong type returns empty and blocks verification. Explicit optional GET null is normalized to empty before hashing; missing is never normalized to empty. | Pending FileMaker run |
| HASH-07 | Change the live CRM Name after freezing the snapshot. Verify the original snapshot against equivalent simulated GET data and save the original verified hash. | Tag remains 1 for the newer CRM data; no hash of the newly edited values is marked verified. | Pending FileMaker run |
| HASH-08 | In a test copy, confirm same-table/storable dependencies and enable tag storage. Change each of its five source values and exact_hash/UUID. | Stored tag updates without a manual refresh or global dependency. If any source prevents storage, use an unstored tag and document its find cost. | Pending FileMaker run |

## Initial inventory and grouped verification

IS-PAGING-02 IS-01/IS-02 passed in Postman (user report, 10 December 2026).
Current inventory projection IS-FIELDS-03 contains only Timestamp, ID and the five
hashed customer values. The user waived an additional Postman retest; the active
cycle is FM-FETCH-01 (fields/TO supplied and bound; select API worker, then run one page). All FileMaker fetch
runs remain pending.

`ExactSync.FetchAccounts` has field/TO bindings from the supplied export.
Only the installed API script reference needs manual selection and its request
flag enabled. The accepted Postman evidence and local one-operator quota behavior
are documented in the runbook; general shared quota rollout remains separate. Follow
the [installation/block guide](../scripts/REPLACE_INSTRUCTIONS.md#fetch-the-one-time-inventory-into-exactsync).
For all cases below, actual FileMaker execution remains pending.

| ID | Exact action | Expected result | Actual / pass-fail / date |
|---|---|---|---|
| FETCH-01 | Run before selecting API.Request/enabling $isRequestBound. | CONFIGURATION_REQUIRED before a request, find, record creation or field write. | Pending |
| FETCH-02 | After selecting API.Request and setting $isRequestBound=True, run from the dedicated ExactSync layout with `Param.Make ( JSONSetElement ( "{}" ; "maxPages" ; 1 ; JSONNumber ) )`. | At most one page fetched and committed; four fields populated; safe counters and resumable state returned. No CRM/Exact write. | Pending |
| FETCH-03 | Repeat in the same Pro session with maxPages 5. | Continues from the previous complete page, with at most five page GETs. Same UUID cannot create a duplicate. | Pending |
| FETCH-04 | After the complete result, run once more. | Complete result without a new API request. | Pending |
| FETCH-05 | Interrupt/fail a row commit in the first page, then retry with the retained state. | Current page checkpoint does not advance; committed rows replay idempotently; only the script's uncommitted row is reverted. | Pending |
| FETCH-06 | In a new Pro/Server session, pass the previous result's full data.state object. Separately try a nonempty table without state. | Explicit state resumes; missing state blocks rather than assuming a fresh/complete inventory. Globals are not described as durable. | Pending |
| FETCH-07 | Test quoted and numeric Timestamp values above 15 digits. | Quoted digits remain exact; unsafe numeric values block instead of accepting a rounded watermark. | Pending |
| FETCH-08 | Test percent-escaped skiptoken, changed host/filter/select, duplicate query keys and repeated page-token cycles. | Valid components decode/encode once. Unsupported links and repeated committed page tokens block. | Pending |
| FETCH-09 | Simulate successful page with zero minute/day quota; invalid daily reset; and API child QUOTA_EXHAUSTED. | Save valid page first, return paused/complete and make no further request. Invalid reset or child quota error sets operatorPause in retained state; the next invocation cannot send a page until resolved. | Pending |
| FETCH-10 | Start in Find mode, with an uncommitted edit, or on a wrong layout TO. | WRONG_CONTEXT before account requests or writes; caller edits are not committed/reverted by the worker. | Pending |

The [initial-sync design](../README.md#initial-sync-of-approximately-36000-customers)
and [new API contract](../../docs/EXACT_API.md#reading-accounts-in-pages-for-initial-sync)
are pending Postman and FileMaker execution. Use fictional replay fixtures for
local failure tests; no production writes are authorized by this matrix.

| ID | Setup and action | Expected result | Actual result / pass-fail / run date |
|---|---|---|---|
| INIT-01 | Read a multi-page inventory through the normal API worker. Include a short page with a continuation and a terminal page. | Every continuation is followed; no `$top`; only the terminal validated page closes the inventory. No write before completion. | Pending |
| INIT-02 | Fail a staging row commit, then restart the page. Repeat with failed checkpoint commit. | Cursor never advances past unsaved rows; replay upserts by accountUUID without duplicates or a composite key; existing duplicate UUID matches block the worker. | Pending |
| INIT-03 | Use Timestamp fixture `12345678901234567`, as a JSON string and numeric literal. Round-trip through request and durable state. | Every digit is preserved; filtering uses exactly that value. No float rounding or date conversion. | Pending |
| INIT-04 | Match padded Exact Code `"             00123"` to CRM `"00123"`; include `"123"` as another code and a supplier/prospect match. | Correct exact text match across all account types; significant zeroes survive. | Pending |
| INIT-05 | Duplicate a code in eligible CRM records; separately return two Exact UUIDs for one code. Test a stored UUID with a different code. | Affected records block before linking/writing. No code-based relink overrides an existing UUID. | Pending |
| INIT-06 | Equal staged five-field customer data with empty local exact_hash; omit all financial/status properties. | Equal row initializes customer-data hash/link without PUT using observation time. No financial or sales-status check is claimed; an explicit settings resync remains separate. | Pending |
| INIT-07 | Code absent from inventory; fresh pre-create lookup finds an account created since the scan. | No POST. Apply the normal one-match/identity path. An incomplete fresh lookup cannot authorize POST. | Pending |
| INIT-08 | Commit a pending PUT/POST, then stop after the write but before readback. Restart the Server session. | Pending state, expected hash/settings and candidate UUID survive. Verification precedes new writes; uncertain POST is never repeated. | Pending |
| INIT-09 | Separately approved group of fixture writes; read delta from the saved complete watermark. Include unrelated changed accounts and multiple pages. | Pending UUIDs are verified against post-write returned data only. Full mapped values/flags require a separately verified expanded projection or individual GET; the seven-field inventory alone is insufficient. Other accounts cause no CRM master-data writes. | Pending |
| INIT-10 | Omit a pending UUID from delta, delete it externally, or return different values. | Individual GET fallback or blocking discrepancy; never finalization based on old staging data or absence alone. | Pending |
| INIT-11 | Exhaust quota after a valid page or mid-write group. Restart after the documented pause. | Apply received page locally; persist pause/pending state, send no further request, resume verification first with retained staging. | Pending |
| INIT-12 | Change CRM data during deferred verification; fail the final metadata commit. | Last successful markers remain recoverable; newer CRM values stay due. Cursor/checkpoint cannot lose pending verification evidence. | Pending |
| INIT-13 | Supply a next link to another host/division/resource, a repeated URL or changed filter; test escaped skip tokens through API.Request. | Invalid links block. Valid continuation values decode/encode exactly once and keep their meaning. | Pending |
| INIT-14 | Close/reopen the four-field helper table across sessions; deliberately restart an incomplete inventory before writes. Also test a confirmed division move. | Resume retains the same table/progress. Full restart resets both together; no stale rows survive into a new inventory. A move invalidates the cursor; pending writes require reconciliation first. | Pending |
| INIT-15 | Dry-run classification of approximately 36,000 customers. | Indexed local matching; counts equal/update/create/blocked reconcile with eligible population; no POST/PUT or new success marker for mismatches. Memory remains bounded to a page plus local working state. | Pending |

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
