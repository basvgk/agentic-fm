pm.test("HTTP 200", function () {
    pm.response.to.have.status(200);
});

if (pm.response.code === 200) {
    const body = pm.response.json();
    const d = body && body.d;
    const results = Array.isArray(d && d.results)
        ? d.results
        : (Array.isArray(d) ? d : null);
    const expectedGuid = "f3adc253-74b3-4849-8901-5032c2c6c0d5";
    const matches = Array.isArray(results)
        ? results.filter(function (row) {
            return String(row.ID || "").toLowerCase() === expectedGuid;
        })
        : [];

    pm.test("Fixed GLAccountSales GUID has exactly one match (count=" + matches.length + ")", function () {
        pm.expect(results).to.be.an("array");
        pm.expect(matches.length).to.eql(1);
    });
}
