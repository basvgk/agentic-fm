# Phase 2 Postman status

Last updated: 2026-12-01. Maintained by the assistant from the Postman results reported by the user; no form-filling required.

| Request | Status | Finding / next action |
|---|---|---|
| 01 — Current division | Pass | User reports all test results passed. |
| 02 — Code across all Accounts | Pass for lookup behavior | User confirms one customer for code `999999` and an empty array (`{"d":[]}`) when the code does not exist. A multiple match is represented by more than one item in `d`; this case was not reproduced, and implementation must block when the count exceeds one. Exact returns Code as an 18-character string padded with leading spaces: 12 spaces followed by 999999. Compare as text after removing only the confirmed leading space padding; preserve leading zeroes. |
| 03 — Fixed GLAccountSales GUID | Pass | User reports all corrected test results passed. Division 2611356 returned exactly one match for GUID f3adc253-74b3-4849-8901-5032c2c6c0d5: code 81900, description “Diensten door Derden belast met 21%”. Response envelope is d as an array. |
| 04 — Create designated test account | Pass | User confirms customer creation passed when the payload contained both `Status: "C"` and `IsSales: true`. The POST response contained a GUID, which request 05 used for verification. Both are required creation defaults for an Exact customer/Sales relation. |
| 05 — GET account by GUID | Pass | Created account, customer code and mapped values verified. Account appears as a Sales relation when both required defaults are supplied. |
| 06 — Partial PUT | Pass | User reports the update request passed. |
| 07 — GET after partial PUT | Pass | User reports the verification request passed. |
| 08–11 — Empty/null Name | Complete: rejected by design | Request 08 returned HTTP 500 with `Verplicht: Naam`. User confirms this is acceptable: FileMaker will block empty Name locally, and neither empty string nor null will be sent. Tests 09–11 are therefore closed for Name. |
| Optional fields — AddressLine1, Postcode, City | Pass (user-reported) | User reports that setting each field to `""` and to JSON `null` succeeded without errors; GET verified the resulting values. |
| 12 local / 14 source — Token refresh | Pass (user-reported) | After the earlier expected early-refresh rejection, the successful refresh returned non-empty access and refresh tokens. The Postman test saved the returned refresh token into the local environment. Token values are intentionally not recorded. |
| FP-01–FP-05 — Full mapped PUT, readback and restore | Pass (user-reported 2026-12-01) | FP-01, FP-02, FP-04 passed. FP-03 and FP-05 had only a `SalesVATCode` comparison difference: `"5"` sent, `"5  "` returned. The user accepts this as Exact padding; trim before comparing. No retest. |
| FP-06 — Second test code availability | Pass (user-reported 2026-12-01) | Complete, unpaginated all-Accounts lookup returned no match for the reserved second test code. |
| FP-07 — Create with empty optional fields | Pass (user-reported 2026-12-01) | POST returned the set values in its body. The user confirms this is sufficient evidence of a successful create; no follow-up GET is needed. The returned SalesVATCode padding is normalized as above. |
| FP-08 — GET after empty-field create | Pass (user-accepted 2026-12-01; no retest) | Its only assertion difference was the same padded SalesVATCode value. The user accepts it as padding. Future Postman create checks assert the complete POST representation directly; FP-08 is removed from the add-on collection. |

## Normalized findings

- Exact Code response for test code 999999 is 12 leading spaces followed by six digits, total width 18. It is a string; do not convert it to a number or remove significant leading zeroes from the CRM code.
- Code lookup returned one result for `999999` and `{"d":[]}` for a nonexistent code. If more than one match occurs, the user expects the `d` array to contain multiple items; this case was not reproduced, so FileMaker must count results and block on more than one.
- GLAccount response envelope for request 03 is an object with d as an array. The corrected Postman tests passed for GUID f3adc253-74b3-4849-8901-5032c2c6c0d5, code 81900, description “Diensten door Derden belast met 21%”.
- Exact customer creation requires both `Status: "C"` and `IsSales: true`. These are fixed creation defaults. Supplying `IsSales: true` without `Status: "C"` created an account that was not a Sales relation and did not appear under Sales relations.
- Exact customer Name is mandatory. Empty string returns HTTP 500 with `Verplicht: Naam`; FileMaker must reject empty Name before the request and must not send null as an alternative.
- Exact access tokens are valid for 600 seconds and cannot be refreshed before 570 seconds. Identify the expected early response by `Reason` header prefix `TooEarlyToRefreshTokens:`; the body also returns `access_denied`. The current token remains usable, so do not retry early refresh.
- For optional managed fields `AddressLine1`, `Postcode`, and `City`, the user reports that both empty string and JSON null clear the value successfully; GET verified the result. Both representations are accepted.
- In final-payload responses, Exact returned `SalesVATCode` as `"5  "` after the request sent `"5"`. The user accepts FP-03, FP-05, and FP-08 as passed; trim surrounding padding from the Exact response before comparing. Do not alter the value sent in the request. No retest is required.
- A successful refresh returned non-empty `access_token` and `refresh_token` fields; the collection test saved the returned refresh token locally. No token values are stored in project files.
