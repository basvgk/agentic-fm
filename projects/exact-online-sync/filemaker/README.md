# FileMaker sync flow

OAuth/cache scripts, the HTTP quota gate and two account-sync scripts are ready for review and binding. Existing Exact accounts are linked to KLANTEN, as confirmed by the user. Installation and account-write execution remain pending. Use the existing CRM and the native FileMaker HTTP, cURL and JSON functions. [FileMaker script index](scripts/INDEX.md) · [Exact commands and response rules](../docs/EXACT_API.md) · [Field mapping](../mapping/accounts.csv) · [FileMaker acceptance tests](tests/TEST_CASES.md)

## Authorize and call Exact

See the [OAuth authorization flow](Exact%20Online%20OAuth%20authorization%20flow.md) for the production callback, shared dispatcher, credential storage and implementation placeholders.

1. Route Exact REST through `Exact.API.Request`. Its draft validates the fixed HTTPS destination,
   method/path/query/body, enforces session quotas and calls the token worker in the
   same session. All integration jobs run serially. ExactSync.FetchAccounts is retired.
2. EnsureToken reads the encrypted session cache first. Only missing/invalid data or a rejected API
   token loads the package directly from the Users record. Missing/invalid saved data requires
   manual authorization. A newly issued pair overwrites the old data without validating the old JSON.
