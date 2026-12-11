# Postman copy/paste patches

Use these patches when a test script changes after you have customized the imported collection. Do not re-import or replace the collection; this preserves your parameters, variables, authorization, and other local changes.

## Initial Sync Accounts selection — IS-FIELDS-03

The reduced-projection Postman retest was explicitly waived by the user.
Proceed to FileMaker; the following patch/rerun procedure remains available for
future troubleshooting and is not required for this handoff. The user reported both pagination repair tests passed
under **IS-PAGING-02**. Revision **IS-FIELDS-03** retains those CRM/crm checks and
selects only `Timestamp,ID,Code,Name,AddressLine1,Postcode,City`. Financial settings,
IsSales and Status are neither selected nor required by this inventory parser.

1. Select the **Exact Online - Initial sync read-only gates collection itself**,
   rather than the IS-01 request.
2. In **Scripts → Pre-request**, replace all text with
   [initial-sync-collection-pre-request.js](initial-sync-collection-pre-request.js).
3. In **Scripts → Post-response** (or Tests), replace all text with
   [initial-sync-collection-post-response.js](initial-sync-collection-post-response.js).
   Save the collection. Both scripts begin with `IS-FIELDS-03`.
4. Send **IS-01** once more. The pre-request script changes account_select from
   the old 12-field value and deliberately starts a new inventory with the reduced
   projection. Do not reuse the previous next-page URL. If IS-01 passes, send
   **IS-02** once to confirm continuation with the same seven fields.
5. Stop after that next page, on a failed assertion, or on a quota pause.
   Report **IS-01/IS-02 passed**, or only failed assertion lines. Do not paste
   customer bodies, headers or populated collection state. The remaining
   inventory/delta cycles follow after this repair is confirmed.

The request URL template and OAuth settings stay as configured; account_select
is updated by the patch. No write request is introduced.
The full importable collection contains the same revision for fresh imports.

## Request 03 parser fix

1. Open **03 - Validate fixed GLAccountSales GUID** in your existing Phase 2 collection.
2. Open **Scripts → Post-response**. In Postman versions that still show a **Tests** tab, open **Tests** instead.
3. Select all existing script text.
4. Copy the complete contents of [03-glaccount-post-response.js](03-glaccount-post-response.js) and paste it over the selected text.
5. Save the request and send it once.
6. If both tests are green, report: **all test results passed**. If one fails, paste only its failed assertion line.

This patch changes only request 03's test script. It does not touch the request URL, parameters, headers, authorization, environment, or cookies.

## Requests 04–05 create and verify

Apply these patches before the approved create test. They preserve all existing parameters and make the Test Results sufficient for a short “all test results passed” report.

1. Open **04 - Create designated test account**.
2. Open **Scripts → Post-response** or **Tests**.
3. Select all script text and paste the complete contents of [04-create-account-post-response.js](04-create-account-post-response.js). Save the request.
4. Open **05 - GET designated account by GUID (verify create)**.
5. Replace its Post-response/Tests script with the complete contents of [05-verify-created-account-post-response.js](05-verify-created-account-post-response.js). Save the request.
6. Set `customer_code` to the user-designated unused code and run request 02. Request 02 must return a complete zero-result lookup, which sets `code_available` to `YES` for this exact code.
7. Confirm the environment already contains the approved payment-condition and VAT codes. Do not paste those values into chat.
8. Run request 04 exactly once. Never resend it after an uncertain result. The test stores the returned GUID in `test_customer_id` in both the collection and selected environment.
9. If request 04 passes, run request 05. If all tests are green, report **all test results passed**. If a test fails, paste only its failed assertion line.

Request 04 remains protected by the collection write guard. The selected environment must contain:

```text
write_confirmation = ALLOW_TEST_WRITES_TO_DIVISION_2611356
test_record_approved = YES
```

This approval applies only to the designated test account in division `2611356`.

## Confirmed Sales relation defaults

The create/update tests confirmed that Exact customer creation requires `Status: "C"` plus `IsSales: true`. The steps and patches below are retained as the evidence-producing repair procedure used on the designated test account:

1. Duplicate **06 - PUT one managed field (gated)** so the existing Name update request remains available. Leave the duplicate in the same collection; its inherited URL, authorization, headers, and GUID are already correct.
2. In the duplicate's **Body → raw → JSON**, select all and paste the complete contents of [06a-set-sales-relation-body.json](06a-set-sales-relation-body.json).
3. In **Scripts → Post-response** or **Tests**, select all and paste [06a-set-is-sales-post-response.js](06a-set-is-sales-post-response.js). Save and send the duplicate once.
4. Open the existing GET request **07 - GET account after one-field PUT**. Its URL already reads the same `test_customer_id`.
5. Replace only its Post-response/Tests script with [06b-verify-is-sales-post-response.js](06b-verify-is-sales-post-response.js). Save and send request 07.
6. If both requests are green, report **all test results passed** and confirm whether the account now appears under Sales relations in Exact. If a test fails, paste only the failed assertion line. Do not paste the body, headers, or cookies.

This test changes only `Status` and `IsSales` on the designated test account. If the API values pass but the account still does not appear under Sales relations, report that UI result separately. If either API assertion fails, stop there; do not add more guessed fields or repeat the PUT.

## Name empty/null result

Request 08 returned HTTP 500 `Verplicht: Naam`. This completes the Name clearing decision: Name is mandatory, and FileMaker will block empty Name before any Exact request. Do not run the remaining Name empty/null/restore requests. The older scripts remain here only as historical test artifacts. AddressLine1, Postcode and City have since been tested separately; both empty string and JSON null cleared each field and GET verified the values.

- [Verify an empty Name](09-verify-empty-name-post-response.js)
- [Verify a null Name](09-verify-null-name-post-response.js)
- [Verify a restored Name](09-verify-restored-name-post-response.js)

## Refresh token test

The first refresh request returned `invalid_request` because its `refresh_token` environment variable was empty. After the value was supplied, Exact returned header `Reason: TooEarlyToRefreshTokens: Rate limit exceeded: access_token not expired` and body error `access_denied`. This confirms the documented early-refresh rule: wait until at least 570 seconds after token issue.

1. Open the collection's **Authorization** tab and select its current OAuth 2.0 token from **Available Tokens → Manage Tokens**.
2. Copy the token's **refresh token** value. Do not paste it into chat or a committed file. If Manage Tokens shows no refresh token and no **Refresh** action, use **Get New Access Token** with the existing saved OAuth configuration, select **Use Token**, then check Manage Tokens again.
3. Open the selected local environment and paste the copied value into the **Current value** of `refresh_token`. Keep it local and secret.
4. Open the existing refresh request, numbered **12** in the originally imported collection.
5. In **Scripts → Pre-request**, select all and paste [12-refresh-pre-request.js](12-refresh-pre-request.js).
6. In **Scripts → Post-response** or **Tests**, select all and paste [12-refresh-post-response.js](12-refresh-post-response.js). Save the request.
7. Send it once. The script stores a returned replacement refresh token in the selected environment automatically.
8. The current early-refresh result is complete. Before the later successful-refresh test, replace the Post-response/Tests script with the latest [12-refresh-post-response.js](12-refresh-post-response.js), wait until the access token is at least 570 seconds old, and send once. If all tests are green, report **all test results passed**. If a test fails, paste only its failed assertion line. Never paste either token.

Postman can refresh OAuth tokens through its Authorization helper, but this explicit request establishes the response shape and whether Exact returns a replacement refresh token for the FileMaker implementation.
