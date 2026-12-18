(function () {
  const STORAGE_CLIENT_ID_KEY = "poc_google_client_id";
  const STORAGE_TOKEN_KEY = "poc_google_id_token";

  const originEl = document.getElementById("current-origin");
  const originHintEl = document.getElementById("origin-hint");
  const authPillEl = document.getElementById("auth-status-pill");

  const clientIdInput = document.getElementById("client-id-input");
  const saveClientIdBtn = document.getElementById("save-client-id-btn");
  const clearClientIdBtn = document.getElementById("clear-client-id-btn");
  const configMessageEl = document.getElementById("config-message");

  const signinPlaceholder = document.getElementById("signin-placeholder");
  const googleBtnWrapper = document.getElementById("google-btn-wrapper");
  const googleBtnContainer = document.getElementById("google-signin-button");

  const loginCard = document.getElementById("login-card");
  const dashboardCard = document.getElementById("dashboard-card");
  const signoutBtn = document.getElementById("signout-btn");
  const copyTokenBtn = document.getElementById("copy-token-btn");

  const userAvatarEl = document.getElementById("user-avatar");
  const userNameEl = document.getElementById("user-name");
  const userEmailEl = document.getElementById("user-email");
  const emailVerifiedBadge = document.getElementById("email-verified-badge");
  const domainBadge = document.getElementById("domain-badge");
  const jwtPayloadView = document.getElementById("jwt-payload-view");

  const chkOrigin = document.getElementById("chk-origin");
  const chkGis = document.getElementById("chk-gis");
  const chkClient = document.getElementById("chk-client");
  const chkAuth = document.getElementById("chk-auth");

  let activeToken = null;
  let gisInitializedForClientId = null;

  function isHttpOrigin() {
    return window.location.protocol === "http:" || window.location.protocol === "https:";
  }

  function getActiveClientId() {
    const saved = (localStorage.getItem(STORAGE_CLIENT_ID_KEY) || "").trim();
    if (saved) return saved;
    return ((window.POC_CONFIG && window.POC_CONFIG.googleClientId) || "").trim();
  }

  function setConfigMessage(text, kind) {
    configMessageEl.textContent = text;
    configMessageEl.className = "status-text" + (kind ? " " + kind : "");
  }

  function decodeJwtPayload(jwt) {
    const parts = jwt.split(".");
    if (parts.length !== 3) {
      throw new Error("Invalid JWT format");
    }
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const jsonPayload = decodeURIComponent(
      atob(padded)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    return JSON.parse(jsonPayload);
  }

  function isTokenExpired(payload) {
    if (!payload || typeof payload.exp !== "number") return false;
    return Date.now() >= payload.exp * 1000;
  }

  function updateChecklist({ gisLoaded, hasClientId, authenticated }) {
    chkOrigin.classList.toggle("done", isHttpOrigin());
    chkGis.classList.toggle("done", Boolean(gisLoaded));
    chkClient.classList.toggle("done", Boolean(hasClientId));
    chkAuth.classList.toggle("done", Boolean(authenticated));
  }

  function renderSignedOut() {
    activeToken = null;
    sessionStorage.removeItem(STORAGE_TOKEN_KEY);

    authPillEl.textContent = "Signed Out";
    authPillEl.className = "pill pill-neutral";

    loginCard.classList.remove("hidden");
    dashboardCard.classList.add("hidden");

    updateChecklist({
      gisLoaded: Boolean(window.google && window.google.accounts && window.google.accounts.id),
      hasClientId: Boolean(getActiveClientId()),
      authenticated: false,
    });
  }

  function renderSignedIn(jwt, payload) {
    const allowedDomain = ((window.POC_CONFIG && window.POC_CONFIG.allowedDomain) || "").trim().toLowerCase();
    if (allowedDomain && (payload.hd || "").toLowerCase() !== allowedDomain) {
      setConfigMessage(
        `Access denied for domain "${payload.hd || "personal"}". Expected "${allowedDomain}".`,
        "err"
      );
      renderSignedOut();
      return;
    }

    activeToken = jwt;
    sessionStorage.setItem(STORAGE_TOKEN_KEY, jwt);

    authPillEl.textContent = "Signed In";
    authPillEl.className = "pill pill-success";

    userAvatarEl.src = payload.picture || "";
    userNameEl.textContent = payload.name || payload.email || "Authenticated User";
    userEmailEl.textContent = payload.email || "(no email claim)";

    if (payload.email_verified) {
      emailVerifiedBadge.textContent = "Verified Email";
      emailVerifiedBadge.className = "pill pill-success";
    } else {
      emailVerifiedBadge.textContent = "Unverified Email";
      emailVerifiedBadge.className = "pill pill-warn";
    }

    if (payload.hd) {
      domainBadge.textContent = `Workspace: ${payload.hd}`;
      domainBadge.classList.remove("hidden");
    } else {
      domainBadge.classList.add("hidden");
    }

    jwtPayloadView.textContent = JSON.stringify(payload, null, 2);

    loginCard.classList.add("hidden");
    dashboardCard.classList.remove("hidden");

    updateChecklist({
      gisLoaded: Boolean(window.google && window.google.accounts && window.google.accounts.id),
      hasClientId: Boolean(getActiveClientId()),
      authenticated: true,
    });
  }

  function handleCredentialResponse(response) {
    if (!response || !response.credential) {
      setConfigMessage("Google did not return an ID token credential.", "err");
      return;
    }
    try {
      const payload = decodeJwtPayload(response.credential);
      renderSignedIn(response.credential, payload);
      setConfigMessage("Authenticated via Google SSO.", "ok");
    } catch (err) {
      setConfigMessage("Failed to decode Google ID token: " + err.message, "err");
    }
  }

  function initGoogleSignIn() {
    const clientId = getActiveClientId();
    const gisReady = Boolean(window.google && window.google.accounts && window.google.accounts.id);

    updateChecklist({
      gisLoaded: gisReady,
      hasClientId: Boolean(clientId),
      authenticated: Boolean(activeToken),
    });

    if (!clientId) {
      signinPlaceholder.classList.remove("hidden");
      googleBtnWrapper.classList.add("hidden");
      googleBtnContainer.innerHTML = "";
      gisInitializedForClientId = null;
      return;
    }

    if (!gisReady) {
      signinPlaceholder.innerHTML =
        '<p class="muted">Waiting for Google Identity Services (<code>accounts.google.com/gsi/client</code>) to load...</p>';
      signinPlaceholder.classList.remove("hidden");
      googleBtnWrapper.classList.add("hidden");
      return;
    }

    signinPlaceholder.classList.add("hidden");
    googleBtnWrapper.classList.remove("hidden");

    if (gisInitializedForClientId !== clientId) {
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: handleCredentialResponse,
        auto_select: false,
        cancel_on_tap_outside: true,
      });
      gisInitializedForClientId = clientId;
    }

    googleBtnContainer.innerHTML = "";
    window.google.accounts.id.renderButton(googleBtnContainer, {
      theme: "outline",
      size: "large",
      type: "standard",
      text: "signin_with",
      shape: "rectangular",
      logo_alignment: "left",
    });
  }

  function restoreSessionIfValid() {
    const savedJwt = sessionStorage.getItem(STORAGE_TOKEN_KEY);
    if (!savedJwt) {
      renderSignedOut();
      return;
    }
    try {
      const payload = decodeJwtPayload(savedJwt);
      if (isTokenExpired(payload)) {
        renderSignedOut();
        return;
      }
      renderSignedIn(savedJwt, payload);
    } catch (_) {
      renderSignedOut();
    }
  }

  saveClientIdBtn.addEventListener("click", () => {
    const val = clientIdInput.value.trim();
    if (!val) {
      setConfigMessage("Please paste a Google OAuth Client ID first.", "err");
      return;
    }
    if (!val.endsWith(".apps.googleusercontent.com")) {
      setConfigMessage(
        "Applied Client ID (note: Google Web Client IDs usually end with .apps.googleusercontent.com).",
        "ok"
      );
    } else {
      setConfigMessage("Google Client ID applied. Ready to sign in below.", "ok");
    }
    localStorage.setItem(STORAGE_CLIENT_ID_KEY, val);
    gisInitializedForClientId = null;
    initGoogleSignIn();
  });

  clearClientIdBtn.addEventListener("click", () => {
    localStorage.removeItem(STORAGE_CLIENT_ID_KEY);
    clientIdInput.value = (window.POC_CONFIG && window.POC_CONFIG.googleClientId) || "";
    gisInitializedForClientId = null;
    setConfigMessage("Cleared browser-saved Client ID.", "");
    renderSignedOut();
    initGoogleSignIn();
  });

  signoutBtn.addEventListener("click", () => {
    if (window.google && window.google.accounts && window.google.accounts.id) {
      window.google.accounts.id.disableAutoSelect();
    }
    renderSignedOut();
    initGoogleSignIn();
    setConfigMessage("Signed out.", "");
  });

  copyTokenBtn.addEventListener("click", async () => {
    if (!activeToken) return;
    try {
      await navigator.clipboard.writeText(activeToken);
      copyTokenBtn.textContent = "Copied!";
      setTimeout(() => {
        copyTokenBtn.textContent = "Copy Raw JWT";
      }, 1500);
    } catch (_) {
      setConfigMessage("Clipboard write blocked by browser.", "err");
    }
  });

  // Boot
  const currentOrigin = isHttpOrigin() ? window.location.origin : "file:// (serve via HTTP/HTTPS for Google SSO)";
  originEl.textContent = currentOrigin;
  if (isHttpOrigin()) {
    originHintEl.textContent = window.location.origin;
  }

  clientIdInput.value = getActiveClientId();
  restoreSessionIfValid();

  // Wait for async GIS script load if not ready immediately
  window.addEventListener("load", () => {
    initGoogleSignIn();
  });

  let attempts = 0;
  const gisPoll = setInterval(() => {
    attempts += 1;
    if (window.google && window.google.accounts && window.google.accounts.id) {
      initGoogleSignIn();
      clearInterval(gisPoll);
    } else if (attempts >= 30) {
      clearInterval(gisPoll);
    }
  }, 200);
})();
