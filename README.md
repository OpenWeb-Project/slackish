<div align="center">

<a href="https://slackish.app/">
  <img src="public/brand/slackish-app-icon.png" alt="Slackish logo" width="104" height="104">
</a>

# Slackish

**Your team. Your space. Team chat, on your terms.**

[Open Slackish](https://slackish.app/) · [Visual guide](docs/user-guide.md) · [Run it yourself](docs/getting-started.md) · [OpenWeb](https://openweb.co.nz/)

[![License: MIT](https://img.shields.io/badge/License-MIT-0f766e.svg)](LICENSE)
[![OpenWeb project](https://img.shields.io/badge/OpenWeb-Community-4f46e5.svg)](https://openweb.co.nz/projects/slackish)

</div>

Slackish is an open-source team chat and community workspace. Give conversations a home with channels and threads, make decisions with polls, coordinate events, and keep useful context easy to find.

![Slackish channel workspace with conversations, community navigation and a message composer](docs/screenshots/channels.jpg)

*The actual application, running from this repository with its included sample workspace. Select any screenshot to inspect it at full size.*

## Start here

| I want to… | Go to… |
| --- | --- |
| Understand the platform visually | [Feature tour and guided workflow](docs/user-guide.md) |
| Run my own copy | [Installation, commands, and troubleshooting](docs/getting-started.md) |
| Publish an instance or build shared team hosting | [Hosting and backend guide](docs/hosting.md) |
| Understand the code and customize it | [Architecture and extension guide](docs/architecture.md) |
| Contribute an improvement | [Contribution guide](CONTRIBUTING.md) |

## Who is it for?

Product communities, working groups, community organizers, and developers building a chat experience they can adapt to their own group.

The repository contains a working application, editable source, an MIT license, and an example workspace to learn from. **The default storage model is browser-local:** you can create and edit records immediately without signing in or provisioning a backend. A shared, authenticated team service requires the backend work described in the [hosting guide](docs/hosting.md).

## What you can do

| Area | What it helps you do | Where to start |
| --- | --- | --- |
| Channels and conversations | Organize public, private, and announcement channels; keep topics together with threads. | Channels |
| Messages and follow-up | Use direct and group messages, reactions, pins, saved items, drafts, and mentions. | DMs / Threads / Later |
| Polls and decisions | Ask a focused question and collect responses in the conversation. | Channel composer |
| Hui and calendar | Create events, collect RSVPs, and keep event discussions together. | Events / Calendar |
| Community directory | Explore people, chapters, and areas of product craft. | People |
| Helpers and preferences | Explore local helper commands, word-of-the-day and coffee-pairing flows, themes, and workspace settings. | Workspace menu → Bot settings |

## See the platform

### Bring people together

![Bring people together in Slackish](docs/screenshots/events.jpg)

The Hui view gives community events and RSVPs their own place.

### Make the community discoverable

![Make the community discoverable in Slackish](docs/screenshots/people.jpg)

The directory connects sample people with their location and interests.

### Make recurring community rituals easier

![Make recurring community rituals easier in Slackish](docs/screenshots/bots.jpg)

Explore the available helper bots and their workspace configuration.

[See the full walkthrough →](docs/user-guide.md)

## Your first workflow

```text
Conversation → Thread → Decision → Event or next action
```

Open the Product New Zealand workspace. Read an announcement, explore a channel, reply in a thread, save a useful message, and visit Events and People. All changes stay in your own browser.

The [step-by-step guide](docs/user-guide.md) explains where to click, what each area does, and how the pieces connect.

## Run it locally

Install Git, Node.js 22.12+ (Node 24 was used for repository validation), and Bun. Then:

```sh
git clone https://github.com/OpenWeb-Project/slackish.git
cd slackish
bun install --frozen-lockfile
bun run dev
```

Open the local URL printed in your terminal. No `.env`, account, database, or API key is required for this default build. Prefer npm? See the [alternative setup instructions](docs/getting-started.md#using-npm).

```sh
bun run test
bun run build
bun run preview
```

Build output and deployment differ between the three platforms; follow this repository's [hosting guide](docs/hosting.md).

## Data and capabilities

- Edits are saved in localStorage for this browser and site address. A different browser, device, port, or domain has a separate workspace.
- The included people and records are sample content. Selecting a person is a local workspace action, not authentication.
- Reloading normally preserves edits. Clearing site data, using temporary browsing storage, or restoring sample data can remove them.
- The application does not currently synchronize work between visitors or devices. Publishing the site does not change that storage model.
- Huddles are room check-in and presence UI; audio/video calling is not implemented. Local invitations and sample people do not create remote accounts. Bot schedules require an open app in the browser build.

## Part of the OpenWeb ecosystem

| Platform | Role in the workflow | Explore |
| --- | --- | --- |
| **Slackish** | Discuss feedback, collect context, and share decisions | [App](https://slackish.app/) · [Source](https://github.com/OpenWeb-Project/slackish) |
| **Baha** | Set direction, prioritize opportunities, and plan releases | [App](https://gobaha.com/) · [Source](https://github.com/OpenWeb-Project/baha) |
| **Tessera** | Track delivery and maintain the supporting documentation | [App](https://tessera.openweb.co.nz/) · [Source](https://github.com/OpenWeb-Project/tessera) |

A practical loop: discuss a problem in Slackish → capture and prioritize it in Baha → create delivery issues and documentation in Tessera → share the outcome in Slackish. These are independent applications; today the handoffs are manual. There is no shared account, automatic record sync, or live cross-platform integration in the default builds.

[Explore OpenWeb](https://openweb.co.nz/) · [Platform guide](https://openweb.co.nz/projects/slackish) · [Community repositories](https://github.com/OpenWeb-Project)

## Contribute and make it yours

Fork the project, adapt it to your workflow, and share improvements through a pull request. Good starting points include accessibility, clearer empty states, documentation, persistence reliability, and backend adapters. Read [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow and validation commands.

[Report an issue](https://github.com/OpenWeb-Project/slackish/issues) · [Download source ZIP](https://github.com/OpenWeb-Project/slackish/archive/refs/heads/main.zip)

Released under the [MIT License](LICENSE). You may use, modify, and redistribute the software, including commercially, subject to the license terms.
