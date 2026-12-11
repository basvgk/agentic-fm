# FileMaker script index

## New and updated scripts

The XML files contain pasteable script steps. The text files show the same steps in FileMaker's readable format. Start with the [replacement guide](REPLACE_INSTRUCTIONS.md).

| FileMaker script | Action | Readable steps | Pasteable XML |
|---|---|---|---|
| `Exact.Account.Sync` | Current committed KLANTEN customer: one lock across HTTP, fresh lookup before POST, POST-response verification or GET after PUT, UUID/hash/time and text status. exact_lastSyncResult bound; select API targets. | [Script steps](new-and-updated/Exact.Account.Sync.txt) | [XML](new-and-updated/Exact.Account.Sync.xml) |
| `Exact.Account.SyncPending` | Server batch for tag=1 records; read existing payment/VAT globals; continue after locks/ordinary record errors; stop on critical auth/service/configuration/persistence errors or quota. Preserve selected layout/child. | [Script steps](new-and-updated/Exact.Account.SyncPending.txt) | [XML](new-and-updated/Exact.Account.SyncPending.xml) |
| `ExactSync.FetchAccounts` | Retired; do not install or run. Original sources retained without these changes. | [Script steps](new-and-updated/ExactSync.FetchAccounts.txt) | [XML](new-and-updated/ExactSync.FetchAccounts.xml) |
| `Exact.API.Request` | HTTP/authentication recovery and shared session quota gate; deadlines use Unix milliseconds. | [Script steps](new-and-updated/Exact.API.Request.txt) | [XML](new-and-updated/Exact.API.Request.xml) |
| `Exact.API.Test.AccountLookup` | Manual GET smoke test for designated account `999999`; bind the worker target before running. | [Script steps](new-and-updated/Exact.API.Test.AccountLookup.txt) | [XML](new-and-updated/Exact.API.Test.AccountLookup.xml) |
| `Exact.OAuth.EnsureToken` | Select from cache or record and call RefreshToken only when needed. | [Script steps](new-and-updated/Exact.OAuth.EnsureToken.txt) | [XML](new-and-updated/Exact.OAuth.EnsureToken.xml) |
| `Exact.OAuth.RefreshToken` | Renew a saved pair and return a usable access token or deferral. | [Script steps](new-and-updated/Exact.OAuth.RefreshToken.txt) | [XML](new-and-updated/Exact.OAuth.RefreshToken.xml) |
| `Exact.OAuth.ExchangeCode` | Complete a matched browser callback and confirm the initial token save. | [Script steps](new-and-updated/Exact.OAuth.ExchangeCode.txt) | [XML](new-and-updated/Exact.OAuth.ExchangeCode.xml) |
| `Exact.OAuth.TokenRequest` | Private shared Exact token POST, HTTP classification and package save. | [Script steps](new-and-updated/Exact.OAuth.TokenRequest.txt) | [XML](new-and-updated/Exact.OAuth.TokenRequest.xml) |
| `Exact.OAuth.Authorize` | Create the FileMaker Pro entry point for browser consent. | [Script steps](new-and-updated/Exact.OAuth.Authorize.txt) | [XML](new-and-updated/Exact.OAuth.Authorize.xml) |
| `ProcessAuthExternal` | Replace the steps in the existing shared callback. | [Script steps](new-and-updated/ProcessAuthExternal.txt) | [XML](new-and-updated/ProcessAuthExternal.xml) |

## Existing Google and Gmail scripts

The sanitized XML files in `existing/` are reference exports of full FileMaker script objects supplied on 29 November 2026. They preserve the original logic, IDs and references and use reserved `example.invalid` addresses. The local `existing/scripts-combined.xml` source export contains environment-specific account examples and is ignored by Git.

### Reuse for Exact

