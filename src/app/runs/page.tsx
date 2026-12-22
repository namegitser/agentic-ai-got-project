import type { Metadata } from "next";
import { RunList } from "@/frontend/views/RunList";

export const metadata: Metadata = { title: "My trials · The Tribunal" };

export default function RunsPage() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-10">
      <h1 className="font-display text-3xl tracking-wide">My trials</h1>
      <p className="mt-2 text-parchment-dim">
        Every trial you started, newest first. Click one to read it.
      </p>
      <div className="mt-8">
        <RunList />
      </div>
    </main>
  );
}
