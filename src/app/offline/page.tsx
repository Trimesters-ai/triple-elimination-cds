import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Offline",
  description: "The network is unavailable. The triple elimination session stays in this browser.",
};

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center gap-4 px-6">
      <h1 className="text-xl font-semibold">You are offline</h1>
      <p className="text-muted-foreground text-sm">
        This browser has no network connection. The triple elimination session stays in this browser until you wipe the
        local vault.
      </p>
      <a className="w-fit text-sm underline underline-offset-4" href="/dashboard/triple-elimination">
        Open triple elimination
      </a>
    </main>
  );
}