- **Share the callback.** The updated `ProcessAuthExternal` reuses the existing parser. Keep each provider's pending state and token exchange in its own branch.
- **Reuse FileMaker steps and calculations.** Use the Gmail scripts as references for opening the authorization URL, checking token expiry, sending HTTPS with native `Insert from URL`, parsing JSON, setting the bearer header, and using `CryptEncryptBase64` and `CryptDecryptBase64` with `EncryptionKey`.
- **Implement the Exact token lifecycle in the Exact scripts.** The Gmail exchange sends JSON and the Gmail refresh writes token values individually to `$$GOOGLE.AUTH.JSON`. Exact uses form-encoded token POSTs, its own refresh deadline, and a single commit of the replacement pair to the user record. Apply the repository error framework to the new scripts. [Exact API contract](../../docs/EXACT_API.md#authorization) · [FileMaker token flow](../README.md#authorize-and-call-exact)

### Reference inventory

| ID | Script | File | Responsibility | Reuse assessment for Exact |
|---:|---|---|---|---|
| 586 | `(0100) Google API Request (param#)` | [0586 XML](existing/0586-0100-google-api-request-param.xml) | Executes an authenticated JSON cURL request, obtains a token when needed and returns structured errors. | Useful request/response reference. Authentication lookup and legacy error calls must be replaced by the Exact framework design. |
| 578 | `(0101) Check Token Expiration ( paramJSON )` | [0578 XML](existing/0578-0101-check-token-expiration-paramjson.xml) | Reads token expiry and refreshes when required. | Token-lifecycle control flow is reusable conceptually; Exact timing and refresh-token rotation must be implemented separately. |
| 654 | `(0102) Get Access Token ( paramJSON )` | [0654 XML](existing/0654-0102-get-access-token-paramjson.xml) | Exchanges a Google authorization code for tokens and stores them. | Provider-specific endpoint and payload; do not reuse directly. |
| 590 | `[0103] Get Google Account Details ( accountName {; accessToken } )` | [0590 XML](existing/0590-0103-get-google-account-details-accountname-accesstoken.xml) | Calls Google profile data to confirm the signed-in account. | Google-specific; no Exact equivalent needed for account synchronization. |
| 581 | `(0104) Refresh Access Token ( paramJSON )` | [0581 XML](existing/0581-0104-refresh-access-token-paramjson.xml) | Calls Google's token endpoint with a refresh token and updates stored values. | Flow is a reference only. Exact uses its own form parameters and rotation behavior. |
| 580 | `[0105] Request Access Code ( {operation} )` | [0580 XML](existing/0580-0105-request-access-code-operation.xml) | Builds Gmail/Tasks scopes and opens Google authorization. | Google-specific. Retain the authorization-code concept, but use Exact endpoints and scopes. |
| 649 | `ProcessAuthExternal` | [0649 XML](existing/0649-processauthexternal.xml) | Processes the external callback, calculates state validity and starts token exchange. Its name is externally coupled. | Reuse the entry point and parser. Dispatch using the parsed `$state` and require a pending-state match before exchange. See the [OAuth flow](../Exact%20Online%20OAuth%20authorization%20flow.md#interactive-authorization). |
| 652 | `(0105b) Ophalen ingelogde google accounts` | [0652 XML](existing/0652-0105b-ophalen-ingelogde-google-accounts.xml) | Iterates encrypted Google account entries and checks their credentials. | Google account-management only; do not reuse. |
| 653 | `[105c] Account details check ( accountName )` | [0653 XML](existing/0653-105c-account-details-check-accountname.xml) | Validates one stored Google account and clears invalid credentials. | Google-specific; do not reuse. |
| 640 | `[0106] Get GOOGLE.AUTH.JSON value ( accountName ; type )` | [0640 XML](existing/0640-0106-get-google-auth-json-value-accountname-type.xml) | Decrypts `$$GOOGLE.AUTH.JSON` and reads a token/code value. | Storage format is Google-specific and session-global. Exact needs separate durable protected storage for server schedules. |
| 641 | `[0107] Set GOOGLE.AUTH.JSON value ( accountName ; type ; value )` | [0641 XML](existing/0641-0107-set-google-auth-json-value-accountname-type-value.xml) | Updates and encrypts `$$GOOGLE.AUTH.JSON`. | Encryption approach is informative, but a global variable is not durable storage and must not hold Exact's production refresh state. |

### Dependencies and conventions observed

- Credentials/configuration are supplied through custom functions such as `GoogleClientID`, `GoogleClientSecret`, `GooglOauthRedirectUri` and `EncryptionKey`; literal secrets were not found in the scripts.
- Runtime token state is encrypted in `$$GOOGLE.AUTH.JSON`, keyed by Google account name.
- The callback sets `$validState` from `$$GOOGLE.AUTH.STATE` and proceeds to token exchange without using that result. The shared dispatcher must enforce the match.
- Several scripts call the legacy `[0700] Handle Error...` script; token expiry also logs through `(94000) Creeer foutmelding`. New Exact scripts use Error.Safe and must follow the repository error framework and may use the existing logger through its documented contract.
- Test Gmail after changing the shared callback. Exact has its own authorization, tokens and pending state.
