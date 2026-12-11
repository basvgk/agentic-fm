# Install the Exact scripts

## Fetch the one-time inventory into ExactSync

Create **ExactSync.FetchAccounts** and install the [XML steps](new-and-updated/ExactSync.FetchAccounts.xml).
The [readable copy](new-and-updated/ExactSync.FetchAccounts.txt) includes the same
block guide in its first documentation step. This worker performs GET requests
and local staging writes only. The customer sync is a separate script: inspect
and complete the inventory before matching/writing customers. Do not combine
downloads with POST/PUT in this worker.

The user supplied the [ExactSync field export](../schema/ExactSync.fields.xml)
and confirmed the table occurrence **ExactSync**. This project uses supplied
exports; Push Context is not part of the workflow. All field targets and the
accountJSON read are now bound. IS-01/IS-02 passed; the smaller selection was
accepted without another Postman test. FileMaker execution is still pending.

### Install and select the API worker

To put the updated steps on the native FileMaker clipboard yourself, run from
the repository root:

```sh
python3 agent/scripts/clipboard.py write agent/sandbox/ExactSync.FetchAccounts.xml
```

1. Create **ExactSync.FetchAccounts** and paste the updated XML steps.
2. In its one empty **Perform Script** step, select the existing **Exact.API.Request**.
   Keep `Param.Make ( $request )` as its parameter. Its installed script ID has not
   been supplied, so this direct reference deliberately requires manual selection.
3. Set **`$isRequestBound` to `True`** near the top. That is the only readiness flag.
   Run from any layout based on the confirmed ExactSync TO in Browse mode, with
   no uncommitted record. The script checks this context before making changes.
4. First run without a parameter: the default is **one page**. On a freshly empty
   table this reads up to 1,000 accounts and returns a checkpoint. Show all records
   afterwards to inspect the full saved page; the script's last UUID find may
   leave only one record in the found set.

| Direct binding | Supplied reference |
|---|---|
| UUID find criterion and UUID write | `ExactSync::accountUUID`, field 7 |
| Customer code write | `ExactSync::accountCode`, field 8 |
| Account JSON write and existing-value read | `ExactSync::accountJSON`, field 9 |
| Observation timestamp write | `ExactSync::observedAt`, field 10 |
| Context | `$targetTO = "ExactSync"`; no fixed layout ID is needed because the script starts on this TO. |

`ExactSync::__id` remains the table's auto-entered record key; the script never
sets it. The supplied accountUUID definition has no unique validation and starts
with index None/autoIndex True. The serial worker detects duplicate UUID matches
and stops; FileMaker can build the find index automatically. Use one operator
and one inventory process. No schema change is performed by installing this script.

### Quota scope for this one-time manual fetch

This standalone read worker checks its checkpoint pause before each block and
stops after a successful page whose quota remaining is zero, saving the page first.
A worker QUOTA_EXHAUSTED error sets operatorPause in the retained checkpoint and
stops before another page. No retry loop is added. Save the returned state even
when a call failed, and honor the deadline/operator pause before resuming.

The unimplemented shared quota registry is not a prerequisite for this bounded,
one-operator manual fetch. Do not run other Exact jobs at the same time. This does
not implement a cross-session lock or shared quota policy for scheduled customer
writes; those rollout requirements remain separate. Per the minimal setup,
`$isSharedQuotaReady` and `$isSyncEndpointVerified` are no longer manual switches
in this worker: its own pause logic is active, and endpoint acceptance is recorded.

No additional fields are introduced by this worker. It uses one page at a time,
finds by UUID, updates only newer account versions and commits each row. Failed
pages remain replayable; the next-page checkpoint advances only after the entire
page commits. AccountJSON retains only Timestamp, ID, Code, Name, AddressLine1,
Postcode and City. Financial defaults and sales flags are not downloaded or
verified by this worker. The outgoing mapping is unchanged. Account codes keep
significant zeroes; only their leading Exact padding is removed in accountCode.
Timestamp is preserved as text. Large numeric JSON Timestamp values are rejected
unless their exact representation has been proven; numeric values over 15 digits
require a lossless transport adjustment before this worker can accept them.

### Run in blocks in FileMaker Pro

Run the same script repeatedly from the ExactSync utility layout, in the same
file session. Use this **parameter calculation** on a button/script call:

```filemaker
Param.Make ( JSONSetElement ( "{}" ; "maxPages" ; 1 ; JSONNumber ) )
```

1. Start with an empty ExactSync table and an empty `$$EXACT.INITIAL.STATE`.
   This is manual initial setup, not an automatic deletion performed by the script.
