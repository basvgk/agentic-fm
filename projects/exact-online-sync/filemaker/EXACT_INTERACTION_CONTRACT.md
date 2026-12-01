# Exact Online interaction overview

## 1. Authorize every REST call

**Before every Exact REST request, FileMaker checks for a usable access token.** This applies to every lookup, create, update and verification request, including consecutive calls for the same customer.

1. Check when refresh is allowed. Normally this is 570 seconds after FileMaker received the access token. After a too-early response, a valid `Retry-After` from Exact sets the next refresh time instead.
2. Before that time, reuse the current token while it is usable. Once refresh is due, attempt it once and save the replacement pair on success.
3. Send the REST request with `Authorization: Bearer <access_token>`. If FileMaker cannot obtain a usable token, stop before sending the request.

Browser sign-in happens at initial setup and when authorization must be renewed. The per-request check usually reuses a stored token. [Authorization, callback and refresh details](EXACT_INTERACTION_DETAILS.md#authorization-and-token-use)

## 2. Choose the customer operation

| What FileMaker needs to do | Exact call | Which identifier to use |
|---|---|---|
| Find an account when the CRM has no Exact GUID | **GET by customer code** | Filter all Accounts by code. One valid match supplies the Exact GUID. |
| Read a known account or verify a previous write | **GET by GUID** | Use the stored GUID, the GUID found by code, or the candidate GUID returned by POST. |
| Create a new account | **POST to Accounts** | Put the customer code in the body. Exact returns the new GUID. Create only after a complete lookup finds zero matches. |
| Update an existing account | **PUT by GUID** | Use the confirmed Exact GUID in the URL. The customer code is used to verify identity and stays out of the update body. |

All customer calls target division `2611356`. Setup and diagnostic reads use the same token check. [Endpoints, query parameters and expected responses](EXACT_INTERACTION_DETAILS.md#rest-request-catalog)

## 3. Find and sync records that need an update

**FileMaker selects the work.** A stored calculation named `exact_UpdateRequired` is the queue flag. It compares a hash of the current canonical FileMaker payload with `Exact_SyncedHash`, the hash of the mapped values last confirmed in Exact. Recalculate the FileMaker payload hash whenever any source field or configured value included in that payload changes. The canonical payload includes every managed value sent to Exact, in a fixed order and representation; it excludes unmapped fields. On a successful readback, hash the returned Exact values using the same normalization and save that as `Exact_SyncedHash`. Exact does not supply a record hash, so FileMaker computes the Exact-side hash from its returned mapped values.

`exact_UpdateRequired` is true when the payload hash differs from the saved Exact hash, or when there is no Exact GUID or verified hash yet. It is an indicator, not a bypass for eligibility or recovery checks. A live manual edit made directly in Exact is discovered by readback/verification, not by a FileMaker calculation that has no live Exact connection.

The batch finds records where `exact_UpdateRequired = 1`, then processes them serially. Skip records outside the sync population (`exact_sync_actief ≠ 1`). Resume pending verification first using its saved GUID and snapshot. Do not automatically process another blocked record. Before an ordinary write, validate required code, non-empty Name, configuration, and absence of a blocking issue; capture one immutable snapshot and hash for the full operation. If the hash no longer differs by the time the record is processed, skip it.

| Record state | Calls and decisions |
|---|---|
| **Exact GUID is present** | Treat it as an existing Exact account. Do not run a new-versus-existing test or search by code. PUT the snapshot to that GUID, then GET by GUID to verify GUID, code and mapped values. A failed or uncertain PUT is read before any subsequent PUT. |
| **No Exact GUID; one valid code match** | GET by code → confirm the match under the approved identity rule → save its GUID → PUT by GUID → GET by GUID to verify. |
| **No Exact GUID; zero code matches** | GET by code → commit the create-in-progress marker → POST to Accounts → save the returned candidate GUID → GET by GUID to verify. |
| **No GUID; conflict or inconclusive lookup** | Block the record. Examples include multiple code matches, incomplete/paginated results, or an identity conflict. Never create from an uncertain lookup. |

A create is considered only when the Exact GUID is absent and a complete code lookup returns zero matches. A GUID-present record goes directly to update; it never falls through to create because of an update/read failure. A write is complete only after GET confirms the expected GUID, code and mapped values. FileMaker then saves the hash of the confirmed Exact values, the timestamp and cleared issue state. If CRM data changed after the snapshot, its current hash remains different and the record stays due for sync. Manual and scheduled sync use the same flow and run one at a time. [Payload fields, hash normalization, verification and state changes](EXACT_INTERACTION_DETAILS.md#customer-payload-and-verification)

## 4. Stop and resume

| What happened | What happens next |
|---|---|
| **Authorization rejected** | End the run. Restore the authorization or division access before sending another request. |
| **Rate limit reached** | End the run and record a pause. Use the matching reset header when a quota reaches zero: minute reset for the minute quota and daily reset for the daily quota. If the minute reset is absent or invalid, wait at least 60 seconds; if the daily reset is absent or invalid, require an operator to check the quota and clear the pause. If both apply, use the later reset time. |
| **Write succeeded but the rate limit delayed verification** | Save the GUID and snapshot fingerprint. On the next allowed run, GET by GUID first to finish verification. |
| **POST outcome is uncertain** | Keep the record blocked. Inspect the returned GUID if available and reconcile by code. An automatic run never sends a second POST for this attempt. |
| **PUT outcome is uncertain** | Read the account by GUID before deciding whether it needs another update. |

[Rate limit headers and resume rules](EXACT_INTERACTION_DETAILS.md#rate-limit-and-deferred-verification) · [Other failures](EXACT_INTERACTION_DETAILS.md#other-failures-and-recovery) · [FileMaker request and response format](EXACT_INTERACTION_DETAILS.md#request-and-response-format)
