# Stage 1: Supabase Authentication Test Guide

Stage 1 connects the existing sign-up, login, logout, and password-recovery controls to Supabase Auth. The existing screen layout is retained. This stage does not yet add database profiles, RLS policies, course data, or Storage uploads; those belong to later stages.

## Configure the local app

1. Copy `.env.example` to `.env.local` in this project folder.
2. In `.env.local`, set the values you copied from your own Supabase project:

   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
   ```

   Use the `anon` key instead only if your project provides the legacy client key, with variable name `VITE_SUPABASE_ANON_KEY`. Do not use a service-role or `sb_secret_` key. The app rejects those keys in its Supabase client setup.

3. Install dependencies and start the local app:

   ```bash
   npm ci
   npm run dev
   ```

4. Open the local Vite address shown in the terminal, normally `http://localhost:5173`. The Supabase Auth URL Configuration must allow this origin for confirmation and recovery links.

## Test signup and email confirmation

1. Open **Sign Up** and create an account with an email inbox you can access. Use a new email address not already registered in this Supabase project.
2. Submit the form. With email confirmation enabled, the app should tell you to check your inbox and return to Login rather than opening the dashboard as if a session already existed.
3. Open the confirmation email and follow its link. It should return to the local app.
4. Sign in with the new account. The dashboard should appear.
5. Confirm that the account is treated as a student. Instructor assignment is not available from profile setup or profile editing; the project owner will assign instructor roles through a secure administrative method in a later stage.

## Test login and sessions

1. Sign out, then sign in using the confirmed account. The app should enter the dashboard only after Supabase accepts the email and password.
2. With **Remember Me** checked, refresh the page. The existing session should restore and the app should reopen the dashboard.
3. Sign out. The app should return to Login. Refresh the page and confirm it remains signed out.
4. Sign in with **Remember Me** unchecked. The session should work in the current browser tab but should not persist as a remembered local session after the tab is closed.
5. Try an incorrect password and an unconfirmed account. The app should display an error and must not enter the dashboard.

## Test password recovery

1. From Login, open **Forgot Password?**, enter the confirmed account’s email, and request a recovery link.
2. Open the email and follow the link in the same browser where the local app is running.
3. The app should show a **Set a New Password** sheet. Enter and confirm a new password of at least 8 characters.
4. After saving, the app should return to the authenticated dashboard. Sign out and sign in again with the new password.

If Supabase’s default email delivery does not deliver test mail, review the project’s Auth email delivery configuration. Do not disable email confirmation as a workaround for production. Check the Supabase Auth logs for provider errors if a request fails.

## What is verified so far

- The browser client is configured with the supplied Project URL and publishable key in a local ignored `.env.local` file in the working copy.
- The Supabase Auth settings endpoint responded successfully with HTTP 200.
- All JavaScript files pass `node --check`.
- `npm run build` succeeds.
- The app’s local HTTP page and Vite module endpoint respond successfully.

Email delivery, account creation, sign-in, session restoration, sign-out, and password recovery still require the manual inbox tests above. Do not start later implementation stages until those flows are confirmed.
