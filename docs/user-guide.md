# A visual guide to Slackish

[← Overview](../README.md) · [Run locally](getting-started.md) · [Architecture](architecture.md)

Slackish brings the everyday life of a team or community into one workspace: **talk, make a decision, coordinate an event, and find the context later.** The Product New Zealand sample workspace contains channels, people, messages, polls, and events to explore.

## 1. Find the right conversation

![Slackish channel conversation](screenshots/channels.jpg)

Start with **announcements** for workspace-wide updates. Explore channels such as **ask-anything**, **craft-discovery**, and **events-and-meetups** to see how topics are separated. Public, private, and announcement-only channels support different conversation patterns in the local workspace.

**Try it:** open a channel and read its topic before posting. Use one channel for a shared topic and a direct message for a narrower conversation. Stars, sections, and muting help organize the sidebar.

## 2. Keep a discussion together

Write a message in the composer. Open an existing message's thread to reply in context, react to acknowledge it, and save useful information for later. Threads prevent one question from scattering across a busy channel.

**Try it:** ask “What should we learn from our next product interview?” in a suitable channel, reply in its thread, and save the message. Open **Threads** or **Later** to find it again. Changes affect only your browser's workspace.

## 3. Turn discussion into a decision

Use the poll controls in the composer to ask a focused question with clear options. Review the result in context with the surrounding discussion. Use a pin for a decision people will need to find again, and a saved item for your own follow-up.

**Example:** ask which topic the next product session should cover, then use the result to shape an event. A poll captures a response; the team still needs to decide what action follows.

## 4. Coordinate a Hui

![Slackish events and Hui](screenshots/events.jpg)

Open **Events** to explore community events and RSVP options. The event card keeps key information visible, and event-related discussion gives participants somewhere to coordinate. Use the calendar view to look at the schedule.

**Try it:** inspect an event, review its date and details, and change your local RSVP. Create an example event when you want to explore the organizer flow. This browser build does not email invitations or synchronize RSVPs with other visitors.

## 5. Discover the people

![Slackish people directory](screenshots/people.jpg)

Open **People** to explore the member directory. Sample members illustrate chapters, interests, and product craft. Open a profile to understand the context behind a name in a conversation.

**Try it:** find someone with a shared craft or chapter and inspect the direct-message flow. Sample identities are local records, not authenticated remote people.

## 6. Explore community helpers

![Slackish helper bots](screenshots/bots.jpg)

Open the workspace switcher and choose **Bot settings**. Workspace Assistant provides help, Word of the Day supports a daily learning ritual, Event Bot supports reminders, and Coffee pairing helps members meet. The source also uses the names Kaiāwhina, Kupu o te rā, and Kawhe roulette for these helpers. These flows use local application rules. They do not require an AI API or a paid messaging service.

Scheduled behavior in this build depends on the app being open. A shared deployment needs server-side scheduling and delivery, described in [hosting](hosting.md).

## 7. Make the space comfortable

Explore workspace settings, light/dark appearance, themes, density, and keyboard shortcuts. Use the channel browser to discover more topics. Multiple local workspaces let you inspect the organization model without signing up.

## What a huddle means here

The huddle interface models room membership and check-in. It does not implement microphone transport, voice calls, video meetings, or conferencing infrastructure. Treat it as a starting point for a future calling integration.

## A product-community workflow

1. Collect a problem in a Slackish channel and discuss the evidence in a thread.
2. Use a poll when a quick community response is useful.
3. Copy the agreed problem into Baha for prioritization and release planning.
4. Create delivery work and supporting documentation in Tessera.
5. Share a short update back in Slackish, with links to the relevant context.

This is a manual workflow across independent apps. There is no automatic cross-platform message or issue synchronization.

## Common questions

**Can my community join this exact local workspace?** A public site gives each visitor a separate local copy. Shared accounts, private channels enforced on a server, and realtime messaging require the backend implementation in [hosting](hosting.md).

**Are messages sent to the named sample people?** No. People and conversations in the initial workspace are sample records stored locally.

**Are private channels a server security boundary?** In this build they model UI and handler behavior in one browser. A multi-user service must enforce access in authenticated server handlers and database policies.

**Can I upload attachments?** The app includes attachment flows, but the local persistence model is constrained by browser storage. A shared service needs object storage, access control, size limits, and a retention policy.

**How do I start again?** Use **Restore sample data** in the banner. Review the confirmation because this replaces your local changes.
