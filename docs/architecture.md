# Inside Slackish

[← Overview](../README.md) · [User guide](user-guide.md) · [Hosting](hosting.md)

## How an action becomes saved data

```mermaid
flowchart LR
    UI[Channels and community UI] --> Store[Client store]
    Store --> Transport[net.ts]
    Transport --> Rules[Workspace handlers]
    Rules --> DB[LocalDb]
    DB --> Storage[Browser localStorage]
    DB --> Events[Change events]
    Events --> Store
```

The default application uses browser persistence. The diagram shows the active path; a hosting provider serving the app is not a workspace database.

## Code map

```text
src/routes/index.tsx          Client-only application entry
src/slackish/App.tsx          Startup and public repository/OpenWeb links
src/slackish/Shell.tsx        Navigation, sidebar, huddle check-in UI
src/slackish/Channel.tsx      Conversation views
src/slackish/Composer.tsx     Message composition
src/slackish/Views.tsx        Activity, directory, events and other views
src/slackish/store.ts         Client state and operation dispatch
src/slackish/net.ts           Browser transport
src/slackish/core/workspace.ts Workspace operations and permissions
src/slackish/demo/local-db.ts  Local database-compatible query adapter
src/slackish/demo/seed-db.ts   Initial records built from seed.ts
src/slackish/Brand.tsx        Shared brand components
src/slackish/slackish.css     App styles and theme tokens
```

React 19 renders the interface. TanStack Start/Router supplies the application entry and routing, Vite builds it, and Nitro produces the deployment runtime. Read the actual package scripts and `vite.config.ts` before changing build assumptions.

## Invariants worth preserving

- Keep workspace rules in `core/workspace.ts`, rather than duplicating permission decisions across components.
- `LocalDb.derive()` supplies queryable fields from JSON records. A handler filtering a new derived field needs the corresponding adapter change.
- Membership and roles are distinct records. Do not infer organizer authority from a profile document.
- Change events update the UI; operation results also carry caller-specific information. Preserve both when replacing the transport.
- The UI uses its own CSS and state architecture. Keep shared brand tokens separate from selectable workspace themes.
- Existing storage identifiers and source folder names are retained for compatibility. A public terminology change is not a storage migration.

## Customize your fork

| Change | Start here |
| --- | --- |
| Update repository and OpenWeb links | `src/slackish/App.tsx` |
| Change sample people/channels | `src/slackish/seed.ts` and `demo/seed-db.ts` |
| Adjust brand or themes | `Brand.tsx` and `slackish.css` |
| Add a message operation | `store.ts`, `net.ts`, and `core/workspace.ts` |
| Add a bot command | `commands.ts` and `core/workspace.ts` |
| Build shared persistence | `net.ts` plus authenticated server handlers |

Change a small area at a time. If you change persisted data shapes, plan a migration and exercise both a fresh browser and an existing workspace. Updating sample source records alone does not overwrite data already saved in a visitor's browser.

## Contributor workflow

1. Read this guide and any repository `AGENTS.md` instructions.
2. Run the app with the included sample workspace.
3. Find the state/action boundary for the behavior you want to change.
4. Make the change without bypassing that boundary.
5. Add meaningful behavioral tests for new logic; run `bun run test` and `bun run build`.
6. Inspect the affected screen and capture an updated screenshot when the visual guide changes.
7. Open a focused pull request with the problem, resulting behavior, and validation.

See [CONTRIBUTING.md](../CONTRIBUTING.md) for contribution expectations and [screenshots/README.md](screenshots/README.md) for image provenance and refresh guidance.
