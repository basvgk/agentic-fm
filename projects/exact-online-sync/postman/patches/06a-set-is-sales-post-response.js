pm.test("PUT Status C and IsSales true returned HTTP 2xx (status=" + pm.response.code + ")", function () {
    pm.expect(pm.response.code).to.be.within(200, 299);
});
