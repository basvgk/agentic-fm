# FileMaker sync flow

Design pending implementation. Use the existing CRM and the native FileMaker HTTP, cURL and JSON functions. [Exact commands and response rules](../docs/EXACT_API.md) · [Field mapping](../mapping/accounts.csv)

## Authorize and call Exact

1. Check any shared division pause before checking authorization. For every REST request, including readback, arrange a usable access token. Interactive authorization is for setup or renewal.
2. Use the saved `refreshNotBefore` for the current token pair, or the token receipt time plus 570 seconds. Until then, reuse a usable access token or defer the call if it has expired. When refresh is due, acquire the refresh lock, reread the latest stored pair and deadline, and refresh once with that pair’s refresh token if still due.
3. For an early refresh rejection, apply the valid `Retry-After` deadline in the API reference. If the header is invalid or absent, retain any saved deadline. Clear the deadline when the token pair changes.
4. Send the REST request only with a usable token. Token POSTs bypass the REST authorization check. Keep token state in protected storage per provider, app and user. Reuse suitable provider-neutral Gmail code. Use Exact endpoints and durable storage in place of Gmail’s Google endpoints and volatile global-variable token store. [Gmail script inventory](scripts/gmail-scripts/INDEX.md)

## Sync one customer

Run the account scripts from table occurrence `T02_KLANTEN` and use `T02_KLANTEN::id` as the permanent CRM key. Require `T02_KLANTEN::exact_sync_actief = 1` before any Exact request for the customer. Exclude old-administration records. Validate the code, mandatory Name and configuration locally. Send only the mapped CRM values to division `2611356`. Code changes, DELETE, writing Exact master data back to CRM, webhooks, middleware and new framework layers are outside scope.

Process pending verification first and stop on other blocked records. For an ordinary write, take one immutable snapshot of the mapped values, calculate its fingerprint once, and use that snapshot for the request and verification. Skip an already linked record if its snapshot matches the verified hash.

| Record state | Next action |
|---|---|
| Confirmed Exact GUID | PUT to that GUID, then GET it to verify. Skip the code lookup. Failed writes and lookups cannot trigger create. |
| No GUID, exactly one valid code match | Read `d[0].ID` from the complete all-Accounts lookup. Save the GUID in `Exact_ID` after verifying the normalized code and customer identity in the target division. Update by GUID and verify the PUT by GET. |
| No GUID, definitive zero matches | Commit a create-in-progress guard before sending POST once. Stop if that commit fails. Save the returned candidate GUID before GET verification. A code availability check and POST are separate operations, so another writer can still take the code. |
| Multiple code matches | A code lookup must resolve to exactly one Exact account to link an existing customer. Record the multiple-match error in `Exact_SyncIssue` on the originating `T02_KLANTEN` record. Stop processing that record before any link, POST or PUT. |
| Inconclusive lookup or identity mismatch | Block the record. |

