# Phase 2 Postman status

## Initial-sync research — 10 December 2026

The user supplied the first live IS-01 response on 10 December 2026. Its validator
failed with **Unexpected continuation destination**. The private response was
inspected locally; only non-customer structural observations are recorded here.
The earlier Phase 2 passes do not verify full inventory/delta behavior.
[API contract and remaining gaps](../../docs/EXACT_API.md#reading-accounts-in-pages-for-initial-sync)

| Case | Expected | Observed / result |
|---|---|---|
| IS-01 first page | Selected account fields and a valid continuation. | User-reported failure: Unexpected continuation destination. Supplied body contains 1,000 objects at d.results, all selected properties and Timestamp as JSON strings. d.__next uses lowercase `/sync/crm/Accounts`, the same host/division, the original filter/selection and a decimal skiptoken with L suffix. HTTP status and raw request/response headers were not separately supplied. |
| IS-01 repair / first IS-02 | Accept observed casing and follow the first continuation. | Pass, user-reported 10 December 2026: IS-01 passed; IS-02 passed. This includes the HTTP 200 assertions and one followed continuation with the original 12-property selection. It does not establish completion of all pages or delta/write visibility. |
| Reduced selection — IS-FIELDS-03 | Read only Timestamp, ID, Code, Name, AddressLine1, Postcode and City. | New user-requested projection after IS-PAGING-02 passed. Collection, patches and FileMaker draft updated; local regression checks passed for seven-field rows, optional nulls, continuation and old-selection migration. Additional reduced-projection Postman retest explicitly waived by the user; proceed to FileMaker. This is acceptance, not a new live test result. |
| Remaining inventory / terminal page | Complete all pages and observe terminal continuation behavior. | Pending after repair confirmation |
| IS-03 / IS-04 | Delta from the completed inventory watermark, including empty and paginated outcomes. | Pending Postman run |
| Approved fixture change visibility | Own write visible in delta with correct UUID, newer version and all mapped values; consistent with individual GET. | Pending separate write approval and Postman run |

Processing log — IS-PAGING-02 (closed, user reports both requests passed): the original exact-case path guard was too strict.
The supplied page contains all required properties; 32 rows have explicit null
for each of the three address properties and three financial properties. These
nulls already satisfy the inventory parser; they do not justify weakening matched
customer/configuration validation. Both the Postman pre-request and continuation
guard now allow only the known CRM/crm path spellings; query checks are retained.
The FileMaker draft has the same correction. Local tests also rejected a changed
host, division, resource, path suffix and unknown resource casing. Full pagination,
delta visibility and FileMaker execution remain open.

Closed by user acceptance — IS-FIELDS-03: per the user's follow-up, omit PaymentConditionSales,
GLAccountSales, SalesVATCode, IsSales and Status from the inventory. This changes
the projection, not the outgoing Accounts mapping. Initial hash matching now
establishes only customer-data equality; it cannot detect or certify the omitted
settings. Do not mix the old continuation's selection with the new one. The new
pre-request patch switches account_select and starts a fresh IS-01 when an old
collection is migrated; IS-02 is blocked until that switch has happened.
Local processing: seven-field fixtures (with all five omitted properties absent),
nullable addresses, lowercase continuation and migration from the old collection
selection passed. A locally projected copy of the supplied 1,000-row response
also passed; this was not a new live API response. FMLint reports zero errors.
The user explicitly declined an additional reduced-projection Postman test.
Proceed to FileMaker using the passed IS-01/IS-02 endpoint/pagination evidence
and local reduced-projection checks; do not request that Postman retest again.
Earlier 12-property test evidence above is preserved. Full inventory completion
can now be observed in FileMaker; grouped delta verification remains separate.

Active cycle — FM-FETCH-01: field export received and TO ExactSync confirmed.
The four fields are bound as 7/8/9/10; the __id auto-enter is preserved. The user
explicitly states this project does not use Push Context. Only the installed
Exact.API.Request target must be selected manually, then $isRequestBound enabled.
Run the default one-page block from an ExactSync layout. No FileMaker fetch run
is claimed. The manual fetch has its own checkpoint quota pause and does not
require the future shared quota registry; concurrent Exact jobs are outside this
one-operator test.

## Existing Phase 2 results

Results through 1 December 2026, from user-reported Postman runs. Requests 01–07 passed on 29 November. Optional address-field clearing and successful refresh were reported on 30 November. The final payload checks closed on 1 December with the accepted VAT-padding differences below.

| Request | Status | Finding / next action |
|---|---|---|
| 01 — Current division | Pass | User reports all test results passed. |
| 02 — Code across all Accounts | Pass for lookup behavior | User confirms one customer for code `999999` and an empty array (`{"d":[]}`) when the code does not exist. A multiple match is represented by more than one item in `d`; this case was not reproduced, and implementation must block when the count exceeds one. Exact returns Code as an 18-character string padded with leading spaces: 12 spaces followed by 999999. Compare as text after removing only the confirmed leading space padding; preserve leading zeroes. |
| 03 — Fixed GLAccountSales GUID | Pass | User reports all corrected test results passed. Division 2611356 returned exactly one match for GUID f3adc253-74b3-4849-8901-5032c2c6c0d5: code 81900, description “Diensten door Derden belast met 21%”. Response envelope is d as an array. |
| 04 — Create designated test account | Pass | User confirms customer creation passed when the payload contained both `Status: "C"` and `IsSales: true`. The POST response contained a GUID, which request 05 used for verification. Both are required creation defaults for an Exact customer/Sales relation. |
| 05 — GET account by GUID | Pass | Created account, customer code and mapped values verified. Account appears as a Sales relation when both required defaults are supplied. |
| 06 — Partial PUT | Pass | User reports the update request passed. |
| 07 — GET after partial PUT | Pass | GET confirmed the Name update and the values of omitted fields remained unchanged. |
| 08–11 — Empty/null Name | Complete: rejected by design | Request 08 returned HTTP 500 with `Verplicht: Naam`. User confirms this is acceptable: FileMaker will block empty Name locally, and neither empty string nor null will be sent. Tests 09–11 are therefore closed for Name. |
| Optional fields — AddressLine1, Postcode, City | Pass (user-reported) | User reports that setting each field to `""` and to JSON `null` succeeded without errors; GET verified the resulting values. |
| 12 local / 14 source — Token refresh | Pass (user-reported) | After the earlier expected early-refresh rejection, the successful refresh returned non-empty access and refresh tokens. The Postman test saved the returned refresh token into the local environment. Token values are intentionally not recorded. |
| FP-01–FP-05 — Full mapped PUT, readback and restore | Pass (user-reported 2026-12-01) | FP-01, FP-02, FP-04 passed. FP-03 and FP-05 had only a `SalesVATCode` comparison difference: `"5"` sent, `"5  "` returned. The user accepts this as Exact padding; trim before comparing. No retest. |
| FP-06 — Second test code availability | Pass (user-reported 2026-12-01) | Complete, unpaginated all-Accounts lookup returned no match for the reserved second test code. |
| FP-07 — Create with empty optional fields | Pass (user-reported 2026-12-01) | POST returned the set values in its body. The user confirms this is sufficient evidence of a successful create; no follow-up GET is needed. The returned SalesVATCode padding is normalized as above. |
| FP-08 — GET after empty-field create | Pass (user-accepted 2026-12-01; no retest) | Its only assertion difference was the same padded SalesVATCode value. The user accepts it as padding. Future Postman create checks assert the complete POST representation directly; FP-08 is removed from the add-on collection. |

## Earlier tests and response examples

| Check | Recorded result |
|---|---|
| Initial OAuth and customer reads | Authorization, current division lookup, Sales-only account list and Sales-only lookup by trimmed code passed. The two Sales-only requests asserted an array at `d.results`. See the [read-only collection](../Exact.read-only.postman_collection.json). |
| Create with an occupied code | HTTP status code `201`. Exact created a second account with the next automatic code. The original account stayed unchanged. |
| Create without `Status: "C"` | With `IsSales: true` alone, Exact created an account that did not appear under Sales relations. |
| Early refresh | `Reason: TooEarlyToRefreshTokens: Rate limit exceeded: access_token not expired`, body error `access_denied`, and observed `Retry-After: 454`. HTTP 400 was subsequently confirmed by the user on 6 December 2026. |
| Division quota headers | Daily limit `5000`, remaining `4995`, reset `1796169600000` UTC epoch ms (2026-12-02 00:00 UTC). Minute limit `60`, remaining `57`, reset `1796111700000` UTC epoch ms (2026-12-01 07:55 UTC). Five daily calls and three calls in that minute had been consumed. |

Phase 2 parsers accepted several JSON shapes while checking values. The user subsequently confirmed the endpoint-specific shapes and exact success status codes below. [API contracts](../../docs/EXACT_API.md#rest-commands)

## Response excerpts

The user supplied these examples for the listed method and path. Customer and profile GUIDs and the customer name are fictional substitutes. The ledger GUID is the configured value from the field mapping. The JSON excerpts retain the supplied fields and structure. [Request contracts](../../docs/EXACT_API.md#rest-commands)

**GET `/api/v1/2611356/crm/Accounts` with the customer-code filter**

```json
{"d":[{"__metadata":{"uri":"https://start.exactonline.nl/api/v1/2611356/crm/Accounts(guid'11111111-2222-4333-8444-555555555555')","type":"Exact.Web.Api.Models.Account"},"ID":"11111111-2222-4333-8444-555555555555","Code":"                 2","IsSales":true,"Name":"Example Customer","Status":"C"}]}
```

**POST `/api/v1/2611356/crm/Accounts` with `Prefer: return=representation`**

HTTP status code `201`.

```json
{
  "d": {
    "__metadata": {"uri": "https://start.exactonline.nl/api/v1/2611356/crm/Accounts(guid'66666666-7777-4888-8999-000000000000')", "type": "Exact.Web.Api.Models.Account"},
    "ID": "66666666-7777-4888-8999-000000000000",
    "BankAccounts": {"__deferred": {"uri": "https://start.exactonline.nl/api/v1/2611356/crm/Accounts(guid'66666666-7777-4888-8999-000000000000')/BankAccounts"}},
    "Accountant": null,
    "AccountManager": null,
    "AccountManagerFullName": null,
    "AccountManagerHID": null,
    "ActivitySector": null,
    "ActivitySubSector": null,
    "AddressLine1": "TEST ADDRESS",
    "AddressLine2": null,
    "AddressLine3": null,
    "Blocked": false,
    "BRIN": null,
    "BSN": null,
    "BusinessType": null,
    "CanDropShip": false,
    "ChamberOfCommerce": null,
    "City": "TEST CITY"
  }
}
```

**PUT `/api/v1/2611356/crm/Accounts(guid'{id}')`**

HTTP status code `204`. Empty response body.

**GET `/api/v1/2611356/crm/Accounts(guid'{id}')`**

```json
{
  "d": {
    "__metadata": {"uri": "https://start.exactonline.nl/api/v1/2611356/crm/Accounts(guid'66666666-7777-4888-8999-000000000000')", "type": "Exact.Web.Api.Models.Account"},
    "ID": "66666666-7777-4888-8999-000000000000",
    "BankAccounts": {"__deferred": {"uri": "https://start.exactonline.nl/api/v1/2611356/crm/Accounts(guid'66666666-7777-4888-8999-000000000000')/BankAccounts"}},
    "Accountant": null,
    "AccountManager": null,
    "AccountManagerFullName": null,
    "AccountManagerHID": null,
    "ActivitySector": null,
    "ActivitySubSector": null,
    "AddressLine1": "TEST ADDRESS",
    "AddressLine2": null,
    "AddressLine3": null,
    "Blocked": false,
    "BRIN": null,
    "BSN": null,
    "ClassificationDescription": null,
    "ClientGroup": null,
    "ClientGroupDescription": null,
    "Code": "           1025056",
    "PurchaseCurrency": "EUR",
    "PurchaseCurrencyDescription": "Euro",
    "PurchaseLeadDays": 0,
    "PurchaseVATCode": null,
    "PurchaseVATCodeDescription": null,
    "Remarks": null,
    "RecepientOfCommissions": false,
    "Reseller": null,
    "ResellerCode": null,
    "ResellerName": null,
    "RSIN": null,
    "SalesCurrency": "EUR",
    "SalesCurrencyDescription": "Euro",
    "SalesVATCode": "5  ",
    "SalesVATCodeDescription": "BTW Exclusief 21 %",
    "SearchCode": null,
    "SecurityLevel": 10,
    "SeparateInvPerProject": 0,
    "SeparateInvPerSubscription": 0,
    "ShippingLeadDays": 0,
    "ShippingMethod": null,
    "ShowRemarkForSales": null,
    "StartDate": "/Date(1796083200000)/",
    "State": null,
    "StateName": null,
    "Status": "C",
    "StatusSince": "/Date(1796083200000)/",
    "SalesTaxSchedule": null,
    "SalesTaxScheduleCode": null,
    "SalesTaxScheduleDescription": null,
    "TradeName": null,
    "Type": "A",
    "UniqueTaxpayerReference": null,
    "VATLiability": null,
    "VATNumber": null,
    "Website": null,
    "EORINumber": null,
    "AddressSource": null,
    "Source": 2,
    "PeppolIdentifierType": null,
    "PeppolIdentifier": null
  }
}
```

**PUT `/api/v1/2611356/crm/Accounts(guid'{id}')` with `Name: ""`**

HTTP status code `500`.

```json
{"error":{"code":"","message":{"lang":"","value":"Verplicht: Naam"}}}
```

**GET `/api/v1/current/Me?$select=CurrentDivision`**

```json
{"d":{"results":[{"__metadata":{"uri":"https://start.exactonline.nl/api/v1/current/Me(guid'99999999-aaaa-4bbb-8ccc-dddddddddddd')","type":"Exact.Web.Api.Models.System.Me"},"CurrentDivision":2611356}]}}
```

**GET `/api/v1/2611356/financial/GLAccounts` filtered by the configured ledger GUID**

```json
{
  "d": [{
    "__metadata": {
      "uri": "https://start.exactonline.nl/api/v1/2611356/financial/GLAccounts(guid'f3adc253-74b3-4849-8901-5032c2c6c0d5')",
      "type": "Exact.Web.Api.Models.GLAccount"
    },
    "ID": "f3adc253-74b3-4849-8901-5032c2c6c0d5",
    "Code": "81900",
    "Description": "Diensten door Derden belast met 21%"
  }]
}
```

## OAuth negative tests — 6 December 2026

User-reported manual Postman results. The first refresh-negative attempt used GET by mistake;
its `400 invalid_request` is not evidence about the POST refresh contract. The following results
use **POST** `/api/oauth2/token`, No Auth, `Content-Type: application/x-www-form-urlencoded`,
`Accept: application/json`, and body keys `grant_type=refresh_token`, `refresh_token`,
`client_id`, `client_secret`. Credentials belong to the separate TestPostman registration.
Only the named input varied; no credential values are recorded.

| Case | Observed result | Interpretation |
|---|---|---|
| GET `/api/v1/current/Me?$select=CurrentDivision`, `Authorization: Bearer <deliberately invalid token>`, `Accept: application/json` | HTTP 401; `WWW-Authenticate: Bearer`; `Reason: AuthenticationRequired: Authentication required`; no Retry-After; body reported not applicable | Attempt token recovery once; retry the rejected API request once after recovery. |
| POST with old, described as long-expired refresh token; valid client credentials | HTTP 400; body `{"error":"invalid_grant","error_description":"Token is not allowed, because of invalid or empty chainId"}`; two Reason header entries reported: `Unknown: 'Token is not allowed'` and `'because of invalid or empty chainId'`; no WWW-Authenticate or Retry-After | Refresh rejected; manual authorization required. This does not isolate expiry from prior consumption/revocation. |
| POST with a random refresh-token string | HTTP 400; body `{"error":"invalid_request","error_description":"Handle could not be extracted"}`; no WWW-Authenticate, Reason or Retry-After | Malformed refresh token; inspect request/configuration and require authorization if no usable credential remains. |
| POST with empty client_id | HTTP 400; remaining response details not supplied | Configuration failure. Do not infer a body/error code. |
| POST with empty client_secret | HTTP 401; remaining response details not supplied | Configuration failure. Do not infer a body/error code. |
| Refresh too early | User confirmed HTTP 400. Previously recorded Reason prefix `TooEarlyToRefreshTokens:`, body error `access_denied` with `access_token not expired`, Retry-After `454` | Preserve pair and defer refresh to the receipt time plus Retry-After; use current access token only if still accepted and unexpired. |

Successful authorization and refresh remain user-reported passes above. FileMaker installation,
cache behavior, Error.Safe execution, and automatic 401 recovery have not yet been executed.
Natural access-token expiry has not been separately captured. A generic 4xx is not sufficient
to distinguish expired credentials, malformed input, missing app credentials, early refresh,
division permissions, or quota exhaustion.
