// Company OIDC / SSO Configuration (Authorization Code Flow with PKCE - Public Client)
// Fill in your company's OIDC details below and push to GitHub Pages.
window.SSO_CONFIG = {
  // OIDC Issuer URL (used to fetch /.well-known/openid-configuration automatically)
  // Examples:
  //   Microsoft Entra ID: "https://login.microsoftonline.com/<TENANT_ID>/v2.0"
  //   Okta:               "https://<your-org>.okta.com/oauth2/default"
  //   Ping / Keycloak:    "https://<your-idp-host>/realms/<realm>"
  issuer: "",

  // Application (Client) ID from your company IdP (SPA / Public client, no client_secret)
  clientId: "",

  // Space-separated OAuth/OIDC scopes
  scope: "openid profile email",

  // Optional: Override Redirect URI (defaults to current page URL without query/hash)
  // Register "https://bobby5300.github.io/GitPagesTesting/" in your company IdP.
  redirectUri: "",

  // Optional: Explicit endpoints (only needed if your IdP blocks CORS on /.well-known/openid-configuration)
  authorizationEndpoint: "",
  tokenEndpoint: "",
  userinfoEndpoint: "",
  endSessionEndpoint: "",
};
