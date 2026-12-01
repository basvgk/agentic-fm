# Exact Online request details

Use the [interaction overview](EXACT_INTERACTION_CONTRACT.md) to choose the next request. This reference defines the request parameters, response shapes and recovery decisions. See [Phase 2 results](../postman/results/PHASE2_STATUS.md) for Postman evidence.

## Request and response format

Use `https://start.exactonline.nl`. All company requests use division `2611356`. The current division is diagnostic. For REST, send `Accept: application/json` and bearer authorization. Send `Content-Type: application/json` for customer writes. URL encode query values and double apostrophes inside OData string literals before encoding.

The generic request layer takes a method, relative path, query object and optional body. It validates the destination before sending and uses the protected Exact token for REST calls. Token exchange and refresh use a form body and bypass the bearer-token check, so a refresh cannot invoke itself. These are responsibilities to map to FileMaker scripts during the reuse review.

The private HTTP result has a consistent shape. For example, a successful lookup with no match yields:

```json
{
  "httpStatus": 200,
  "body": {"d": []},
  "headers": {
    "reason": "",
    "retryAfter": "",
    "rateLimitLimit": "",
    "rateLimitRemaining": "",
    "rateLimitReset": "",
    "rateLimitMinutelyLimit": "",
    "rateLimitMinutelyRemaining": "",
    "rateLimitMinutelyReset": ""
  },
  "transportError": ""
}
```

