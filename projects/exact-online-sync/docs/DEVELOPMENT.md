# Development plan

Status date: 2026-12-01. This checklist is the source of truth for progress; record concrete test results in [EXACT_API.md](EXACT_API.md). The agent follows this sequence and stops at unconfirmed design decisions or risky write operations. Every API request used by implementation must be tested in Postman first; an assumption or documentation-only claim is not a test result. User-facing setup and test instructions must be complete copy/paste blocks or importable files, with explicit placeholders and their sources. Never ask the user to manually assemble requests, code, or test data.

## 0 — API fundamentals (complete for the initial sync)

- [x] Test app and OAuth in Postman.
- [x] CurrentDivision, customer list and lookup by code.
- [x] POST with an available code and repeated POST with an occupied code; unwanted automatic numbering identified.
- [x] Record the Phase 2 API findings for the initial sync. The interaction contract lists checks still needed for the final request payloads.

## 1 — Field mapping and existing CRM inventory (complete)

- [x] Obtain the relevant FileMaker fields used by the existing Exact import. **The user confirmed on 2026-11-29 that the fields already listed in `mapping/accounts.csv` are the FileMaker fields included in the CSV export normally imported into Exact. A separate CSV header source is not required.** A fictional example or DDR may still help with later implementation context but is not required to identify these mapped fields.
- [x] Inventory existing Gmail OAuth scripts, token/configuration storage, callback and logging. **Eleven scripts were extracted as sanitized references under `filemaker/scripts/gmail-scripts/individual/` and documented in `filemaker/scripts/gmail-scripts/INDEX.md`.** The raw combined export is ignored by Git.
- [x] Complete `../mapping/accounts.csv`: actual FM field, Exact API field, type, create/update, owner, empty-value policy and transformation. API writability and schema requirements were checked against the Accounts reference; Phase 2 confirmed optional-field clearing behavior and mandatory Name validation.
- [x] Confirm the customer code (text), unique CRM key, selection rule, initial linking method and managed financial defaults. **Confirmed:** `exact_klantnr` is blocking when empty; `id` is the permanent key; changed fingerprints select records; exactly one code match links automatically; division `2611356` is the sole API target; `exact_sync_actief = 1` selects customers and `0`/empty excludes old customers; all mapped fixed values are managed; `GLAccountSales` is fixed to GUID `f3adc253-74b3-4849-8901-5032c2c6c0d5`. The approved `exact_sync_actief` Number field still needs to be created in `T02_KLANTEN`.
- [x] Obtain user approval of the mapping and scope before writes or script implementation. The user confirmed the managed fields, fixed global numeric codes, fixed division/ledger GUID, automated code matching and eligibility rule on 2026-11-29.

Acceptance: every relevant CSV column has a confirmed mapping or a reason for exclusion. No invented FileMaker field names. Existing OAuth code has been reviewed or explicitly marked as not yet available.

### Phase 1 inventory — 2026-11-29

The FileMaker fields in `mapping/accounts.csv` are confirmed as the fields in the existing CSV export normally imported into Exact; no separate CSV header file is needed. Scripts run from table occurrence `T02_KLANTEN`, and field `id` is the permanent internal CRM key. The stored `exact_UpdateRequired` calculation selects records whose current canonical mapped payload hash differs from `Exact_SyncedHash`, the hash of the mapped values last confirmed in Exact, or that have no GUID/verified hash yet. An empty `exact_klantnr` blocks synchronization; other empty managed CRM values must clear their Exact counterparts. The three configured financial defaults and `IsSales = true` are managed fixed values that must always be sent.

The API integration has one fixed target: Exact division `2611356`. The approved Number field `T02_KLANTEN::exact_sync_actief` explicitly selects customers for this active administration: only `1` is eligible; `0` or empty is excluded. The field still needs to be created and populated in FileMaker. Excluded records, including every customer in the old administration, are skipped before any Exact lookup or write. `CurrentDivision` may be read for diagnostics but never determines the write target. The user reported Exact's `Code` response value as an 18-character string padded on the left with spaces; compare after removing only that confirmed padding and preserve the CRM code as text, including leading zeroes.

Initial linking is automated within division `2611356`: search all Accounts by the trimmed customer code, automatically link and update on exactly one result, create on zero results, and block on multiple results, a stored-GUID/code mismatch, an incomplete lookup, or another ambiguous response. No interactive approval is part of normal matching.

