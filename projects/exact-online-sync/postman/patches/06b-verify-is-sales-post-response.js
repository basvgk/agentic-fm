pm.test("HTTP 200", function () {
    pm.response.to.have.status(200);
});

if (pm.response.code === 200) {
    const body = pm.response.json();
    const d = body && body.d;
    const result = Array.isArray(d && d.results)
        ? d.results[0]
        : (Array.isArray(d) ? d[0] : (d || body));
    const actualStatus = result && result.Status;
    const actualIsSales = result && result.IsSales;

    pm.test("Status is C after targeted PUT (actual=" + JSON.stringify(actualStatus) + ")", function () {
        pm.expect(actualStatus).to.eql("C");
    });

    pm.test("IsSales is true after targeted PUT (actual=" + JSON.stringify(actualIsSales) + ")", function () {
        pm.expect(actualIsSales).to.eql(true);
    });
}
