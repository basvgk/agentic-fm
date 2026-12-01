pm.test("POST returned HTTP 2xx (status=" + pm.response.code + ")", function () {
    pm.expect(pm.response.code).to.be.within(200, 299);
});

let id = "";

if (pm.response.code >= 200 && pm.response.code < 300 && pm.response.text()) {
    try {
        const body = pm.response.json();
        const d = body && body.d;
        const result = Array.isArray(d && d.results)
            ? d.results[0]
            : (Array.isArray(d) ? d[0] : (d || body));
        id = String((result && (result.ID || result.id)) || "");
    } catch (error) {
        id = "";
    }
}

if (id) {
    pm.collectionVariables.set("test_customer_id", id);
    if (pm.environment) {
        pm.environment.set("test_customer_id", id);
    }
}

pm.test("POST response contains an Exact GUID: " + (id ? "yes" : "no"), function () {
    pm.expect(id).to.be.a("string").and.not.empty;
});
