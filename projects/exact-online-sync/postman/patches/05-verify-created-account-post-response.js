pm.test("HTTP 200", function () {
    pm.response.to.have.status(200);
});

if (pm.response.code === 200) {
    const body = pm.response.json();
    const d = body && body.d;
    const result = Array.isArray(d && d.results)
        ? d.results[0]
        : (Array.isArray(d) ? d[0] : (d || body));

    const id = String((result && (result.ID || result.id)) || "");
    const actualCode = String(result && result.Code !== undefined ? result.Code : "<missing>");
    const normalizedCode = actualCode.replace(/^ +/, "");
    const expectedId = String(pm.variables.get("test_customer_id") || "");
    const expectedCode = String(pm.variables.get("customer_code") || "");

    pm.test("GET returned the POST GUID", function () {
        pm.expect(id.toLowerCase()).to.eql(expectedId.toLowerCase());
    });

    pm.test("GET Code matches after Exact left padding (raw length=" + actualCode.length + ")", function () {
        pm.expect(actualCode.length).to.eql(18);
        pm.expect(normalizedCode).to.eql(expectedCode);
    });

    const expected = {
        Name: String(pm.variables.get("customer_name")),
        AddressLine1: "TEST ADDRESS",
        Postcode: "TEST00",
        City: "TEST CITY",
        Status: "C",
        IsSales: true,
        PaymentConditionSales: String(pm.variables.get("payment_condition_code")),
        GLAccountSales: "f3adc253-74b3-4849-8901-5032c2c6c0d5",
        SalesVATCode: String(pm.variables.get("sales_vat_code"))
    };
    const mismatches = Object.keys(expected).filter(function (key) {
        if (key === "GLAccountSales") {
            return String((result && result[key]) || "").toLowerCase() !== expected[key].toLowerCase();
        }
        return !result || result[key] !== expected[key];
    });

    pm.test("Created account matches all mapped test values (mismatches=" + mismatches.join(",") + ")", function () {
        pm.expect(mismatches).to.eql([]);
    });

    const baselineFields = [
        "AddressLine1",
        "Postcode",
        "City",
        "Status",
        "IsSales",
        "PaymentConditionSales",
        "GLAccountSales",
        "SalesVATCode"
    ];
    const baseline = {};
    baselineFields.forEach(function (key) {
        baseline[key] = result && result[key];
    });
    pm.collectionVariables.set("before_managed_fields", JSON.stringify(baseline));
}
