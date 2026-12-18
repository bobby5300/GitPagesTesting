// Company OIDC / SSO Configuration (Authorization Code Flow with PKCE - Public Client)
// Fill in your company's OIDC details below and push to GitHub Pages.
window.SSO_CONFIG = {
  // OIDC Issuer URL (used to fetch /.well-known/openid-configuration automatically)
  // Examples:
  //   Microsoft Entra ID: "https://login.microsoftonline.com/<TENANT_ID>/v2.0"
  //   Okta:               "https://<your-org>.okta.com/oauth2/default"
  //   Ping / Keycloak:    "https://<your-idp-host>/realms/<realm>"
  issuer: "https://sso.mercedes-benz.com",

  // Application (Client) ID from your company IdP (SPA / Public client, no client_secret)
  clientId: "e5724c40-c5f3-4736-953a-0cfb9taf9ffe",

  // Space-separated OAuth/OIDC scopes
  scope: "openid offline_access email entitlement_group authorization_group",

  // Optional: Override Redirect URI (defaults to current page URL without query/hash)
  // Register "https://bobby5300.github.io/GitPagesTesting/" in your company IdP.
  redirectUri: "",

  // Resolved from https://sso.mercedes-benz.com/.well-known/openid-configuration
  // (Pre-populated so the browser does not hit a CORS error fetching discovery directly.)
  authorizationEndpoint: "https://sso.mercedes-benz.com/as/authorization.oauth2",
  tokenEndpoint: "https://sso.mercedes-benz.com/as/token.oauth2",
  userinfoEndpoint: "https://sso.mercedes-benz.com/idp/userinfo.openid",
  endSessionEndpoint: "https://sso.mercedes-benz.com/idp/startSLO.ping",
};
