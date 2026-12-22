# Working on Logged

Read SPEC.md first. The rules in "Rules that must not break" win over any request to move faster.

## Commands
- `npm run dev:local` runs the app with a pretend Supabase on this computer. Sign-in code is always 123456.
- `npm run check` runs types, database tests and a production build. Run it before saying something is done, and show the output.
- `npm run test:e2e` clicks through the real app (needs Chrome).

## How it is built
- Next.js 16 App Router. Use `src/proxy.ts`, not middleware.ts. It must not run on `/p/...`.
- Supabase through `@supabase/ssr` with the publishable key. There is no secret key in this app. Do not add one.
- Database changes go in a NEW file in `supabase/migrations`. Never edit one that has been run on the live project.
- `dev/local-supabase.mjs` is a small stand-in for development and tests. It supports only the query shapes this app uses.

## Security
- Every table has row-level security and explicit column grants. Never fix "permission denied" by granting to `anon`.
- Your own photos go through `src/app/photo`, never a signed link, so phones can keep them.
- `anon` may call `get_shared_project` and nothing else.
- Access is decided by `can_access_project`. Change it there, not in each policy.
- Any new table needs policies, grants and a case in `tests/access.test.ts`.

## Style
- Plain words, sentence case. A button keeps the same name everywhere.
- White page, one accent (cutting-mat green), one font (Atkinson Hyperlegible Next). Dashed outline means planned, solid means built. Always put a word beside it.
- No cards or shadows. Photos and text sit straight on the page. Two corner sizes: 3px for photos, 10px for buttons.
- One main button per screen, at the bottom on a phone. Things you tap are at least 48px tall.
- Forms open in a `Sheet`, never sit open on a page. Animations are 150 to 450 ms and explain a change.