Exact's Accounts reference confirms `PaymentConditionSales` (string code), `GLAccountSales` (GUID), and `SalesVATCode` (string code), all accepted on POST and PUT. `g_exact_Betalingsconditie` and `g_exact_BTWCodeVerkoop` are global FileMaker fields containing fixed numeric codes; emit each with `GetAsText` as a JSON string on every create/update. For division `2611356`, Phase 2 request 03 verified the fixed `GLAccountSales` GUID `f3adc253-74b3-4849-8901-5032c2c6c0d5` as exactly one GLAccounts row (code `81900`). Phase 2 confirmed optional-field clearing and mandatory Name behavior. The Gmail OAuth inventory is complete; its provider-neutral concepts can inform Exact, but its Google endpoints and volatile global-variable token store are not reused directly. Phase 1 approval does not authorize an Exact write.

## 2 — Postman: finalize create/update behavior

Use an explicitly selected test administration or user-designated test records. See [EXACT_API.md](EXACT_API.md) and [Postman README](../postman/README.md).

- [x] Define code lookup cardinality handling. One match was confirmed for `999999`; a nonexistent code returns `{"d":[]}`. The user states multiple matches would appear as multiple items in `d`; this case was not reproduced, so implementation must block when the result count exceeds one. Exact's 18-character left-space padding was observed and recorded.
- [x] POST with an available code and required mapped fields, then read back the GUID and actual code via GET. **Requests 04–05 passed. The POST included `Prefer: return=representation` and returned a GUID. Customer creation requires the fixed pair `Status: "C"` and `IsSales: true`.**
- [x] PUT against a GUID with one field and verify via GET. **Requests 06–07 passed.**
- [x] Complete empty/null tests for the optional fields AddressLine1, Postcode and City. **User reports that both empty string and JSON null clear each field and GET verified the values. Name is not optional: request 08 returned HTTP 500 `Verplicht: Naam`; FileMaker must block empty Name before any Exact call and never send empty/null Name.**
- [x] Complete successful token refresh. **User reports the refresh returned non-empty access and refresh tokens and the collection saved the returned refresh token locally. The previous token's invalidation was not separately tested.** The earlier `access_denied` / `TooEarlyToRefreshTokens` response confirms early-refresh handling. See [OAUTH_AND_LIMITS.md](OAUTH_AND_LIMITS.md).
- [x] Record response shapes from the tested payloads. POST returned a GUID used for GET verification. The one-field PUT and optional-field clearing were verified by GET.
- [x] Before enabling account writes in FileMaker, verify the full mapped PUT and a create with the planned empty optional values in Postman. **User reported FP-01–FP-07 passed on 2026-12-01. Exact returned `SalesVATCode` as `"5  "` after sending `"5"`; the user accepts this padding after trim normalization, with no retest. The create response representation is sufficient; a follow-up GET is not required for this Postman test.**

Acceptance: verified API contract for create/update, including clearing fields and reading them back; no automatic acceptance of a different code. Keep concise request status and confirmed behavior in `EXACT_API.md`; the user can report all-green Postman tests or paste only failed assertion lines. Keep unverified rows open. Do not implement a FileMaker branch whose behavior depends on an open row.

## 3 — FileMaker authentication and API layer

