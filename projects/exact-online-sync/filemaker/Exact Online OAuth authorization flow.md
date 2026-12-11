# Exact Online OAuth authorization flow

## Implementation status

| Status | What it covers |
|---|---|
| In place and tested | The production redirect URI is `https://genabeek.nl/oauth2callback`. The user verified that Exact returns the code and state through this endpoint, the `fmp://` handoff invokes `ProcessAuthExternal`, and the existing parser sets `$state` and `$code`. The user also confirmed the designated Exact user's access to division `2611356`. Authorization and refresh were exercised separately in Postman. [Postman results](../postman/results/PHASE2_STATUS.md) |
| In place in the repository | The FileMaker error framework and the exported Gmail callback are available for the script draft. [Error framework](../../../agent/docs/knowledge/error-framework.md) · [Gmail callback export](scripts/existing/0649-processauthexternal.xml) |
| Agreed design | Keep pending state in the initiating FileMaker session and the encrypted token package on the `exact-online` Users record. The shared worker can run on FileMaker Pro or FileMaker Server. |
| Ready for review and binding | The OAuth scripts, credential/HTTP helper drafts and shared callback update are available as readable steps and pasteable XML. Bind the dedicated layout, fields and app configuration, and install FileMakerToUnixMs plus the updated HTTP quota worker before running them. [Script index](scripts/INDEX.md#new-and-updated-scripts) |
| Pending acceptance tests | Exercise both providers, including denial and replay. Verify cache/persistence, automatic authentication recovery, division-scoped reads and sanitized plaintext script boundaries. [FileMaker authorization and refresh tests](tests/TEST_CASES.md#exactoauthauthorize) |

The flow below describes the target FileMaker behavior. [Exact API contract](../docs/EXACT_API.md#authorization) · [Gmail script reuse](scripts/INDEX.md#reuse-for-exact)

## Interactive authorization

1. In FileMaker Pro, signed in as `exact-online`, run `Exact.OAuth.Authorize`. It saves
   `ExactOAuthStatePrefix & Get ( UUID )` directly in `$$EXACT.OAUTH.PENDING` and opens browser consent.
   A new attempt replaces the old state. There is no local expiry; session close clears it.
2. Keep the existing HTTPS redirect and `fmp://` handoff to `ProcessAuthExternal`. The HTTPS handler
   must reject duplicate parameters and mixed success/error data before handoff. The FileMaker
   account needs `fmurlscript`. Exact's own code lifetime still applies independently of local state.
3. The callback validates the provider prefix, initiating account/session and full state. A matching
   denial clears pending state locally and returns cancelled; it never erases saved credentials.
4. For a nonempty code, call `Exact.OAuth.ExchangeCode` with `state` and `code` via `Param.Make`.
   It consumes the pending state and calls `Exact.OAuth.TokenRequest` to exchange the code and
   commit the new pair. Failed completion needs a fresh browser attempt. Other callbacks retain the
   legacy Google request, account-list refresh and return value.

## Credential record and recovery

`$$EXACT.OAUTH.TOKEN` stores the encrypted complete token package in each session. The persistent
Text package field on the designated Users record stores the same ciphertext. No operation marker
field, explicit Open Record step, or lock held during HTTPS is used. Ordinary Set Field/Commit still
uses FileMaker's native short write lock. **Token exchanges must not overlap**: this design does not
serialize concurrent refreshes or protect against an interrupted exchange across restart.

```json
{
  "access_token": "...",
  "refresh_token": "...",
  "token_type": "Bearer",
  "timeUnit": "unixMilliseconds",
  "expires_in": 600000,
  "obtained_at": 1700000000000,
  "expires_at": 1700000600000
}
```

The worker validates required types, token values and timing, not just JSON syntax. On a valid cache
hit it makes no record call. On a missing/invalid cache, or following an API authentication rejection,
it reads the saved package directly. Expired but otherwise valid JSON is
retained for refresh. Missing/invalid saved content produces AUTHORIZATION_REQUIRED. On FileMaker
Pro, the worker displays the userMessage explaining manual authorization; Server returns it for the
client caller to present. The worker never starts browser consent automatically.

When due, EnsureToken calls `Exact.OAuth.RefreshToken`. It uses the shared `Exact.OAuth.TokenRequest`
for one POST and the save. After early refresh it checks whether the existing bearer is still usable. After a successful pair, use integer UTC Unix milliseconds:
`obtained_at = FileMakerToUnixMs ( Get ( CurrentTimeUTCMilliseconds ) )`, and
`expires_at = obtained_at + expires_in`. Keep client and server clocks synchronized.
Encrypt and verify the replacement, update the cache, then write the record in TokenRequest.
Do not return success until commit succeeds. On save failure, clear the session cache and require
fresh authorization; never treat an unsaved replacement as ready for API work.

The saved `expires_in` duration and optional `refreshNotBefore` deadline use the
same millisecond units. The raw OAuth response still supplies expires_in and
Retry-After in seconds; TokenRequest converts them once at the response boundary.
`timeUnit: "unixMilliseconds"` distinguishes the saved package from that response.
EnsureToken normalizes legacy packages without timeUnit from Unix seconds when
read, before validation or comparison. The normal token save persists the new
format; no new authorization is needed solely for the unit change. Packages with
an unknown timeUnit fail validation. Install EnsureToken, RefreshToken and
TokenRequest together so their private package/result contracts agree.

The optional refresh deadline It is updated in the encrypted package
after a confirmed early-refresh rejection and removed when a newly issued pair replaces it.
Thus timing changes are also persisted, even though no new pair was issued.

`$$EXACT.OAUTH.REAUTHORIZE` is a session-only failure flag after an uncertain exchange, invalid
successful response, rejected grant, or failed save. A successful token save clears it.
It prevents this session from loading an obsolete record package after a failure; it is not a
durable marker and disappears on restart. After an interrupted exchange, establish the outcome
or authorize again before resuming; a crash cannot be detected automatically by this design.

## Script calls

```mermaid
flowchart TD
    API["Exact.API.Request"] --> Ensure["Exact.OAuth.EnsureToken"]
    Ensure -->|Usable cached or saved token| Send["Send REST request"]
    Ensure -->|Renewal due| Refresh["Exact.OAuth.RefreshToken"]
    Refresh --> Request["Exact.OAuth.TokenRequest"]
    Request -->|New pair saved or current token still valid| Refresh
    Refresh -->|Usable access token| Ensure
    Send -->|First confirmed authentication rejection| Ensure
    Send -->|Confirmed response| Caller["Return to caller"]
    Ensure -->|No credentials| Manual["User authorizes manually"]
    Refresh -->|Invalid grant| Manual
    Refresh -->|Deferred or failed| Stop["Stop current API call"]
    Manual --> Authorize["Exact.OAuth.Authorize"]
    Authorize -->|Browser callback| Callback["ProcessAuthExternal"]
    Callback -->|Valid code| Exchange["Exact.OAuth.ExchangeCode"]
    Callback -->|Denied or mismatched| End["Cancel or reject"]
    Exchange --> Request
```

## API recovery

`Exact.API.Request` calls the token worker with `{}` in the same execution session. Success data
contains plaintext `accessToken`. A PSOS invocation has a fresh session/cache; a server batch can
reuse the cache across local calls within that invocation.

On the [observed authentication rejection](../docs/EXACT_API.md#observed-authentication-failures),
the HTTP worker calls EnsureToken once with `rejectedAccessToken`. The worker reloads the record;
if it contains a different usable token, use that. Otherwise refresh automatically; a rejection or expiry bypasses the nominal 570-second threshold, but respects an explicit early-refresh deadline. Do not use
the rejected token when Exact defers refresh. After recovery retry the HTTP request once; a second
authentication rejection ends with manual reauthorization. Never replay a timeout or uncertain write.
Other endpoint status/body validation remains with the caller.

The HTTP worker enforces [session rate limits](README.md#session-rate-limits).
Account sync and a Server batch are supplied as guarded drafts; installation,
FileMaker acceptance and scheduling remain pending. The quota global is plaintext
and session-scoped; encrypted OAuth packages keep their existing format.

## Sensitive data and logging

Parameters and results are plaintext. `EncryptionKey` protects the record and session-cache package.
Every changed script prepares safe parameter and child-response snapshots before `Error.Safe` creates
an error. Hash the parsed authorization code, state, and token fields individually. Keep the grant,
outcome, and token timing readable. API request logs keep the method and known resource path without
customer identifiers. Omit unclassified query values, bodies and malformed input. Use keyed
fingerprints for guessable personal data. Keep plaintext secrets out of context, trace, messages and
native HTTP diagnostics. The web endpoint and proxy must omit callback query values from their logs.
A clear comment beside sensitive child results obliges parents
to sanitize captured childResponseData even if the child succeeded. Legacy Google internals still
need their own logging review; sanitizing the dispatcher does not change those scripts.

## Script files and installation

See the [script index](scripts/INDEX.md), [binding/install guide](scripts/REPLACE_INSTRUCTIONS.md),
and [pending FileMaker acceptance tests](tests/TEST_CASES.md). Review installation source only;
no scripts or functions have been installed or executed by this repository update.
