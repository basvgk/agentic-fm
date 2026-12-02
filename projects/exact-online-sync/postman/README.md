# Postman tests

| Import | Use |
|---|---|
| [Read-only collection](Exact.read-only.postman_collection.json) | Earlier OAuth and read checks. Division is prefilled at `2611356` and request 01 leaves it unchanged. Request 03 filters on `IsSales`; use Phase 2 request 02 to look across all Accounts. |
| [Phase 2 collection](Exact.phase2.postman_collection.json) + [environment template](Exact.phase2.postman_environment.template.json) | Code lookup, ledger validation, account create/read/update, and OAuth refresh. |
| [Final payload add-on](Exact.phase2-final-payload.postman_collection.json) | Full mapped update, restore, and create with empty optional fields. Use the existing Phase 2 environment. |

## Setup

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
