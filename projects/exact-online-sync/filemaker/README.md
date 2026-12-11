# FileMaker sync flow

OAuth/cache scripts and the HTTP authentication-recovery draft are ready for review and binding. Shared quota persistence and customer sync remain in design. Use the existing CRM and the native FileMaker HTTP, cURL and JSON functions. [FileMaker script index](scripts/INDEX.md) · [Exact commands and response rules](../docs/EXACT_API.md) · [Field mapping](../mapping/accounts.csv) · [FileMaker acceptance tests](tests/TEST_CASES.md)

## Authorize and call Exact

See the [OAuth authorization flow](Exact%20Online%20OAuth%20authorization%20flow.md) for the production callback, shared dispatcher, credential storage and implementation placeholders.

1. Route Exact REST through `Exact.API.Request`. Its draft validates the fixed HTTPS destination,
   method/path/query/body and calls the token worker in the same session. Shared division
   pause persistence remains a prerequisite for scheduled/customer-write rollout.
   The one-time manual fetch uses its own checkpoint pause and runs alone; see its
   [quota scope](scripts/REPLACE_INSTRUCTIONS.md#quota-scope-for-this-one-time-manual-fetch).
2. EnsureToken reads the encrypted session cache first. Only missing/invalid data or a rejected API
   token loads the package directly from the Users record. Missing/invalid saved data requires
   manual authorization. A newly issued pair overwrites the old data without validating the old JSON.
3. Before saved `refreshNotBefore`, or otherwise `obtained_at + 570`, reuse an unexpired access token.
   At/after the deadline refresh automatically. Local expiry or a rejected API token bypasses the nominal 570-second threshold, but never an explicit saved early-refresh deadline. Token exchanges must not overlap; there is no marker
   or explicit refresh lock. See the [cache/recovery design](Exact%20Online%20OAuth%20authorization%20flow.md#credential-record-and-recovery).
4. On early refresh (HTTP 400), retain the pair and persist Retry-After as a deadline. Without a valid
   header retain a future override, otherwise use Max(expires_at, receipt + 60). Never reuse an API-rejected
   token, even if its local expiry is in the future. New pairs clear the previous override.
5. On the observed API 401 signature, reload/recover once and retry once. Definitive token rejection
   returns an actionable manual-authorization message. Temporary service failures/early refresh are
   separate outcomes. No automatic replay follows uncertain HTTP writes or token exchanges.
6. Successful ensure data is plaintext `{ "accessToken": "..." }`. Parents must hash sensitive
   parameter/result values before Error.Safe. Record and session-cache packages remain encrypted.

## Sync one customer

Run the account scripts from table occurrence `T02_KLANTEN` and use `T02_KLANTEN::id` as the permanent CRM key. Require `T02_KLANTEN::exact_sync_actief = 1` before any Exact request for the customer. Exclude old-administration records. Validate the code, mandatory Name and configuration locally. Send only the mapped CRM values to division `2611356`. Code changes, DELETE, writing Exact master data back to CRM, webhooks, middleware and new framework layers are outside scope.

Process pending verification first and stop on other blocked records. For an ordinary write, take one immutable snapshot of the mapped values, calculate its fingerprint once, and use that snapshot for the request and verification. Skip an already linked record if its snapshot matches the verified hash.

| Record state | Next action |
|---|---|
| Confirmed Exact GUID | PUT to that GUID, then GET it to verify. Skip the code lookup. Failed writes and lookups cannot trigger create. |
| No GUID, exactly one valid code match | Read `d[0].ID` from the complete all-Accounts lookup. Save the GUID in `exact_UUID` after verifying the normalized code and customer identity in the target division. Update by GUID and verify the PUT by GET. |
| No GUID, definitive zero matches | Commit a create-in-progress guard before sending POST once. Stop if that commit fails. Save the returned candidate GUID before GET verification. A code availability check and POST are separate operations, so another writer can still take the code. |
| Multiple code matches | A code lookup must resolve to exactly one Exact account to link an existing customer. Record the multiple-match error in `Exact_SyncIssue` on the originating `T02_KLANTEN` record. Stop processing that record before any link, POST or PUT. |
| Inconclusive lookup or identity mismatch | Block the record. |

On readback, verify GUID, code, all mapped values and `Status: "C"` on create. Update sync metadata only. Calculate both fingerprints with [ExactAccountHash](#hash-and-change-detection), then commit the verified fingerprint, GUID and timestamp and clear the issue. An intervening CRM edit leaves the record due. The tag compares local values with the last verified state; it cannot detect a later direct Exact edit without another GET. Globals remain part of payload verification but are excluded from change detection.

## Initial sync of approximately 36,000 customers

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

The [ExactSync.FetchAccounts draft](scripts/REPLACE_INSTRUCTIONS.md#fetch-the-one-time-inventory-into-exactsync)
reads a bounded number of pages per call. It returns a small progress object
and also retains it in `$$EXACT.INITIAL.STATE` for repeated calls in the same Pro
session. The object contains the next query, complete flag, watermark, cache
count and quota pause. A caller that needs cross-session/Server resumption must
save and pass that object explicitly; the worker creates no progress field.
Counts belong in the result report. Keep shared quota enforcement and single-run
operation, and per-customer pending/error state in the proposed `Exact_SyncIssue`.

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
| Quota exhausted | Stop the batch immediately and save the [next allowed time or operator pause](../docs/EXACT_API.md#quota) in shared division state. Skip further requests, including quota probes, in this run. Manual and scheduled runs honor the pause before checking the token. |
| Successful write with deferred verification | Save the operation, GUID, expected code and original fingerprint. Resume with GET by that GUID. Compare to the saved snapshot fingerprint and check create status when applicable. Finalize on a match or block on a mismatch. |
| POST outcome uncertain, GUID missing, candidate save failed, crash, or code differs | Retain the committed create guard and record the candidate GUID and expected/actual codes when available. Check the candidate, existing account, expected code and customer identity. Clear the block after confirmed sync or controlled manual resolution, including review of a definitive no-create error. Only the user decides on corrections or deletion in Exact. Never repeat the POST automatically. |
| PUT outcome uncertain | GET the same GUID before another PUT. Finalize if the stored values match the transmitted snapshot. Otherwise retain the verified hash and report the discrepancy. |
| Failed lookup/readback or failed FileMaker commit | Preserve the last verified state and record the operation, HTTP status or native error, and safe reason. Keep any guard or pending verification and recheck Exact before recording success. |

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
| `Exact.Account.Sync` | Sync one CRM record by permanent key using the flow above. Initial mode may supply validated staging evidence and defer readback with committed pending state; reuse the same validation, write and recovery logic. |
| `ExactSync.FetchAccounts` | Field/TO-bound inventory worker; select the existing API script and enable its one request-binding flag; reads maxPages pages, upserts ExactSync and returns a replay-safe checkpoint. See the [block guide](scripts/REPLACE_INSTRUCTIONS.md#fetch-the-one-time-inventory-into-exactsync). |
| `Exact.Account.InitialSync` | Proposed coordinator for one complete paged inventory, local classification and resumable initial write groups. Reuse Exact.API.Request and Exact.Account.Sync; do not create a second write implementation. |
| `Exact.Account.SyncPending` | Add when scheduling is needed. Find `tag_exact_outOfSync = 1`, apply eligibility and blocking checks, and use the same single-record routine serially. Reuse server locking and scheduling or use one small durable lock shared by manual and scheduled runs. |

See the [OAuth call diagram](Exact%20Online%20OAuth%20authorization%20flow.md#script-calls). Customer sync scripts remain in design. Reuse the existing callback entry point and suitable calculations and validation. Share the payload calculation if needed to keep request construction and fingerprinting consistent.

The private `headers` keys are `wwwAuthenticate`, `reason`, `retryAfter`, `rateLimitLimit`, `rateLimitRemaining`, `rateLimitReset`, `rateLimitMinutelyLimit`, `rateLimitMinutelyRemaining` and `rateLimitMinutelyReset`. An empty header value means absent. An empty `transportError` means the exchange completed. A complete zero-match lookup has `httpStatus` 200 and `body` equal to `{"d":[]}`.

Use `Param.Make`, `Response.Capture`, `Response.Make` and immediate native error capture with `FMError.Set`. Keep raw token responses and full customer bodies inside the operation that uses them. Pass plaintext business inputs/results where needed; create sanitized error snapshots with Error.Safe. Return `ok: false` with a stable error code and safe context for actual failures, using the existing logger. A successful sync returns `{"schemaVersion":1,"ok":true,"data":{"outcome":"synced"},"error":{}}`. [FileMaker error framework](../../../agent/docs/knowledge/error-framework.md) · [Insert from URL](https://help.claris.com/en/pro-help/content/insert-from-url.html) · [cURL options](https://help.claris.com/en/pro-help/content/curl-options.html)

| FileMaker field | Type and purpose |
|---|---|
| `exact_sync_actief` | Approved Number field. Create and populate before sync, with `1` eligible and `0` or empty excluded. |
| `exact_UUID` | Existing normal Text field, supplied field ID 116. Exact account/customer UUID; never the ledger UUID. It can hold a verified link before the first successful write; an unverified POST candidate must remain distinguishable in recovery state. |
| `exact_hash` | Existing normal Text field, supplied field ID 117. Lowercase SHA-256 hex of the last successfully verified customer snapshot. Written by sync only after GET verification; no auto-enter calculation. |
| `exact_lastSync` | Existing normal Timestamp field, supplied field ID 118. Host timestamp of the last successfully verified sync; save together with exact_hash. Failures leave the previous successful timestamp unchanged. |
| `Exact_SyncIssue` | Proposed Text field for concise errors, create guards, candidates and deferred verification. |
| `tag_exact_outOfSync` | Existing Number calculation, supplied field ID 119. Replace its TODO with the [calculation](calculations/tag_exact_outOfSync.calc). Returns 1 when exact_UUID or exact_hash is empty, or the current five-field hash differs; 0 otherwise. Eligibility and blocking are separate checks. Can be stored if all five source fields support storage and are in the same base table. |

Keep the existing CRM customer code field as the sole code field.

## Hash and change detection

The 10 December 2026 field export replaces the preliminary metadata names with the existing names above. All `g_` fields are globals. Per user instruction, globals are excluded from the hash. Use one custom function for FileMaker and Exact values:

`ExactAccountHash ( code ; name ; addressLine1 ; postcode ; city )`

The [complete CF source](custom-functions/ExactAccountHash.fmfn) is ready to create manually in Manage Custom Functions. Create the five parameters in exactly that order and paste the complete calculation including its explanatory comment. It has no other CF dependencies. Installation and FileMaker execution are pending. A custom-function clipboard XML export must be captured from FileMaker after installation; its proprietary wrapper has not been inferred or fabricated.

The CF constructs a JSON array with five explicitly typed strings in this order: Code, Name, AddressLine1, Postcode, City. JSON preserves empty positions and escapes quotes, returns and delimiters. It then returns `Lower ( HexEncode ( CryptDigest ( canonical ; "SHA256" ) ) )`, exactly 64 hexadecimal characters. Preserve case, whitespace, accents and significant leading zeroes; never convert Code to a number. The array contains no globals, UUIDs, timestamp, eligibility flag, tag, IsSales or Status. Changes to this contract require recalculating the verified hashes through sync, never blindly replacing them with current CRM hashes. [Claris CryptDigest](https://help.claris.com/en/pro-help/content/cryptdigest.html) · [JSONSetElement](https://help.claris.com/en/pro-help/content/jsonsetelement.html)

Use the prepared calculations in this order when implementing `Exact.Account.Sync`:

1. Freeze the five customer values using [account-snapshot.calc](calculations/account-snapshot.calc) as the value of `$accountSnapshot`. Validate mandatory Code and Name. Freeze the three financial settings separately in the same operation. Construct POST/PUT from these frozen values; retain Code for identity checks even though PUT omits it.
2. Set `$hashInput` to `$accountSnapshot` and use [account-hash.calc](calculations/account-hash.calc) as the value of `$snapshotHash`. Empty means invalid input and must block the operation. For ordinary sync, an unchanged linked record can be skipped. An explicit resync after a global change must bypass this hash skip; no automatic configuration-change trigger is planned.
3. After the write, GET the account. Validate the response shape, UUID, code and every mapped property, including the globals and IsSales, and Status on create. Apply the [API normalization rules](../docs/EXACT_API.md#customer-bodies-and-readback): strip only leading space padding from returned Code; an explicitly present null in an optional address field becomes an empty string. Missing properties, wrong types, empty mandatory values and an unexpected code fail verification. Preserve other text exactly.
4. Put the normalized readback object into `$hashInput`, keeping the original `$accountSnapshot` and `$snapshotHash` unchanged. Apply the same account-hash calculation to obtain `$readbackHash`. Require a non-empty result and `Exact ( $snapshotHash ; $readbackHash )`. The CF does not validate JSON response shapes or replace full payload verification.
5. Only after all verification succeeds, save `$readbackHash` in `exact_hash`, the verified account UUID in `exact_UUID` and `Get ( CurrentHostTimestamp )` in `exact_lastSync`, and commit successfully. Capture failures through the existing error framework and preserve recovery state. Never recalculate the hash from live CRM fields at this point: they may have changed during the request.

For `tag_exact_outOfSync`, replace `//TODO` in Manage Database with [tag_exact_outOfSync.calc](calculations/tag_exact_outOfSync.calc). Select result type Number. The unqualified field references bind to the same customer table as the supplied calculation context `T09b5_Subopdrachten_Opdrachten_KLANTEN`. The sync scripts retain the earlier agreed `T02_KLANTEN` context; confirm both TOs reference that same base table. The calculation does not use globals, variables or related fields. Keep storage enabled only if the underlying `exact_` source calculations also permit it. An excluded customer can still have tag 1; the sync eligibility check prevents processing it.

Changing only a global leaves the tag unchanged. Run an explicit resync of the affected eligible customers after a financial-default change, with unchanged-hash skipping bypassed. Initialize payment/VAT globals explicitly in each sync session, including Server; do not rely on values entered in a FileMaker Pro session. The ledger mapping uses the already tested fixed UUID, not the exported ledger account number.

For customer sync, use supplied field/script exports and confirmed TO names; do not request Push Context. ExactSync field references are bound from the supplied export. Still needed for customer writes: confirm the customer source field definitions/storage and shared base table; confirm whether `exact_sync_actief` exists; provide the chosen durable field for create guards, pending verification and errors (`Exact_SyncIssue` remains proposed); and confirm how Server initializes the financial globals. Scheduled/write quota bindings and live-write approval remain governed by the implementation order below.

## Implementation order

1. **Phase 3 — Authorization and HTTP.** Bind the direct credential targets, app configuration and shared division-pause placeholders. Install Error.Safe and the corrected Error.Get source. Test the updated dispatcher with the existing callback parser for Exact and Gmail, then test exchange, decryption, refresh and denied or expired authorization on FileMaker Server. In division `2611356`, run the configured ledger check and an authenticated Accounts GET through the normal API path.
2. **Phase 4 — Single-record and initial sync.** Run the new read-only Sync Accounts Postman gate, bind the staging schema and first implement the read-only initial classification report. Prove ordinary single-record verification/recovery before approved writes. Then test grouped change visibility before replacing individual readback in initial mode. Confirm the schema and prove verification, conflict recovery and detection of intervening CRM changes. Repeat runs must skip unchanged data, avoid duplicate creation and leave unmapped Exact values intact. Use the [FileMaker acceptance cases](tests/TEST_CASES.md). Save one XML file per script in `scripts/new-and-updated/` and use the [replacement guide](scripts/REPLACE_INSTRUCTIONS.md) after review.
3. **Phase 5 — Schedule and rollout.** Select the interval using requirements and API limits. Show due and blocked status per customer, and document lock/crash and manual conflict recovery. Pilot a small approved set of existing customers and inspect both systems after each write. Enable new customers and the schedule only after a successful pilot. Disable CSV import after pilot approval. To roll back, disable the schedule, review unresolved issues and resume CSV import deliberately.
