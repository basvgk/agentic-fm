# Exact Online OAuth lifecycle and API limits

Verified 2026-11-30 against Exact's official knowledge base and the reported Phase 2 Postman results. This document defines the token timing and request-limit behavior that the FileMaker implementation must follow.

## Token lifecycle

- Exact returns `expires_in: 600`; an access token is valid for 10 minutes.
- Do not request a replacement access token during the first 570 seconds after the previous access token was successfully issued. Exact documents that a new token can be requested only after 570 seconds.
- Exact can report `Reason: TooEarlyToRefreshTokens: Rate limit exceeded: access_token not expired`. An early refresh also returned `Retry-After: 454`, meaning FileMaker must wait 454 seconds from receipt before refreshing.
- A successful refresh returns a new access token and a new refresh token. Persist both immediately. The previous refresh token is invalid as soon as the new refresh token is issued.
- Refresh tokens are valid for 30 days. If the latest refresh token expires, repeat the authorization-code flow and obtain a new authorization.
- The token request is `POST /api/oauth2/token`, encoded as `application/x-www-form-urlencoded`, with `grant_type=refresh_token`, the latest `refresh_token`, `client_id`, and `client_secret`.

## FileMaker implementation rules

Store, per Exact authorization:

- access token;
- latest refresh token;
- timestamp when the access token was successfully received;
- `expires_in` or the calculated expiry timestamp.

Before an Exact API request:

Apply the [FileMaker refresh timing rules](../filemaker/EXACT_INTERACTION_DETAILS.md#decide-when-to-refresh). Store the `Retry-After` deadline with the current token pair and use it in place of the 570-second estimate until the pair is replaced. If the refresh token has expired or is invalid, require a new authorization-code flow.

Avoid concurrent refreshes: Exact immediately invalidates the previous refresh token after a successful refresh. A second process using the old token will fail.

Authentication handling must not blindly repeat an account POST. The central request script should obtain a usable access token before sending the business request. If a POST outcome is uncertain, retain the create guard and reconcile it instead of retrying.

## API and error limits

Exact documents these limits:

- 60 API calls per company per minute;
- 5,000 API calls per company per day for the standard limit;
- no more than 10 responses with status 400, 401, 403, or 404 per API key, user, company, endpoint, and hour; exceeding this can block the key for an hour;
- token refresh no more than once per 10 minutes, with the first permitted attempt after 570 seconds;
- mandatory filtering on relevant single/bulk endpoints where a Sync API exists.

Exact reports daily capacity and remaining calls in `X-RateLimit-Limit` and `X-RateLimit-Remaining`, and minute capacity and remaining calls in `X-RateLimit-Minutely-Limit` and `X-RateLimit-Minutely-Remaining`. `X-RateLimit-Reset` gives the daily reset as UTC epoch milliseconds. `X-RateLimit-Minutely-Reset` appeared in the supplied response but is not in Exact's published header list; capture it if present and use it only when it parses as a valid future reset timestamp. The [FileMaker rate limit rules](../filemaker/EXACT_INTERACTION_DETAILS.md#rate-limit-and-deferred-verification) specify when to pause, what to save and how to resume verification.

`/api/v1/current/Me` has no company code in its URL and Exact states that URLs without a company code are not counted against the company daily limit. It remains diagnostic only and never determines the synchronization division.

## Postman evidence status

- Early refresh: confirmed. Exact returned header `Reason: TooEarlyToRefreshTokens: Rate limit exceeded: access_token not expired` and body error `access_denied` while the current token was still valid.
- Successful refresh: user reports the Postman request passed and returned non-empty access and refresh token values. The collection saved the returned refresh token to the local environment. Token values are intentionally not recorded.
- Refresh-token rotation: a refresh token was returned and saved by the successful request. The previous token's invalidation was not separately tested; Exact's official documentation says it is immediately invalidated.

Never paste tokens into chat, committed files, logs, script parameters, or script results.

## Official Exact sources

- [Step 4 — Obtain new access tokens](https://support.exactonline.com/community/s/article/All-All-DNO-Content-oauth-eol-oauth-devstep4?language=en_GB)
- [Troubleshooting refresh tokens](https://support.exactonline.com/community/s/article/All-All-DNO-Content-oauth-eol-oauth-devtrblshtng?language=en_GB)
- [API limits](https://support.exactonline.com/community/s/article/All-All-DNO-Simulation-gen-apilimits?language=en_GB)
- [Using connected apps — API limits](https://support.exactonline.com/community/s/article/All-All-HNO-Concept-general-gen-apilimitsc?language=en_GB)
