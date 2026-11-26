# Custom function source and XML rules

## Canonical storage

Store curated, version-controlled custom functions in `agent/custom_functions/`. Create one directory per function, named with a lowercase kebab-case slug derived from the function name. Keep both representations in that directory:

```text
agent/custom_functions/<function-slug>/
├── <function-slug>.fmfn   # human-readable function definition/calculation
└── <function-slug>.xml    # FileMaker custom-function clipboard XML
```

The `.fmfn` file is the readable source: include the function signature, parameter names, purpose, return behavior, dependencies/context, and the complete calculation body. Keep it in a form a developer can use to create or update the function in FileMaker. The `.xml` file is the corresponding custom function object copied/exported from FileMaker, including its name, parameters, calculation, and any other object metadata FileMaker includes.

The two files represent the same function revision. Update both when the function changes. Do not hand-author or infer the custom-function XML wrapper from script-step XML. Obtain the XML from FileMaker using the clipboard workflow in `agent/docs/CLIPBOARD.md` (clipboard class `XMFN`) and save it with `python3 agent/scripts/clipboard.py read <path>`. Preserve the resulting XML structure.

## Index

`agent/custom_functions/INDEX.md` is the discovery index. Maintain one row per function with these columns:

| Column | Required content |
|---|---|
| Function | Exact FileMaker custom function name |
| Signature | Function call shape, including named parameters |
| Category | `constant`, `functional`, or `solution-specific` |
| Returns | Result type or concise result description |
| Dependencies / context | Other custom functions, fields/TOs, globals, plug-ins, or required layout context; use `—` if none |
| Human-readable source | Relative path to the `.fmfn` file |
| XML source | Relative path to the `.xml` file |
| Purpose | Short description and useful search terms |

Keep index paths relative to the repository root so entries can point to existing project sources outside the new library. Add or update the row in the same change as its source files. Remove the row and function directory together when a curated function is retired. The index currently includes a few existing functions whose established paths are retained; it links to the error-framework inventory for older readable-only functions that do not yet have XML exports.

## Authoring and lookup rules

1. Before creating or changing a custom function, read the index and inspect any matching function. Reuse or extend an existing function when it meets the need.
2. Preserve the exact FileMaker function name and parameter names between the index, `.fmfn`, and `.xml` files. Record the actual parameter order in the signature.
3. Document dependencies explicitly. Mark functions that use solution fields or table occurrences as `solution-specific`, and identify the required context. General-purpose functions with no solution references are `functional`; fixed-value functions are `constant`.
4. Treat `.fmfn` as the readable authoring copy and `.xml` as the FileMaker-pasteable object copy. Keep their calculation logic synchronized. Do not modify XML inside `agent/xml_parsed/`; it is regenerated from a solution export.
5. For a specific solution's currently installed functions, prefer `agent/CONTEXT.json` when it has a `custom_functions` section. Otherwise inspect the curated index and the generated solution export at `agent/xml_parsed/custom_functions_sanitized/` and `agent/xml_parsed/custom_function_calcs/`. The curated library describes reusable sources; the export describes what is currently installed in that solution.
6. Do not claim a function is installed in a solution just because it exists in this library. Verify it in current context or the solution export before relying on it as an installed dependency.

## Existing source locations

Some project functions predate this library and have documented or installed paths, including `filemaker/Context.fmfn` and `filemaker/error-framework/custom-functions/`. Keep those paths intact unless a separate migration updates every reference and installation instruction. The index links to existing paired sources where both forms are available; the error-framework folder's README remains the inventory for its other implementations. New or migrated curated functions should use the paired directory layout above.

