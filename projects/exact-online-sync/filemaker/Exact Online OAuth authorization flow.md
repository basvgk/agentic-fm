# Exact Online OAuth authorization flow

## Implementation status

| Status | What it covers |
|---|---|
| In place and tested | The production redirect URI is `https://genabeek.nl/oauth2callback`. The user verified that Exact returns the code and state through this endpoint, the `fmp://` handoff invokes `ProcessAuthExternal`, and the existing parser sets `$state` and `$code`. The user also confirmed the designated Exact user's access to division `2611356`. Authorization and refresh were exercised separately in Postman. [Postman results](../postman/results/PHASE2_STATUS.md) |
| In place in the repository | The FileMaker error framework and the exported Gmail callback are available for the script draft. [Error framework](../../../agent/docs/knowledge/error-framework.md) · [Gmail callback export](scripts/gmail-scripts/individual/0649-processauthexternal.xml) |
| Agreed design | Reuse the current callback and parser. Route Exact by the `eo1.` state prefix, then require a full state match. Keep the encrypted token package directly on the `exact-online` user record. Each Exact REST request runs the server-side token check, which decrypts the package and refreshes it when due. Draft against placeholder comments for the concrete FileMaker bindings, and mark sensitive paths for manual redaction. |
| Pending FileMaker implementation | Add the Exact branch and enforce the Google state match in `ProcessAuthExternal`. Implement Exact authorization, server exchange, user-record persistence, and the token check and refresh. Bind the concrete fields and server configuration during installation. |
| Pending acceptance tests | Exercise the updated callback with Exact and Gmail, including denial and replay. Verify server-side credential storage, refresh, division-scoped reads, and redaction. [FileMaker authorization and refresh tests](tests/TEST_CASES.md#exactoauthauthorize) |

The flow below describes the target FileMaker behavior. [Exact API contract](../docs/EXACT_API.md#authorization) · [Gmail script reuse](scripts/gmail-scripts/INDEX.md#reuse-for-exact)

## Interactive authorization

1. **Start in FileMaker Pro.** Require the dedicated FileMaker account `exact-online`. In the server-side prepare operation, generate state as `eo1.<nonce>`, where `eo1.` is a literal, case-sensitive provider prefix and the nonce is at least 128 bits of cryptographically secure randomness encoded as unpadded base64url. Save a hash of the full state and a 10-minute server-clock expiry as the current pending attempt for the user and app. Return the state to the initiating FileMaker Pro session and keep it there until the callback. Starting again replaces the earlier pending attempt for that user and app. Keep the FileMaker file open while the external browser handles consent.
2. **Authorize in the browser.** Send the [Exact authorization request](../docs/EXACT_API.md#authorization) with the full state and the production redirect URI. The callback keeps the tested hosted-file target and script name. FileMaker Pro can require the operator to allow the handoff and the account needs the `fmurlscript` extended privilege. The pending-state deadline applies from initiation. Exact's separate code lifetime starts when Exact issues the code. [Claris URL handling](https://help.claris.com/en/pro-help/content/opening-files-url.html)
3. **Dispatch in `ProcessAuthExternal`.** Call the existing `GoogleOauthResponseVars ( $url )` parser, then inspect `$state` before any provider-specific processing. Route an exact `eo1.` prefix to the Exact branch. A failed Exact callback ends there. Preserve the successful Gmail result behavior for callbacks matching the pending Google state. The exported script computes `$validState` without using it to gate the Google token exchange. Require that match before exchange and regression-test Gmail. [Gmail callback export](scripts/gmail-scripts/individual/0649-processauthexternal.xml)
4. **Validate Exact state in FileMaker Pro.** Require the initiating session and the active `exact-online` account. Match the entire `$state` case-sensitively against the session copy. Reject parser errors and missing or unmatched state. The HTTPS callback must reject duplicate parameters and mixed success/error data before handoff. With a matching state, clear the session copy before calling Server. Send `complete` when `$code` is present and `cancel` when the callback supplies a matching state with an empty code. A denial that does not reach FileMaker and an abandoned attempt expire. A failed completion requires a fresh attempt.
5. **Consume, exchange and save on FileMaker Server.** Check the account and resolve the intended user record in the server session. Under the user-record lock, compare the state hash and check the server expiry. Reject a missing, expired, superseded or mismatched attempt. Clear a matching cancellation without a token request. For success, commit consumption of the pending state and acquisition of the shared credential guard together before sending the [authorization-code token request](../docs/EXACT_API.md#authorization). Use the configured client ID and server-side secret, the exact production redirect URI and certificate verification. Validate the response and commit the encrypted package directly to the user record. Discard the code and return a safe framework outcome. Perform Script On Server runs under the client's account in a separate session, so set the server layout and record context explicitly. [Claris server script behavior](https://help.claris.com/en/pro-help/content/running-scripts-on-server.html)
6. **Verify the completed installation.** Run the division-scoped ledger check and an authenticated Accounts GET through the normal API path. Treat a grant or permission failure as an authorization problem and stop sync. Use `current/Me` only to diagnose the user's selected division. [Phase 3 acceptance](README.md#implementation-order)

The Exact server calls use the framework parameter envelope. `prepare` takes no callback values and returns the state privately to the initiating script. `complete` takes the decoded `state` and `code` strings. `cancel` takes the decoded `state` string. The server resolves the app and user record from trusted configuration and the active account. The completion and cancellation results contain only an outcome or a safe error.

## Credential record and recovery

Store the complete encrypted JSON package in a persistent field on the `exact-online` application user record. Interactive authorization, API calls and scheduled jobs use that same record by stable key. Access from a server schedule must work in its own session. The package has this shape.

```json
{
    "access_token": "...",
    "refresh_token": "...",
    "token_type": "Bearer",
    "expires_in": 600,
    "obtained_at": 1700000000,
    "expires_at": 1700000600
}
```

Record `obtained_at` on receipt of the successful token response as integer Unix seconds in UTC from the FileMaker Server clock. Set `expires_at = obtained_at + expires_in`. FileMaker's UTC millisecond function uses a year-0001 origin, so convert the unit and origin before storing. Store any `refreshNotBefore` override with the current token pair in the same time units. [Claris UTC clock](https://help.claris.com/en/pro-help/content/get-currenttimeutcmilliseconds.html)

Use the user record to serialize authorization and refresh. Acquire its record lock, reread the current state and commit a durable in-progress marker identifying the operation before sending any token POST. Other sessions defer while that marker is present. The owning operation reacquires the lock, checks ownership and commits the replacement package and marker clearance together. A rejection that definitively leaves the credential intact can clear the marker. When Exact may have issued a pair and FileMaker cannot confirm a usable save, retain a blocking status across restart and stop Exact REST calls. Recovery requires reconciling the committed package or starting fresh authorization after establishing that the prior operation has ended. Never repeat an uncertain exchange with the same code or refresh token.

## Sensitive data and placeholders

Use the repository's [error framework](../../../agent/docs/knowledge/error-framework.md). In the script draft, put a `SENSITIVE — manual redaction required` comment at state preparation and return, callback parsing, the Exact server-call parameter, credential decryption, token HTTP request and response, the private access-token result and REST bearer header, and the error or trace paths that can capture those values. The framework can capture incoming parameters, native error details and child response data. The maintainer will handle redaction manually. Verify it with synthetic values before enabling production logging or running with live credentials. Keep the client secret and encryption key server-side. The production web endpoint and proxy must omit callback query values from logs. [OAuth security guidance](https://www.rfc-editor.org/rfc/rfc9700.html#section-4.2)

| Area | Binding or evidence needed |
|---|---|
| User record | Add placeholder comments for the layout, table occurrence, stable user key, encrypted token field, pending-state hash and expiry, and in-progress marker. Identify the scheduled account and allowed server access when binding them. |
| App configuration and cryptography | Add placeholder comments for the configured Exact client ID, server-only secret and key retrieval, and the cryptographically secure nonce generator. |

[FileMaker authorization and refresh tests](tests/TEST_CASES.md#exactoauthauthorize)
