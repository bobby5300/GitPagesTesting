# GitHub Pages + Company SSO (OIDC PKCE) POC

A minimal, zero-backend static site hosted on **GitHub Pages** with a single **SSO Login** button using **OAuth 2.0 / OIDC Authorization Code Flow with PKCE** (`S256`).

Works with **Microsoft Entra ID**, **Okta**, **PingFederate / PingOne**, **Keycloak**, **Auth0**, or any standard OIDC provider configured as a **Single-Page Application (SPA) / Public Client** (no `client_secret`).

## Configure Your Company SSO
Edit `config.js`:

```js
window.SSO_CONFIG = {
  issuer: "https://login.microsoftonline.com/<TENANT_ID>/v2.0", // or your Okta/Ping/Keycloak issuer
  clientId: "<YOUR_COMPANY_CLIENT_ID>",
  scope: "openid profile email", // or your company scopes
  redirectUri: "", // optional; defaults to current page URL
};
```

### Register This Redirect URI in Your Company IdP
In your IdP's SPA / Public Client app registration, add the **Redirect URI** (and CORS/origin if required):
- Live GitHub Pages: `https://bobby5300.github.io/GitPagesTesting/`
- Local testing: `http://localhost:8080/`

> **Important (SPA / Public Client):**
> - **Microsoft Entra ID:** Add the Redirect URI under **Authentication → Single-page application (SPA)** (not "Web", otherwise token exchange from the browser will be blocked by CORS or require a secret).
> - **Okta / Ping / Keycloak:** Enable **Authorization Code + PKCE** for a public/SPA client and add `https://bobby5300.github.io` to **Trusted Origins / Web Origins (CORS)**.

## Local Testing
```powershell
python -m http.server 8080
```
Open `http://localhost:8080/`.
