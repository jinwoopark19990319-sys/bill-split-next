# SplitSnap

A bill splitter built with Next.js. Scan a receipt photo and Claude AI fills in the items, tax and tip, or type them in yourself. You can split evenly or by item and see what each person owes without an account. Log in to save each split to your history. Login (email and password) and history are stored in Supabase.

## Setup

### 1. Create a Supabase project
Go to [supabase.com](https://supabase.com), sign in, and create a new project. The free tier is enough.

### 2. Create the database table
In your project, open **SQL Editor → New query**. Paste in everything from [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.

This creates the `splits` table and its row level security rules, so each user only ever sees their own splits.

### 3. Turn off email confirmation
Open **Authentication → Sign In / Providers**. Under **User Signups**, switch **Confirm email** off, then click **Save changes**.

With this off, new users are logged in as soon as they sign up, with no confirmation email.

### 4. Add your keys
Open **Project Settings → API Keys** and copy the **Publishable key** (or the legacy **anon** key). The Project URL is shown on the project home page. Then:

```powershell
Copy-Item .env.example .env.local
```

Open `.env.local` and paste both values in. To scan receipts, also add a Claude API key from [platform.claude.com](https://platform.claude.com) as `ANTHROPIC_API_KEY`. On Vercel, add the same three values under Environment Variables. Git ignores this file, so your keys won't end up on GitHub.

### 5. Run the app
```powershell
npm install
npm run dev
```

Then open http://localhost:3000. You can split a bill right away. To save it, click **Log in to save**, then **Create an account**. The split is saved as soon as you log in.

## Pages
| Path | What it does |
|---|---|
| `/login` | Log in, or create an account with email and password |
| `/` | Split a bill. Saving it to your history needs a login |
| `/api/scan` | Server endpoint that sends a receipt photo to Claude and returns the items |
| `/api/assign` | Server endpoint that turns a sentence such as "Mina and I shared the nachos" into item assignments |
| `/history` | Your saved splits, newest first (login needed). You can open each one for details or delete it |
