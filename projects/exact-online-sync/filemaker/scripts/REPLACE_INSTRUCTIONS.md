# Install the Exact scripts

## HTTP 429 correction — 12 December 2026

Replace the complete steps in these existing scripts, preserving/reselecting
their field, layout and script bindings:

1. **Exact.API.Request** — [XML](new-and-updated/Exact.API.Request.xml), [HR](new-and-updated/Exact.API.Request.txt).
2. **Exact.Account.Sync** — [XML](new-and-updated/Exact.Account.Sync.xml), [HR](new-and-updated/Exact.Account.Sync.txt).
3. **Exact.Account.SyncPending** — [XML](new-and-updated/Exact.Account.SyncPending.xml), [HR](new-and-updated/Exact.Account.SyncPending.txt).
4. **Exact.OAuth.TokenRequest** — [XML](new-and-updated/Exact.OAuth.TokenRequest.xml), [HR](new-and-updated/Exact.OAuth.TokenRequest.txt).
5. **Exact.OAuth.Authorize** — [XML](new-and-updated/Exact.OAuth.Authorize.xml), [HR](new-and-updated/Exact.OAuth.Authorize.txt).

This correction uses the existing custom functions and session quota state.
Native errors are captured by FMError.Set and included automatically as
error.fmError during Error.Safe/Error.Make creation. Scripts and parents do not
copy native codes into context. Only handled native errors are cleared before
continuing; custom-function changes are not required.
For the quota-diagnostics correction, replace **Exact.API.Request**,
**Exact.Account.Sync**, and **Exact.Account.SyncPending** from the XML/HR links
above, in that order. This replaces the invalid JSONDeleteElement expressions
and installs direct quota-code propagation through both parents. Replace all
steps rather than appending a correction. No new custom function or schema binding is required. Existing
session globals remain usable; historical headers become available after the
revised worker observes a response. The log schema is described under
[quota error diagnostics](../README.md#quota-error-diagnostics).

Run LIMIT-06 through LIMIT-14 and BATCH-11 below the
[quota acceptance cases](../tests/TEST_CASES.md#account-write-and-quota-acceptance--11-december-2026)
in a test copy before resuming the batch. Installation and FileMaker execution of
this correction remain pending. A previously saved CHECK_CREATE caused by the
old HTTP_UNCERTAIN classification still requires reconciliation before clearing.

Also run LIMIT-15 and BATCH-12 for this correction. The offline checks run with
`python3 projects/exact-online-sync/filemaker/tests/test_quota_regression.py`;
they do not execute requests or install scripts in FileMaker.

## Install account writes and the server batch

11 December 2026: complete scripts are supplied for review; installation and
FileMaker execution are pending. Existing Exact accounts are linked to KLANTEN,
as confirmed by the user. This implementation verifies POST from its response and PUT through an individual GET.

1. Create **FileMakerToUnixMs ( filemakerMilliseconds )** from
   [this source](../custom-functions/FileMakerToUnixMs.fmfn), with its one named
   parameter. It converts the native UTC millisecond clock to Unix milliseconds
   for comparisons. Update **ExactAccountHash** from [its source](../custom-functions/ExactAccountHash.fmfn): all five inputs now use Trim before hashing. Install this together with Exact.Account.Sync so request, verification and the tag agree. Keep the framework CFs. Capture the XMFN
   clipboard export after installation; its proprietary wrapper is not fabricated.
2. Replace **Exact.API.Request**, **Exact.OAuth.EnsureToken**,
   **Exact.OAuth.RefreshToken** and **Exact.OAuth.TokenRequest** from the
   [index](INDEX.md). Preserve/reselect installed credential and script bindings.
   Install the OAuth scripts together: new packages use Unix milliseconds, with
   legacy second-based packages normalized on read. Encryption is unchanged.
   **ExactSync.FetchAccounts is retired: do not update, install or run it.**
3. Create **Exact.Account.Sync** from [XML](new-and-updated/Exact.Account.Sync.xml)
   ([readable steps](new-and-updated/Exact.Account.Sync.txt)). Use a committed
   current record in Browse mode on `T02_KLANTEN`. Verify every named source field
   against the schema: ID 0 is not a confirmed binding. Supplied metadata IDs
   are 116/117/118 and tag ID 119.
4. `T02_KLANTEN::exact_lastSyncResult` is now bound by the user-confirmed name
   (its XML field ID is unknown, represented by 0). Verify its writable Text-field
   binding on paste. The field stores only `OK`, `FAILED` or `CHECK_CREATE`, with
   blank meaning no saved result. See the [status contract](../README.md#exact_lastsyncresult-values).
   Preserve the selected **Exact.API.Request** targets; reselect them if importing
   into another FileMaker file. The supplied bound scripts have no binding-ready switch.
5. Create **Exact.Account.SyncPending** from
   [XML](new-and-updated/Exact.Account.SyncPending.xml)
   ([readable steps](new-and-updated/Exact.Account.SyncPending.txt)). Select a
   dedicated layout based on `T02_KLANTEN` and the **Exact.Account.Sync** child.
   Sync reads `g_exact_Betalingsconditie` and `g_exact_BTWCodeVerkoop` directly.
   The batch leaves their values unchanged. Preserve the selected layout and child
   script in the current export; reselect them if importing into another file.
6. Run the [acceptance cases](../tests/TEST_CASES.md#account-write-and-quota-acceptance--11-december-2026)
   in the designated test copy. Live POST/PUT requires approval of the operation
   and designated customer. No live write or installation was performed here.

For **Exact.Account.Sync**, the Perform Script parameter calculation is:

```filemaker
Param.Make ( "{}" )
```

A Server schedule calls **Exact.Account.SyncPending** without a parameter.
For PSOS, select that script and pass `Param.Make ( "{}" )`; wait for completion
when inspecting its framework result. The entry point requires Server execution,
continues after occupied or failed customer records and reports processed/locked/failed
counts and quota state. It stops on critical authentication/connection/configuration/persistence failures, parent errors or quota. Schedule creation is not included. Run one integration writer
at a time: the session global is not a lock.

The parent alone finds tag_exact_outOfSync=1. The account script always attempts
the lock for its supplied record, then reads the payload and keeps the lock through the API calls and final commit. A native 301 lock returns
`outcome="locked"`; the batch continues without touching that customer's fields.
There is no intermediate commit, stored pending payload, snapshot replay or
preliminary GET for a linked UUID. Existing links use PUT+GET; create candidates
use a fresh code lookup, then verify POST from its response or PUT through one GET.

Only verified sync writes OK/hash/time. Handled uncertain creates or failed create
response verification save CHECK_CREATE and a known candidate UUID where available. Review it
before changing the status; it blocks further requests for that customer. A crash
or failed final commit after POST cannot preserve a durable guard in this simple
lock-held design, so reconcile that create before restarting.

Payment and VAT values must be available in the global fields in the execution
session. A missing value is rejected by Sync before an API call. No separate
code constants or global-field assignments are introduced by these scripts.

Both scripts use [the worker's session rate limits](../README.md#session-rate-limits).
They do not parse headers or maintain a second quota registry.

## Retired inventory script

**ExactSync.FetchAccounts is no longer used.** Its readable and XML sources have
been restored to their previous versions and remain historical references.
It is not a dependency of either account script and is excluded from installation.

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

HTTP callers use the worker’s session quota gate before another
request; the new HTTP draft stops on 429 but does not implement that persistence. Do not change
`$areRequestsAllowed` to an unconditional True for production use. Automatic authentication
recovery is implemented in the draft; its FileMaker execution remains pending.
