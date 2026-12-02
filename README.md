# Slackish

**Your team. Your space. Team chat, on your terms.** Slackish by OpenWeb is an open-source team chat app. This repository runs as a self-contained demo: open it and you are signed in as a demo user inside a fully seeded workspace, with no accounts, servers or API keys required.

## Features

- Channels (public, private, announcement-only), sections, starring, muting and channel browser
- Direct and group messages, threads, reactions, pins, saved items, drafts and mentions
- Polls, Hui (events) with RSVPs, thread-based event planning and a shared calendar
- Helper bots: Kaiāwhina (help and `/` commands), Kupu o te rā, Hui reminders and Kawhe roulette
- Huddles, file attachments, search, activity feed and member directory
- Multiple workspaces with invite links and per-workspace bot settings
- Themes, light/dark mode, density and keyboard shortcuts

## Quick start

```bash
git clone https://github.com/OpenWeb-Project/slackish.git slackish
cd slackish
npm install   # or: bun install
npm run dev   # or: bun dev
```

Open http://localhost:8080. No `.env` file is needed. Everything you do is stored in your browser's localStorage; use **Reset to default demo data** in the top bar to start over.

## Architecture

```text
src/
  routes/index.tsx            Renders the app client-side
  slackish/                   The chat app (own CSS and store, no UI framework)
    App.tsx, Shell.tsx, ...   Screens, panels, modals and composer
    store.ts                  Client state; sends operations through a bound transport
    net.ts                    Demo transport: runs operations in the browser
    core/workspace.ts  Workspace rules: permissions, bots, threads, schedules
    demo/local-db.ts          In-browser database (Supabase-style query subset, localStorage)
    demo/seed-db.ts           Builds the demo workspace from seed.ts
    seed.ts                   Sample people, channels, messages and events
```

Every action (post, react, create channel, RSVP, ...) becomes an operation handled by `core/workspace.ts`. In the demo, `net.ts` runs that handler in the browser against `LocalDb`, and the local change feed updates the UI the same way a realtime database would.

## Self-hosting with a real backend

The handler code is written against a Supabase-compatible client, so moving to a real database is mostly a transport change:

1. Create Postgres tables matching those in `demo/seed-db.ts` (`workspaces`, `profiles`, `workspace_members`, `workspace_roles`, `workspace_member_state`, `workspace_live`, `channels`, `messages`, `events`, `files`, `meta`), each record keeping its JSON `doc` column. Derive `channel_id`, `thread_id`, `user_id` and `ts` for messages (see `derive()` in `local-db.ts`).
2. Add row-level security so members only read their workspace and the channels they can see; keep writes server-side.
3. Expose `handle()`, `manage()` and `tick()` from server functions that resolve the signed-in user's member id, passing an admin database client instead of `LocalDb`.
4. Replace `net.ts` with a transport that calls those functions and subscribes to database change feeds, and add sign-in.
5. Store attachments in object storage instead of localStorage and schedule `tick()` hourly for the bots.

## License

MIT. See [LICENSE](LICENSE).

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup and pull request guidance.
