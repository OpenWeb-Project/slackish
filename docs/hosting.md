# Hosting Slackish

[← Overview](../README.md) · [Local setup](getting-started.md) · [Architecture](architecture.md)

## Choose the outcome you need

| Outcome | What you deploy | Where workspace data lives |
| --- | --- | --- |
| A personal instance or public product walkthrough | The current application build | Each visitor's browser |
| A shared team service | The application plus a new or re-enabled authenticated backend | Your database and object storage |

Hosting the current application makes the interface available at your URL. It does **not** give visitors a shared database, synchronize browser edits, or create accounts.

## Deploy the current application

The shared Vite configuration currently emits a Nitro **Cloudflare module** build. The generated `.output/nitro.json` records the preset, output paths, and preview/deploy commands. The Worker entry and its asset directory must be deployed together.

```sh
bun install --frozen-lockfile
bun run build
bun run preview
```

For Cloudflare, inspect the generated `.output/server/wrangler.json`, especially the Worker name and asset paths. Once your own Cloudflare account and target are configured, the generated deployment configuration can be used from the server output directory:

```sh
cd .output/server
npx wrangler deploy
```

This command publishes to the Cloudflare account you authenticate with and can involve hosting costs. The open-source application itself needs no backend credentials. Do not commit hosting tokens.

For a Node server instead, the Vite wrapper accepts a `nitro` option. Add `nitro: { preset: "node-server" }` alongside the existing `tanstackStart` option in `vite.config.ts`, keep the existing server entry, rebuild, and inspect `.output/nitro.json` to confirm the selected preset. For Node output, start `node .output/server/index.mjs`. The checked-in build is the Cloudflare target; validate your changed preset before deployment. Do not duplicate the plugins already installed by the wrapper.

These are server/Worker builds, not a static-only SPA export. Uploading only `.output/public` loses the application entry and can break deep links.

After publishing, open the home page and a nested route, reload the nested route, make a sample edit, and reload again. Check that the repository and OpenWeb links point where you intend. Repeat in a second browser to confirm the expected independent-workspace behavior.

## Implement a shared backend

This is an engineering implementation path, not a one-command feature switch:

1. Review `src/slackish/core/workspace.ts` and the data produced by `src/slackish/demo/seed-db.ts`. The current tables are `workspaces`, `profiles`, `workspace_members`, `workspace_roles`, `workspace_member_state`, `workspace_live`, `channels`, `messages`, `events`, `files`, and `meta`.
2. Implement the schema in your database, preserving the JSON `doc` shapes and query columns expected by the handlers. Message lookups depend on derived channel, thread, user, and timestamp columns; inspect `LocalDb.derive()` for the exact mapping.
3. Add authentication and resolve the caller's member ID on the server. Enforce workspace membership and channel visibility through server handlers and database policies. Profile fields must not grant organizer privileges.
4. Expose the `handle()`, `manage()`, and `tick()` behavior behind authenticated server functions with a server-only database client. Validate every operation, including invitation and role changes.
5. Replace `net.ts` with a remote transport and authorized realtime subscriptions. Preserve caller-specific errors, alias resolution, removals, and UI update behavior.
6. Move attachment bytes into object storage with scoped access, size/type checks, and retention rules. Do not depend on browser localStorage for a community's files.
7. Schedule bot work server-side and make repeated deliveries safe. Test missed schedules, retries, disabled bots, and removed members.
8. Add backups, account recovery, moderation/abuse handling, observability, and tests with multiple independent accounts before inviting a community.

## Operating your own service

Once you add shared storage, you are responsible for authentication, authorization, data retention, backups and restoration, deployment updates, monitoring, and account lifecycle. Keep database admin credentials and private model keys out of browser bundles; a `VITE_` variable is browser-visible. Test that an unauthorized user cannot access another workspace through direct requests.

Keep the no-account browser path usable for contributors unless your fork deliberately changes that product choice. Document your own environment variables, migrations, and deployment procedures alongside the code you add.

## OpenWeb connections

The standard app links to its GitHub repository and [OpenWeb](https://openweb.co.nz/). For a fork, update the source URL in the location described by the [architecture guide](architecture.md). The ecosystem workflow is currently manual; implementing real cross-app synchronization requires authenticated APIs, permission mapping, stable record identifiers, and retry/conflict behavior in addition to changing links.
