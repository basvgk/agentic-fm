# Exact Online API — knowledge and test findings

Updated 2026-12-01. Source for **observed** behavior: user reports in ChatGPT, including successful Postman requests and two POST scenarios. Keep this file as the concise findings index; detailed status is in [postman/results/PHASE2_STATUS.md](../postman/results/PHASE2_STATUS.md). Do not paste full Postman panels here.

## Configuration

- Exact Online Netherlands: `https://start.exactonline.nl`.
- Test app: `TestPostman`; registered redirect `https://oauth.pstmn.io/v1/browser-callback`.
- Intended production app: `VanGenabeek_LDC`. Final callback and setup are still to be determined. Use separate credentials/tokens.
- OAuth Authorization Code; browser authorization; client credentials in the request body; scope left empty in the successful Postman configuration. Webhook secret is not needed.
- The integration targets only Exact division `2611356`. `GET /api/v1/current/Me?$select=CurrentDivision` may return the user's currently selected administration, so it must not control writes. Old-administration customers are excluded in FileMaker before any API operation. A test app is not a test administration.

## Confirmed in Postman

| Test | Result |
|---|---|
| Obtain OAuth token | Works. |
| GET current/Me | Works. |
| GET crm/Accounts (IsSales filter) | Works. |
| Earlier GET by specific customer code using `trim(Code)` | Works; that earlier request also filtered on `IsSales`, so it did not establish the sync's all-Accounts lookup behavior. |
| Phase 2 GET Accounts across all account types | One match was confirmed for `999999`; a nonexistent code returns `{"d":[]}`. The user states that multiple matches would appear as more than one item in `d`; that case was not reproduced. The collection has no `IsSales` filter. |
| Exact `Code` response formatting | User reports the JSON `Code` value is an 18-character string left-padded with spaces; for test code `999999`, it is `"            999999"`. Treat as text and remove only this confirmed leading space padding when comparing; preserve leading zeroes in the CRM code. |
| `SalesVATCode` readback padding | Final-payload tests sent `"5"` and received `"5  "`. Trim surrounding padding from the Exact response before comparing; keep the mapped request value unchanged. The user accepted FP-03, FP-05, and FP-08 as passed without retest. |
| Phase 2 GET fixed GLAccountSales GUID | Passed after correcting the response parser. Division `2611356` returned exactly one row: GUID `f3adc253-74b3-4849-8901-5032c2c6c0d5`, code `81900`, description `Diensten door Derden belast met 21%`. This response envelope uses `d` as an array. |
| POST customer creation defaults | Confirmed: the payload must contain both `Status: "C"` and `IsSales: true`. These are fixed defaults for creating an Exact customer/Sales relation. With `IsSales: true` but no `Status: "C"`, Exact created an account that was not a Sales relation and did not appear under Sales relations. |
| Phase 2 POST/GET create verification | Requests 04–05 passed with both creation defaults and all mapped test values. |
| Final-payload POST representation | FP-07 passed with empty optional address fields. The POST response contained the set values; the user confirms this representation is sufficient to verify the Postman create, with no follow-up GET required. |
| Phase 2 PUT/GET verification | Requests 06–07 passed. |
| Empty customer Name | Request 08 sent `Name: ""` and Exact returned HTTP 500 with `Verplicht: Naam`. Treat Name as mandatory and block empty Name in FileMaker. Do not send empty string or null for Name. Tests 09–11 are closed for Name because no clearing representation is allowed. |
| Optional-field clearing | User reports that PUT with either `""` or JSON `null` for each of `AddressLine1`, `Postcode`, and `City` succeeded; GET verified the cleared values. Both representations are accepted. |
| Successful token refresh | User reports the successful refresh returned non-empty access and refresh tokens; the collection saved the returned refresh token in the local environment. Token material is not retained here. |
| POST with an available intended code | Customer created correctly. |
| Repeat POST with an existing code | Exact creates an additional customer with the next automatic code; no error; original customer remains unchanged. |
| POST response | The Postman assertion confirmed the response contains an account GUID, which was used by request 05 for GET verification. Use GET by GUID to verify the stored code and managed values; do not rely on POST response fields beyond the returned GUID. |

## API reference (NL)

