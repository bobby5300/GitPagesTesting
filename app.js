(function () {
  const STORAGE_PKCE_KEY = "oidc_pkce_state";
  const STORAGE_SESSION_KEY = "oidc_session";

  const redirectUriDisplay = document.getElementById("redirect-uri-display");
  const loginCard = document.getElementById("login-card");
  const ssoLoginBtn = document.getElementById("sso-login-btn");
  const loginMessageEl = document.getElementById("login-message");

  const dashboardCard = document.getElementById("dashboard-card");
  const signoutBtn = document.getElementById("signout-btn");
  const userInitialsEl = document.getElementById("user-initials");
  const userNameEl = document.getElementById("user-name");
  const userEmailEl = document.getElementById("user-email");
  const scopeBadgeEl = document.getElementById("scope-badge");
  const expiryBadgeEl = document.getElementById("expiry-badge");
  const claimsViewEl = document.getElementById("claims-view");
  const copyIdTokenBtn = document.getElementById("copy-id-token-btn");
  const copyAccessTokenBtn = document.getElementById("copy-access-token-btn");

  const config = window.SSO_CONFIG || {};

  function isLocalProxyMode() {
    return (
      (window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost") &&
      window.location.port === "6000"
    );
  }

  function getRedirectUri() {
    const configured = (config.redirectUri || "").trim();
    if (configured) return configured;
    if (isLocalProxyMode()) {
      return `${window.location.origin}/callback`;
    }
    return window.location.origin + window.location.pathname;
  }

  function setLoginMessage(text, kind) {
    loginMessageEl.textContent = text;
    loginMessageEl.className = "status-text center" + (kind ? " " + kind : "");
  }

  function base64UrlEncode(bytes) {
    const bin = Array.from(bytes, (b) => String.fromCharCode(b)).join("");
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function randomString(byteLength) {
    const bytes = new Uint8Array(byteLength);
    crypto.getRandomValues(bytes);
    return base64UrlEncode(bytes);
  }

  async function sha256Base64Url(input) {
    const data = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return base64UrlEncode(new Uint8Array(digest));
  }

  function decodeJwtPayload(jwt) {
    const parts = jwt.split(".");
    if (parts.length !== 3) throw new Error("Invalid JWT format");
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const jsonStr = decodeURIComponent(
      atob(padded)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    return JSON.parse(jsonStr);
  }

  async function resolveEndpoints() {
    if (config.authorizationEndpoint && config.tokenEndpoint) {
      return {
        authorization_endpoint: config.authorizationEndpoint.trim(),
        token_endpoint: config.tokenEndpoint.trim(),
        userinfo_endpoint: (config.userinfoEndpoint || "").trim(),
        end_session_endpoint: (config.endSessionEndpoint || "").trim(),
      };
    }

    const issuer = (config.issuer || "").trim().replace(/\/+$/, "");
    if (!issuer) {
      throw new Error(
        "SSO is not configured yet. Set `issuer` and `clientId` in config.js and push to GitHub."
      );
    }

    const discoveryUrl = `${issuer}/.well-known/openid-configuration`;
    const res = await fetch(discoveryUrl);
    if (!res.ok) {
      throw new Error(`OIDC discovery failed (${res.status}) at ${discoveryUrl}`);
    }
    const doc = await res.json();
    return {
      authorization_endpoint: (config.authorizationEndpoint || doc.authorization_endpoint || "").trim(),
      token_endpoint: (config.tokenEndpoint || doc.token_endpoint || "").trim(),
      userinfo_endpoint: (config.userinfoEndpoint || doc.userinfo_endpoint || "").trim(),
      end_session_endpoint: (config.endSessionEndpoint || doc.end_session_endpoint || "").trim(),
    };
  }

  async function startSsoLogin() {
    const clientId = (config.clientId || "").trim();
    const scope = (config.scope || "openid profile email").trim();

    if (!clientId) {
      setLoginMessage(
        "Missing `clientId` in config.js. Add your company Client ID, Issuer, and Scope in config.js.",
        "err"
      );
      return;
    }

    ssoLoginBtn.disabled = true;
    setLoginMessage("Connecting to company SSO...", "");

    try {
      const endpoints = await resolveEndpoints();
      if (!endpoints.authorization_endpoint || !endpoints.token_endpoint) {
        throw new Error("Missing authorization_endpoint or token_endpoint from OIDC configuration.");
      }

      const codeVerifier = randomString(32);
      const codeChallenge = await sha256Base64Url(codeVerifier);
      const state = randomString(16);
      const nonce = randomString(16);
      const redirectUri = getRedirectUri();

      sessionStorage.setItem(
        STORAGE_PKCE_KEY,
        JSON.stringify({ codeVerifier, state, nonce, redirectUri, endpoints })
      );

      const params = new URLSearchParams({
        response_type: "code",
        client_id: clientId,
        redirect_uri: redirectUri,
        scope,
        state,
        nonce,
        code_challenge: codeChallenge,
        code_challenge_method: "S256",
      });

      window.location.assign(`${endpoints.authorization_endpoint}?${params.toString()}`);
    } catch (err) {
      ssoLoginBtn.disabled = false;
      setLoginMessage(err.message, "err");
    }
  }

  async function exchangeCodeForTokens(code, state) {
    const savedRaw = sessionStorage.getItem(STORAGE_PKCE_KEY);
    sessionStorage.removeItem(STORAGE_PKCE_KEY);

    if (!savedRaw) {
      throw new Error("Missing PKCE session state. Please click SSO Login again.");
    }

    const saved = JSON.parse(savedRaw);
    if (saved.state !== state) {
      throw new Error("OIDC state mismatch. Please retry SSO Login.");
    }

    const bodyStr = new URLSearchParams({
      grant_type: "authorization_code",
      client_id: (config.clientId || "").trim(),
      code,
      redirect_uri: saved.redirectUri,
      code_verifier: saved.codeVerifier,
    }).toString();

    const tokenRes = isLocalProxyMode()
      ? await fetch("/api/token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tokenEndpoint: saved.endpoints.token_endpoint,
            body: bodyStr,
          }),
        })
      : await fetch(saved.endpoints.token_endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: bodyStr,
        });

    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok) {
      const desc = tokenData.error_description || tokenData.error || `HTTP ${tokenRes.status}`;
      throw new Error(`Token exchange failed: ${desc}`);
    }

    let claims = {};
    if (tokenData.id_token) {
      claims = decodeJwtPayload(tokenData.id_token);
    }

    if (saved.endpoints.userinfo_endpoint && tokenData.access_token) {
      try {
        const uiRes = isLocalProxyMode()
          ? await fetch("/api/userinfo", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                userinfoEndpoint: saved.endpoints.userinfo_endpoint,
                accessToken: tokenData.access_token,
              }),
            })
          : await fetch(saved.endpoints.userinfo_endpoint, {
              headers: { Authorization: `Bearer ${tokenData.access_token}` },
            });
        if (uiRes.ok) {
          const userinfo = await uiRes.json();
          claims = { ...claims, ...userinfo };
        }
      } catch (_) {
        // Ignore CORS-blocked userinfo; ID token claims are still shown.
      }
    }

    const session = {
      claims,
      idToken: tokenData.id_token || null,
      accessToken: tokenData.access_token || null,
      scope: tokenData.scope || config.scope || "",
      expiresAt: tokenData.expires_in ? Date.now() + tokenData.expires_in * 1000 : null,
      endSessionEndpoint: saved.endpoints.end_session_endpoint || "",
    };

    sessionStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(session));
    return session;
  }

  function renderSignedIn(session) {
    const claims = session.claims || {};
    const displayName =
      claims.name ||
      claims.preferred_username ||
      claims.given_name ||
      claims.email ||
      claims.sub ||
      "Authenticated User";
    const email = claims.email || claims.upn || claims.preferred_username || "";

    userNameEl.textContent = displayName;
    userEmailEl.textContent = email;
    userInitialsEl.textContent = displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0] || "")
      .join("")
      .toUpperCase() || "U";

    if (session.scope) {
      scopeBadgeEl.textContent = `Scope: ${session.scope}`;
      scopeBadgeEl.classList.remove("hidden");
    } else {
      scopeBadgeEl.classList.add("hidden");
    }

    if (session.expiresAt) {
      expiryBadgeEl.textContent = `Expires: ${new Date(session.expiresAt).toLocaleTimeString()}`;
      expiryBadgeEl.classList.remove("hidden");
    } else {
      expiryBadgeEl.classList.add("hidden");
    }

    claimsViewEl.textContent = JSON.stringify(claims, null, 2);
    copyIdTokenBtn.classList.toggle("hidden", !session.idToken);
    copyAccessTokenBtn.classList.toggle("hidden", !session.accessToken);

    loginCard.classList.add("hidden");
    dashboardCard.classList.remove("hidden");
  }

  function renderSignedOut() {
    sessionStorage.removeItem(STORAGE_SESSION_KEY);
    dashboardCard.classList.add("hidden");
    loginCard.classList.remove("hidden");
    ssoLoginBtn.disabled = false;
  }

  async function copyText(btn, text, label) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = "Copied!";
      setTimeout(() => {
        btn.textContent = label;
      }, 1500);
    } catch (_) {
      setLoginMessage("Clipboard access blocked by browser.", "err");
    }
  }

  ssoLoginBtn.addEventListener("click", startSsoLogin);

  signoutBtn.addEventListener("click", () => {
    const raw = sessionStorage.getItem(STORAGE_SESSION_KEY);
    const session = raw ? JSON.parse(raw) : null;
    renderSignedOut();

    if (session && session.endSessionEndpoint) {
      const params = new URLSearchParams({ post_logout_redirect_uri: getRedirectUri() });
      if (session.idToken) params.set("id_token_hint", session.idToken);
      window.location.assign(`${session.endSessionEndpoint}?${params.toString()}`);
    }
  });

  copyIdTokenBtn.addEventListener("click", () => {
    const session = JSON.parse(sessionStorage.getItem(STORAGE_SESSION_KEY) || "{}");
    copyText(copyIdTokenBtn, session.idToken, "Copy ID Token");
  });

  copyAccessTokenBtn.addEventListener("click", () => {
    const session = JSON.parse(sessionStorage.getItem(STORAGE_SESSION_KEY) || "{}");
    copyText(copyAccessTokenBtn, session.accessToken, "Copy Access Token");
  });

  async function boot() {
    redirectUriDisplay.textContent = getRedirectUri();

    const url = new URL(window.location.href);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const error = url.searchParams.get("error");
    const errorDesc = url.searchParams.get("error_description");

    if (error) {
      window.history.replaceState({}, document.title, getRedirectUri());
      setLoginMessage(`SSO Error (${error}): ${errorDesc || "Authentication failed."}`, "err");
      renderSignedOut();
      return;
    }

    if (code && state) {
      ssoLoginBtn.disabled = true;
      setLoginMessage("Completing SSO login...", "");
      window.history.replaceState({}, document.title, getRedirectUri());
      try {
        const session = await exchangeCodeForTokens(code, state);
        renderSignedIn(session);
        setLoginMessage("", "");
      } catch (err) {
        renderSignedOut();
        setLoginMessage(err.message, "err");
      }
      return;
    }

    const existingRaw = sessionStorage.getItem(STORAGE_SESSION_KEY);
    if (existingRaw) {
      try {
        const existing = JSON.parse(existingRaw);
        if (!existing.expiresAt || Date.now() < existing.expiresAt) {
          renderSignedIn(existing);
          return;
        }
      } catch (_) {
        // Fall through to signed-out view
      }
    }
    renderSignedOut();
  }

  boot();
})();
