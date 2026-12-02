## Architecture

- Slackish UI lives in `src/slackish/` (ported from the original React SPA) and renders client-only from `src/routes/index.tsx`; it keeps its own CSS file and store instead of Tailwind/shadcn because it is a faithful port of an existing design.
- Product branding is shared through `src/slackish/Brand.tsx` and fixed brand tokens in `slackish.css`, separate from selectable workspace-theme tokens; the small S and favicon share an outline traced from the approved asset to prevent identity drift.
- The app is a sign-in-free open-source workspace: `net.ts` runs `core/workspace.ts` handlers in the browser against `demo/local-db.ts` (a Supabase-style query subset persisted to localStorage), so the app needs no backend, secrets or .env to run.
- Keep workspace rules in `core/workspace.ts` written against the Supabase-style client, so self-hosters can swap `LocalDb` for a real database without rewriting the rules.
- `LocalDb.derive()` mirrors the derived query columns (message channel/thread/user/ts, channel members); handlers that filter on a new derived column must add it there.
- UI reacts to `LocalDb` change events the way it would to realtime change feeds; handlers return only caller-specific events (errors, aliases, removals).
- Sample data comes from `seed.ts` via `demo/seed-db.ts`; the sample user owns the workspace so every organiser feature is explorable. Reset clears `slackish-demo*` and `korero-local*` keys.
- Records are JSON `doc` objects mirroring the original types; membership lives in `workspace_members` with privileges in separate `workspace_roles`, so organiser rights never come from profile documents.
- tsconfig relaxes noUncheckedIndexedAccess, noPropertyAccessFromIndexSignature and exactOptionalPropertyTypes because the ported source was written without them.
