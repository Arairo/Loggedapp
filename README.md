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

## Checks

```
npm run check      # types, privacy tests, production build
npm run test:e2e   # clicks through the app in Chrome
```
