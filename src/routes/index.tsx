import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import slackishCss from "@/slackish/slackish.css?url";

// The workspace reads browser storage and live connections, so it renders only in the browser.
const SlackishApp = lazy(() => import("@/slackish/App").then((m) => ({ default: m.App })));

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Slackish | Your team. Your space." },
      {
        name: "description",
        content: "Your team. Your space. Team chat, on your terms. Slackish by OpenWeb.",
      },
      { property: "og:title", content: "Slackish | Your team. Your space." },
      {
        property: "og:description",
        content: "Your team. Your space. Team chat, on your terms. Slackish by OpenWeb.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: "https://slackish.app/brand/slackish-social.jpg" },
      { name: "twitter:image", content: "https://slackish.app/brand/slackish-social.jpg" },
      { property: "og:image:alt", content: "slackish by OpenWeb. Your team. Your space. Team chat, on your terms." },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,600;12..96,700&family=Hanken+Grotesk:ital,wght@0,400;0,500;0,600;0,700;1,400&family=JetBrains+Mono:wght@400;500&display=swap",
      },
      { rel: "stylesheet", href: slackishCss },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <ClientOnly fallback={null}>
      <Suspense fallback={null}>
        <SlackishApp />
      </Suspense>
    </ClientOnly>
  );
}