2. Run with maxPages **1**, then inspect accountUUID/accountCode/accountJSON and
   observedAt. Expect at most one page (1,000 account rows), with all required
   values and no customer changes. Read the framework result in Script Debugger
   or the existing caller.
3. If correct, change maxPages to **5** and run again. Each call continues from
   `$$EXACT.INITIAL.STATE`, which is updated after every fully committed page.
   maxPages limits page GETs, not customer writes or elapsed time. The default is
   1; the allowed range is 1..40. The API worker can make an additional request
   for authentication recovery, so this is not a hard total network-call ceiling.
4. Repeat while `data.outcome = "more"`. For approximately 36,000 accounts, roughly
   36 pages are needed in total; following the continuation determines the real
   count. No pause/sleep loop is added to the script.
5. On `"paused"`, honor data.state.pauseUntilMs or review operatorPause before
   another call. The saved pause still applies. A valid final page is saved even
   when its remaining quota reaches zero.
6. On `"complete"`, stop fetching and inspect the local inventory. Calling again
   with the same completed state sends no new GET. Only then proceed to the
   separately bound customer comparison/sync.
7. On `ok = false`, stop and inspect the stable error code/ID. Do not clear the
   cache or cursor to bypass a failure. The failed page may have partially committed
   rows; replaying it upserts by UUID without duplicates.

The same-session global is a convenience checkpoint, **not durable storage**.
For a new session or separate PSOS calls, the caller must save and explicitly
pass the last result's `data.state`. The worker itself adds no settings field:

```filemaker
Param.Make ( JSONSetElement ( "{}" ;
	[ "maxPages" ; 5 ; JSONNumber ] ;
	[ "state" ; $savedState ; JSONObject ]
) )
```

Here `$savedState` is the complete saved state object, not the whole response
envelope. A framework parent captures the result immediately with Response.Capture
and obtains it from `JSONGetElement ( Response.GetData ; "state" )`, including on
failure. The result has counts/checkpoint only; customer bodies remain local.
Do not post opaque cursor values in logs or Git. Separate scheduled calls cannot
rely on a global from an earlier Server session.

If the state is lost while the table is nonempty, the worker stops. Recover a
saved checkpoint. An intentional fresh inventory requires resetting the table
and checkpoint together, before customer writes; resolve any pending customer
writes before discarding their comparison data. Only one operator/process may
run the inventory; this draft does not introduce a cross-session lock service.

Static checks passed with no FMLint errors. Reviewed warnings concern the required
disabled Insert Text header and functions missing from the linter's built-in
registry (framework namespaces and native TextDecode/HexDecode). This is not
FileMaker or live endpoint execution evidence.

## Install OAuth and replace the shared callback