On readback, verify GUID, code, mapped values and `Status: "C"` on create. Update sync metadata only. FileMaker computes the hash locally because Exact supplies no native hash. Use SHA-256 via `CryptDigest` with consistent text encoding such as Base64, fixed field order, explicit types and the same [normalization](../docs/EXACT_API.md#customer-bodies-and-readback) for the CRM snapshot and Exact readback. Commit the verified fingerprint, GUID and timestamp, then clear the issue. An intervening CRM edit leaves the record due. Direct Exact edits surface during readback.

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
| `OAuth.Authorize`, `OAuth.Refresh` | Handle interactive code exchange and serialized renewal. Return safe outcomes only. `current_token_valid` means reuse without a token request. `too_early` means continue only while the existing token is usable. A saved replacement can return `{"outcome":"refreshed","tokenChanged":true,"expiresIn":600}`. |
| `Exact.API.Request` | Accept method, relative path, query object and optional body. Validate inputs and destination. Use native Insert from URL/cURL. Private HTTP result has numeric `httpStatus` or null, `body` as JSON/text/null, relevant `headers` as text, and a safe `transportError` that preserves any known final status. Capture Reason, Retry-After and all quota headers case insensitively. The caller validates the exact status and JSON shape for the command and rejects unexpected responses. |
| `Exact.Account.Sync` | Sync one CRM record by permanent key using the flow above. |
| `Exact.Account.SyncPending` | Add when scheduling is needed. Find `exact_UpdateRequired = 1`, apply eligibility and blocking checks, and use the same single-record routine serially. Reuse server locking and scheduling or use one small durable lock shared by manual and scheduled runs. |

Ceiling for the proposed design is three Exact scripts plus at most two OAuth scripts if reuse is unavailable. Use the generic request script for all methods and endpoints. Reuse existing calculations and validation. Share the payload calculation if needed to keep request construction and fingerprinting consistent.

The private `headers` keys are `reason`, `retryAfter`, `rateLimitLimit`, `rateLimitRemaining`, `rateLimitReset`, `rateLimitMinutelyLimit`, `rateLimitMinutelyRemaining` and `rateLimitMinutelyReset`. An empty header value means absent. An empty `transportError` means the exchange completed. A complete zero-match lookup has `httpStatus` 200 and `body` equal to `{"d":[]}`.

Use `Param.Make`, `Response.Capture`, `Response.Make` and immediate native error capture with `FMError.Set`. Keep raw token responses and full customer bodies inside the operation that uses them. Pass safe request references across logged boundaries. Return `ok: false` with a stable error code and safe context for actual failures, using the existing logger. A successful sync returns `{"schemaVersion":1,"ok":true,"data":{"outcome":"synced"},"error":{}}`. [FileMaker error framework](../../../agent/docs/knowledge/error-framework.md) · [Insert from URL](https://help.claris.com/en/pro-help/content/insert-from-url.html) · [cURL options](https://help.claris.com/en/pro-help/content/curl-options.html)

| FileMaker field | Type and purpose |
|---|---|
| `exact_sync_actief` | Approved Number field. Create and populate before sync, with `1` eligible and `0` or empty excluded. |
| `Exact_ID`, `Exact_SyncedHash`, `Exact_SyncLast` | Proposed Text, Text and Timestamp fields for verified sync metadata. |
| `Exact_SyncIssue` | Proposed Text field for concise errors, create guards, candidates and deferred verification. |
| `exact_UpdateRequired` | Proposed stored Number calculation. Returns 1 when the GUID or verified hash is missing, or when the current fingerprint differs from `Exact_SyncedHash`. Returns 0 otherwise. It must recalculate when any mapped source or configured value changes. Use only dependencies compatible with a stored calculation. |

Keep the existing CRM customer code field as the sole code field.

## Implementation order

1. **Phase 3 — Authorization and HTTP.** Review OAuth reuse, bind the production callback and secure storage, then test authorization, refresh and denied or expired authorization from FileMaker Server. In division `2611356`, run the configured ledger check and an authenticated Accounts GET. Test Gmail if shared code changes.
2. **Phase 4 — Single-record sync.** Confirm the schema and prove verification, conflict recovery and detection of intervening CRM changes. Repeat runs must skip unchanged data, avoid duplicate creation and leave unmapped Exact values intact. Use the [FileMaker acceptance cases](tests/TEST_CASES.md). Save one XML file per script in `scripts/` and use the FileMaker install workflow after review. The eleven sanitized Gmail scripts are reference exports.
3. **Phase 5 — Schedule and rollout.** Select the interval using requirements and API limits. Show due and blocked status per customer, and document lock/crash and manual conflict recovery. Pilot a small approved set of existing customers and inspect both systems after each write. Enable new customers and the schedule only after a successful pilot. Disable CSV import after pilot approval. To roll back, disable the schedule, review unresolved issues and resume CSV import deliberately.
