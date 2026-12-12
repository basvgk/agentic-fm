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
| API-02 | Confirmed write | Use the designated test record and the Postman-verified request. Include `Prefer: return=representation` for POST. | POST returns 201 with d.ID; PUT returns 204 with an empty body, including native error 10. Verify POST directly from its returned account; PUT requires GET verification. | **Partial observation — 2026-12-11:** user received HTTP 204/nativeCode 10 after PUT; old worker incorrectly returned HTTP_UNCERTAIN and prevented readback. Corrected-worker FileMaker retest pending. |
| API-03 | HTTP error response | Use an exact failure fixture/response behavior already observed in Postman. | HTTP status is returned distinctly from FileMaker transport/script errors; business response may contain sensitive data; error snapshots contain fingerprints, not plaintext. | Pending FileMaker run |
| API-04 | Transport/invalid response | Use a safe local simulation if available; otherwise use a controlled, documented endpoint failure. | Transport failure is distinguishable; no response is treated as a successful empty result. No automatic POST retry. | Pending FileMaker run |
| API-05 | Invalid method/path/body contract | Paste an intentionally invalid local fixture only if safe to execute. | Clear error result; no unintended write; no credentials logged. | Pending FileMaker run |

### API-06 — HTTP 204 / native error 10

The user reported this combination after a real Exact account PUT on
11 December 2026. FileMaker native 10 means no data was available to insert;
Claris documents this as possible for an expected empty response. The confirmed
204 is the verified Accounts PUT success status. This observation does not prove
that all mapped values were read back: the previous worker stopped before that GET.

In a test copy, supply a mocked final HTTP 204 and native code 10: expect a normal
worker response with httpStatus=204, an empty body and no transport error, refresh
or replay. The account script should continue to its one GET verification.
Mock native 10 with HTTP 200, 201 or no confirmed status: retain HTTP_UNCERTAIN.
Mock HTTP 204 with another nonzero native code: retain HTTP_UNCERTAIN. The existing
HTTP 401/native 1627 authentication-classification exception must also remain.
Offline classification checks cover these boundaries; native FileMaker execution
of the corrected worker and successful readback remain pending.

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
| SYNC-01 | Parent-only selection | Find a mixture of tag=0 and tag=1 records through SyncPending. | Only tag=1 records are supplied to Sync. The child contains no tag/eligibility test; a direct manual call always attempts the supplied record. | Pending FileMaker run |
| SYNC-02 | Locked customer | A second session owns the record; invoke Sync. | Native 301 returns ok=true/outcome=locked, zero API calls, no field change or application error. Batch continues and counts locked. | Pending FileMaker run |
| SYNC-03 | Missing customer code | Caller-selected record with empty exact_klantnr. | Lock, reject locally before HTTP, save FAILED, release lock. | Pending FileMaker run |
| SYNC-03A | Missing customer Name | Caller-selected record with empty exact_Naam. | Reject before HTTP; save FAILED and log INVALID_ACCOUNT. | Pending FileMaker run |
| SYNC-04 | Direct child call on tag=0 | Explicitly approve the test record and invoke Sync directly. | Child sends the record; it trusts the caller rather than repeating selection. | Pending FileMaker run |
| SYNC-05 | Exactly one code match | No UUID; lookup has one ID and matching normalized code, but an old Name. | Use PUT and verify the new CRM Name. No Name-equality gate and no preliminary GET by UUID. | Pending FileMaker run |
| SYNC-06 | No code match | No UUID; complete empty lookup. | One lock covers code GET and POST; verify the returned POST account without a third call. One final commit saves UUID/hash/time/OK. | Pending FileMaker run |
| SYNC-07 | Duplicate code | Mock two matches. | No POST/PUT; save FAILED, log DUPLICATE_CODE, release lock. | Pending FileMaker run |
| SYNC-08 | Incomplete lookup | Mock failed/paginated/unparseable lookup. | No POST; FAILED and the last verified hash/time remain intact. | Pending FileMaker run |
| SYNC-09 | Invalid linked UUID/readback identity | Mock PUT failure or a readback with another code. | No fallback POST. Failure leaves hash/time unchanged. Links are trusted before PUT and only verified afterward. | Pending FileMaker run |
| SYNC-10 | POST assigns another code | Controlled fictional fixture/mock POST response. | Save CHECK_CREATE and a known candidate UUID; hash/time unchanged. Later calls make no HTTP until the create is reviewed. | Pending FileMaker run |
| SYNC-11 | Interrupted POST | Mock a handled HTTP_UNCERTAIN; separately inspect the crash-before-commit limitation. | Handled failure saves CHECK_CREATE. A crash/failed commit cannot persist that status; manual Exact reconciliation is required before restarting. | Pending FileMaker run |
| SYNC-12 | One mapped update | Existing UUID, caller-selected record. | PUT managed values, GET once, then final metadata/status commit. | Pending FileMaker run |
| SYNC-13 | Optional field clear | Use previously verified empty-string/null fixtures. | Readback normalizes explicit optional nulls; missing properties still fail. Unmapped Exact values are untouched. | Pending FileMaker run |
| SYNC-14 | Concurrent CRM editing | Hold the API mock while another client tries to edit the same customer. | Other client remains locked out through lookup/write/readback, including OAuth credential-window activity. Editing becomes possible after final commit/revert. | Pending FileMaker run |
| SYNC-15 | Hash and tag | Change an unmapped field, then a mapped field after lock release. | Unmapped change alone does not select work; mapped change makes the parent find it on the next run. | Pending FileMaker run |
| SYNC-16 | Result save/commit failure | Mock native failure after successful Exact write. | Local metadata/status edits are reverted and the lock released. Framework log records failure; previous field value remains. Reconcile Exact before retrying. | Pending FileMaker run |