| Purpose | Method and path |
|---|---|
| Authorization | `/api/oauth2/auth` (browser) |
| Token/refresh | `POST /api/oauth2/token` (form-urlencoded) |
| Administration | `GET /api/v1/current/Me?$select=CurrentDivision` |
| Find accounts | `GET /api/v1/{division}/crm/Accounts` |
| Create account | `POST /api/v1/{division}/crm/Accounts` |
| Read account | `GET /api/v1/{division}/crm/Accounts(guid'{id}')` |
| Update account | `PUT /api/v1/{division}/crm/Accounts(guid'{id}')` |

GET: `Accept: application/json`. JSON writes: also `Content-Type: application/json`. Bearer access token. Use proper OData escaping (double apostrophes inside string literals) and URL encoding of query parameters. GET lists may be paginated; for code checks, an incomplete/error response must not be interpreted as no match.

Code check: `$filter=trim(Code) eq '12345'` without an `IsSales` filter; `$select=ID,Code,Name,IsSales,Status` is proposed. Confirm which selection fields are valid. Code is text, not a numeric conversion. Exact returns Code with observed left-space padding to 18 characters; when comparing a response to the CRM code, remove only the observed leading spaces and preserve leading zeroes. Use a GUID as a durable link only after verification; a candidate GUID from a mismatch is not a valid link.

## Still to verify

| Test | Expectation / decision | Status |
|---|---|---|
| Code check across all Accounts | Detect available/occupied codes regardless of account type. | One match verified for `999999`; nonexistent code returns an empty `d` array. Multiple matches are handled by counting `d` items and blocking when count > 1; this branch was not reproduced. |
| POST response with `Prefer: return=representation` | Request 04 included this header and returned a GUID. Use the same header and verify by GET. | Effect of omitting the header was not tested. |
| GET by new GUID | Compare actual code and stored values. | Verified in request 05. |
| POST Sales relation behavior | Establish whether `Status: "C"` is required together with `IsSales: true`. | Confirmed: both are required creation defaults. |
| PUT partial payload | Verify one-field update and omitted fields. | Requests 06–07 passed. |
| PUT empty/null | Name is confirmed mandatory and cannot be cleared. AddressLine1, Postcode, and City accepted both `""` and JSON `null`; GET verified clearing. | Confirmed by user-reported Postman tests |
| Token refresh | Form-urlencoded refresh_token, client_id, client_secret; confirm response and returned refresh token. | Successful response returned non-empty access and refresh tokens, and Postman saved the returned refresh token locally. The previous token's invalidation was not separately tested. Early-refresh behavior is also confirmed. See [OAuth and limits](OAUTH_AND_LIMITS.md). |
| Authorization/rate-limit rules | Check current documentation and response headers. | Open |

## Phase 2 Postman status — 2026-12-01

Prepared [Exact.phase2.postman_collection.json](../postman/Exact.phase2.postman_collection.json) with the read lookup, fixed ledger read, POST and GUID verification, one-field PUT, empty/null Name tests, restoration, and OAuth refresh requests. The local environment template is [Exact.phase2.postman_environment.template.json](../postman/Exact.phase2.postman_environment.template.json). The original requests and final-payload checks have been reported as passing; the user has also reported successful optional-field clearing and token refresh.

