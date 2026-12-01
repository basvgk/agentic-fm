# Postman API verification

## Rule

Every Exact request that new or changed FileMaker code will make must first be run and recorded in Postman. Test the exact method, URL and query, headers, request body, response status/body, and any behavior the FileMaker logic relies on. Test failures and edge cases that affect branching (including empty values, missing fields, token refresh and ambiguous outcomes). A successful request alone does not prove the behavior the script needs. Until a result is recorded in [EXACT_API.md](../docs/EXACT_API.md), it remains unknown and dependent FileMaker behavior must not be implemented as if it were established.

## Importable collections

- [Exact.read-only.postman_collection.json](Exact.read-only.postman_collection.json) contains the previously used OAuth and read requests.
- [Exact.phase2.postman_collection.json](Exact.phase2.postman_collection.json) contains the Phase 2 read, create, verification, partial update, empty/null, restore, and refresh requests. POST/PUT are blocked by a collection pre-request guard until local approval values are pasted.
- [Exact.phase2.postman_environment.template.json](Exact.phase2.postman_environment.template.json) is an importable environment template with known values prefilled and unknown facts explicitly marked. It contains placeholders only, no credentials.
- Future tests must also be delivered as complete, importable collection JSON files in this directory. Do not instruct the user to create requests by hand or assemble URLs/bodies from prose.

Import the collection file through **Postman → Import → Files**. Store the Client ID in the local collection variable and the Client Secret in Postman Vault. Do not export or commit secrets or token values. Ready-made `{{PLACEHOLDER}}` variables are intentional; provide an adjacent copy/paste setup block naming the exact placeholder, its source, and any value already known. Never make the user type a request definition. If a test requires an unknown test code or designated test record, mark only that value as a prerequisite and give an exact paste location; do not guess it.

## Phase 2 import and setup

These files prepare the requests; they do not mean the requests have been run or that their behavior is confirmed.

1. In Postman, select **Import → Files** and import both `Exact.phase2.postman_collection.json` and `Exact.phase2.postman_environment.template.json`.
2. Select the imported environment. In its variable editor, paste values from their existing source into the matching rows:

   | Variable | Paste from |
   |---|---|
   | `client_id` | TestPostman app registration |
   | `client_secret` | TestPostman app registration; keep the variable marked secret |
   | `customer_code` | A code explicitly reserved for the designated test account in division `2611356` |
   | `payment_condition_code` | The current `T02_KLANTEN::g_exact_Betalingsconditie` value |
   | `sales_vat_code` | The current `T02_KLANTEN::g_exact_BTWCodeVerkoop` value |

   `division` is already `2611356`; do not replace it with CurrentDivision. The test account name and fictional address values are already supplied. Paste a verified Exact GUID into `test_customer_id` only if the POST response did not return a usable ID.

3. Do not re-import the Phase 2 collection after making local changes. A normal import is not used as an in-place field-by-field update and may create another collection. Apply the small scripts under [patches/](patches/README.md) to the existing requests instead; this preserves local parameters, authorization, and variables.
4. Requests 01–03 have been reported as passed. The request 03 parser correction has been applied and verified. For remaining or future requests, report “all test results passed” or paste only failed assertion lines. The assistant records outcomes in [results/PHASE2_STATUS.md](results/PHASE2_STATUS.md) and [EXACT_API.md](../docs/EXACT_API.md).
5. Do not run requests 04, 06, 08, 10, or 12 until the user explicitly approves writes and identifies the designated test record. At that point, paste `ALLOW_TEST_WRITES_TO_DIVISION_2611356` into `write_confirmation` and `YES` into `test_record_approved`. The collection also requires request 02 to have returned a complete zero-result lookup for the exact current `customer_code` before POST. It allows only one POST attempt per collection state. If the outcome is uncertain, reconcile first; never clear `post_attempted` to retry.
6. Run each permitted write request once, manually, in order. Do not use Collection Runner. Only use the designated test record; do not use a production customer. The Test Results assertions verify the expected code, mapped values, unchanged omitted fields, clearing behavior, and restoration.
7. Keep local credentials and tokens in Postman local/secret variables. Do not export a populated environment or commit it.

The phase 2 collection contains both tested and untested requests. Requests 01–03 are reported as passed. Later Phase 2 results are tracked in [results/PHASE2_STATUS.md](results/PHASE2_STATUS.md) and summarized in `EXACT_API.md`.

## Existing read collection

The older collection is based on the successful `TestPostman` setup and has no write operations. Its request 03 includes an `IsSales` filter, so it is a historical customer lookup and does not test the sync's all-Accounts matching rule. Use Phase 2 request 02 for that rule. For request 01, `CurrentDivision` is diagnostic only. The API target for all Exact Online sync requests is fixed at `2611356`; never set the write target from the returned current division. The older collection's `division` variable is prefilled with `2611356`; request 01 does not modify it.

## Test safety and evidence

Run write requests one at a time against an explicitly designated test record in division `2611356`. A registered TestPostman app does not itself make the selected administration a test administration. No live POST/PUT is authorized by these docs. Do not use Collection Runner for writes. Before POST, run the code availability check across **all** Accounts without an `IsSales` filter. After POST, GET by returned GUID and verify the stored code and mapped values. Exact has previously created a different code for an occupied code without returning an error; never blindly repeat an uncertain POST.

Follow [results/README.md](results/README.md) for reporting. If the relevant Postman Test Results are green, just tell the assistant “all test results passed.” If something fails, paste only the failed assertion line(s). The assistant maintains [results/PHASE2_STATUS.md](results/PHASE2_STATUS.md) and the concise findings in [EXACT_API.md](../docs/EXACT_API.md); no response template or full Postman panel is needed.

Postman must establish behavior before FileMaker code depends on it, including:

- code lookup across all Accounts; zero and one results were observed, and multiple results are handled by counting `d` items (a multiple-result fixture was not reproduced);
- POST response and subsequent GET-by-GUID verification, including occupied-code behavior;
- PUT with one managed field and proof that omitted fields remain unchanged;
- each managed text field's omit, empty-string and null behavior, one field at a time, including restoration;
- token refresh and any refresh-token rotation/error behavior;
- fixed division and configured ledger/VAT/payment-condition values before the first write.

If there is not yet a ready-to-import collection request for an operation, create and commit the complete collection file first, with exact headers, query parameters, JSON body, test scripts, and placeholder instructions. Do not leave “add this request manually” steps for the user.
