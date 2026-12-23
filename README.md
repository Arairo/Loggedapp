# Logged

Logged remembers your projects for you: what you planned, what you used, what went wrong and where you left off. When you need to show someone, share the project's page.

Built with Next.js, Tailwind and Supabase. What it does and doesn't do is in [SPEC.md](SPEC.md).

## Try it on your computer, no accounts needed

You need [Node 22 or newer](https://nodejs.org).

```
npm install
npm run dev:local
```

Open http://localhost:3000 and sign in with any email. The code is always `123456`. Your data stays in the `.local-data` folder.

## Put it online

Dashboard names change now and then, so look for the closest match.

### 1. Supabase (database and photos)

1. Make a new project at [supabase.com](https://supabase.com), region Singapore. Keep the database password somewhere safe.
2. Open **SQL Editor**. Paste in all of `supabase/migrations/0001_start.sql` and run it. Then do the same with `0002_new_design.sql`, `0003_sizes.sql` and `0004_teams.sql`. Run each file once, in that order.
3. Find your **Project URL** and **publishable key** in the project's API settings. You need both in the next part. Leave the secret key alone.

### 2. Vercel (the website)

1. At [vercel.com](https://vercel.com), sign in with GitHub and import this repository.
2. Before deploying, add two environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
3. Deploy, then copy the site's address.

### 3. Connect sign-in

1. In Supabase, under **Authentication > URL Configuration**, set the Site URL to your Vercel address and add `https://YOUR-ADDRESS/auth/confirm` as a redirect URL.
2. Sign in on your site with the email you use for Supabase, then open the link in the email **in the same browser**.
3. Then turn off new sign-ups in the Authentication settings, so nobody else can make an account yet.

Supabase's built-in email only writes to people in your Supabase team, about twice an hour, and new free projects can't change what it says. That is enough for testing on your own.

### 4. Before other students join

**Google sign-in** (free, and the easiest way in for students):

1. In [Google Cloud](https://console.cloud.google.com), make a project and open **Google Auth Platform**. Choose **External**. Under Data Access add only `openid`, `email` and `profile`.
2. Under **Clients**, make a **Web application** client. Its authorised redirect address is `https://YOUR-PROJECT.supabase.co/auth/v1/callback`, which Supabase shows on its Google page.
3. In Supabase, open **Authentication > Sign In / Providers > Google**, paste in the client ID and secret, and switch it on. The secret goes there and nowhere else.
4. The button appears on the sign-in page within a minute. Publish the Google app to production before you invite anyone.

**Privacy**

1. In Vercel, add `NEXT_PUBLIC_CONTACT_EMAIL` with an address people can write to, then redeploy. It shows on the privacy page.
2. In Vercel, open **Team Settings > Data Preferences** and switch off model training.
3. Read the privacy page in both languages and check it's true. If you add an email sender, name it there.

Then turn sign-ups back on in Supabase.

**Email sign-in for everyone** (optional once Google works):

1. Add your own email sender (custom SMTP) in Supabase, so it can write to anyone.
2. With that in place you can edit the emails. Add this line to both "Confirm sign up" and "Magic link", so people can type a code as well: `<p>Your Logged code: {{ .Token }}</p>`

### Good to know

- The free Supabase plan has no automatic backups. Download everything now and then, above all for team projects.
- Free Supabase projects pause after about a week without use. Shared pages stop working until you restore the project.
- If Supabase warns that a file has "destructive operations", that is expected for `0002`: it replaces two older pieces. On a new project there is nothing to lose.

## Checks

```
npm run check      # types, privacy tests, production build
npm run test:e2e   # clicks through the app in Chrome
```
