# Google Sign-In Configuration Fix

## Current Issue
Getting `DEVELOPER_ERROR` when attempting Google Sign-in.

## Current Configuration
- **Package Name**: `gseat.pro`
- **SHA-1 Fingerprint**: `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`
- **Web Client ID**: `794285235689-2a8upujnt9vqojgltkbig1ifemhji2oa.apps.googleusercontent.com`
- **Google Cloud Project**: `gseat-odv` (Project ID: `794285235689`)

## Steps to Fix in Google Cloud Console

### 1. Go to Google Cloud Console
Visit: https://console.cloud.google.com/

### 2. Select Your Project
- Click on the project dropdown (top bar)
- Select "gseat-odv" project

### 3. Navigate to APIs & Services > Credentials
URL: https://console.cloud.google.com/apis/credentials?project=gseat-odv

### 4. Find or Create Android OAuth Client

Look for an Android OAuth 2.0 Client ID for package `gseat.pro`.

**If it exists:**
- Click on the client ID to edit it
- Verify the following:
  - **Package name**: `gseat.pro`
  - **SHA-1 certificate fingerprint**: `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`

**If it doesn't exist:**
- Click "+ CREATE CREDENTIALS" → "OAuth client ID"
- Select "Android" as application type
- **Name**: GSeat Pro Android (or any name)
- **Package name**: `gseat.pro`
- **SHA-1 certificate fingerprint**: `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`
- Click "CREATE"

### 5. Configure Web Client Redirect URIs ⚠️ CRITICAL
The Web OAuth client needs BOTH Supabase callback URLs configured:

**Client ID**: `794285235689-2a8upujnt9vqojgltkbig1ifemhji2oa.apps.googleusercontent.com`

**Required Authorized redirect URIs:**
1. `https://gseat-odv.firebaseapp.com/__/auth/handler` (legacy Firebase)
2. `https://bmmfmmdpphbndezgugtx.supabase.co/auth/v1/callback` (Supabase direct)
3. **`https://api.opendoorvalet.com/auth/v1/callback`** ← **MUST ADD THIS!**

**Why This Matters:**
- App uses `SUPABASE_URL=https://api.opendoorvalet.com`
- Google OAuth redirects to `{SUPABASE_URL}/auth/v1/callback`
- If this redirect URI isn't authorized → DEVELOPER_ERROR

**How to Add:**
1. Click the Web client in Google Cloud Console
2. Under "Authorized redirect URIs", click "+ ADD URI"
3. Paste: `https://api.opendoorvalet.com/auth/v1/callback`
4. Click SAVE
5. Wait 5-10 minutes for propagation

### 6. Wait for Propagation
Google's servers need time to propagate the changes. This can take:
- **Minimum**: 5 minutes
- **Maximum**: 1 hour (in rare cases)

### 7. Test After Propagation
- Wait at least 5-10 minutes after making changes
- Close and reopen the GSeat Pro app
- Try Google Sign-in again

## Alternative: Workaround
While waiting for Google Cloud Console fixes to propagate, use one of these alternatives:

### Option 1: Test Mode (Bypass Auth)
- On the login screen, tap "Test Mode (bypass auth)"
- This logs you in as the test user without Google OAuth

### Option 2: Email Sign-In
- Use the "Sign in with Email" option instead
- This doesn't require Google OAuth configuration

## Verification Checklist
- [ ] Android OAuth client exists for `gseat.pro`
- [ ] SHA-1 fingerprint matches: `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`
- [ ] Web Client ID exists and is referenced in android/app/google-services.json
- [ ] Waited at least 10 minutes for propagation
- [ ] Closed and reopened the app before testing

## Common Issues

### "The SHA-1 doesn't match"
- The SHA-1 in Google Cloud Console must **exactly match** the one above
- Case doesn't matter (5E == 5e)
- Colons are required

### "Still getting DEVELOPER_ERROR"
1. Check if you're using the correct Google account (the one that owns the project)
2. Make sure the OAuth consent screen is configured
3. Try clearing the app data: Settings → Apps → GSeat Pro → Clear Data
4. Uninstall and reinstall the app

### "OAuth consent screen not configured"
- Go to: https://console.cloud.google.com/apis/credentials/consent
- Configure the OAuth consent screen for your project
- Add test users if in "Testing" mode

## Contact
If issues persist after following these steps, contact the development team with:
- Screenshot of the Google Cloud Console OAuth client configuration
- Full error message from the app logs
- Whether other sign-in methods (Test Mode, Email) work

---

**Last Updated**: October 30, 2025
**Current Status**: DEVELOPER_ERROR - Google Cloud Console configuration needed