## `ExactAccountHash` and `tag_exact_outOfSync`

Install the CF before replacing the tag calculation, as described in the
[hash contract](../README.md#hash-and-change-detection). These local calculation
checks need no Exact writes. Test in a copy with fictional customer values.

| ID | Setup and action | Expected result | Actual result / pass-fail / run date |
|---|---|---|---|
| HASH-01 | Evaluate `ExactAccountHash ( "00123" ; "Café Test" ; "" ; "1234 AB" ; "Teststad" )` twice in Pro and once on Server. | Identical lowercase 64-character hexadecimal text in all evaluations. | Pending FileMaker run |
| HASH-02 | Compare HASH-01 with code `"123"`, name `"café Test"`, an internal extra space in Name and a change to each address field, one change at a time. | Each change produces a different hash. Significant zeroes, case and internal spaces survive. | Pending FileMaker run |
| HASH-03 | Compare address/postcode pairs `"ab"`/`"c"` and `"a"`/`"bc"`; also compare an empty street with an empty postcode and test quotes, returns and non-ASCII text. | Boundaries and empty positions remain distinct; repeated identical input stays identical. | Pending FileMaker run |
| HASH-04 | Populate the five CRM values from HASH-01, set a fictional nonempty exact_UUID and set exact_hash to HASH-01's result. Change one source field, then restore it. Clear UUID and hash separately. | Tag is 0 initially, 1 after change, 0 after restore; 1 whenever UUID or hash is missing. | Pending FileMaker run |
| HASH-05 | With HASH-04 synchronized, change each financial global, exact_lastSync, and an unrelated field separately. | Hash and tag remain unchanged. Only the parent selects work by tag. A deliberately supplied direct child call resends and verifies all settings. | Pending FileMaker run |
| HASH-06 | Feed ExactAccountHash the canonical five-string snapshot, then the normalized GET values. Repeat with an optional property absent and with a numeric Code. | Same hash for valid equivalent objects. Absent property or wrong type returns empty and blocks verification. Explicit optional GET null is normalized to empty before hashing; missing is never normalized to empty. | Pending FileMaker run |
| HASH-07 | Change the live CRM Name after freezing the snapshot. Verify the original snapshot against equivalent simulated GET data and save the original verified hash. | Tag remains 1 for the newer CRM data; no hash of the newly edited values is marked verified. | Pending FileMaker run |
| HASH-08 | In a test copy, confirm same-table/storable dependencies and enable tag storage. Change each of its five source values and exact_hash/UUID. | Stored tag updates without a manual refresh or global dependency. If any source prevents storage, use an unstored tag and document its find cost. | Pending FileMaker run |

| HASH-09 | Add leading/trailing ASCII spaces to each of the five HASH-01 inputs, separately and together. Include a padded Code and Name; repeat with an optional empty value replaced by spaces. | Same hash as the trimmed values. The tag stays 0 for surrounding-space-only changes after a verified sync. | Pending FileMaker run |
| HASH-10 | In a fictional customer fixture, supply surrounding spaces in all five customer values and payment/VAT globals; inspect the request, then return equivalent trimmed readback (or padded Code/VAT/payment). | Outgoing strings are trimmed, leading code zeroes and internal spaces survive, readback verifies and the resulting tag is 0. Whitespace-only Code/Name or required globals fail local validation before HTTP. | Pending FileMaker run |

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

## Account write and quota acceptance — 11 December 2026

The revised scripts use one native lock and the plain-text status described in
[the status contract](../README.md#exact_lastsyncresult-values). FileMaker runs
remain **pending**. Install from the [guide](../scripts/REPLACE_INSTRUCTIONS.md#install-account-writes-and-the-server-batch).
The child parameter is `Param.Make ( "{}" )`; it has no selection or force parameter.
Use separately approved fictional customers for any live POST/PUT. Mock failure
outcomes in a test copy and restore the real worker afterward.

Execute the SYNC cases above and these quota/batch cases:

| ID | Setup/action | Expected result | Actual result / pass-fail / run date |
|---|---|---|---|
| LIMIT-01 | Successful response has daily Remaining=0 with future Reset. | Apply the successful response locally; later HTTP is blocked before token acquisition. Customer lock is released on exit. | Pending |
| LIMIT-02 | Minute Remaining=0 with/without reset, both zero, and unclassified 429. | Use reset or receipt+60000 ms; both use later deadline; unclassified 429 requires operator review. No sleep/pause/retry. | Pending |
| LIMIT-03 | Same-session deadline elapses. | A later invocation may request again; fresh response updates observations. | Pending |
| LIMIT-04 | First 401 carries exhausted quota. | Capture quota before auth recovery and block a second token/REST attempt. | Pending |
| LIMIT-05 | New Server session. | Previous global is not inherited; first response learns quota. Runs stay serial. | Pending |
| LIMIT-06 | In a test copy, inject final HTTP 429 with nativeCode 10 immediately after the HTTP step's FMError.Set capture. Repeat with nativeCode 0 and 1627, for GET, POST and PUT. | Worker returns ok=false/code=QUOTA_EXHAUSTED, context.httpStatus=429 and the captured native code in error.fmError.code; context has no nativeCode. Session limits are updated before exit. No refresh or replay; rejected POST is not classified HTTP_UNCERTAIN or marked CHECK_CREATE solely for this rejection. | Pending FileMaker run |
| LIMIT-07 | Repeat LIMIT-06 with future daily reset, minute zero without reset, and absent quota headers. | Existing deadline/minute fallback/operatorPause rules apply respectively. Further requests are blocked in the same session until deadline or operator review. | Pending FileMaker run |
| LIMIT-08 | Inject worker QUOTA_EXHAUSTED with context.httpStatus=429, fmError.code=10 and empty data at each of Sync's lookup, write and PUT-verification calls. | Sync returns API.QUOTA_EXHAUSTED with context.childErrorCode=QUOTA_EXHAUSTED, httpStatus=429; it does not copy the child native error into context or its own fmError. The worker error retains fmError.code=10. Releases lock; keeps previous verified hash/time. A successful PUT whose verification is limited saves FAILED. | Pending FileMaker run |
| LIMIT-09 | Inject nativeCode=10 with final HTTP 204, then 200; test missing status, and the existing observed 401 authentication signature with nativeCode=1627. | 204 remains accepted for caller verification; 200/native 10 and missing status remain HTTP_UNCERTAIN. The observed 401 still permits at most one authentication recovery/retry, subject to quota. | Pending FileMaker run |
| LIMIT-10 | Seed a future blockedUntil; separately seed operatorPause. Invoke the API worker directly without sending HTTP. | QUOTA_EXHAUSTED context has httpStatus=0, quota.source=session_gate, blockReason=reset_deadline/operator_pause, requestsSentThisInvocation=0, and the effective sessionState. Retained headers and observation time are identified as the last response; no native error is fabricated. | Pending FileMaker run |
| LIMIT-11 | Mock HTTP 429/native 10 with daily/minute capacities, remaining counts, resets and Retry-After. | QUOTA_EXHAUSTED has httpStatus=429, source=api_response, blockReason=http_429, requestsSentThisInvocation=1. All seven returned header values and effective state are logged. Original native error remains in error.fmError. Exactly one worker error/log; no normal HTTP data returned. | Pending FileMaker run |
| LIMIT-12 | Starting from fresh quota state, mock minute Remaining=0 with absent reset at Unix ms 1797064247560; repeat with a nonnumeric reset and with a valid future reset. | Raw header stays empty/unchanged. Missing/invalid returned reset displays unixMs=0/utc="". Effective fallback displays 1797064307560 and 2026-12-12T08:31:47.560Z; valid future reset displays its actual UTC time instead. | Pending FileMaker run |
| LIMIT-13 | Observe a successful HTTP response exhausting quota, then invoke again in the same session; repeat with a pre-revision global containing only the six gate fields. | Later block logs source=session_gate and the last response's quotas/status/observation time; httpStatus=0 does not mislabel it as another 429. Older globals still block and log effective state, with unknown headers/observation time represented as empty/0. No diagnostic HTTP call. | Pending FileMaker run |
| LIMIT-14 | First HTTP 401 exhausts quota and blocks recovery; repeat readable timestamp checks under another FileMaker date format/time zone, at UTC midnight/month/year boundaries and with .001/.999 milliseconds. | Gate block logs requestsSentThisInvocation=1, lastResponseHttpStatus=401 and the first response's headers, source=session_gate/httpStatus=0. Handled native 401 stays cleared. UTC strings remain exact ISO UTC, including milliseconds, and no fabricated 1970 reset is logged. | Pending FileMaker run |
| LIMIT-15 | Replace all three corrected scripts in a test copy. Mock HTTP 429 with known quota headers, then a later worker invocation blocked by the same global. | Both nested JSONDeleteElement calculations import intact. The global contains effective limits and seven allowlisted raw headers. Both error contexts are nonempty with the correct source, status, quota counts and reset times. Native error remains owned by fmError. | Pending FileMaker run |
| BATCH-01 | Several due records with the first/middle/last customer locked in another client. | Process the other records; complete successfully with accurate processed/locked counts. No HTTP or status write for locked rows. | Pending |
| BATCH-02 | Unlock one of those records and invoke the parent again. | Tag remains 1 until verified; the next find includes it and it can now sync. | Pending |
| BATCH-03 | Ordinary customer errors among successful/locked records (invalid Code/Name, duplicate code, verification mismatch). | Continue through every selected record. Parent returns ok=true/outcome=complete with accurate counts; do not turn these into parent errors. | Pending |
| BATCH-04 | Quota already exhausted, or becomes exhausted before the next record. | Stop before invoking another child; return ok=true/outcome=limited and accumulated counts/limits. | Pending |
| BATCH-05 | Parent layout/find/navigation failure. | Stop and return ok=false with the corresponding parent error. Earlier individual failures must not hide this batch error. | Pending |
| BATCH-06 | Every child has an ordinary record-specific validation error. | Visit every selected record; complete with failed equal to the selected count. Critical shared errors use BATCH-07 instead. | Pending |
| BATCH-07 | First child cannot obtain/refresh a token, or API rejects recovered authorization. | Exactly one child is invoked; parent returns ok=false/outcome=failed, failed=1 and error.code=SYNC.BLOCKED. No later record/API request. | Pending |
| BATCH-08 | Mock worker TOKEN_RESULT_INVALID/HTTP_UNCERTAIN, or HTTP 401/403/502/503/504. | Critical classification stops before invoking the next child; preserved code/status identify the cause. | Pending |
| BATCH-09 | Missing payment/VAT configuration, wrong context or failed result/metadata save/commit. | Stop after the first child with SYNC.BLOCKED. No later Exact write is attempted. | Pending |
| BATCH-10 | Ordinary Exact customer validation returns HTTP 500. | Count the failed record and continue; do not treat every HTTP 500 as global service unavailability. | Pending |
| BATCH-11 | Return the LIMIT-08 child error on first, middle and last selected record. Also simulate QUOTA_EXHAUSTED with status 0 and no blocked global, then HTTP 429 with a legacy HTTP_UNCERTAIN child code. | Immediately stop with ok=true/outcome=limited, accumulated processed/locked counts and failed incremented once for the rejected child. No next child call/navigation, no parent SYNC.BLOCKED, no automatic retry. Explicit code/status handling works without relying on the next iteration or global deadline. | Pending FileMaker run |
| BATCH-12 | Mock API worker code=QUOTA_EXHAUSTED/context={} at all three account call sites. At the batch boundary mock code=API.QUOTA_EXHAUSTED/context={} with an empty session global and several selected customers. Repeat at first/middle/last customer. | Account preserves quota classification as API.QUOTA_EXHAUSTED. Batch returns ok=true/outcome=limited, counts the failed child once and exits before navigation or another child call, despite missing diagnostics/global. Ordinary API.REQUEST_FAILED with empty context remains a record failure. | Pending FileMaker run |

12 December 2026 offline verification of the HTTP 429 correction: FMLint reports
no errors for all five changed XML scripts; warnings concern existing custom
function recognition, documentation and export structure. Nine status/native-code
combinations and six batch code/status combinations passed by evaluating the
relevant XML guard expressions outside FileMaker. XML inspection confirmed quota
classification precedes transport uncertainty, immediate Response.Capture at all
three API calls, propagation of child code/status without native-error copies, and immediate
batch-loop exit after counting a quota-rejected child. Changed calculations agree
between HR and XML. These checks do not execute FileMaker, HTTP or record commits;
the FileMaker cases above remain pending.

Native-error ownership follow-up: inspect/mock HTTP 429/native 10 and transport
failures in both HTTP workers. Expected: immediate FMError.Set captures the
original code/detail/step/line, which Error.Safe includes through Error.Make in
error.fmError; no intervening FMError.Clear or recapture before error creation.
For accepted HTTP 204/native 10 and the first recovered HTTP 401/native 1627,
expect FMError.Clear before returning/continuing, so later quota/token errors do
not inherit that handled native error. A second authentication rejection retains
its own captured native error in AUTHORIZATION_REQUIRED. Force Open URL to fail
and verify BROWSER_OPEN_FAILED includes its captured fmError with no native code
in context. These native FileMaker execution checks remain pending.

12 December 2026 quota-diagnostics offline checks: FMLint reports no errors for
Exact.API.Request (32 warnings reviewed). Every active XML calculation matches
the HR source. Structural checks confirm both quota branches exit the request
and outer loops into one diagnostic/error creation before the one logger call,
with immediate native capture retained and no duplicate quota branch. UTC epoch
arithmetic/component-format reference cases cover milliseconds, UTC midnight,
year boundaries and leap day, including the documented 60-second fallback.
These are offline checks; LIMIT-10 through LIMIT-14 require FileMaker execution.

12 December 2026 follow-up: the user reported all selected customers continued
to fail on 429 and the API error context was empty. Two JSONDeleteElement calls
had invalid argument counts, which the earlier FMLint/structural checks missed.
They now use nested two-argument calls. The account worker preserves quota as
API.QUOTA_EXHAUSTED; the batch recognizes it directly, without depending on
context or global state. Five executable offline regression tests pass: fixed
function argument counts (including rejection of the old expressions), JSON
header/state projections, quota-code propagation at all three call sites,
context-independent batch exit, and HR/XML calculation agreement. FileMaker
installation and LIMIT-15/BATCH-12 execution remain pending.

| ID | Setup/action | Expected result | Actual result / pass-fail / run date |
|---|---|---|---|
| STATUS-01 | Verified update/create. | Entire exact_lastSyncResult field equals OK, with no JSON wrapper or extra text. | Pending |
| STATUS-02 | Handled validation/API failure. | Entire field equals FAILED; hash/time unchanged; details are in the framework log. | Pending |
| STATUS-03 | Uncertain/unverified create; invoke again. | Entire field equals CHECK_CREATE. A known candidate UUID is retained. The next invocation makes no HTTP and requests reconciliation. | Pending |
| STATUS-04 | Occupied record or failed native status commit. | Previous field value stays unchanged; no false claim of a newly saved status. A lock is an expected returned outcome, not a stored failure. | Pending |

Payment and VAT come directly from the provided global fields and are not changed.
No stored payload, result JSON, pending object or snapshot replay belongs to this
implementation. Record sanitized observations only; static checks do not prove
native FileMaker locking or real endpoint behavior.

### Millisecond timing regression checks

All FileMaker runs below remain pending. The active scripts use UTC **Unix
milliseconds** for stored durations/deadlines and comparisons. Raw OAuth HTTP
responses keep their documented seconds-based values. FetchAccounts is retired;
do not run its historical cases for this implementation.

| ID | Setup/action | Expected result | Actual result / pass-fail / run date |
|---|---|---|---|
| MS-01 | Read a valid old encrypted package without timeUnit, with obtained_at=1700000000, expires_in=600, expires_at=1700000600 and refreshNotBefore=1700000570. | Normalized values are 1700000000000, 600000, 1700000600000 and 1700000570000 with timeUnit=unixMilliseconds. Tokens unchanged. | Pending |
| MS-02 | Read the same package already marked unixMilliseconds twice. | No multiplication or drift; values remain identical. Unknown timeUnit is rejected. | Pending |
| MS-03 | Freeze current time immediately before/at obtained_at+570000, refreshNotBefore and expires_at. | Before threshold reuse valid token; at threshold renew; explicit future deadline still blocks renewal; expired/rejected token is never reused. | Pending |
| MS-04 | Token response expires_in=600 and early refresh Retry-After=454. | Stored duration=600000 and expiry=receipt+600000; early deadline=receipt+454000. Missing Retry-After fallback=Max(expiry, receipt+60000). | Pending |
| MS-05 | Quota Remaining=0 with reset=1796947200000. | Store that reset unchanged; block before it, allow at/after it. | Pending |

| ID | Setup/action | Expected result | Actual result / pass-fail / run date |
|---|---|---|---|
| MS-06 | Evaluate FileMakerToUnixMs(GetAsNumber(Timestamp(Date(1;1;1970);Time(0;0;0)))*1000), then the same input+1. | 0 and 1 Unix milliseconds; no unit conversion or precision loss. | Pending |
| MS-07 | Inspect all active quota/OAuth comparisons. | Current time comes from FileMakerToUnixMs(Get(CurrentTimeUTCMilliseconds)); no inline epoch constants or division by 1000. | Pending |

### Offline batch-flow verification

The updated batch XML was executed in an offline control-flow harness with mocked
FileMaker/framework primitives and child responses. Six scenarios passed: mixed
success/failure/locked results, all children failing, quota reached before the next
record, quota already exhausted, an empty find, and navigation failure after a
child failure. Normal record failures did not populate parent error state; a
navigation failure did. Selected layout and child/logger references were preserved.
This verifies aggregation/control flow only; native FileMaker execution remains
pending in the BATCH cases above.

### Critical-error offline regression verification

Twenty-four mocked XML-flow cases passed after adding critical classification:
the six existing batch-flow cases, each of the four auth/token/transport worker
codes, HTTP 401/403/502/503/504, four shared configuration/context/persistence
codes, four ordinary record error codes, and an Exact business-validation HTTP
500. Each critical case invoked only the first child and returned SYNC.BLOCKED;
ordinary record failures and lock outcomes continued. This remains offline
control-flow evidence, not native FileMaker or live OAuth/API execution.

### Verification field projection

The account worker's verification GET now sends a query object with `$select`:
`ID,Code,Name,AddressLine1,Postcode,City,PaymentConditionSales,GLAccountSales,SalesVATCode,IsSales`.
This GET runs only after PUT. POST uses its returned account object directly, including Status C, and makes no follow-up GET. Both paths share the customer hash, identity and financial/sales checks.
Static field-coverage/FMLint checks passed; the projected request still needs its
Postman/FileMaker readback check. Earlier successful unprojected GETs are not
recorded as proof of this exact projection.

11 December 2026 offline checks: XML lint has no errors; call-guard inspection confirms linked PUT uses two calls, new POST uses two calls, and a missing UUID resolved by lookup followed by PUT uses three. POST skips the GET branch even when its response exhausts quota; the shared verifier still checks its account data. Response capture and the single lock/final commit are preserved. Native FileMaker execution of this revision is pending.

| ID | Setup/action | Expected result | Actual result / pass-fail / run date |
|---|---|---|---|
| SELECT-01 | Inspect the verification request after a designated PUT, then run its GET with the same `$select` in Postman/FileMaker. | Only the ten listed account properties are requested; d remains the single account object; verification can finish. Server-generated metadata is permitted. | Pending |
| SELECT-02 | Inspect/run verification after a designated POST. | Only lookup GET and POST are sent; verify the returned d object, including Status C, then save UUID/hash/time/OK without another API request. | Pending |
| SELECT-03 | Mock a successful POST whose rate headers report zero remaining calls. | Verify its returned account and save OK without calling the API again. No minimum-two-calls check is introduced. | Pending |
| SELECT-04 | Mock POST 201 with a missing/mismatched returned Code, Name, address, settings or Status; separately omit ID. | No fallback GET or POST retry. Incomplete/mismatched account data saves CHECK_CREATE and a known UUID where available, keeping verified hash/time unchanged; missing ID raises CREATE_UNCERTAIN. | Pending |
| SELECT-05 | Mock PUT 204 followed by GET 200 with matching account data; separately block the GET on quota. | PUT still uses GET verification. Matching data saves OK; blocked GET keeps the previous hash/time and saves FAILED. | Pending |
