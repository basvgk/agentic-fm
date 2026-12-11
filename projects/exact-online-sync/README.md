# Exact Online customer sync

VanGenabeek’s native FileMaker CRM → Exact Online NL customer sync for division `2611356`. The first release replaces manual customer CSV imports. FileMaker owns the customer code and mapped CRM fields. Exact owns the other fields, including its financial data. Invoices are outside scope.

## Project files

| File | Use it for |
|---|---|
| [Agent instructions](AGENTS.md) | Project scope, implementation rules and test requirements. |
| [FileMaker sync flow](filemaker/README.md) | Script responsibilities, implementation order, sync decisions and recovery. |
| [Exact Online OAuth authorization flow](filemaker/Exact%20Online%20OAuth%20authorization%20flow.md) | Confirmed callback, implementation status, token storage and remaining FileMaker work. |
| [FileMaker script index](filemaker/scripts/INDEX.md) | Existing exports, Exact authorization scripts, and the callback replacement guide. |
| [FileMaker acceptance tests](filemaker/tests/TEST_CASES.md) | Planned checks for the callback, refresh, request handling and customer sync. |
| [Exact API reference](docs/EXACT_API.md) | Authorization, commands, response examples and verification gaps. |
| [Field mapping](mapping/accounts.csv) | Payload fields, sources and fixed values. |
| [Customer hash and tag](filemaker/README.md#hash-and-change-detection) | Shared ExactAccountHash CF, existing sync fields, installation and snapshot calculations. |
| [Initial sync design](filemaker/README.md#initial-sync-of-approximately-36000-customers) | Complete paged inventory, indexed staging, local comparison and grouped verification for approximately 36,000 customers. |
| [ExactSync field export](filemaker/schema/ExactSync.fields.xml) | Supplied field names/IDs; TO ExactSync confirmed by the user. |
| [Account writes and Server batch](filemaker/scripts/REPLACE_INSTRUCTIONS.md#install-account-writes-and-the-server-batch) | Scripts, millisecond conversion CFs, guarded bindings, quota handling and installation order. |
| [Retired inventory script](filemaker/scripts/REPLACE_INSTRUCTIONS.md#retired-inventory-script) | ExactSync.FetchAccounts is retained as a historical source; no longer used. |
| [Postman setup and collections](postman/README.md) | Importable collections, environment template and run instructions. |
| [Postman results](postman/results/PHASE2_STATUS.md) | Recorded outcomes and sanitized response excerpts. |
| [Postman patches](postman/patches/README.md) | Individual patch files for customized collections, including historical test artifacts. |
| [Project ignore rules](.gitignore) | Local configuration, private exports and other files excluded from Git. |

API fundamentals (Phase 0), CRM inventory and mapping (Phase 1), and initial Postman payload checks (Phase 2) are complete. On 29 November 2026 the user confirmed the FileMaker fields match the existing CSV import, along with the eligibility rule, automated code matching, target division and financial defaults. The authoritative mapping also serves as the CSV header reference. FileMaker implementation starts with authorization and a read from FileMaker Server. [Postman results](postman/results/PHASE2_STATUS.md)

## Use in another repository

Place this folder under a path such as `integrations/exact-online/` and keep `AGENTS.md` in it. Open the folder as the workspace or start the agent there. Instruction discovery varies by agent. For a new solution, start with the CRM field, CSV import and OAuth inventory. Confirm a mapping or reason for exclusion for every relevant CSV column. Flag unknown field names and unavailable OAuth code before implementing scripts or writing to Exact. [VS Code custom instructions](https://code.visualstudio.com/docs/agents/reference/custom-instructions-reference)