| Result element | Contract |
|---|---|
| `httpStatus` | Numeric HTTP status, or `null` if no final HTTP response was received. |
| `body` | Parsed JSON when present, `null` when empty, or text for a non-JSON response. The caller validates the expected shape. |
| `headers` | Read `Reason`, `Retry-After`, `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, `X-RateLimit-Minutely-Limit`, `X-RateLimit-Minutely-Remaining` and `X-RateLimit-Minutely-Reset` case insensitively. Preserve values as text; empty means absent. Exact documents all except `X-RateLimit-Minutely-Reset`; the latter was present in the supplied response and should be captured when returned. |
| `transportError` | Empty for a completed exchange, otherwise a safe summary of the native failure. Preserve a final HTTP status if one is available. |

The caller classifies HTTP outcomes, including non-2xx. Invalid inputs, an invalid destination and native transport failures belong to the request layer. A 2xx with missing or malformed required data still fails the endpoint check.

At script boundaries, use `Param.Make`, `Response.Capture` and `Response.Make` per the [FileMaker error framework](../../../agent/docs/knowledge/error-framework.md). A successful sync returns `{"schemaVersion":1,"ok":true,"data":{"outcome":"synced"},"error":{}}`. For an actual failure, the framework returns `ok: false` with a stable error code and safe context. Capture native errors immediately with `FMError.Set`.

The framework can log incoming parameters and captured child data. Keep credentials, raw token responses and full customer bodies inside the operation that uses them. Pass safe request references and return only the status, outcome and minimal diagnostics that the caller needs. Use the existing logger for actual failures.

## Authorization and token use

| When | Exact request | Expected response | FileMaker behavior |
|---|---|---|---|
| First connection or reauthorization | Browser `GET /api/oauth2/auth` with `response_type=code`, `client_id`, registered `redirect_uri` and `state` | Callback with a code and matching state, or an authorization error | Check the pending state before accepting the callback. Consume a valid callback once. On denial, missing code or invalid state, stop the exchange. The production callback for `VanGenabeek_LDC` is TBD. |
| Exchange code | `POST /api/oauth2/token` with form fields `grant_type=authorization_code`, `code`, `redirect_uri`, `client_id`, `client_secret` | HTTP 200 with `access_token`, `refresh_token`, `token_type` and `expires_in` | Validate the token response. Store the tokens, receipt time and expiry together in protected storage for this app and user. Return authorization state only. |
| Refresh | `POST /api/oauth2/token` with form fields `grant_type=refresh_token`, the latest `refresh_token`, `client_id` and `client_secret` | HTTP 200 with a replacement token pair, or an OAuth error | Serialize refresh. Reread the token and refresh deadline under the lock before deciding whether to send. Save any replacement token pair, receipt time and expiry before releasing the lock. |

Token POSTs use `application/x-www-form-urlencoded`. Convert `expires_in` to seconds for storage and comparison. Postman observed the string `"600"`.

### Decide when to refresh

1. Use the saved `refreshNotBefore` timestamp for the current token pair if present. Otherwise, calculate the refresh time as the access token receipt time plus 570 seconds.
2. Before that time, reuse the current access token while it is usable. If it has expired, defer the REST call until refresh is allowed.
3. At or after that time, acquire the refresh lock and check again. If refresh is still due, send one request with the latest refresh token.

On `TooEarlyToRefreshTokens`, read `Retry-After` as a whole number of seconds. Save `refreshNotBefore` as the time FileMaker received the response plus that delay. For example, `Retry-After: 454` means refresh is allowed 454 seconds after receipt. The saved timestamp replaces the age estimate for that token pair. If the header is absent or invalid, keep any saved deadline. End this refresh attempt without an immediate retry. A successful refresh or new authorization clears the deadline for the old pair.

| Token outcome | FileMaker behavior |
|---|---|
| `current_token_valid` | Use the stored token and make no token request. |
| `too_early` | Recognize the `Reason` prefix `TooEarlyToRefreshTokens:`. If unavailable, check for `error: access_denied` and `access_token not expired` in the description. Save a valid `Retry-After` deadline before releasing the refresh lock. Keep the existing token pair and continue only while the access token is usable. |
| `refreshed` | Use the newly persisted pair. Return only non-secret outcome data such as `{"outcome":"refreshed","tokenChanged":true,"expiresIn":600}`. |
| Missing, expired or revoked authorization | Pause API work and require reauthorization when credentials are missing or Exact rejects them as invalid. Temporary failures end the current attempt for review. |
| Malformed success, uncertain refresh or token persistence failure | Stop API work until token state is recovered or authorization is renewed. Exact may have invalidated the previous refresh token. |

See [Exact’s authorization guidance](https://support.exactonline.com/community/s/article/All-All-DNO-Content-oauth-eol-oauth-dev-authorization?language=en_GB), [Exact’s refresh contract](https://support.exactonline.com/community/s/article/All-All-DNO-Content-oauth-eol-oauth-devstep4?language=en_GB) and [project OAuth and limit findings](../docs/OAUTH_AND_LIMITS.md).

## REST request catalog

`{division}` is always `2611356`. `{code}` is the CRM customer code as text. `{id}` is the validated Exact account GUID.

| Operation | Exact request | Expected response and FileMaker decision |
|---|---|---|
| Diagnose current administration | `GET /api/v1/current/Me` with `$select=CurrentDivision` | HTTP 200 with numeric `CurrentDivision` in the OData result. Display or record for diagnostics only. |
| Check ledger and access to the target division | `GET /api/v1/{division}/financial/GLAccounts` with `$select=ID,Code,Description`, `$filter=ID eq guid'<ledger-guid>'`, `$top=5` | HTTP 200 with a complete `d` array containing exactly the configured GUID and ledger code `81900`. Run during setup or diagnosis. A missing, unexpected or ambiguous result fails setup validation. Use the ledger GUID from the mapping. |
| Find an account by code | `GET /api/v1/{division}/crm/Accounts` with `$select=ID,Code,Name,IsSales,Status`, `$filter=trim(Code) eq '{code}'`, `$top=5` | HTTP 200 with an account list. Observed `{"d":[]}` means zero matches when the response is complete. One valid row permits linking under the approved identity rule. Multiple items, pagination, missing fields needed to identify the match or a failed lookup block linking and creation. Search across all Accounts. |
| Read by GUID | `GET /api/v1/{division}/crm/Accounts(guid'{id}')` | HTTP 200 with one account. Check returned `ID` and normalized `Code`, and compare required managed values during readback. Missing account, wrong code or unusable response blocks the record. A failed GUID lookup never falls through to creation. |
| Create | `POST /api/v1/{division}/crm/Accounts` with the create payload below and `Prefer: return=representation` as used in request 04 | Expect 2xx and a usable account `ID` in the body. Save it as a candidate, then GET by GUID. Exact can return 201 and assign a different code if the intended code was taken. Treat a missing GUID or uncertain outcome as a blocked create. |
| Update | `PUT /api/v1/{division}/crm/Accounts(guid'{id}')` with the update payload below | Expect 2xx. An empty body, including a 204, is sufficient to proceed to GET by GUID. Mark success after readback matches. After an uncertain PUT, read the account first and compare before deciding whether another PUT is needed. |

The Postman parsers recognize list responses in `d` or `d.results` and single records in `d` or a one-item list. Only a valid, complete empty list is a zero-match result. An unknown envelope or a continuation link blocks the lookup. Compare `Code` after removing the observed leading-space padding from Exact’s response. Preserve leading zeroes.

Setup proof comes from reads in the fixed division. The payment condition and sales VAT codes were included in the verified create/readback. Any future standalone checks for those codes need their own Postman evidence before use.

## Customer payload and verification

| Payload | Fields |
|---|---|
| Both create and update | `Name`, `AddressLine1`, `Postcode`, `City`, `PaymentConditionSales`, `SalesVATCode`, `GLAccountSales` as strings, and `IsSales: true` as a boolean. |
| Create adds | `Code` as text and `Status: "C"`. |

Use the [approved mapping](../mapping/accounts.csv) for sources and fixed values. Build one canonical snapshot from the current FileMaker values, with fixed field order, explicit text/boolean types, normalized Exact codes, and the same empty-value rule used in the request. Calculate its SHA-256 fingerprint once and use that snapshot for the write and later comparison. The stored calculation `exact_UpdateRequired` compares the current FileMaker fingerprint with `Exact_SyncedHash`; source-field edits recalculate the current fingerprint. Exact does not return a native hash. After verification, FileMaker hashes the mapped values in the Exact readback using the same canonicalization and stores that result as `Exact_SyncedHash`.

For optional text fields, use `""` as the proposed canonical clear value. Postman accepted both empty string and JSON null on PUT. For readback, an explicitly present empty string or null matches an intended clear. A missing field fails verification.

Exact may return `SalesVATCode` with trailing padding: the final-payload test sent `"5"` and received `"5  "`. Trim surrounding padding from the Exact readback before comparing or fingerprinting this code; send the mapped FileMaker value unchanged. The user accepted the FP-03, FP-05, and FP-08 results without retest. For Postman create tests using `Prefer: return=representation`, verify the returned GUID, code, and set values from the POST response body; a complete matching representation needs no follow-up GET. PUT responses are empty, so GET remains required after PUT verification.

Commit the create-in-progress marker before POST. If that commit fails, stop before POST. On a successful POST, save the returned GUID as a candidate before attempting verification. A timeout, missing GUID, crash, failed candidate commit or verification problem leaves the marker in place for reconciliation.

On readback, check ID and normalized code. Compare the transmitted values, including `Status: "C"` on create. If Exact assigned another code, save the candidate GUID and expected and actual codes, then block the record. After a match, commit the confirmed GUID, timestamp and fingerprint of the mapped values returned by Exact, and clear the issue. Apply readback to sync metadata only. An intervening CRM edit will have a different current payload fingerprint and remain due for sync.

## Rate limit and deferred verification

Every response to a request whose URL contains division `2611356` reports the quota state. Capture all returned headers, case insensitively, including the limits, remaining counts and resets:

| Header | Meaning / use |
|---|---|
| `X-RateLimit-Limit` | Maximum daily calls for this app and division (the supplied response showed `5000`). Informational capacity; do not use it as remaining quota. |
| `X-RateLimit-Remaining` | Daily calls remaining. Stop making division calls when it reaches zero. |
| `X-RateLimit-Reset` | Daily window reset as UTC epoch milliseconds (the supplied response showed `1796169600000`). |
| `X-RateLimit-Minutely-Limit` | Maximum calls per minute (the supplied response showed `60`). |
| `X-RateLimit-Minutely-Remaining` | Calls remaining in the current minute. Stop making division calls when it reaches zero. |
| `X-RateLimit-Minutely-Reset` | Exact's published header list does not define this header, but it appeared in the supplied response (`1796111700000`). Capture it if present and interpret it as UTC epoch milliseconds only when it is a valid future timestamp. |

In the supplied response, the daily headers were `Limit: 5000`, `Remaining: 4995`, `Reset: 1796169600000` (2026-12-02 00:00 UTC); the minute headers were `Limit: 60`, `Remaining: 57`, `Reset: 1796111700000` (2026-12-01 07:55 UTC). This means 5 daily calls and 3 calls in that minute had already been consumed at response time. These are a point-in-time example, not constants to hard-code.

The limit headers describe Exact's current per-app, per-division budgets; other clients using the same app/division may consume calls too. They are returned on division-scoped responses. Requests without a division code, such as `/api/v1/current/Me`, are not charged to the daily division limit. Apply the following rules on HTTP 429 or when either remaining count reaches zero:

| Response | FileMaker action |
|---|---|
| Daily count is zero and `X-RateLimit-Reset` is a valid future timestamp | Parse as UTC epoch milliseconds. Set the daily next-allowed time to that instant. |
| Minute count is zero and `X-RateLimit-Minutely-Reset` is a valid future timestamp | Parse the observed reset value as UTC epoch milliseconds. Set the minute next-allowed time to that instant. |
| Minute count is zero and its reset is absent or invalid | Set the minute next-allowed time to at least 60 seconds after response receipt. |
| Both counts are zero | Use the later of the valid daily and minute next-allowed times. |
| Daily count is zero and its reset is missing/invalid, or HTTP 429 gives no exhausted count | Pause indefinitely and show the reason. The operator checks the quota in Exact and clears the pause once calls are available. |

Save the pause for division `2611356` in shared FileMaker state so both manual and scheduled runs see it. End the batch as soon as a remaining count reaches zero or a 429 is received; do not spend another request to test the quota. On a timed pause, skip the division before checking the token until the saved time is reached. The next manual or scheduled run can then continue. Do not retry inside the run that hit the limit. The limit values are capacity and remaining-count signals; do not infer a replenishment rate from them.

If a POST or PUT succeeded and the readback has to wait, save the operation, GUID, expected code and original snapshot fingerprint with the record’s pending verification status before exiting. The first request for that record after the pause is a GET by that GUID. Compare the readback using the same normalization as the original snapshot and check the create status when applicable. On a match, finalize the sync with the saved fingerprint. On a mismatch, block the record and report what failed. If the write outcome was uncertain or the POST did not return a usable GUID, follow the create or update recovery rules below.

Exact documents the header names and timestamp format. The 60-second minute wait and pause for an unclassified 429 are FileMaker rules. [Exact API limits](https://support.exactonline.com/community/s/article/All-All-DNO-Simulation-gen-apilimits?language=en_GB)

## Other failures and recovery

| Condition | FileMaker behavior |
|---|---|
| REST 401 or 403 | Stop the batch and report the authorization or access failure. Resolve credentials or division permissions before resuming. |
| Lookup or readback fails | Leave the prior verified fingerprint in place. Record the operation, HTTP status and safe reason. A failed lookup cannot trigger a create. |
| POST response is uncertain, has no usable GUID or leaves an unresolved create marker | Keep the record blocked. Inspect the candidate GUID if available and look up the expected code. Resolve identity and any code mismatch before clearing the block. Never retry that POST automatically. |
| PUT times out or returns an uncertain result | GET the same GUID before another PUT. If the account matches the transmitted snapshot, record success. Otherwise keep the prior fingerprint and report the discrepancy so a later run can decide whether an update is needed. |
| Final FileMaker commit fails | Report the native error. Keep the saved candidate or pending verification state where available and recheck Exact before recording success. |

## Before implementation

The one- and zero-result lookups were observed. A multiple-result response was not reproduced in Exact. Verify the block with a local fixture during FileMaker testing. The production callback and credential storage binding are still open. The recorded PUT test changed one field, and optional-field clearing was verified separately. Verify the full mapped PUT and the planned create payload with empty optional fields in Postman before using those exact requests in FileMaker.
