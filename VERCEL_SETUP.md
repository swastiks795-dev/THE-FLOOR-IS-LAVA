# Vercel Configuration Guide — THE FLOOR IS LAVA

Follow these beginner-friendly steps on the **Vercel website** to connect your deployed game to Supabase for online **Play With Friends** multiplayer.

---

## Step 1: Open Your Vercel Project

1. Go to [https://vercel.com](https://vercel.com) and sign in.
2. On your **Dashboard**, find and click on your **THE FLOOR IS LAVA** project.

---

## Step 2: Navigate to Settings → Environment Variables

1. At the top navigation bar of your project page, click the **Settings** tab.
2. In the left sidebar under Settings, click **Environment Variables**.

---

## Step 3: Add `VITE_SUPABASE_URL`

1. Click **Add New** (or use the empty Key / Value form).
2. In the **Key** box, type:
   ```text
   VITE_SUPABASE_URL
   ```
3. In the **Value** box, paste your Supabase **Project URL** (from Supabase → Project Settings → Data API / API, e.g. `https://abcdefghijklmno.supabase.co`).
4. Under **Environments**, check **all three** checkboxes:
   - [x] **Production**
   - [x] **Preview**
   - [x] **Development**
5. Click **Save**.

---

## Step 4: Add `VITE_SUPABASE_ANON_KEY`

1. Click **Add New** again.
2. In the **Key** box, type:
   ```text
   VITE_SUPABASE_ANON_KEY
   ```
3. In the **Value** box, paste your Supabase **Publishable API Key** (or `anon` `public` key — **never** the secret `service_role` key).
4. Under **Environments**, check **all three** checkboxes:
   - [x] **Production**
   - [x] **Preview**
   - [x] **Development**
5. Click **Save**.

---

## Step 5: Redeploy Manually (Required)

Vite embeds `VITE_*` environment variables when building your app, so existing deployments won't see the new variables until you redeploy:

1. Click the **Deployments** tab at the top of your Vercel project.
2. Find the most recent deployment at the top of the list and click the **three dots (`...`)** button on the right side of that row.
3. Click **Redeploy**.
4. In the confirmation popup, click **Redeploy** again (leave "Use existing Build Cache" unchecked if you want a clean build, or keep default — either works once env vars are saved).
5. Wait until the deployment status turns **Ready** (green dot), then click **Visit** to open your live site.

---

## Step 6: Verify Online Multiplayer on Your Live Site

1. Open your deployed Vercel URL in **Browser 1** (e.g. Chrome) and enter a player name (e.g. `Swastik`).
2. Click **PLAY** → **PLAY WITH FRIENDS** → **CREATE ROOM** → **OPEN ROOM & WAIT** and copy the 6-character room code.
3. Open the same Vercel URL in **Browser 2** (or an Incognito window / another phone) and enter a second player name (e.g. `Rahul`).
4. Click **PLAY** → **PLAY WITH FRIENDS** → **JOIN ROOM**, enter the 6-character code, and click **JOIN ROOM**.
5. Both screens should enter the `3... 2... 1... GO!` countdown together and show side-by-side real-time 3D gameplay!