Write requests have a default-off guard and require the explicitly designated test record, local opt-in values, and fixed division. POST also requires a complete zero-result all-Accounts lookup for the exact code and remains single-attempt per collection state. The approved create and update tests were executed against the designated account. See the [Postman setup steps](../postman/README.md#phase-2-import-and-setup) for local variable instructions.

When reporting requests, no full response is needed: say “all test results passed,” or paste only failed assertion lines. The concise status is tracked in [postman/results/PHASE2_STATUS.md](../postman/results/PHASE2_STATUS.md). Never mark a test complete based only on a generic HTTP assertion.

| Postman request | API test | Status |
|---|---|---|
| 01 — Current division (diagnostic) | GET current/Me | User-reported pass |
| 02 — Code across all Accounts | GET Accounts by trimmed Code, without IsSales filter | One match verified for `999999`; nonexistent code returns empty `d`; multiple items in `d` must block (not reproduced) |
| 03 — Fixed GLAccountSales GUID | GET financial/GLAccounts filtered by GUID | User-reported pass after parser correction |
| 04–05 — Create and verify | POST Accounts; GET returned GUID | Passed with required defaults `Status: "C"` and `IsSales: true` |
| 06–07 — Partial update and verify | PUT Name; GET and compare omitted fields | Passed |
| 08–11 — Empty/null Name | PUT/GET Name variants | Completed: empty Name rejected with HTTP 500 `Verplicht: Naam`; Name is mandatory, so null/restore variants are unnecessary |
| 12 local / 14 source — Token refresh | POST OAuth token with refresh_token grant | User-reported successful response with access and refresh tokens; returned refresh token saved locally |
| FP-01–FP-05 — Full mapped PUT and restore | PUT all managed update fields; GET after each PUT | User-reported pass; Exact returned padded `SalesVATCode` (`"5  "` after sending `"5"`), accepted after trim normalization; no retest |
| FP-06–FP-07 — Empty-field create | All-Accounts code check; POST with empty AddressLine1, Postcode, City | User-reported pass; the POST representation contains the values needed for verification, so no follow-up GET is required |

## Accounts field reference reviewed 2026-11-29

The official [Exact Accounts REST reference](https://start.exactonline.nl/docs/HlpRestAPIResourcesDetails.aspx?name=CRMAccounts) documents the following mapped account defaults. This confirms their API names and schema capabilities; it does not replace live tests of accepted values.

| CRM purpose | Accounts property | Type | Mandatory | POST | PUT | Confirmed mapping |
|---|---|---:|---:|---:|---:|---|
| Sales payment condition | `PaymentConditionSales` | String | No | Yes | Yes | Send `GetAsText ( T02_KLANTEN::g_exact_Betalingsconditie )` as a JSON string. The global field holds a fixed numeric code. |
| Sales revenue ledger | `GLAccountSales` | GUID | No | Yes | Yes | For division `2611356`, always send `f3adc253-74b3-4849-8901-5032c2c6c0d5`; verified through `financial/GLAccounts` in Phase 2 request 03. |
| Sales VAT code | `SalesVATCode` | String | No | Yes | Yes | Send `GetAsText ( T02_KLANTEN::g_exact_BTWCodeVerkoop )` as a JSON string. The global field holds a fixed numeric code. |

The reference describes these as the default payment-condition code for sales, the default corporate sales revenue offset account, and the default VAT code for a sales entry. The FileMaker mapping is confirmed. The fixed GLAccountSales GUID is verified in division `2611356`; payment-condition/VAT values were included in the reported create/update tests. Optional-field clearing is recorded above.

Customer creation also has two confirmed fixed defaults outside the CRM field mapping: `Status` must be the string `"C"`, and `IsSales` must be the JSON boolean `true`. Always include both in POST. `IsSales: true` without `Status: "C"` is insufficient to create a Sales relation. `Name` is mandatory: Exact rejects an empty string with HTTP 500 (`Verplicht: Naam`), so FileMaker must reject empty Name before sending.

Exact's official documentation confirms `expires_in: 600`, refresh only after 570 seconds, 30-day refresh-token validity, and immediate refresh-token rotation. The reported early-refresh response matches this policy. Exact also documents standard limits of 60 calls per company per minute and 5,000 per company per day, plus an hourly error-response limit. See [OAuth lifecycle and API limits](OAUTH_AND_LIMITS.md) for implementation rules and official sources.

## Errors and recovery

HTTP 2xx indicates transport/API success, not necessarily functional success. Creation requires verification of the actual customer code via GET. On 401/403/429 or transport error, the central request script must return the status; the caller decides how to proceed. On 429, follow provider instructions. For an uncertain POST, retain a persistent block and reconcile manually; no retry. If the code is wrong, retain the candidate ID and expected/actual code; do not delete anything automatically.

## References

- [Exact Accounts resource](https://start.exactonline.nl/docs/HlpRestAPIResourcesDetails.aspx?name=CRMAccounts) — login may be required; check field types and writability.
- [Exact developer](https://www.exact.com/nl/app-store/developer)
- [Claris Insert from URL](https://help.claris.com/en/pro-help/content/insert-from-url.html)
- [Claris cURL options](https://help.claris.com/en/pro-help/content/curl-options.html)
- [Postman OAuth 2.0](https://learning.postman.com/docs/sending-requests/authorization/oauth-20/)

Add new findings as short test entries with date, request, expected/actual result and an optional sanitized fixture. Do not include customer data or tokens.
