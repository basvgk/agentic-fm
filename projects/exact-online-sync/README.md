# Exact Online — FileMaker customer sync

VanGenabeek subproject: one-way synchronization of customer accounts from FileMaker CRM to Exact Online NL. The initial release replaces the existing manual CSV import. Invoices, webhooks and writing financial data back to the CRM are out of scope.

## Start here

| File | Purpose |
|---|---|
| [AGENTS.md](AGENTS.md) | Standing instructions for the VS Code agent. |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | Phased development plan, design and acceptance criteria. |
| [docs/EXACT_API.md](docs/EXACT_API.md) | Observed API behavior, reference information and outstanding tests. |
| [docs/OAUTH_AND_LIMITS.md](docs/OAUTH_AND_LIMITS.md) | Confirmed token timing, refresh rotation and Exact API/error limits. |
| [mapping/accounts.csv](mapping/accounts.csv) | Working file for FileMaker → Exact field mapping. |
| [filemaker/README.md](filemaker/README.md) | Script contracts, naming, data model and script version storage. |
| [FileMaker interaction overview](filemaker/EXACT_INTERACTION_CONTRACT.md) | Token check, customer lookup and write sequence, and stop and resume rules. |
| [Exact request details](filemaker/EXACT_INTERACTION_DETAILS.md) | Endpoints, payloads, response formats and recovery rules. |
| [filemaker/tests/TEST_CASES.md](filemaker/tests/TEST_CASES.md) | Copy/paste-ready acceptance cases for new FileMaker scripts. |
| [filemaker/scripts/](filemaker/scripts/) | Location for new scripts and relevant existing scripts. |
| [postman/README.md](postman/README.md) | Postman workflow and remaining experiments. |
| [postman/Exact.read-only.postman_collection.json](postman/Exact.read-only.postman_collection.json) | Working read requests from the earlier test collection, with local configuration. |

## Current status (1 December 2026)

- Separate `TestPostman` app registered; existing `VanGenabeek_LDC` app remains available for production.
- OAuth, current administration, customer list and customer-code lookup successfully tested.
- POST creates a customer. If the code is already in use, Exact creates an additional account with a different code without returning an error. This is a hard design constraint.
- Phase 2 requests 04–07 passed. Exact customer creation requires both fixed defaults `Status: "C"` and `IsSales: true`; omitting Status creates an account that is not a Sales relation. Creation, GUID/value verification, and a one-field update are confirmed. Request 08 confirmed that Name is mandatory: empty Name returns HTTP 500 `Verplicht: Naam`, so FileMaker will block it before sending. The early-refresh policy is confirmed: Exact rejects refresh before 570 seconds while the access token remains valid. On 30 November, the user reported successful clearing of `AddressLine1`, `Postcode`, and `City` with both empty string and JSON null, verified by GET, and a successful token refresh returning access and refresh tokens. One match (`999999`) and zero matches (`d: []`) were observed; multiple results are expected as multiple items in `d` and must be blocked by FileMaker.
- The FileMaker fields already listed in `mapping/accounts.csv` were confirmed on 29 November 2026 as the fields in the CSV export normally imported into Exact. No separate CSV header list is needed.
- Phase 1 is complete. It records `T02_KLANTEN::id` as the permanent CRM key, fingerprint-based selection, exact clearing of managed CRM values, automated customer-code matching, and the confirmed Exact API properties for the three fixed financial defaults.
- The integration targets only Exact division `2611356`. The approved Number field `T02_KLANTEN::exact_sync_actief` selects customers: `1` synchronizes; `0` or empty excludes old customers before any API call. The field still needs to be created and populated in FileMaker.
- `GLAccountSales` is fixed to GUID `f3adc253-74b3-4849-8901-5032c2c6c0d5` for that division and was verified through `financial/GLAccounts`: code `81900`, description `Diensten door Derden belast met 21%`.
- Phase 2 Postman requests 01–07 passed on 29 November 2026. Exact `Code` responses are 18-character strings left-padded with spaces. See [Phase 2 Postman status](postman/results/PHASE2_STATUS.md).
- Phase 2 Postman checks are complete (user-reported 2026-12-01), including the full mapped PUT and the create with empty optional address fields. Exact padded the returned `SalesVATCode` (`"5  "` after sending `"5"`); trim surrounding padding before comparison. The user accepted the FP-03, FP-05, and FP-08 results without retest. See [Phase 2 status](postman/results/PHASE2_STATUS.md).
- The eleven Gmail OAuth scripts have been split into sanitized reference files and indexed. `g_exact_Betalingsconditie` and `g_exact_BTWCodeVerkoop` are confirmed global fields with fixed numeric codes; the API payload sends them as strings. Next development step: begin Phase 3 (FileMaker authentication and API layer). Multiple lookup results must be blocked by counting items in `d`; a multiple-result response was not reproduced. The `exact_sync_actief` Number field still needs to be created and populated in FileMaker before synchronization.

## Using this in an existing repository

Place this directory at, for example, `integrations/exact-online/`. Keep `AGENTS.md` in this subdirectory. Open the directory as a workspace or start the agent with this directory as its working directory; the exact instruction discovery behavior depends on the agent used. See [VS Code custom instructions](https://code.visualstudio.com/docs/agents/reference/custom-instructions-reference).

First agent task:

> Read AGENTS.md and docs/DEVELOPMENT.md. Carry out Phase 1: inventory the current FileMaker fields, existing CSV import and any Gmail OAuth scripts. Update the field mapping using the available sources. Flag missing information; do not invent field names. Do not implement synchronization scripts or perform write operations in Exact yet.

All implementation remains conceptual unless explicitly marked as tested. No secrets or real customer records are included.