3. Before saved `refreshNotBefore`, or otherwise `obtained_at + 570000`, reuse an unexpired access token.
   At/after the deadline refresh automatically. Local expiry or a rejected API token bypasses the nominal 570-second threshold, but never an explicit saved early-refresh deadline. Token exchanges must not overlap; there is no marker
   or explicit refresh lock. See the [cache/recovery design](Exact%20Online%20OAuth%20authorization%20flow.md#credential-record-and-recovery).
4. On early refresh (HTTP 400), retain the pair and persist Retry-After as a deadline. Without a valid
   header retain a future override, otherwise use Max(expires_at, receipt + 60000). Never reuse an API-rejected
   token, even if its local expiry is in the future. New pairs clear the previous override.
5. On the observed API 401 signature, reload/recover once and retry once. Definitive token rejection
   returns an actionable manual-authorization message. Temporary service failures/early refresh are
   separate outcomes. No automatic replay follows uncertain HTTP writes or token exchanges.
6. Successful ensure data is plaintext `{ "accessToken": "..." }`. Parents must hash sensitive
   parameter/result values before Error.Safe. Record and session-cache packages remain encrypted.

For a confirmed HTTP 204, FileMaker native error 10 is an expected empty-response
condition. The API worker accepts that exact pair and returns HTTP 204 to the
account script; it does not refresh, replay the write or report HTTP_UNCERTAIN.
All other unexplained native errors keep their previous classification. The
account script must still GET and verify the stored values before saving OK/hash/time.
[Claris Insert from URL notes](https://help.claris.com/en/pro-help/content/insert-from-url.html)
explain that native error 10 can occur when the expected response has no content.

A parsed final HTTP 429 takes precedence over the generic native-error check,
including the observed `httpStatus=429, nativeCode=10`. The worker updates session
quota state and returns `QUOTA_EXHAUSTED` without authentication recovery or replay.
`Exact.Account.Sync` preserves the API error code and HTTP status in
its own error context at lookup, write and verification boundaries. `SyncPending`
recognizes the child quota code or HTTP 429 immediately and returns
`ok=true, data.outcome="limited"`, including on the last selected record. The
quota-rejected child counts once in `failed`; no next customer is invoked.

Native errors belong to the detecting script’s `error.fmError`. Capture immediately
with `FMError.Set`; retain that captured object until `Error.Safe`/`Error.Make`
creates the application error. Use `FMError.GetCode` for classification without
copying native codes into context or parents. Clear only handled native errors
before continuing, including accepted empty HTTP 204 responses and the first
401 authentication rejection when recovery will follow. Do not recapture at
application-error creation: intervening steps would lose the original location.
The same ownership applies to token requests and browser-launch failures.

## Sync one customer

Run the account scripts from table occurrence `T02_KLANTEN` and use `T02_KLANTEN::id` as the permanent CRM key. The parent selects work with `tag_exact_outOfSync=1`. The child does not check the tag: it locks and sends every record the caller supplies. Validate the code, mandatory Name and configuration locally. Send only the mapped CRM values to division `2611356`. Code changes, DELETE, writing Exact master data back to CRM, webhooks, middleware and new framework layers are outside scope.

`Exact.Account.Sync` takes one native record lock with Open Record/Request before reading the payload
values or sending any API request. The parent alone filters on the tag. It holds that lock through
lookup, write, readback and the final commit; there are no intermediate commits.
Native error 301 returns `ok=true, data.outcome="locked"` without an API call,
field change or error log. The batch counts it and continues. Other lock failures
are actual errors. Caller edits must be committed before entering this script.

Selection belongs entirely to `Exact.Account.SyncPending`: it finds
`tag_exact_outOfSync=1`. `Exact.Account.Sync` does not test the tag or an eligibility
field and has no force/skip option. After acquiring the lock it reads the current
customer values, builds one payload, calculates its hash once, and sends PUT or
lookup-before-POST. Verify the POST response directly; only PUT needs a verification GET.

| Record state | Requests and action |
|---|---|
| Existing UUID | PUT to the trusted link, then GET verification. No preliminary identity GET. |
| No UUID, one code match | Fresh all-Accounts lookup supplies UUID; PUT, then GET verification. A changed Name is allowed; do not require the old Exact Name to equal the new CRM Name. |
| No UUID, complete zero matches | Fresh code lookup permits one POST; verify its returned account directly, without another GET. Lookup and POST cannot reserve the code against another Exact writer. |
| Duplicate/incomplete/failed code lookup | No POST/PUT; save FAILED and log the actual error. |
| CHECK_CREATE saved from a previous attempt | No API request; reconcile the previous creation before changing this status and retrying. |

The returned POST account or PUT verification GET validates identity, customer hash, mapped financial values and IsSales,
plus Status C for create. The five customer values are not compared again field
by field. Only a verified write updates exact_hash and exact_lastSync. A confirmed
POST candidate UUID can be saved on failed verification together with CHECK_CREATE;
that status blocks any further write until reviewed. Mapped CRM values are never
replaced by Exact data. The tag cannot detect later direct Exact edits without a GET.

## Initial sync of approximately 36,000 customers

Historical design: the existing accounts are now linked. **ExactSync.FetchAccounts
is retired and must not be used.** The current account scripts do not depend on
the inventory worker. The design below is retained for reference.

Decision, 10 December 2026: the user estimates 36,000 FileMaker customers and a
slightly larger Exact account population of the same order. Fetch the complete
Exact account inventory once with **Sync Accounts**, then match locally. Do not
build long OR-filters from all FileMaker codes. Most accounts are relevant,
filters add request/URL handling, and Sync only permits Timestamp filtering.
Read all account types, including suppliers/prospects. Commands, pagination and
the distinction between Bulk and Sync belong to the [API reference](../docs/EXACT_API.md#reading-accounts-in-pages-for-initial-sync).

This is a proposed FileMaker design, not an installed or executed sync. The
read-only Postman gate comes first. The ordinary one-customer flow above remains
the recovery path; the one-time initial sync may substitute a verified staged lookup
and, after its additional gate passes, grouped readback.

### Stage the inventory once

At this size, use **one proposed helper table**, `ExactSync`, rather than
repeatedly scanning a 36,000-element JSON array. This table provides indexed
lookups and survives a Server session ending, quota stops and a multi-day first
sync. This table is used only for this one-time initial sync in the fixed
administration. The user supplied the [field export](schema/ExactSync.fields.xml)
and confirmed TO ExactSync. Those references are bound directly; this project
does not use Push Context.

| Proposed cache field | Purpose |
|---|---|
| `accountUUID` (Text, unique/indexed) | Exact ID and the table's key. Upsert by this UUID when replaying a page; no separate cacheKey is needed. |
| `accountCode` (Text, indexed) | Code after removing only Exact's leading ASCII space padding; preserve leading zeroes. This index is not unique, so conflicting codes remain detectable. |
| `accountJSON` (Text) | Only Timestamp, ID, Code, Name, AddressLine1, Postcode and City, for identity and shared-CF comparison. Keep customer data out of logs and Git. |
| `observedAt` (Timestamp) | Host time when this account version was read; used for exact_lastSync when establishing an already-equal baseline. |

These are the only four fields required in the helper table. No campaignID,
division, composite key, separate rowVersion or stored customerHash field. Read
Timestamp from accountJSON and calculate the hash through ExactAccountHash when
comparing. The administration stays fixed in the existing API configuration.

The retired `ExactSync.FetchAccounts` implementation is retained unchanged as
historical source. Its checkpoint and staging flow are not part of the current
account-write implementation.

Start with an empty helper table and reset progress **once before the first
inventory request**. Resume keeps both the table and progress. A deliberate full
restart before writes resets both together; it must not mix an old partial
inventory with a new one. After writes begin, resolve pending operations before
replacing the inventory. No extra generation field is needed.

1. Validate eligible CRM records, unique permanent keys and duplicate customer
   codes locally before writes. An excluded CRM record is not a write candidate.
   Loading a shared Exact inventory does not make excluded customers eligible.
2. Read the initial endpoint and follow every validated continuation. Process one
   page at a time; normalize the indexed code and upsert the selected JSON by UUID.
   Calculate customer hashes only when comparing. The same UUID may be
   seen again after a concurrent Exact change: retain its newer version. Multiple
   UUIDs with one code remain separate rows.
3. Commit every row from a page before committing the next-page checkpoint.
   If interrupted, replay that page; never checkpoint ahead of rows. A cursor and
   its staging dataset must always stay together. Validate cursor precision in
   FileMaker before enabling this path. No numeric round-trip through a float.
4. Only set `inventoryComplete = true` after the terminal page and all row commits.
   Compare the entire eligible CRM population after that point. A failed or
   incomplete inventory cannot establish absence or initiate any customer write.
5. Freeze the completed inventory watermark as `W0` before the first write.
   Record that the scan is observational: Exact can change while it is read.
   Following an expired/invalid continuation, restart the inventory as an explicit
   fresh load into an emptied helper table before writes, resetting progress at
   the same time, or use proven Timestamp resumption with the retained table.
   Never silently treat the remaining pages as an empty result.

### Match and classify locally

Perform indexed finds using accountUUID or accountCode. Do not use a
36,000-by-36,000 nested loop, one HTTP lookup per existing customer, or one
ExecuteSQL query per row. Existing CRM field calculations remain authoritative.

| Local result | Action |
|---|---|
| Stored UUID resolves to the same code | Use that account; never relink by code if the UUID is missing or points elsewhere. A missing cached UUID is an exception for individual GET/recovery. |
| No UUID, exactly one code match and identity checks pass | Link to that UUID. Apply the previously approved code/identity contract, with no fuzzy-name matching. Conflicting identity needs review. |
| Duplicate code in either eligible CRM records or Exact | Block the affected customer; no automatic link or write. |
| All five customer fields already match | No PUT. Save the verified customer-data hash/link and observation time after checking the current CRM values still match the frozen comparison. This establishes no financial-setting or sales-status verification. Missing local hash alone is not a reason to rewrite Exact. |
| Five customer fields differ | Freeze a payload and schedule the normal single-account PUT. The outgoing mapping still includes the configured financial settings. The seven-field inventory cannot detect changes in those settings or sales flags; an intentional settings resync is a separate explicit action. |
| Code absent from complete inventory | Candidate for create only. Immediately before POST, run the existing fresh all-Accounts code lookup. If one match appeared, link/compare; if ambiguous, stop; if definitively empty, commit the create guard and POST once. This lookup reduces the stale-inventory risk but does not reserve the code. |

Never set exact_hash to a new CRM hash merely to initialize all tags. For rows
already identical, the cache is GET evidence and its hash may establish the
initial baseline without a write. Use `observedAt` for exact_lastSync in this
case, rather than pretending a days-old cache was just reread. A fresh live CRM
edit must remain due. Per the user's 10 December follow-up, initial download and
matching cover only the five customer values and identity. The omitted globals,
IsSales and Status are not fetched or used as initial change triggers. A linked account's changed Code is
blocked, not sent as a PUT or used to create another account.

### Write in resumable groups and verify together

First implement the inventory/local comparison with ordinary per-account GET
verification. Add the grouped optimization only after the Postman change-visibility
gate proves it works. The minimal seven-field inventory is insufficient for full
payload verification after writes: retain individual GET or separately prove an
expanded readback selection. Keep both paths in the same one-customer routine; a small
initial-sync coordinator supplies staged evidence and controls verification.

For grouped verification, start the pilot with at most 10 writes; after acceptance,
use groups of up to **250**, stopping sooner at a quota boundary. They are still
sequential single-account writes, not an atomic bulk update.

- Before **each** write, commit durable pending state on its CRM record:
  operation, known UUID or create guard, expected code, frozen customer hash and
  expected financial settings/IsSales (plus Status C for create). Keep the last
  verified hash/time unchanged. This state is required for PUT as well as POST
  because verification is deferred. Abort the write if the guard commit fails.
- After a confirmed POST, persist its candidate UUID immediately. An uncertain
  POST without a persisted candidate remains blocked for controlled recovery.
- After the group, request Sync Accounts after the last fully applied verification
  watermark (initially W0). Consume all pages and update staging by UUID/version.
  Exact activity by other users is included; filter pending UUIDs locally.
- Verify a pending write against a returned account version from a GET made after
  that write completed, not against an old cached row. Require the exact UUID,
  code, shared CF hash and every frozen financial setting/flag. Finalize only on
  a complete match and a successful CRM metadata commit. Use the read's observation
  time for exact_lastSync. Concurrent later CRM edits remain due.
- A pending UUID absent from the returned delta is **not** verified. Use the normal
  GET-by-UUID fallback. A mismatch or missing/deleted account blocks the record;
  never replay a write to fix an unexplained response. A timeout/crash resumes by
  verification of the committed pending state before any new writes.
- Do not advance the delta cursor until its page is durably applied and accounts
  from that page have either been finalized or retain their version/observation
  and pending evidence for later verification. A successful GET whose quota header
  reaches zero can still be applied locally; send no further request afterwards.

If this one-time sync spans days, retain the helper table and pending records. Resume
pending verification first; do not download all accounts again just because a
new session starts. Treat a confirmed division move as an invalidation of the
saved cursor and require reconciliation before restarting. The staging cache
is never evidence for blindly recreating a deleted account. After completion,
the temporary table and progress are no longer used by normal per-customer sync.
No permanent mirror or deletion-feed implementation is part of this setup.

## Stop and resume

| Condition | Action |
|---|---|
| Another session holds the customer lock (301) | Send no API request. Leave the record unchanged, count it as locked and continue the batch. The next scheduled find includes it again if still due. |
| Quota exhausted | The API worker stops before another request. End the batch; its limits remain Unix milliseconds in the session global. |
| PUT/readback fails | Keep the verified hash/time unchanged, save FAILED and log the error. A later run sends the current CRM payload again to the existing UUID. There is no stored payload/replay state. |
| Handled uncertain POST or failed create readback | Save CHECK_CREATE and a known candidate UUID if available. Reconcile Exact before changing the status. Do not automatically create again. |
| Final FileMaker write/commit fails | Revert local metadata/status changes and release the lock; log the failure. No new status can be promised when its save failed. Reconcile any Exact write before retrying. |
| Process crashes after POST before final commit | The lock-held design has no durable pre-POST guard. Inspect Exact before restarting that customer; a result cannot survive a commit that never happened. |

### Which errors stop the batch?

| Failure | Batch action |
|---|---|
| Native record lock 301 | Count locked and continue; no API call or parent error. |
| Customer-specific validation, duplicate code, reconciliation or verification error | Count failed and continue; the child owns the record error/log. |
| OAuth/token unavailable or unusable | Stop immediately with parent error SYNC.BLOCKED. No further record or API call. |
| Unconfirmed transport, HTTP 401/403 or gateway/service HTTP 502/503/504 | Stop with SYNC.BLOCKED; do not repeat it for the remaining records. |
| Missing shared configuration, wrong execution context, or inability to save/commit sync results | Stop with SYNC.BLOCKED to avoid repeating the same problem or making further untracked writes. |
| Quota exhausted | Stop as limited; this remains an expected outcome, not SYNC.BLOCKED. |
| Parent layout/find/navigation error | Stop with its own parent error code. |

The account worker preserves the final HTTP status in error.context.httpStatus
and the API worker's stable code in error.context.childErrorCode. The parent
also recognizes the account worker's `API.QUOTA_EXHAUSTED` code directly.
Quota classification therefore remains available when diagnostic context or the
session global is empty. The account worker maps the API worker's
`QUOTA_EXHAUSTED` to that code at lookup, write and verification calls; other
API errors retain `API.REQUEST_FAILED`. The parent returns `limited` immediately
after counting the failed quota call, before navigating to another customer.
It also accepts legacy child context/status classification. AUTH.TOKEN_FAILED covers
failure anywhere below EnsureToken, including an expired token that cannot be
refreshed; AUTHORIZATION_REQUIRED and TOKEN_RESULT_INVALID are also critical.
Classification uses codes/status, never localized message text. HTTP 500 is not
blanket-classified as a global service failure because Exact uses it for customer
validation errors; see the [observed API behavior](../docs/EXACT_API.md#rest-commands).
The parent records the child/API code and status in its own SYNC.BLOCKED context.
The saved exact_lastSyncResult field remains the same minimal text status.

## Script and state contracts

| Proposed script | Contract |
|---|---|
| `ProcessAuthExternal` | Existing FileMaker Pro entry point. Dispatch the plaintext Exact callback to the worker in the same session and route Google callbacks through the Gmail path. |
| `Exact.OAuth.Authorize` | Create the session-local Exact attempt in FileMaker Pro and open browser consent. |
| `Exact.OAuth.EnsureToken` | Read the cache or record and select an access token. Call RefreshToken when due. |
| `Exact.OAuth.RefreshToken` | Request renewal and determine whether the returned token can be used. |
| `Exact.OAuth.ExchangeCode` | Validate and consume the callback state and exchange the initial code. |
| `Exact.OAuth.TokenRequest` | Shared token endpoint request, HTTP classification and direct record save. |
| `Exact.API.Request` | Accept method, relative path, query object and optional body. Validate inputs and destination. Use native Insert from URL/cURL. Private HTTP result has numeric `httpStatus` or null, `body` as JSON/text/null, relevant `headers` as text, and a safe `transportError` that preserves any known final status. Capture Reason, Retry-After and all quota headers case insensitively. The caller validates the exact status and JSON shape for the command and rejects unexpected responses. |
| `Exact.Account.Sync` | Current committed T02_KLANTEN record selected by the caller; no tag check. No navigation. One record lock through HTTP; individual GET verification; final commit saves metadata and a plain-text status. |
| `ExactSync.FetchAccounts` | Retired historical script; do not install or run. Not a dependency of customer sync. |
| `Exact.Account.InitialSync` | Proposed coordinator for one complete paged inventory, local classification and resumable initial write groups. Reuse Exact.API.Request and Exact.Account.Sync; do not create a second write implementation. |
| `Exact.Account.SyncPending` | Server-only entry: use existing payment/VAT global fields, find tag=1 records, invoke Sync serially. Return processed/locked/failed counts and quota; continue after ordinary record errors, stop on critical child errors, batch-level errors or exhausted quota. No schedule is created. |

See the [OAuth call diagram](Exact%20Online%20OAuth%20authorization%20flow.md#script-calls). The single-record and Server batch drafts are available in the index; staged/grouped coordination remains design only. Reuse the existing callback entry point and suitable calculations and validation. Share the payload calculation if needed to keep request construction and fingerprinting consistent.

The private `headers` keys are `wwwAuthenticate`, `reason`, `retryAfter`, `rateLimitLimit`, `rateLimitRemaining`, `rateLimitReset`, `rateLimitMinutelyLimit`, `rateLimitMinutelyRemaining` and `rateLimitMinutelyReset`. An empty header value means absent. An empty `transportError` means the exchange completed. A complete zero-match lookup has `httpStatus` 200 and `body` equal to `{"d":[]}`.

Use `Param.Make`, `Response.Capture`, `Response.Make` and immediate native error capture with `FMError.Set`. Keep raw token responses and full customer bodies inside the operation that uses them. Pass plaintext business inputs/results where needed; create sanitized error snapshots with Error.Safe. Return `ok: false` with a stable error code and safe context for actual failures, using the existing logger. A successful sync returns `{"schemaVersion":1,"ok":true,"data":{"outcome":"synced"},"error":{}}`. [FileMaker error framework](../../../agent/docs/knowledge/error-framework.md) · [Insert from URL](https://help.claris.com/en/pro-help/content/insert-from-url.html) · [cURL options](https://help.claris.com/en/pro-help/content/curl-options.html)

| FileMaker field | Type and purpose |
|---|---|
| `exact_UUID` | Existing normal Text field, supplied field ID 116. Exact account UUID; never the ledger UUID. A CHECK_CREATE status means a returned candidate still needs review. |
| `exact_hash` | Existing normal Text field, supplied field ID 117. Lowercase SHA-256 hex of the last successfully verified customer snapshot. Written by sync only after GET verification; no auto-enter calculation. |
| `exact_lastSync` | Existing normal Timestamp field, supplied field ID 118. Host timestamp of the last successfully verified sync; save together with exact_hash. Failures leave the previous successful timestamp unchanged. |
| `exact_lastSyncResult` | Normal Text field storing only OK, FAILED or CHECK_CREATE. See the exact contract below; no JSON, result wrapper or pending object. |
| `tag_exact_outOfSync` | Existing Number calculation, supplied field ID 119. Replace its TODO with the [calculation](calculations/tag_exact_outOfSync.calc). Returns 1 when exact_UUID or exact_hash is empty, or the current five-field hash differs; 0 otherwise. CHECK_CREATE is a separate manual-review guard, not a work-selection field. Can be stored if all five source fields support storage and are in the same base table. |

Keep the existing CRM customer code field as the sole code field.

## exact_lastSyncResult values

`T02_KLANTEN::exact_lastSyncResult` is **plain Text**, not JSON. Its entire content
is one of these values, with no additional payload:

| Stored text | Meaning | Next action |
|---|---|---|
| *(empty)* | No outcome has been saved yet. | Use the due tag to select work. |
| `OK` | The write and GET verification completed and FileMaker committed the result. | No action unless the tag becomes due again. |
| `FAILED` | An attempted sync failed. Verified hash/time remain unchanged. | Inspect the existing framework error log. A due record can be retried on a later run. |
| `CHECK_CREATE` | A POST may have succeeded but its outcome/readback was not verified. | Review Exact and the candidate UUID/error log. Resolve the link, then change the status before retrying. The script blocks writes while this value remains. |

A locked record keeps its **previous** saved value; locking is a
transient returned outcome, not a stored status. A failed result save also leaves
the previous value. Therefore the field describes the last outcome that could be
saved; it is not a history or a claim that the latest batch visited that customer.
No error message, customer payload, hash snapshot, timestamp or recovery JSON is
stored in this field. Detailed errors belong to the existing error framework.

The script's **returned value remains the framework JSON envelope**. It is not
stored in this Text field. For example, an occupied record returns:

```json
{"schemaVersion":1,"ok":true,"data":{"outcome":"locked"},"error":{}}
```

Returned `data.outcome` is synced, locked or failed. The server batch
reports `data.locked` and `data.failed` separately and continues after locked or
failed records. Child errors retain their own error.code and log; the parent does
not create a second error for each failed record. A normal traversal returns
`ok=true, data.outcome="complete"` even when failed>0. This means all selected
records were visited, not that every customer synchronized. A quota stop returns
`ok=true, data.outcome="limited"`. A critical child failure or a parent layout/find/navigation failure
returns ok=false; the final Error.Get check applies to those batch-level errors.

## Hash and change detection

The 10 December 2026 field export replaces the preliminary metadata names with the existing names above. All `g_` fields are globals. Per user instruction, globals are excluded from the hash. Use one custom function for FileMaker and Exact values:

`ExactAccountHash ( code ; name ; addressLine1 ; postcode ; city )`

The [complete CF source](custom-functions/ExactAccountHash.fmfn) is ready to create manually in Manage Custom Functions. Create the five parameters in exactly that order and paste the complete calculation including its explanatory comment. It has no other CF dependencies. Installation and FileMaker execution are pending. A custom-function clipboard XML export must be captured from FileMaker after installation; its proprietary wrapper has not been inferred or fabricated.

The CF constructs a JSON array with five explicitly typed strings in this order: Code, Name, AddressLine1, Postcode, City. JSON preserves empty positions and escapes quotes, returns and delimiters. It then returns `Lower ( HexEncode ( CryptDigest ( canonical ; "SHA256" ) ) )`, exactly 64 hexadecimal characters. Apply `Trim ( GetAsText ( value ) )` to all five values before building the array. Preserve case, internal spaces, accents and significant leading zeroes; never convert Code to a number. The request trims these same five customer values and the payment/VAT codes; readback uses the same normalization. The array contains no globals, UUIDs, timestamp, tag, IsSales or Status. After updating the CF, customers whose old hashes included surrounding spaces may become due once. Recalculate their verified hashes through sync; never blindly replace them with current CRM hashes. [Claris CryptDigest](https://help.claris.com/en/pro-help/content/cryptdigest.html) · [JSONSetElement](https://help.claris.com/en/pro-help/content/jsonsetelement.html)

The [single-account script](scripts/new-and-updated/Exact.Account.Sync.txt) freezes
the mapped payload and its ExactAccountHash before HTTP. It verifies readback
property types, normalized Code, hash, financial defaults and sales flag (and
Status C for create). Only matching returned account data commits the verified hash/lastSync and OK status. The record
lock prevents another session from changing CRM values during these requests.

For `tag_exact_outOfSync`, replace `//TODO` in Manage Database with [tag_exact_outOfSync.calc](calculations/tag_exact_outOfSync.calc). Select result type Number. The unqualified field references bind to the same customer table as the supplied calculation context `T09b5_Subopdrachten_Opdrachten_KLANTEN`. The sync scripts retain the earlier agreed `T02_KLANTEN` context; confirm both TOs reference that same base table. The calculation does not use globals, variables or related fields. Keep storage enabled only if the underlying `exact_` source calculations also permit it. This tag is the only work-selection criterion.

Changing only a global leaves the tag unchanged. A financial-default change alone does not select new work; deliberate resync handling is outside the tag-only batch. Read payment/VAT from the provided global fields without overwriting them. Their intended values must be available in each execution session, including Server; Sync rejects missing values before HTTP. The ledger mapping uses the already tested fixed UUID, not the exported ledger account number.

For customer sync, use supplied field/script exports and confirmed TO names; do
not request Push Context. The user confirmed exact_lastSyncResult as the KLANTEN
plain-text status field and the existing payment/VAT global fields as the source
of financial codes. Those references are direct. Select the remaining API/child
script and Server layout targets in the [installation guide](scripts/REPLACE_INSTRUCTIONS.md#install-account-writes-and-the-server-batch).
Verify ID-0 bindings when pasting; the new field's numeric ID was not supplied.
Live-write approval remains required.

## Session rate limits

Per user instruction (11 December 2026), `Exact.API.Request` owns one **unencrypted**
global, `$$EXACT.API.LIMITS`, for division 2611356. Account sync and Server batching
call that worker; callers do not duplicate parsing. It checks quota
before token acquisition and each REST attempt, including the 401 replay, and
captures headers before HTTP/transport classification, including on errors.
A successful response that uses the final call is still applied locally.

| JSON key | Value |
|---|---|
| dailyRemaining / minuteRemaining | Header count as text; empty means not observed. |
| dailyReset / minuteReset | Numeric **UTC Unix milliseconds**, directly from the reset headers. Minute fallback is receipt + 60000 milliseconds. |
| blockedUntil | Later exhausted-window deadline in Unix milliseconds; compare with FileMakerToUnixMs ( Get ( CurrentTimeUTCMilliseconds ) ). |
| operatorPause | True for exhausted daily quota without usable future reset, or unclassified HTTP 429; requires operator review. |
| responseHeaders | Last response's seven allowlisted quota/Retry-After header values, as received. Missing values are empty strings; this snapshot does not inherit older header values. |
| observedAtUnixMs / lastHttpStatus | UTC Unix milliseconds when that response was processed, and its parsed HTTP status (0 if unavailable). Older session objects may lack these diagnostic keys. |

The [Exact quota contract](../docs/EXACT_API.md#quota) owns header meanings and
fallback policy. Missing headers preserve prior observations. Do not clear the
global at script start. After a deadline, a later invocation may request again;
there are no pauses, sleeps, polling requests or quota probes. Quota errors include
both numeric deadlines and readable UTC times as described below.
After checking the actual quota, an operator may clear the global to release an
operator pause. New sessions start with unknown quota until their first response.

### Quota error diagnostics

Every `Exact.API.Request` error with code `QUOTA_EXHAUSTED` includes
`error.context.httpStatus` and `error.context.quota`. The worker constructs this
context before calling `Error.Safe`; native errors remain owned by `error.fmError`.

| Context field | Meaning |
|---|---|
| `quota.source` | `session_gate`: the next request was blocked before token acquisition/HTTP; `api_response`: an actual request returned HTTP 429. |
| `httpStatus` | 0 for the blocked next request; 429 for an API rejection. A previous response's status is separately identified below. |
| `quota.blockReason` | `operator_pause`, `reset_deadline`, or `http_429`. If the operator flag and deadline both block, the reason is `operator_pause`; the snapshot retains both. |
| `quota.requestsSentThisInvocation` | HTTP attempts already sent by this worker invocation. Normally 0 for an initial gate block; can be 1 when quota blocks recovery after a 401. |
| `quota.responseHeaders` | Raw `retryAfter`, `rateLimitLimit`, `rateLimitRemaining`, `rateLimitReset`, `rateLimitMinutelyLimit`, `rateLimitMinutelyRemaining`, `rateLimitMinutelyReset` from the last response. For `api_response`, these belong to the rejecting response; for `session_gate`, they are historical observations, possibly from an earlier invocation. No response body or authentication header is included. |
| `quota.lastResponseHttpStatus` | Parsed status associated with that header snapshot, or 0 if unknown. |
| `quota.sessionState` | Effective daily/minute remaining counts and resets, blockedUntil and operatorPause used by the gate. Unlike the raw headers, these retain earlier observations and can contain a computed minute fallback. |
| `quota.times` | `evaluatedAt`, `responseObservedAt`, `returnedDailyReset`, `returnedMinuteReset`, `dailyReset`, `minuteReset`, `blockedUntil`. Each contains numeric `unixMs` and readable UTC `utc`, formatted `YYYY-MM-DDTHH:mm:ss.SSSZ`, independent of the client's date format/time zone. |

An absent/zero/invalid returned reset has `unixMs=0, utc=""`; its original text
remains in responseHeaders. This avoids presenting a missing reset as a real
1970 timestamp. If the running session predates this logging revision, a gate
block still reports its effective sessionState; historical headers/observation
time are unknown until a response is observed by the revised worker. It does
not make a request to obtain missing diagnostics.

Each `JSONDeleteElement` call takes exactly two arguments. Removing several
diagnostic keys uses nested calls. Multi-key calls made the previous revision's
session-state and quota-context calculations invalid; both expressions are
corrected. The [offline regression checks](tests/test_quota_regression.py)
validate argument counts and quota propagation independently of diagnostic data.

For example, if Exact returns minute Remaining `0` without a minute reset at
`2026-12-12T08:30:47.560Z`, the existing fallback produces these log entries:

```json
{
  "returnedMinuteReset": { "unixMs": 0, "utc": "" },
  "minuteReset": { "unixMs": 1797064307560, "utc": "2026-12-12T08:31:47.560Z" },
  "blockedUntil": { "unixMs": 1797064307560, "utc": "2026-12-12T08:31:47.560Z" }
}
```

These are illustrative `quota.times` entries; they are not a recorded API response.

Globals are **session-scoped**: Pro and each Server/PSOS session do not share this
object. This is intentionally not a durable or cross-session quota registry. Do
not overlap integration runs; separate sessions cannot inherit an earlier run's
deadline. A caller may retain the batch's returned `data.limits` and seed the
global on its next invocation if required. Encrypted OAuth credentials are unchanged.

[FileMakerToUnixMs](custom-functions/FileMakerToUnixMs.fmfn) converts the current
FileMaker UTC millisecond clock to Unix milliseconds. Every active script uses
that CF; no script contains an inline epoch offset.
OAuth durations supplied in seconds are converted once at the HTTP response
boundary. See the [OAuth package contract](Exact%20Online%20OAuth%20authorization%20flow.md#credential-record-and-recovery)
for legacy package compatibility. Sync Accounts' Timestamp is an opaque row
version: never convert it as a date. XMFN capture/installation and runtime
verification remain pending.

## Implementation order

1. **Phase 3 — Authorization and HTTP.** Bind the direct credential targets and app configuration. Install FileMakerToUnixMs and the updated quota worker, Error.Safe and the corrected Error.Get source. Test the updated dispatcher with the existing callback parser for Exact and Gmail, then test exchange, decryption, refresh and denied or expired authorization on FileMaker Server. In division `2611356`, run the configured ledger check and an authenticated Accounts GET through the normal API path.
2. **Phase 4 — Single-record and initial sync.** Run the new read-only Sync Accounts Postman gate, bind the staging schema and first implement the read-only initial classification report. Prove ordinary single-record verification/recovery before approved writes. Then test grouped change visibility before replacing individual readback in initial mode. Confirm the schema and prove verification, conflict recovery and detection of intervening CRM changes. Repeat runs must skip unchanged data, avoid duplicate creation and leave unmapped Exact values intact. Use the [FileMaker acceptance cases](tests/TEST_CASES.md). Save one XML file per script in `scripts/new-and-updated/` and use the [replacement guide](scripts/REPLACE_INSTRUCTIONS.md) after review.
3. **Phase 5 — Schedule and rollout.** Select the interval using requirements and API limits. Show due and blocked status per customer, and document lock/crash and manual conflict recovery. Pilot a small approved set of existing customers and inspect both systems after each write. Enable new customers and the schedule only after a successful pilot. Disable CSV import after pilot approval. To roll back, disable the schedule, review unresolved issues and resume CSV import deliberately.
