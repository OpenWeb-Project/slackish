import { useEffect, useState } from "react";
import { Splash } from "./Auth";
import { BrandLogo } from "./Brand";
import { ChannelView } from "./Channel";
import { ModalHost } from "./Modals";
import { connect, manageWorkspace, openWorkspace, resetDemo } from "./net";
import { RightPanel } from "./Panels";
import { Rail, Sidebar, Toasts, TopBar } from "./Shell";
import { A, get, unreadOf, useS } from "./store";
import {
  ActivityView,
  BrowseView,
  DmsView,
  DraftsView,
  HuiView,
  LaterView,
  SearchView,
  ThreadsView,
  WhanauView,
} from "./Views";

function step(dir: 1 | -1) {
  const s = get();
  const rows = [...document.querySelectorAll<HTMLElement>(".sidebar .row[data-cid]")].map((el) => el.dataset.cid!);
  if (!rows.length) return;
  const cur = s.view.type === "channel" ? rows.indexOf(s.view.id) : -1;
  const next = rows[(cur + dir + rows.length) % rows.length];
  if (next) A.openChannel(next);
}

function AcceptInvite({ code }: { code: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function join() {
    setPending(true);
    setError("");
    try {
      const result = await manageWorkspace({ data: { action: "join", code } });
      if ("error" in result && result.error) throw new Error(result.error);
      if (!("workspace" in result) || !result.workspace) throw new Error("Could not join this workspace.");
      openWorkspace(result.workspace.slug);
    } catch (error) {
      setError((error as Error).message);
      setPending(false);
    }
  }
  return (
    <div className="auth-page">
      <section className="splash invite-brand">
        <BrandLogo />
        <h1>Workspace invitation</h1>
        <p>Accept the invite to join this workspace with your Slackish account.</p>
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
        <div className="onboard-foot">
          <a className="btn" href="/">
            Back to Slackish
          </a>
          <button className="btn btn-primary" disabled={pending} onClick={join}>
            {pending ? "Joining…" : "Accept invite"}
          </button>
        </div>
      </section>
    </div>
  );
}

export const REPO_URL = "https://github.com/OpenWeb-Project/slackish";
export const OPENWEB_URL = "https://openweb.co.nz/";

function DemoBar() {
  return (
    <div className="demo-bar" role="region" aria-label="Demo mode">
      <span className="demo-bar-label">
        <span className="demo-dot" aria-hidden="true" />
        <span className="demo-long">Demo Mode · Open Source Project</span>
        <span className="demo-short" aria-hidden="true">Demo · Open source</span>
      </span>
      <span className="demo-bar-actions">
        <button
          className="demo-bar-btn"
          aria-label="Reset to default demo data"
          onClick={() => {
            if (confirm("Reset the workspace to the original demo data? Your changes in this browser will be cleared."))
              resetDemo();
          }}
        >
          <span className="demo-long">Reset to default demo data</span>
          <span className="demo-short" aria-hidden="true">Reset demo</span>
        </button>
        <a className="demo-bar-btn demo-bar-cta" aria-label="View on GitHub / Download Code" href={REPO_URL} target="_blank" rel="noopener noreferrer">
          <span className="demo-long">View on GitHub / Download Code</span>
          <span className="demo-short" aria-hidden="true">GitHub</span>
        </a>
        <a className="demo-bar-link" href={OPENWEB_URL} target="_blank" rel="noopener noreferrer">
          Back to OpenWeb
        </a>
      </span>
    </div>
  );
}

export function App() {
  const s = useS();
  const invite = new URLSearchParams(location.hash.slice(1)).get("invite");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => setSidebarOpen(false), [s.view, s.modal, s.me]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSidebarOpen(false);
        document.getElementById("mobile-channels")?.focus();
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [sidebarOpen]);

  useEffect(() => {
    connect();
  }, []);

  useEffect(() => {
    if (!s.me || s.conn !== "online") return;
    const followLink = () => {
      const match = /^#\/([\w-]+)\/([\w-]+)$/.exec(location.hash);
      if (!match) return;
      const [, channelId, messageId] = match;
      const message = get().messages.find((item) => item.id === messageId && item.channelId === channelId);
      if (message) A.jumpTo(message.id);
      else A.toast("This message is unavailable or you don’t have access.");
    };
    followLink();
    window.addEventListener("hashchange", followLink);
    return () => window.removeEventListener("hashchange", followLink);
  }, [s.me, s.conn]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();
      const st = get();
      if (!st.me) return;
      if (mod && k === "k" && !e.shiftKey) {
        e.preventDefault();
        A.modal(st.modal?.type === "switcher" ? null : { type: "switcher" });
      } else if (mod && k === "g") {
        e.preventDefault();
        document.getElementById("global-search")?.focus();
      } else if (mod && k === "/") {
        e.preventDefault();
        A.modal({ type: "shortcuts" });
      } else if (mod && k === ",") {
        e.preventDefault();
        A.modal({ type: "prefs" });
      } else if (mod && e.shiftKey && k === "t") {
        e.preventDefault();
        A.nav({ type: "threads" });
      } else if (mod && e.shiftKey && k === "m") {
        e.preventDefault();
        A.nav({ type: "activity" });
      } else if (mod && e.shiftKey && k === "h") {
        e.preventDefault();
        A.nav({ type: "hui" });
      } else if (mod && k === "[") {
        e.preventDefault();
        A.back();
      } else if (mod && k === "]") {
        e.preventDefault();
        A.forward();
      } else if (e.altKey && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        e.preventDefault();
        step(e.key === "ArrowDown" ? 1 : -1);
      } else if (e.key === "Escape" && !st.modal) {
        if (e.shiftKey) return A.markAllRead();
        const t = e.target as HTMLElement;
        const typing = (t.tagName === "TEXTAREA" || t.tagName === "INPUT") && (t as HTMLInputElement).value;
        if (!typing && st.panel) A.panel(null);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const unread = s.channels.filter((c) => c.joined && !c.muted).reduce((n, c) => n + unreadOf(s, c).mentions, 0);
  useEffect(() => {
    document.title = (unread ? `(${unread}) ` : "") + `Slackish | ${s.workspace?.name ?? "Your team. Your space."}`;
  }, [unread, s.workspace?.name]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = s.prefs.theme;
    root.dataset.mode = s.prefs.mode;
    root.dataset.density = s.prefs.density;
  }, [s.prefs.theme, s.prefs.mode, s.prefs.density]);

  if (!s.me || !s.users[s.me]) return <Splash text="Connecting to Slackish" />;
  if (invite) return <AcceptInvite code={invite} />;

  const v = s.view;
  return (
    <div className={"app has-demo-bar" + (s.conn === "offline" ? " is-offline" : "")}>
      <DemoBar />
      <TopBar sidebarOpen={sidebarOpen} toggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
      <div className={"body" + (s.panel ? " has-panel" : "") + (sidebarOpen ? " sidebar-open" : "")}>
        <Rail />
        {sidebarOpen && (
          <button className="sidebar-scrim" aria-label="Close channels" onClick={() => setSidebarOpen(false)} />
        )}
        <Sidebar />
        {v.type === "channel" && <ChannelView key={v.id} id={v.id} />}
        {v.type === "threads" && <ThreadsView />}
        {v.type === "activity" && <ActivityView />}
        {v.type === "later" && <LaterView />}
        {v.type === "drafts" && <DraftsView />}
        {v.type === "dms" && <DmsView />}
        {v.type === "hui" && <HuiView />}
        {v.type === "whanau" && <WhanauView />}
        {v.type === "browse" && <BrowseView />}
        {v.type === "search" && <SearchView key={v.q} q={v.q} />}
        <RightPanel />
      </div>
      {s.conn === "offline" && (
        <div className="conn-banner" role="status">
          Connection lost. Reconnecting. Anything you send now goes out when you are back online.
        </div>
      )}
      <ModalHost />
      <Toasts />
    </div>
  );
}
