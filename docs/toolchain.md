# Toolchain gotchas

Environment and dependency traps that cost real time here. Each one reads like a bug in your code
and isn't.

## Docker must be _running_, not just installed

`supabase db pull`, `db diff` and `db dump` each provision a local shadow Postgres. Docker Desktop
was installed on 2026-08-08, so all three work — **but only while the engine is up.** With it down
they fail at `Creating shadow database…`, which reads like a broken command and isn't; start Docker
Desktop and re-run. Closing the window doesn't stop it (it lives in the tray); _Quit_ does.

The first run pulls ~4.8 GB of Supabase images. Afterwards they're cached and a diff takes seconds.

**Every Supabase command must be told `--remote`.** Since CLI v3 (adopted 2026-12-15) `db diff`,
`db pull`, `db push` and `gen types` all default to a local stack, and die with
`ECONNREFUSED 127.0.0.1:54322` hunting for a `supabase start` this project never runs. Every
`npm run db:*` script carries the flag; a bare `npx supabase db …` does not.

Two v2 habits that now mislead:

- **v2 pointed `db push` and `db pull` at the linked project by default.** v3 does not — a bare
  `npx supabase db push` no longer reaches production. `npm run db:push -- --dry-run` lists what
  would be applied without applying it.
- **`--linked` is the v2 spelling of `--remote`.** It still works, prints a deprecation warning, and
  is removed in v4 — so old commands in the plan folders still run, for now.

The CLI also warns that `auth.email.enable_signup` / `auth.sms.enable_signup` in
`supabase/config.toml` are deprecated. Those keys only configure a local stack, so the warning is
harmless today — but rename them deliberately, not mechanically: public signups must stay disabled
(see [permission-model.md](permission-model.md)), and the new key is not obviously a like-for-like.

What still works with the engine down, and why:

- `npm run db:push` — connects to Postgres directly. It prints a non-fatal Docker warning about
  caching a catalog _after_ it has already applied the migration, so the warning is not a failure.
- `npm run db:types` (`gen types --remote`) — goes through the Supabase API.
- `npx supabase db query --remote --read-only "<sql>"` — goes through the Management API, the same
  path the dashboard's SQL editor uses.

See [database-workflow.md](database-workflow.md) for what to do with those.

## ESLint 10 works only because `eslint-config-next` shims it

ESLint 10 removed the old rule-context methods (`context.getFilename()`, `getSourceCode()`, …).
`eslint-plugin-react` 7.37.5 still calls them — its React-version detection runs through
`contextOrFilename.getFilename()` — and declares `eslint: ^3 … ^9.7`. Until 2026-12-15 this repo
was pinned to ESLint 9 because of exactly that crash.

What changed is not the plugin: **`eslint-config-next` ≥ 16.5 wraps `react` and `import` in its own
`fixupPluginRules` shim** (`node_modules/eslint-config-next/dist/rule-context.js`), which puts the
removed methods back. `jsx-a11y` is left unwrapped and makes none of those calls. Verified on the
bump with probe files that force the version-dependent rules (`react/no-deprecated`,
`react/no-string-refs`) to run: they report correctly instead of crashing.

So:

- **`npm ls eslint` shows `invalid` peer ranges** for the three plugins. That is expected and
  harmless — `npm ci` from the lockfile installs cleanly.
- **If lint ever crashes with `getFilename is not a function`**, either `eslint-config-next` was
  downgraded below 16.5, or a rule was enabled that the shim does not cover. Pin `eslint` back to
  `^9.39` rather than debugging your code.
- **Two React rules still call removed APIs directly** — `react/forward-ref-uses-ref` and
  `react/jsx-filename-extension`. Neither is enabled; enable them only after checking they run.

## TypeScript is pinned to `~6.0` — the ceiling is lint, not the compiler

`typescript-eslint` and `eslint-config-next` both declare `typescript: >=4.8.4 <6.1.0`. That is why
the range is `~6.0.3` and not `^6`: a caret would let a routine `npm update` drift onto 6.1 and
break lint. Widen it only when those two peer ranges move.

TypeScript 7 (the native Go port) was tried on 2026-12-15 and reverted. `tsc --noEmit` and
`next build` both pass under it, but **lint crashes at load**: `typescript-eslint` needs the
JavaScript compiler API, which the `typescript@7` package no longer ships.

## Never run `npm audit fix --force`

`npm audit` has at times reported advisories in `sharp`, `postcss` and `brace-expansion`. All were
transitive through `next` and `eslint` themselves — **there is nothing to fix here directly**; they
clear when upstream ships a patch and you `npm update`. `sharp` has since become a direct dependency
too (the link-preview picture), at the same version `next` asks for; keep the two in step. (As of 2026-12-23, `next` 16.5.2, the audit
is clean.)

`--force` "fixes" them by installing `next@9.3.3`.

## A sick Turbopack dev cache can silently drop Tailwind utilities

**Symptom:** a component renders with correct-looking `class` attributes and no styling, because the
rule behind the class was never generated.

Restarting `next dev` does not fix it; `rm -rf .next` does. `npm run build` is unaffected, **which is
how you tell a cache problem from a real one** — if the production CSS has the rule and dev does not,
stop debugging your code.

Hit once, while adding `DifficultyBadge.tsx`, on the same `.next` that had already produced the
dead-worker 500s below. Both symptoms cleared together, so treat a `.next` that has misbehaved once
as suspect for everything afterwards.

**But don't build a habit of clearing `.next`.** A healthy cache picks up new files and new classes
hot, with no restart — that was re-tested afterwards and works.

## Turbopack's dead-worker 500

When the dev server's render workers die, **every** route 500s and the only log line is:

```
Error: Jest worker encountered N child process exceptions, exceeding retry limit
```

which swallows whatever actually threw. It reads as "this page is broken" when it means "this server
is broken" — a whole session was spent believing two working pages were broken.

**Restart `next dev` before believing a 500**, and `rm -rf .next` if it persists.

## Formatting

- The whole tree was formatted with prettier in one pass, so `npm run format:check` is clean. Keep it
  that way — run `npm run format` before committing rather than letting drift accumulate into another
  repo-wide reformat.
- `package-lock.json` is in `.prettierignore` on purpose: npm rewrites it with its own formatting on
  every install, so prettier and npm would fight over it forever.
- `proseWrap` is `"preserve"`, so prettier will not reflow prose in these docs — wrap by hand.
