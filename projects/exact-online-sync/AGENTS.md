# Agent instructions — Exact Online sync

## Purpose and scope

Build a small native FileMaker integration for CRM → Exact Online (NL), limited to customer accounts. FileMaker owns the customer code and only explicitly mapped CRM fields. Exact owns financial fields. No DELETE, bidirectional sync, webhooks, middleware or new framework layer. A GET for verification does not constitute writing master data back to the CRM.

## Read first

- [README.md](README.md) for the current status and file index.
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for the development sequence, design and acceptance criteria.
- [docs/EXACT_API.md](docs/EXACT_API.md) for observed behavior and assumptions still to be tested.
- [docs/OAUTH_AND_LIMITS.md](docs/OAUTH_AND_LIMITS.md) for confirmed token timing, refresh rotation and API/error limits.
- [mapping/accounts.csv](mapping/accounts.csv) is the sole authoritative field mapping once approved by the user.
- [filemaker/README.md](filemaker/README.md) for the minimal script suite and data model.
- [filemaker/EXACT_INTERACTION_CONTRACT.md](filemaker/EXACT_INTERACTION_CONTRACT.md) for the request sequence and [filemaker/EXACT_INTERACTION_DETAILS.md](filemaker/EXACT_INTERACTION_DETAILS.md) for the endpoint and response contract.
- [postman/README.md](postman/README.md) for API tests.

## Working approach

- Work phase by phase. Inspect existing FileMaker scripts, naming conventions, tables, relationships and Gmail OAuth code before designing new scripts. Use actual field names only from supplied sources; mark unknowns as TBD.
- Reuse native FileMaker functionality (`Insert from URL`, cURL, JSON); no plugins unless explicitly requested by the user. Account for existing client/server versions and server compatibility.
- Keep the implementation minimal: create the fewest scripts, fields and checks that satisfy the approved behavior. Prefer one generic request script and one single-record sync script; add a scheduled wrapper only when needed. No endpoint-per-script helpers, separate log table, queue or retry framework without a concrete requirement. Reuse existing logging if available; never log tokens, secrets or complete customer payloads. Add only a concise error status for recovery.
- Reuse Gmail OAuth code only where provider-neutral; do not modify the working Gmail integration without agreement. Keep tokens separate by provider/app/user. Exact has its own refresh rules.
- Follow the [Exact refresh timing rules](filemaker/EXACT_INTERACTION_DETAILS.md#decide-when-to-refresh). A valid `Retry-After` on a too-early response overrides the 570-second estimate. Serialize refresh and persist the replacement token pair immediately.
- Test every new or changed Exact API request in Postman before using it from FileMaker. A test covers the exact method, URL/query, headers, body, response, and relevant failure/empty behavior. Never promote an undocumented assumption to a script requirement: the assistant maintains concise status in `postman/results/PHASE2_STATUS.md` and confirmed findings in `docs/EXACT_API.md`. The user can report “all test results passed” or paste only failed assertion lines; do not ask for full headers, cookies, or response bodies unless one specific value is needed.
- Make every user action copy/paste-ready. Prefer a complete importable Postman collection, complete file contents, or exact clipboard-ready blocks with explicit placeholders such as `{{TEST_CUSTOMER_CODE}}`. Do not ask the user to type request definitions, assemble commands, edit individual JSON fragments, or infer what to replace. State each placeholder's source and provide a ready-to-paste value when known. Keep secrets and real customer data as local Postman Vault/environment values.
- Write FileMaker scripts as readable native script steps in `filemaker/scripts/`, with at least their purpose, context, parameters and result. For every script, provide copy/paste-ready FileMaker test cases covering normal, boundary, and failure behavior, with setup, exact action/parameter, expected result, and observed result fields. Do not claim that text scripts have been installed or executed in FileMaker. Retain existing exports as references.

## Non-negotiable integrity requirements

- Synchronize only customers selected by the dedicated FileMaker eligibility marker to Exact division `2611356`. Customers belonging to the old administration are excluded from every Exact lookup and write. Never use `CurrentDivision` as the write target. No live POST/PUT without explicit user permission and a designated test record in division `2611356`.
- Customer codes are text: preserve leading zeroes and normalize only confirmed padding. Check code availability across all Accounts, without an IsSales filter. Link existing accounts only after confirming identity; a code alone is not proof of identity in conflict cases.
- Exact customer Name is mandatory. Reject an empty `T02_KLANTEN::exact_Naam` in FileMaker before any Exact lookup or write; never send Name as an empty string or JSON null.
- Exact may return 201 for a POST with an occupied code and assign a different code. Check availability before POST and verify the stored code afterward using the returned GUID and GET. Never automatically accept a different code. Record the unexpected GUID/code for manual recovery; do not delete automatically.
- Never blindly repeat POST after a timeout, ambiguous response, crash or missing GUID. Persist a minimal create-in-progress/blocking state before sending; reconcile first if the outcome is uncertain. Allow only one synchronization process at a time. A mismatch is an error even with HTTP 2xx.
- PUT only against a confirmed GUID and only with mapped CRM fields. Verify the code and control empty values. Do not treat untested null/empty semantics as established behavior.
- Mark a record successfully synchronized only after confirming the data; use the fingerprint of the transmitted snapshot so that intervening CRM changes are not lost.
- No credentials, tokens, real customer data or unsanitized exports in Git. Use protected local configuration and test fixtures with fictional values.

## Definition of done

A phase is complete when the relevant acceptance criteria in the development plan have been checked off, the associated files have been updated, and it is clear what has and has not actually been tested in Postman/FileMaker. Every API operation used by new FileMaker code has a recorded passing Postman test for its exact request and response behavior. FileMaker scripts have copy/paste-ready test cases and are marked untested until run in FileMaker. User setup and execution steps are supplied as complete copy/paste blocks or importable files; no manual transcription or request assembly is required. Do not add architecture without a concrete need.
