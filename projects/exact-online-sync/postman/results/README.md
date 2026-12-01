# Postman results

You do not need to fill in a report template or paste complete Postman panels.

- If the relevant requests are green in Postman's **Test Results** tab, tell the assistant: **“all test results passed.”** The assistant will update [PHASE2_STATUS.md](PHASE2_STATUS.md) and [EXACT_API.md](../../docs/EXACT_API.md).
- If any request fails, paste only the failed assertion line(s) from **Test Results**. The assistant will update the files from that short report.
- Do not paste **Headers**, **Cookies**, or full **Body** panels unless the assistant asks for one specific value. The collection request already documents method, URL, headers, and body.
- If a specific body value is needed to diagnose a failure, paste only that field or a short sanitized excerpt. Never paste Authorization, tokens, client secrets, cookies, real customer data, or a populated Postman environment.
- Keep raw sensitive exports only under the ignored `postman/results/local/` directory. Do not commit them.

The assistant maintains the concise result log. `EXACT_API.md` remains the canonical API behavior index; this folder records the Postman run status and reported observations.
