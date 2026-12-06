# Exact Online API

Base URL `https://start.exactonline.nl`. Division-scoped sync requests use `2611356`. REST headers are `Authorization: Bearer <access_token>` and `Accept: application/json`; writes also send `Content-Type: application/json`. Use normal URL query serialization. Token POSTs send `Content-Type: application/x-www-form-urlencoded` and `Accept: application/json`, without bearer authorization.

## Authorization

| Exact request and inputs | HTTP status code | Response and meaning | FileMaker action |
|---|---|---|---|
| Browser `GET /api/oauth2/auth` with `response_type=code`, `client_id`, registered `redirect_uri`, `state` as URL-encoded query values | Numeric status unrecorded | Success returns non-empty query values `code` and `state`. An OAuth error callback can include `error` and `error_description`. Invalid redirect configuration can prevent the callback. | Apply the [FileMaker callback checks](../filemaker/Exact%20Online%20OAuth%20authorization%20flow.md#interactive-authorization) before exchanging a code. |
| `POST /api/oauth2/token` with form-encoded `grant_type=authorization_code`, `code`, `redirect_uri`, `client_id`, `client_secret` | `200` | Require an object with non-empty strings `access_token` and `refresh_token`, `token_type` equal to `Bearer` (case-insensitive), and `expires_in` as a positive whole number of seconds or a string of decimal digits representing one. Postman observed `expires_in: "600"`. | Validate and normalize the response before saving. See [credential storage](../filemaker/Exact%20Online%20OAuth%20authorization%20flow.md#credential-record-and-recovery). |
| `POST /api/oauth2/token` with form-encoded `grant_type=refresh_token`, latest `refresh_token`, `client_id`, `client_secret` | `200` | Require the same fields and types as the authorization-code response. Exact documents immediate invalidation of the old refresh token and a 30-day refresh-token lifetime. | Replace the complete encrypted record and session-cache package before returning success. Token exchanges must not overlap. Use only the latest stored refresh token for subsequent refreshes. |
| Same refresh request, sent before refresh is allowed | `400` | Look for the `TooEarlyToRefreshTokens:` prefix in `Reason`. If unavailable, check for body `error: access_denied` with `access_token not expired` in the description. `Retry-After: 454` means wait 454 seconds from receipt. | Parse `Retry-After` as whole seconds and save the receipt time plus that delay as the refresh deadline. Keep the current access token while usable. End the refresh attempt. |
| Either token POST fails or returns unusable data | Error or malformed `200` | Missing, invalid, expired or revoked authorization requires sign-in. An incomplete or uncertain refresh can leave the old refresh token invalid. | Stop API work if authorization or token state is invalid or uncertain, including when saving a replacement pair fails. Recover storage or repeat authorization. A temporary failure ends the current attempt. Do not automatically replay an uncertain token POST. |

The 30 November 2026 OAuth and limits review recorded a nominal limit of one refresh per 10 minutes, with the first attempt allowed after 570 seconds. The [FileMaker refresh flow](../filemaker/README.md#authorize-and-call-exact) uses that threshold and the observed `Retry-After` override. [Refresh](https://support.exactonline.com/community/s/article/All-All-DNO-Content-oauth-eol-oauth-devstep4?language=en_GB) · [OAuth errors](https://support.exactonline.com/community/s/article/All-All-DNO-Content-oauth-eol-oauth-devtrblshtng?language=en_GB)

Exact requires a public HTTPS redirect URI. Use the same registered URI value in the authorization request and code exchange. Exact documents a three-minute authorization-code lifetime. [Exact authorization requests](https://support.exactonline.com/community/s/article/All-All-DNO-Content-oauth-eol-oauth-devstep2?language=en_GB) · [OAuth token request](https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3)

The Postman app is `TestPostman` with redirect `https://oauth.pstmn.io/v1/browser-callback`. The tested setup left scope empty. The authorization-code flow needs no webhook secret. Keep credentials and tokens separate from the existing production app `VanGenabeek_LDC`. [Authorization](https://support.exactonline.com/community/s/article/All-All-DNO-Content-oauth-eol-oauth-dev-authorization?language=en_GB) · [Exact developer portal](https://www.exact.com/nl/app-store/developer)

### Observed authentication failures

[6 December POST test evidence](../postman/results/PHASE2_STATUS.md#oauth-negative-tests--6-december-2026)
records the exact inputs and headers. An invalid bearer token on GET
`/api/v1/current/Me?$select=CurrentDivision` returned **401**, `WWW-Authenticate: Bearer`,
and `Reason: AuthenticationRequired: Authentication required`, with no useful body or Retry-After.
This signature triggers one recovery attempt, then at most one replay of the rejected API request.

Token POST with an old refresh token returned **400**, `error` (string) `invalid_grant`,
and `error_description` (string) `Token is not allowed, because of invalid or empty chainId`.
Two Reason headers were reported; do not require a single combined Reason value to recognize
invalid_grant. Require manual authorization. A random refresh-token string returned **400**,
`error` `invalid_request`, `error_description` `Handle could not be extracted`, without Reason
or Retry-After. Check token/request configuration; this is not the early-refresh response.
Empty client_id returned **400** and empty client_secret **401**; body/header details were not supplied.
These are configuration failures, not proof of expired authorization. Never classify by 4xx alone.

## REST commands

`{code}` is the numeric CRM customer code represented as text, with any leading zeroes preserved. Its digits need no code-specific escaping or encoding. `{id}` is the Exact account GUID, the stable identifier in the `ID` response field. `{ledger-guid}` is the configured `GLAccountSales` value in the [field mapping](../mapping/accounts.csv).

| Exact request and inputs | HTTP status code | Response and meaning | FileMaker action |
|---|---|---|---|
| `GET /api/v1/current/Me` with `$select=CurrentDivision` | `200` | `d.results` contains one object. Its integer `d.results[0].CurrentDivision` identifies the user's selected administration. Example value `2611356`. | Use for diagnostics only. A missing value, wrong type or unexpected result count fails the diagnostic. |
| `GET /api/v1/2611356/financial/GLAccounts` with `$select=ID,Code,Description`, `$filter=ID eq guid'{ledger-guid}'`, `$top=5` | `200` | A complete top-level `d` array has exactly one object. `d[0].ID` is the configured ledger GUID, `d[0].Code` is the string `"81900"`, and `d[0].Description` is the ledger description. | Run during setup or diagnosis. Require the configured GUID and code. Fail validation on missing, mismatched, unreadable or incomplete results. |
| `GET /api/v1/2611356/crm/Accounts` with `$select=ID,Code,Name,IsSales,Status`, `$filter=trim(Code) eq '{code}'`, `$top=5`. Search all account types. | `200` | The response has a top-level `d` array. The FileMaker lookup expects `d` as the sole top-level field. `{"d":[]}` means zero matches. Exactly one account in `d` supplies its GUID at `d[0].ID`. | Save that GUID after verifying identity. A complete zero-match result permits guarded create. For multiple matches, record an error on the FileMaker record that supplied the code and stop processing it. Unexpected shapes, continuation links and missing identity data also block writes. |
| `GET /api/v1/2611356/crm/Accounts(guid'{id}')` | `200` | The single account is an object at `d`. Its GUID is at `d.ID`, the stored customer code at `d.Code`, and the other readback values are properties of `d`. | Verify `d.ID` against the requested GUID, compare the normalized `d.Code` to the expected code, and verify all mapped values. |
| `POST /api/v1/2611356/crm/Accounts` with the mandatory `Prefer: return=representation` header and the create body below | `201` | The response has a top-level `d` object. The string at `d.ID` is the new account GUID. An occupied code can also return `201` with a different assigned code. | Require the header before sending. Save `d.ID` as a candidate GUID and GET it for verification. Missing GUID, unexpected code or an uncertain outcome leaves the create blocked for reconciliation. |
| `PUT /api/v1/2611356/crm/Accounts(guid'{id}')` with the update body below | `204` | The successful response body is empty. | GET the same GUID to verify the update. After an uncertain PUT, read it before considering another PUT. |
| Same PUT with `Name` set to `""` in the negative test | `500` | `error.message.value` is `"Verplicht: Naam"`, meaning Name is required. Both `error.code` and `error.message.lang` are empty strings in this response. | Treat the HTTP response as a failed update and use the message for diagnostics. Block empty Name in FileMaker before any Exact call for the customer. |
| Any REST command | `401`, `403` or `429` | Authentication rejected, access forbidden or request limited, respectively. | For the observed 401 authentication signature below, recover once and retry once. Do not refresh for generic 403 or 429. Apply quota rules for 429. |

Validate the HTTP status, JSON paths and value types specified for each command. For code lookup, the single-field rule rejects any extra top-level metadata, including `__next`, `@odata.nextLink` and `nextPageUri`, even with an empty `d` array. Treat unexpected responses as contract failures and keep the prior verified state. Follow [write recovery](../filemaker/README.md#stop-and-resume) for uncertain writes.

### Accounts response examples

These shapes apply only to the exact method and path shown. Each other endpoint has its own response contract, including the `d.results` structure for `current/Me`. The examples show selected fields with fictional customer data. [Recorded response excerpts](../postman/results/PHASE2_STATUS.md#response-excerpts)

**GET `/api/v1/2611356/crm/Accounts` with the code filter above.** The `Code` value is an 18-character string. Strip only the leading space padding for comparison and preserve significant zeroes.

```json
{"d":[{"__metadata":{"type":"Exact.Web.Api.Models.Account"},"ID":"11111111-2222-4333-8444-555555555555","Code":"            999999","IsSales":true,"Name":"Example Customer","Status":"C"}]}
```

**POST `/api/v1/2611356/crm/Accounts` with `Prefer: return=representation`.** Read the new account GUID from `d.ID`.

```json
{"d":{"__metadata":{"type":"Exact.Web.Api.Models.Account"},"ID":"66666666-7777-4888-8999-000000000000","AddressLine1":"TEST ADDRESS","City":"TEST CITY"}}
```

**PUT `/api/v1/2611356/crm/Accounts(guid'{id}')`.** The successful response has no body and carries no JSON fields.

**PUT to the same path with an empty Name.** This is the observed error body at HTTP status code `500`.

```json
{"error":{"code":"","message":{"lang":"","value":"Verplicht: Naam"}}}
```

### Customer bodies and readback

| Request | JSON body |
|---|---|
| POST and PUT | Strings `Name`, `AddressLine1`, `Postcode`, `City`, `PaymentConditionSales`, `GLAccountSales` (GUID), `SalesVATCode`; boolean `IsSales: true`. Use the [field mapping](../mapping/accounts.csv). |
| POST adds | `Code` as text and `Status: "C"`. Sending `IsSales: true` without `Status: "C"` produced an account outside Sales relations. |
| PUT examples | `{"Name":"Test customer"}` changed only Name in the partial test. The full mapped PUT also passed. `{"AddressLine1":"","Postcode":"","City":""}` illustrates the clear values. Each of these fields also accepted JSON `null` on PUT. Readback confirmed clearing. |

Use `""` for an intended clear. For readback, either an explicitly present empty string or null matches that clear. An absent field fails verification. Trim surrounding spaces in returned `SalesVATCode` (example `"5  "` after sending `"5"`). Send the mapped code unchanged. [Postman evidence](../postman/results/PHASE2_STATUS.md)

Send `PaymentConditionSales` and `SalesVATCode` as JSON strings from the FileMaker globals in the mapping. Verify both values through the normal Accounts readback. [Field mapping](../mapping/accounts.csv)

The Accounts schema reviewed on 29 November 2026 allows all three sales defaults on POST and PUT and marks them optional. This sync always sends them. `PaymentConditionSales` is the sales payment-condition string code, `GLAccountSales` is the default sales revenue offset account GUID, and `SalesVATCode` is the default sales VAT string code. The schema reference may require sign-in. [Exact Accounts reference](https://start.exactonline.nl/docs/HlpRestAPIResourcesDetails.aspx?name=CRMAccounts)

## Quota

On division-scoped responses, capture quota headers case insensitively. `X-RateLimit-Limit` and `X-RateLimit-Minutely-Limit` give daily and minute capacity, typically 5,000 and 60 calls. The `Remaining` headers below report calls left for the app and division, including usage by other clients. The daily division limit excludes URLs without a division such as `current/Me`. Exact documents a separate hourly limit of 10 responses with HTTP status code `400`, `401`, `403` or `404` per API key, user, company and endpoint. Exceeding it can block the key for an hour. Apply required filters where Exact provides a Sync API. [Exact API limits](https://support.exactonline.com/community/s/article/All-All-DNO-Simulation-gen-apilimits?language=en_GB)

| Signal | Next allowed request |
|---|---|
| `X-RateLimit-Remaining: 0` | At `X-RateLimit-Reset` if it is valid future UTC epoch milliseconds. Otherwise an operator must check quota and clear the pause. |
| `X-RateLimit-Minutely-Remaining: 0` | At `X-RateLimit-Minutely-Reset` if present and valid future UTC epoch milliseconds. The header was observed, although it was absent from Exact’s published header list at the review. If absent or invalid, wait at least 60 seconds from receipt. |
| Both counts are zero | Use the later next-allowed time, including the minute fallback if needed. An operator pause takes precedence. |
| HTTP status code `429` with no identifiable exhausted count | Pause for operator review. |

The 60-second minute fallback and operator pause for an unclassified `429` are FileMaker rules. Report the reason for an operator pause and clear it after confirming quota is available. Use capacity and remaining counts as reported, without inferring a replenishment rate. [Connected app limits](https://support.exactonline.com/community/s/article/All-All-HNO-Concept-general-gen-apilimitsc?language=en_GB)

## Open verification gaps

| Gap | Current decision |
|---|---|
| Production OAuth behavior | The user verified the HTTPS callback and FileMaker handoff. Verify the prefixed Exact state round-trip and denial behavior with the updated dispatcher. See the [interactive authorization flow](../filemaker/Exact%20Online%20OAuth%20authorization%20flow.md#interactive-authorization). |
| Remaining OAuth/quota gaps | Natural access-token expiry has not been separately observed; missing-client response bodies remain unrecorded. Invalid bearer, old refresh, random refresh, and early refresh statuses are recorded above. FileMaker recovery and quota stop/resume remain pending. |