Work in a test copy of the hosted FileMaker file. Create the Exact script targets shown below. Replace only the steps inside the existing `ProcessAuthExternal` script so the browser callback keeps its current target and script name. The [script index](INDEX.md#new-and-updated-scripts) links to the XML and readable steps for each script.

Before pasting, install `Error.Safe` from [its source](../../../../agent/custom_functions/error-safe/error-safe.fmfn), with all six parameters in the documented order, and update `Error.Get` plus `Error.GetID`, `Error.GetCode` and `Error.GetUserMessage` from their sources under `filemaker/error-framework/custom-functions/`. See [the corrected Error.Get source](../../../../filemaker/error-framework/custom-functions/Error.Get.txt). The old Error.Get returned an empty JSON object, which made Response.Make misclassify success. Confirm that the file has the remaining error framework custom functions and the existing `GoogleOauthResponseVars` parser. The credential layout transaction check requires FileMaker 19.6.1 or later. [Error framework](../../../../agent/docs/knowledge/error-framework.md) · [Claris transaction state](https://help.claris.com/en/pro-help/content/get-transactionopenstate.html)

## Back up the current callback

1. In Script Workspace, open the live version of `ProcessAuthExternal` in the file you are preparing to update.
2. Click in the steps pane, select all steps with **⌘A**, and copy with **⌘C**. Save the copied steps to a local, Git-ignored backup from the repository root.

   ```sh
   python3 agent/scripts/clipboard.py read agent/sandbox/ProcessAuthExternal-before-exact.xml
   ```

3. Keep the backup for rollback. Compare its Google branch with the [reference export](existing/0649-processauthexternal.xml) and carry forward any local differences when adding the Exact route.

## Install the Exact OAuth custom functions

In **File > Manage > Custom Functions**, create [ExactOAuthStatePrefix](../custom-functions/ExactOAuthStatePrefix.fmfn)
and [ExactOAuthClientId](../custom-functions/ExactOAuthClientId.fmfn) without parameters. Set the public app
ID in the latter. Verify that authorized Pro and Server sessions share the same `EncryptionKey` value.
Use the existing Google authorization URL builder and Google token script result.

## Paste the scripts in order

| Order | Target in Script Workspace | Steps | Status |
|---:|---|---|---|
| 1 | `Exact.OAuth.TokenRequest` | [Shared token POST and save](new-and-updated/Exact.OAuth.TokenRequest.xml) | Done |
| 2 | `Exact.OAuth.RefreshToken` | [Renew a saved pair](new-and-updated/Exact.OAuth.RefreshToken.xml) | Done |
| 3 | `Exact.OAuth.ExchangeCode` | [Complete browser consent](new-and-updated/Exact.OAuth.ExchangeCode.xml) | Done |
| 4 | `Exact.OAuth.EnsureToken` | [Select a usable token](new-and-updated/Exact.OAuth.EnsureToken.xml) | Done |
| 5 | `Exact.OAuth.Authorize` | [Open browser consent](new-and-updated/Exact.OAuth.Authorize.xml) | Done |
| 6 | `Exact.API.Request` | [HTTP worker draft](new-and-updated/Exact.API.Request.xml). The shared pause binding remains pending. | Done |
| 7 | Existing `ProcessAuthExternal` | [Shared callback with the Exact route added](new-and-updated/ProcessAuthExternal.xml) | Done |

For each row, load its XML into the FileMaker clipboard. For example, from the repository root on the Mac running FileMaker Pro:

```sh
python3 agent/scripts/clipboard.py write projects/exact-online-sync/filemaker/scripts/new-and-updated/Exact.OAuth.EnsureToken.xml
```

Paste with **⌘V** into the target script's steps pane. For the existing callback, select its current steps with **⌘A**, delete them, then paste the replacement. Save each script before moving to the next row. If the callback differs from the exported Gmail baseline, carry forward any local changes before saving the replacement. Resolve any missing **Perform Script** targets against the script names above. In the callback, confirm the Exact target is `Exact.OAuth.ExchangeCode` and the existing Google exchange and account-list references still resolve.

## Bind and verify before use

1. In **Manage Database**, make a dedicated occurrence of the existing Users table and a form layout based on it. Use a layout without navigation or commit triggers and keep this occurrence off ordinary user layouts so a find preserves their found sets.
>>Done
2. In **EnsureToken** and **TokenRequest** select that same direct layout and stable-key find field. Bind the stable key value and direct stable-key verification calculation. In **EnsureToken**, select the direct package read field in the marked calculation. In **TokenRequest**, bind the direct encrypted package read used for rejected-token comparison and select that same field as the write target. Set `$areBindingsReady` to True in each after binding. In **TokenRequest**, bind the protected app secret. If a distinct scheduling account is used, set it in both scripts.
>>
3. Verify that the HTTPS handler rejects duplicate callback parameters and mixed success/error data, and that the FileMaker parser accepts a state-only denial. With synthetic values, inspect the framework log from an invalid callback or failed token request and the plaintext result and hashed parent error snapshots from a successful token check. Review the existing Google token script’s diagnostic paths separately.
4. Run the callback and refresh acceptance cases in the test copy, including a Gmail round-trip. Record the observed results before applying the replacement to the hosted file. [Acceptance tests](../tests/TEST_CASES.md#exactoauthauthorize)

## Restore the previous callback

If you need to roll back, load the backup from the first section with `python3 agent/scripts/clipboard.py write agent/sandbox/ProcessAuthExternal-before-exact.xml`. Open the same `ProcessAuthExternal` script, replace its steps with the backup and save. Suspend Exact authorization and refresh until the updated callback is ready. Start a fresh Google attempt and test the restored callback. If an Exact token exchange was interrupted, use the [credential recovery procedure](../Exact%20Online%20OAuth%20authorization%20flow.md#credential-record-and-recovery).

## New function export and safe activation

Create Error.Safe manually from the .fmfn calculation body (omit its leading documentation comment
only if preferred). The source is complete, but its FileMaker clipboard XML export is pending:
repository rules require an actual custom-function export, not an inferred XML wrapper. After
creation, copy the function and save its XMFN export beside the .fmfn source as `error-safe.xml`.
This update does not claim installation. Test the Error.Safe/Response.Make calculations in the
acceptance checklist before enabling OAuth. Verify bindings in a test copy; placeholders fail closed.

HTTP callers must honor remaining/reset headers and persist shared quota state before another
request; the new HTTP draft stops on 429 but does not implement that persistence. Do not change
`$areRequestsAllowed` to an unconditional True for production use. Automatic authentication
recovery is implemented in the draft; its FileMaker execution remains pending.
