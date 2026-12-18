# GitHub Pages + Google SSO POC

A minimal, zero-backend static site hosted on **GitHub Pages** that demonstrates **Google Sign-In (OIDC ID Token)** using **Google Identity Services (GIS)**.

## What This POC Covers
1. **Sample Static Page (`index.html`, `styles.css`, `app.js`, `config.js`)** — Clean dark UI with signed-out and signed-in views, live checklist, and JWT claims viewer.
2. **Google SSO Integration** — Uses `https://accounts.google.com/gsi/client` (`google.accounts.id`), requiring **only** a public OAuth 2.0 Web Client ID (no `client_secret` exposed in static code).
3. **GitHub Pages Publishing (`.github/workflows/deploy-pages.yml`)** — Automated deployment on push to `main`.
4. **Live Access** — Accessible at `https://bobby5300.github.io/GitPagesTesting/`.

---

## Step 1: Create a Google OAuth Client ID (Free, ~2 minutes)
1. Open [Google Cloud Console](https://console.cloud.google.com/) and create or select a project.
2. Go to **APIs & Services → OAuth consent screen** (or **Google Auth Platform → Branding / Audience**):
   - Choose **External** (or **Internal** if using Google Workspace for org-only testing).
   - Fill in App name (e.g., `GitPages SSO POC`), User support email, and Developer contact email.
   - If External and in **Testing** mode, add your Google account email under **Test users**.
3. Go to **APIs & Services → Credentials** (or **Clients**) → **Create Credentials → OAuth client ID**:
   - Application type: **Web application**
   - Name: `GitHub Pages SSO POC`
   - **Authorized JavaScript origins**:
     - `https://bobby5300.github.io`
     - `http://localhost:8080` *(optional, for local testing)*
   - Click **Create** and copy the **Client ID** (`*.apps.googleusercontent.com`).

> **Note:** Do **not** put a Client Secret anywhere in this repo. Google Identity Services in the browser uses only the Client ID + Authorized JavaScript origins.

---

## Step 2: Enable GitHub Pages on the Repository
1. Go to `https://github.com/bobby5300/GitPagesTesting/settings/pages`.
2. Under **Build and deployment → Source**, select **GitHub Actions** (recommended, uses `.github/workflows/deploy-pages.yml`) — or **Deploy from a branch** (`main` / `/(root)`).
3. Once the workflow finishes under the **Actions** tab, open:
   `https://bobby5300.github.io/GitPagesTesting/`

---

## Step 3: Test Google SSO on Your GitHub Page
- **Quick test without committing:** Paste your Client ID into the **1. Google OAuth Client ID** box on the live page and click **Apply Client ID**, then click **Sign in with Google**.
- **Permanent config:** Put your Client ID into `config.js` (`googleClientId: "YOUR_ID.apps.googleusercontent.com"`) and push to `main`.

---

## Local Testing
Google Sign-In requires an HTTP/HTTPS origin (it will not work over `file://`). Run a local server from this directory:

```powershell
python -m http.server 8080
```

Then open `http://localhost:8080` in your browser.
