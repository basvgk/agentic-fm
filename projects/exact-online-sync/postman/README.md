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

## Close the two remaining Phase 2 payload checks

The original collection does not contain these final two checks. Import the add-on [Exact.phase2-final-payload.postman_collection.json](Exact.phase2-final-payload.postman_collection.json); do not re-import or replace the original Phase 2 collection. This add-on uses the existing `Exact Online Phase 2 - LOCAL ONLY` environment and contains complete requests and assertions—do not create requests or edit JSON by hand.

**Status: completed 2026-12-01 from the user's Postman results. No retest is needed.** The direct POST response representation is sufficient to verify the successful create and its returned values; the add-on asserts those values in FP-07 and no longer includes FP-08. GET remains the verification step for PUT because Exact returns an empty PUT body.

These are writes to Exact division `2611356`. `TestPostman` is an API app, not an isolated test company. The full PUT changes the existing designated Phase 2 test account and then restores its fixture values. The empty-field POST creates a **second persistent test account**; this collection does not delete it. Do not proceed with that POST unless you have an approved second test code and explicitly approve leaving a test account in this Exact division.

1. In Postman, import only `Exact.phase2-final-payload.postman_collection.json`. Select the existing `Exact Online Phase 2 - LOCAL ONLY` environment. Do not import a new environment.
2. Confirm these environment values are current and local: `division` is `2611356`; `customer_code` and `test_customer_id` identify the existing designated Phase 2 test account; `client_id` and secret `client_secret` belong to `TestPostman`; and `payment_condition_code` / `sales_vat_code` match the current FileMaker global fields. Keep secrets and tokens out of chat and exports. If `test_customer_id` is blank, copy the verified GUID from the existing Phase 2 collection's local `test_customer_id` into the selected environment's Current value.
3. Open the add-on collection's **Authorization** tab. Select the saved `TestPostman` OAuth token under **Available Tokens** and choose **Use Token**. If it is not available, use **Get New Access Token** with the existing local `TestPostman` client settings, then choose **Use Token**. Do not paste the token into chat or a file.
4. Reserve a second, unused test customer code for the empty-field create. It must be distinct from `customer_code`; use the code as text and preserve any leading zeroes. In the add-on collection's **Variables**, replace `PASTE_RESERVED_SECOND_TEST_CODE` in `empty_optional_customer_code` with that reserved code. Use a simple code with no apostrophe. The code check in FP-06 is still required; a code is not reserved merely because the check returns zero.
5. Only if you explicitly approve the Phase 2 test writes to the designated test record, set the selected environment's local Current values to `write_confirmation = ALLOW_TEST_WRITES_TO_DIVISION_2611356` and `test_record_approved = YES`. Otherwise leave them blank and stop. Run the requests manually in this order; never use Collection Runner:

   - **FP-01** — confirm the existing test GUID and code. Stop if either assertion fails.
   - **FP-02** — send the full mapped PUT once.
   - **FP-03** — GET and verify every mapped update value, the original code, and `Status: "C"`. If the PUT outcome is uncertain, run FP-03 to inspect the result; do not blindly resend FP-02.
   - **FP-04** — restore the existing account's Phase 2 test fixture values.
   - **FP-05** — confirm that restoration passed.
   - **FP-06** — check the second code across all Accounts, with no `IsSales` filter. Continue only if it returns HTTP 200, a complete unpaginated result, and exactly zero matches. Otherwise stop and reserve a different code.

6. With FP-06 green, set the add-on collection variable `approve_empty_optional_test_create = YES` only if you approve creating the additional persistent test account. Leave it `NO` otherwise; the POST will remain blocked.
7. Run **FP-07 exactly once**. Its body creates an account with `AddressLine1`, `Postcode`, and `City` set to empty strings. The POST response assertion checks the returned GUID, customer code, Name, all three empty values, and fixed create values. No follow-up GET is needed for a passing POST. Do not resend FP-07 after a timeout, missing GUID, incomplete response, or uncertain result; reconcile in Exact first. The collection permanently marks the POST attempt before sending.
8. Phase 2 is closed when FP-01 through FP-07 have green assertions, including the FP-03/FP-05 PUT verification and restoration. The user reported those tests passed; the only assertion discrepancy was Exact's trailing spaces in `SalesVATCode` (`"5"` sent, `"5  "` returned), which is trimmed for comparison and accepted without retest. FP-08 was run, but is no longer needed. Do not paste credentials, tokens, full headers, or response bodies.

The previous empty/null Name test is already closed: Exact rejected an empty Name and FileMaker will block it before any Exact request. Do not rerun requests 08–11 from the original collection.

## Existing read collection

The older collection is based on the successful `TestPostman` setup and has no write operations. Its request 03 includes an `IsSales` filter, so it is a historical customer lookup and does not test the sync's all-Accounts matching rule. Use Phase 2 request 02 for that rule. For request 01, `CurrentDivision` is diagnostic only. The API target for all Exact Online sync requests is fixed at `2611356`; never set the write target from the returned current division. The older collection's `division` variable is prefilled with `2611356`; request 01 does not modify it.

## Test safety and evidence

Run write requests one at a time against an explicitly designated test record in division `2611356`. A registered TestPostman app does not itself make the selected administration a test administration. These docs authorize no live POST/PUT unless the user explicitly approves the particular designated test record and operation. Do not use Collection Runner for writes. Before POST, run the code availability check across **all** Accounts without an `IsSales` filter. For a Postman create test using `Prefer: return=representation`, verify the returned GUID, code, and set values in the POST response; a follow-up GET is not needed when that representation is complete and matches. After PUT, GET by GUID because Exact returns an empty PUT body. Exact has previously created a different code for an occupied code without returning an error; never blindly repeat an uncertain POST.

Follow [results/README.md](results/README.md) for reporting. If the relevant Postman Test Results are green, just tell the assistant “all test results passed.” If something fails, paste only the failed assertion line(s). The assistant maintains [results/PHASE2_STATUS.md](results/PHASE2_STATUS.md) and the concise findings in [EXACT_API.md](../docs/EXACT_API.md); no response template or full Postman panel is needed.

Postman must establish behavior before FileMaker code depends on it, including:

- code lookup across all Accounts; zero and one results were observed, and multiple results are handled by counting `d` items (a multiple-result fixture was not reproduced);
- POST response representation with the returned GUID, code, and set values, including occupied-code behavior; a follow-up GET is not needed for a complete matching representation;
- PUT with one managed field and proof that omitted fields remain unchanged;
- each managed text field's omit, empty-string and null behavior, one field at a time, including restoration;
- token refresh and any refresh-token rotation/error behavior;
- fixed division and configured ledger/VAT/payment-condition values before the first write.

If there is not yet a ready-to-import collection request for an operation, create and commit the complete collection file first, with exact headers, query parameters, JSON body, test scripts, and placeholder instructions. Do not leave “add this request manually” steps for the user.
