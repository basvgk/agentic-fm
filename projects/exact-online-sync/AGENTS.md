# Agent instructions — Exact Online sync

Keep work within this project. Scope is native FileMaker → Exact Online NL customer sync. Follow the [FileMaker flow](filemaker/README.md) and its integrity and recovery rules.

## Solution references

This project does not use Push Context. Use the user's supplied FileMaker XML
exports and explicitly confirmed table-occurrence names to bind fields and
scripts. Keep safe schema reference exports under `filemaker/schema/`. Do not
require CONTEXT.json or ask the user to run Push Context. Leave genuinely unknown
references marked for direct manual selection; do not invent IDs.

Start with the [project file index](README.md#project-files). For authorization work, use the [OAuth implementation status and flow](filemaker/Exact%20Online%20OAuth%20authorization%20flow.md#implementation-status), [FileMaker script index](filemaker/scripts/INDEX.md), and [FileMaker acceptance tests](filemaker/tests/TEST_CASES.md).

## Documentation

- Give each fact one home. Keep API behavior in [EXACT_API.md](docs/EXACT_API.md), FileMaker sync decisions in [filemaker/README.md](filemaker/README.md), and field sources and fixed payload values in [accounts.csv](mapping/accounts.csv). Keep FileMaker authorization status and design in the OAuth flow above. Link to the owning section.
- For each API command, give the exact method, path, required inputs and headers. Label HTTP status codes and specify the required JSON paths and value types for that request. Explain each outcome and the caller action. Define terms such as “one match” on first use. Put longer examples directly below the command. Treat a status or shape accepted by a broad Postman assertion as unverified unless the exact response was observed.
- Update existing entries when facts change. Use one short gaps table for unverified API behavior and keep dated test evidence under `postman/`. When consolidating, check every removed section against its new location and preserve unique facts, decisions, constraints, evidence and open questions. Add a document only when it has a distinct purpose. Check duplicate rules and links before finishing.

## Implementation and tests

- Work in [implementation order](filemaker/README.md#implementation-order). Inspect existing scripts, naming conventions, tables, relationships and Gmail OAuth before designing. Confirm FileMaker client/server compatibility and schema references from supplied sources. Mark unknowns TBD. Get agreement before changing the working Gmail integration.
- Prefer native FileMaker and existing code. Plugins require an explicit user request. Add scripts, fields, a queue, a separate log table or a retry framework only for a concrete requirement.
- Test each Exact request and the behavior it depends on in Postman before using it in FileMaker. Capture method, URL/query, headers, body, and relevant success, empty and error outcomes. Record the run under `postman/results/` and update the API reference when the contract changes. Keep dependent work open where the required behavior is unverified.
- Require explicit approval of the operation and designated test record before live POST/PUT. Use protected local credentials and fictional committed fixtures. Keep tokens, secrets, real customer data and unsanitized exports out of Git and logs.
- Supply complete importable collections, complete file contents or copy/paste-ready blocks with named placeholders, exact paste locations and known values. Accept an all-pass report or just failed assertion lines. Ask for a specific sanitized value only when needed.
- Keep readable native FileMaker steps in `filemaker/scripts/` and retain the reference exports. Document purpose, context, parameters and result. Supply exact success, boundary and recovery tests with expected and observed result fields. Record FileMaker installation and execution only after they happen.
- Close a phase after its acceptance checks pass, the owning docs are updated, and Postman and FileMaker results are clearly identified.

## Scripting rules

- **Check for reuse first.** Before creating a FileMaker script, inspect existing scripts and try to adapt one to meet the requirement. Check how its current callers use it before changing shared behavior.
- **Use small parent scripts when most of the logic is shared.** If about 80–90% or more of an existing script can be reused, keep the common logic in that script and use small parent scripts to supply the inputs that vary. For example, Google and Exact Online can each have a parent script that passes its own authorization URL to a shared OAuth script.
- **Weigh the maintenance cost.** Compare how many scripts and call-chain steps each design adds. Prefer two similar scripts if sharing the logic would require five additional scripts. Keep the flow easy to follow.
- If certain custom functions are unclear, ask before implementing. Do not use or skip them because they are unfamiliar.
- Include in the script header description the purpose of the script, what is does and why, what proper and error responses are. Include the place of the script in the script call chain (if any).
- Start each logical script section with a `MARK` and a short FileMaker comment explaining what the section does. Explain why when the reason is not evident from the steps, especially for session state, error handling, locking and recovery.
