pm.test("HTTP 200", function () {
    pm.response.to.have.status(200);
});

if (pm.response.code === 200) {
    const body = pm.response.json();
    const d = body && body.d;
    const result = Array.isArray(d && d.results)
        ? d.results[0]
        : (Array.isArray(d) ? d[0] : (d || body));
    const actual = result && result.Name;

    pm.test("Name is empty after empty-string PUT (actual=" + JSON.stringify(actual) + ")", function () {
        pm.expect(actual).to.eql("");
    });
}
