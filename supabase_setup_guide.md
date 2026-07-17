# Supabase Cloud Database - Full Setup Guide

Follow these step-by-step instructions to set up your free Supabase cloud database, configure security, and connect your dashboard.

---

## Step 1: Create a Free Supabase Project
1. Go to [supabase.com](https://supabase.com) and click **Sign Up** (or log in with your GitHub account).
2. Once inside your dashboard, click the green **New Project** button.
3. Select an organization (or create a new free one).
4. Fill in the project details:
   - **Name**: e.g., `work-tracker`
   - **Database Password**: Choose a strong password and save it somewhere secure.
   - **Region**: Select the server closest to you.
   - **Pricing Plan**: Choose **Free**.
5. Click **Create new project**. 
> [!NOTE]
> It will take 1-2 minutes for Supabase to spin up your cloud database.

---

## Step 2: Create the Database Table
1. Once your project is active, look at the sidebar menu on the left and click on the **SQL Editor** icon (represented by `>_`).
2. Click **New query** (or **New blank query**).
3. Open your local [schema.sql](file:///c:/Users/aniketk/Desktop/emial%20temp%20ask/schema.sql) file. Copy the entire contents of that file.
4. Paste the SQL script into the query editor window.
5. Click the green **Run** button (top right of the editor).
   - You should see a success message: `Success. No rows returned`.
   - Your `tasks` table is now created, and the Row-Level Security (RLS) policies are active!

---

## Step 3: Disable Email Verification (Recommended for Simple Login)
By default, Supabase requires you to click a verification link sent to your email address before you can log in. To disable this and register/login instantly:
1. In the Supabase sidebar menu, click on **Authentication** (the key icon).
2. Go to **Configuration** > **Providers** (or **Email** provider settings depending on the UI version).
3. Expand the **Email** provider options.
4. Turn **OFF** the toggle for **Confirm email** (sometimes labeled *Enable email confirmations*).
5. Click **Save** at the bottom.
> [!TIP]
> This allows you to immediately register a new user in your login form and sign in right away without having to check an inbox.

---

## Step 4: Retrieve API Credentials
1. In the Supabase sidebar menu, click on **Project Settings** (the gear icon at the bottom).
2. Click on **API** in the settings menu.
3. Copy the following two keys:
   - **Project URL**: Under *Project API keys* (looks like `https://xxxxxx.supabase.co`).
   - **API Key (anon/public)**: Under *Project API keys* (a long string of characters).

---

## Step 5: Connect Dashboard App
1. Open your local [app.js](file:///c:/Users/aniketk/Desktop/emial%20temp%20ask/app.js) file.
2. Go to the top of the file (lines 8-9) and replace the placeholder text with your copied keys:
   ```javascript
   const SUPABASE_URL = 'PASTE_YOUR_SUPABASE_PROJECT_URL_HERE';
   const SUPABASE_ANON_KEY = 'PASTE_YOUR_SUPABASE_ANON_KEY_HERE';
   ```
3. Save the file.
4. Hard-reload your browser at `http://localhost:8000/`. The dashboard will automatically detect the credentials, switch to **Cloud Mode**, and load the **Secure Login Screen**!

---

## Step 6: Deploying to Vercel
1. Go to [vercel.com](https://vercel.com) and create a free account.
2. Deploy via **Vercel CLI** or **GitHub** (Recommended):
   - Upload your folder (`emial temp ask`) to a new **GitHub repository** (private is best for security).
   - On Vercel, click **Add New** > **Project**.
   - Import your GitHub repository.
   - Click **Deploy**.
3. Once deployed, you can access your secure dashboard from your phone, laptop, or any other browser, and your tasks will sync in real time!
