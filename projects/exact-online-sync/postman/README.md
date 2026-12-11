# Postman tests

| Import | Use |
|---|---|
| [Read-only collection](Exact.read-only.postman_collection.json) | Earlier OAuth and read checks. Division is prefilled at `2611356` and request 01 leaves it unchanged. Request 03 filters on `IsSales`; use Phase 2 request 02 to look across all Accounts. |
| [Phase 2 collection](Exact.phase2.postman_collection.json) + [environment template](Exact.phase2.postman_environment.template.json) | Code lookup, ledger validation, account create/read/update, and OAuth refresh. |
| [Final payload add-on](Exact.phase2-final-payload.postman_collection.json) | Full mapped update, restore, and create with empty optional fields. Use the existing Phase 2 environment. |
| [Initial-sync read-only gates](Exact.initial-sync.postman_collection.json) | Full Sync Accounts inventory, continuation and incremental read tests. Uses the existing environment/token; no writes. |

## Setup

For initial sync, import only the new initial-sync collection and select the
existing Phase 2 LOCAL ONLY environment. Select the saved TestPostman token in
the new collection's Authorization tab. Keep base_url and division unchanged.
IS-01/IS-02 pagination passed under IS-PAGING-02. The user accepted the smaller
selection without another Postman test; proceed to FileMaker. For future
Postman use, apply the current
[IS-FIELDS-03 collection patches](patches/README.md#initial-sync-accounts-selection--is-fields-03)
in place to select only the seven inventory fields; do not re-import your existing
configured collection. Restart at IS-01 when changing the projection so an old
continuation cannot retain the previous field selection.
The [initial-sync design](../filemaker/README.md#initial-sync-of-approximately-36000-customers)
describes the planned use of its results.

1. Send **IS-01** once. Then send **IS-02** manually while the collection variable
   `inventory_next_url` is nonempty, until `inventory_complete = YES`. Do not add
   `$top` to create a shorter test: pagination itself is the behavior being tested.
   For approximately 36,000 accounts this is about 36 sequential reads. Respect
   the quota pause if other work has already used the available minute/day budget.
2. Send **IS-03**, then **IS-04** for any continuation, until `delta_complete = YES`.
   An empty `d.results` without a continuation is valid. Without a known intervening
   change this proves only delta query/empty handling, not own-write visibility.
3. Before grouped verification can be used, perform a **separately approved**
   existing designated fixture PUT after completing an inventory and before its
   delta. The read-only collection never performs this write. Verify that the
   delta contains that fixture UUID with its changed values, newer Timestamp and
   all selected fields; compare against the existing single-account GET test.
   Then restore through the existing approved fixture process. Set `restart_delta`
   to `YES` only for an intentional repeated delta from the same inventory watermark.
4. Report pass/fail for the four request types, total pages/rows and whether the
   final page had no continuation. `last_summary` stores those safe counts. Note
   whether Timestamp arrived as a JSON string or numeric literal, without sharing
   account bodies. The test parser preserves large integer literals before parsing.
   Report a failed assertion if the proposed response shape differs; do not loosen
   the parser to accept arbitrary envelopes.

The collection stores only paging/test state, not the account dataset. Its cursor
must not be copied into FileMaker as a completed inventory checkpoint: FileMaker
must save its own staging rows before advancing. Local populated collection state
and raw results must stay out of Git. To deliberately start a new inventory, set
`restart_inventory = YES`; do not repeatedly refetch a completed list during normal
operation. The collection stops additional sends at zero remaining or a quota
pause; it makes no automatic token refresh calls or HTTP retries.

For a fresh Phase 2 setup, use **Import → Files** for the Phase 2 collection and environment template. The template contains placeholders only. Select **Exact Online Phase 2 - LOCAL ONLY** and paste values into its local variable rows. Use the [patches](patches/README.md) to update an existing locally edited collection in place. Re-importing can create a duplicate and leave local authorization and variables in the original. To add the final payload checks, import only the add-on and keep the existing environment.

| Local variable | Value or source |
|---|---|
| `division` | `2611356` (pre-filled) |
| `client_id`, `client_secret` | TestPostman registration. Use a local variable for the ID and Postman Vault for the secret. When an imported collection expects an environment variable, keep its value local and mark it secret. |
| `customer_code` | Code reserved for the designated test record. Preserve leading zeroes. |
| `test_customer_id` | GUID saved by the Phase 2 collection. For the add-on, copy it from the Phase 2 collection’s local variable into the selected environment if blank. Reconcile and verify the GUID first if POST returned no usable ID. |
| `payment_condition_code`, `sales_vat_code` | Current FileMaker globals in [the field mapping](../mapping/accounts.csv). |
| `refresh_token` | Dedicated TestPostman authorization, for the explicit refresh test only. |

In the collection’s **Authorization** tab, use **Available Tokens → Use Token** for the saved TestPostman token. If unavailable, use **Get New Access Token** with the existing OAuth settings. TestPostman is a separate app registration. All customer writes still affect the configured Exact administration. The collection supplies the fictional test name and address values.

## Run and report

1. Run approved writes individually in the manual request view against designated test accounts in division `2611356`. Leave approvals blank until then. Set the selected environment’s local `write_confirmation` to `ALLOW_TEST_WRITES_TO_DIVISION_2611356` and `test_record_approved` to `YES`. Use designated test fixtures only and keep writes out of Collection Runner.
2. Before Phase 2 request 04, run request 02 for the same code. Require HTTP status code `200`, a complete unpaginated response and exactly zero matches; the lookup alone reserves nothing. The collection marks `post_attempted` before sending. Send once and reconcile an uncertain outcome. Preserve the guard to prevent an uncertain retry. The mandatory Name test is closed, including its null and restore variants. [Phase 2 results](results/PHASE2_STATUS.md)
3. For an approved future full payload run, start with FP-01 and stop if GUID or code differs. Run FP-02 once, then FP-03 to check the mapped values, original code and `Status: "C"`. Use FP-03 to inspect an uncertain FP-02 before any further update. Run FP-04 to restore the fixture values and FP-05 to verify restoration.
4. For an approved additional persistent test account, replace `PASTE_RESERVED_SECOND_TEST_CODE` in the add-on’s `empty_optional_customer_code` variable with a distinct reserved numeric code. Preserve leading zeroes. Run FP-06 and require the complete zero-match result above. Leave `approve_empty_optional_test_create` at `NO` until the user approves keeping the test account in Exact, then set it to `YES` and run FP-07 once. It asserts the GUID, code, name, three empty address fields and fixed create values in the POST representation. A complete match is enough for this Postman check. The add-on sets a one-attempt guard before POST. Reconcile timeout, missing GUID or incomplete response before proceeding.

For a new API behavior, provide a complete importable collection with exact inputs and outcome assertions. Cover omitted values in partial PUT and test omission, empty string and null separately for each managed text field the implementation can omit or clear. Restore the fixture after each test. Verify the fixed division and configured ledger before the first FileMaker write. Use the current FileMaker global values for the test payment-condition and VAT codes. Record date, request, expected and actual outcome, with a sanitized fixture when needed. A generic HTTP success assertion alone is insufficient.

Report “all test results passed” or paste failed assertion lines from **Test Results**. Supply only a specific sanitized field if needed. Keep full headers, cookies, response bodies, credentials, populated environments and real customer data out of reports and Git. Raw local evidence belongs under ignored `results/local/`. [API reference](../docs/EXACT_API.md) · [Postman OAuth setup](https://learning.postman.com/docs/sending-requests/authorization/oauth-20/)
