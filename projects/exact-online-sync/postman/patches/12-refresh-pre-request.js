const refreshToken = String(pm.variables.get("refresh_token") || "");

if (!refreshToken || refreshToken.includes("PASTE_")) {
    throw new Error("Refresh request not sent: paste the OAuth refresh token into the selected environment variable refresh_token.");
}
