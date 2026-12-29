# Working on Logged

Read SPEC.md first. The rules in "Rules that must not break" win over any request to move faster.

## Commands
- `npm run dev:local` runs the app with a pretend Supabase on this computer. Sign-in code is always 123456.
- `npm run check` runs types, database tests and a production build. Run it before saying something is done, and show the output.
- `npm run test:e2e` clicks through the real app (needs Chrome).
- Keep setup steps out of the README. Tell the owner in the chat instead.

## How it is built
- Next.js 16 App Router. Use `src/proxy.ts`, not middleware.ts. It must not run on `/p/...`.
- Supabase through `@supabase/ssr` with the publishable key. There is no secret key in this app. Do not add one.
- Database changes go in a NEW file in `supabase/migrations`. Never edit one that has been run on the live project.
- `dev/local-supabase.mjs` is a small stand-in for development and tests. It supports only the query shapes this app uses.

## Security
- Every table has row-level security and explicit column grants. Never fix "permission denied" by granting to `anon`.
- Your own photos go through `src/app/photo`, never a signed link, so phones can keep them. Videos are the one exception, because phones ask for them in pieces: that route checks who you are, then passes on a link that lasts an hour.
- A video is a `media` row with `seconds`: `abc.jpg` is its still picture, `abc.mp4` the video. Delete files with `photoFiles()`, which covers all of them. Videos are always made again on the device, never uploaded as they came, because phones hide the location inside.
- `anon` may call `get_shared_project` and nothing else.
- Which projects you may open is decided by `private.my_projects()`. Change it there, not in each policy. Being able to open a project is not enough for owner actions: those also check `private.is_owner`.
- Never loop over "every project I can read" to delete something. That includes teammates' projects. Filter by `owner_id`.
- A change that a rule blocks touches 0 rows and gives no error. Ask for the changed row back and say so when there is none.
- Every save goes through `useSave` or `tried` in `components/saved.tsx`, which catch a lost signal. Calling an action without them wipes the page, and the words with it, when the phone is offline. Say "Saved" only for a change that gave its row back.
- No `share_target` in the manifest. If a phone has cleared Logged's storage, Android sends the shared photos straight to the server, location included, which breaks rule 3.
- Nothing that can't be undone happens in one tap or a double tap. Small things use `ConfirmButton`. A whole project or account uses `TypeToDelete`. Never put the button that deletes where the button that opened the question was.
- A deleted project is a row with `deleted_at`. `private.my_projects()` and `private.is_owner()` leave it out, which hides it everywhere, so never filter for it in the app. Only the functions in `0006_recently_deleted.sql` touch it.
- A choice is an entry with `kind = 'choice'` plus `why` and `other`. `result` and `lesson` on a project are the two finishing questions. Until `0007_choices.sql` has been run these columns are missing, so check for `undefined` and use `canAddChoices()`.
- Any new table needs policies, grants and a case in `tests/access.test.ts` or `tests/teams.test.ts`.

## Style
- Plain words, sentence case. A button keeps the same name everywhere.
- Light and dark. Every colour is a token in `globals.css` holding both, so never write a fixed colour in a component. One accent (cutting-mat green).
- Two fonts: Archivo, set wide, for the logo, headings and project names (`.head`, h1 to h3). Atkinson Hyperlegible Next for everything else.
- A group's name (Building, Done) is never smaller than the project names in it.
- Dashed outline means planned, solid means built. Always put a word beside it.
- Rounded corners, from the tokens in `globals.css`: small 7px, photos and buttons 12px, outlined boxes 16px, sheets 20px.
- A thin outline goes around things that belong together: a project's block, a list (`.rows`). Headings, notes and the log sit straight on the page. Never an outline inside an outline. Only things that float, such as a `Sheet`, have a shadow.
- On a phone the big middle spot of the `Dock` is always Projects, the way home. The owner kept pressing Add to log there by accident, so never put an action in that spot. Things you tap are at least 48px tall.
- Photos and words that aren't saved yet are kept in `lib/unsaved.ts`. A day worked out from a file's name instead of the camera is a guess (`guess`): only Add past days uses it, and says so beside it.
- The opening (`Opening`, `lib/opening.ts`) plays once per launch, only on `/`, under a second, and lets taps through. Never make anyone wait for it.
- Forms open in a `Sheet`, never sit open on a page. Typed words end with Save, things that save as you tap end with Done, and both go back to the project, not home. Animations are 150 to 450 ms and explain a change. The one big movement is a project's photo growing from its block into its page (`photo-move`). A `loading.tsx` would break it, so links show `<Wait />` instead.
