## **Exact Online — OAuth authorization flow**

1. **Initiate authorization:** The user logs into FileMaker Pro using the dedicated `exact-online` FileMaker account. FileMaker generates a cryptographically random, single-use `state` value, temporarily stores it with an expiration timestamp and opens the Exact Online authorization URL in the external browser.
2. **User authentication:** The user logs into Exact Online and authorizes the application. Exact redirects the browser to the registered HTTPS callback URL, including the authorization `code` and `state`.
3. **Callback:** The callback page invokes an `fmp://` URL, passing the authorization code and state as a JSON script parameter to the designated FileMaker callback script.
4. **Validation:** The FileMaker script verifies the active FileMaker account, validates the returned state against the stored value, checks its expiration and invalidates it to prevent reuse.
5. **Token exchange:** The script performs a server-side HTTPS POST request to the Exact Online token endpoint, providing the authorization code, client ID, client secret and registered redirect URI.
6. **Credential storage:** Upon successful exchange, the credentials are stored as an encrypted JSON object in a persistent field of the `exact-online` user record. The authorization code is discarded.

### **Credential JSON structure**

```
{
    "access_token": "...",
    "refresh_token": "...",
    "token_type": "Bearer",
    "expires_in": 600,
    "obtained_at": 0,
    "expires_at": 0
}
```

The timestamps are populated upon successful token exchange.

### **Additional security requirements**

- Keep the client secret and encryption key exclusively server-side.
- Exclude sensitive OAuth parameters and responses from all logging.
- Validate the token response before replacing existing credentials.