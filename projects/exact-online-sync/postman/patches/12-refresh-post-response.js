let body = {};
try {
    body = pm.response.json();
} catch (error) {
    body = {};
}

const earlyRefresh = body.error === "access_denied"
    && String(body.error_description || "").includes("access_token not expired");
const reasonHeader = String(pm.response.headers.get("Reason") || "");
const earlyRefreshHeader = reasonHeader.startsWith("TooEarlyToRefreshTokens:");
const refreshed = pm.response.code === 200;

pm.test("Recognized refresh outcome", function () {
    pm.expect(refreshed || earlyRefreshHeader || earlyRefresh).to.eql(true);
});

if (earlyRefreshHeader || earlyRefresh) {
    pm.test("Early refresh Reason header is TooEarlyToRefreshTokens", function () {
        pm.expect(reasonHeader).to.include("TooEarlyToRefreshTokens: Rate limit exceeded: access_token not expired");
    });
    pm.test("Early refresh body is access_denied", function () {
        pm.expect(body.error).to.eql("access_denied");
    });
}

if (refreshed) {
    const accessToken = String(body.access_token || "");
    const nextRefreshToken = String(body.refresh_token || "");

    pm.test("Refresh returned a non-empty access_token", function () {
        pm.expect(accessToken).not.to.eql("");
    });

    pm.test("Refresh response contains a new refresh_token", function () {
        pm.expect(nextRefreshToken).not.to.eql("");
    });

    if (nextRefreshToken) {
        pm.environment.set("refresh_token", nextRefreshToken);
    }
}