- [ ] Assess whether Gmail OAuth scripts can be reused directly, require a small extension or must remain separate from Exact. Propose the smallest change.
- [ ] Configure the production app and secure callback (receive the OAuth code securely and validate state). Store tokens/configuration in protected storage, not source files.
- [ ] Build the generic API request with native Insert from URL/cURL. Use the private HTTP result and safe FileMaker response described in the [request conventions](../filemaker/EXACT_INTERACTION_DETAILS.md#request-and-response-format).
- [ ] Implement the [per-request authorization flow](../filemaker/EXACT_INTERACTION_CONTRACT.md#1-authorize-every-rest-call). Verify handling of denied or expired authorization.
- [ ] From FM Server, verify access to fixed division `2611356`, validate its fixed master-data values and read Accounts from that division. Perform Gmail regression testing only if shared code changes.

Acceptance: authenticated GET from FileMaker works, token refresh behavior has first been verified in Postman and then tested through FileMaker, and secrets are not logged. No separate script per HTTP method/endpoint is needed. Before installation, provide test cases for each new/changed script in `filemaker/tests/TEST_CASES.md` with paste-ready inputs, setup, actions and expected outcomes.

## 4 — Data model and minimal account synchronization

See the [customer sync flow](../filemaker/EXACT_INTERACTION_CONTRACT.md#3-sync-one-customer) for the request sequence and the [FileMaker README](../filemaker/README.md) for proposed fields. Confirm fields against the actual CRM schema.

- [ ] Build one canonical payload from the approved mapping. Use the same snapshot for writing and fingerprinting; normalize deterministically (fixed field order, data types, code padding). Include only managed values.
- [ ] Initialize GUID links for eligible existing customers: search division `2611356` Accounts by trimmed code and automatically link on exactly one result. Block multiple or ambiguous lookup results; create only after a definitive zero-result lookup. Mark as in sync only after the managed values are verified.
- [ ] Build one account synchronization script for a single CRM record. See the decision logic below.
- [ ] Test out-of-sync detection, unchanged records, changed CRM fields and unmapped fields.
- [ ] Test creation, update, conflict, error, ambiguous POST outcome and CRM changes during synchronization. Simulate risky cases locally where possible.

### Decision logic for a single record

1. Find records with `exact_UpdateRequired = 1`, then require the FileMaker eligibility marker before doing any Exact work; unmarked and old-administration customers stop as intentionally excluded. Resume pending verification using its saved GUID and snapshot before normal writes. Check the customer code, mandatory non-empty Name, and absence of a blocking issue before any Exact request. Read the current mapped payload once into a snapshot and recalculate its hash; if it no longer differs from the verified Exact hash, do nothing.
2. With an existing Exact GUID: treat the account as existing and do not search by code or test whether it is new. PUT only managed fields to that GUID, then GET the same GUID to verify ID, code and mapped values. A failed/uncertain PUT never falls through to create. Changing customer codes is out of scope until explicitly designed.
3. Without a GUID: GET by code without an IsSales filter. On exactly one result, use the user-approved customer-code identity rule to link and update automatically. On multiple results or an ambiguous/incomplete lookup, block. On a definitive zero-result lookup, commit a persistent create-in-progress state; if the commit fails, do not POST. POST with the intended code.
4. Persist the returned GUID immediately as a candidate in the blocking state before further processing. GET it in division `2611356` and verify the code and mapped values. If the outcome is unknown, the code is incorrect or verification fails, retain the blocking state with concise error information. Do not retry POST. For a definitive no-create error, the block may be cleared after review.
5. After confirmed creation/update, commit the linked GUID, fingerprint of the mapped values in the confirmed Exact readback and cleared blocking state. Use the same canonical field order, types and normalization for the FileMaker current-value hash and Exact readback hash. If CRM data changed in the meantime, the current hash remains different. For an update, use a repeatable payload; on transport failure, do not mark as successful and check the actual values first.

The precheck prevents many duplicate creations, but is not atomic with the Exact POST. Concurrent manual creation may still result in a different code; detection and manual handling are necessary. There is no guarantee that an unintended record can never be created.

Acceptance: a mismatched code or uncertain POST never leads to a successful link or an automatic second POST. No overwriting outside the mapping. Successful sync is reproducible and subsequent CRM changes remain detectable. Every script has a copy/paste-ready FileMaker test matrix covering normal, unchanged, boundary and recovery paths; these tests are explicitly marked unrun until exercised in FileMaker.

## 5 — Scheduled execution and rollout

- [ ] Build one scheduled script that processes only eligible, changed and unblocked records. Manual sync uses the same routine and does not run in parallel with the schedule. Reuse existing server locking/scheduling or one small durable lock; document crash recovery.
- [ ] Display the derived out-of-sync indicator and blocking issue per customer. Reuse existing error/script logging; no new general log table.
- [ ] Choose a schedule interval based on requirements and current API limits. Apply the [rate limit pause and verification rules](../filemaker/EXACT_INTERACTION_DETAILS.md#rate-limit-and-deferred-verification) and stop the batch when Exact rejects authorization.
- [ ] Pilot with a small, approved set of existing customers. Check Exact and CRM after each write; only then enable new customers and the schedule.
- [ ] Document manual conflict resolution (check candidate GUID, existing account, code and identity; only the user decides on correction/deletion in Exact).
- [ ] Disable CSV import only after pilot approval. For rollback: disable the schedule, review unresolved blocking issues and resume CSV import only deliberately.

Acceptance: one-way sync works without duplicate creation on repeated runs; unchanged data requires no work; existing Exact fields outside scope remain intact; recovery is straightforward. The user receives complete paste-ready test/setup instructions, with only real credentials and designated test-record identifiers left as clearly named placeholders. No manual transcription is required.
