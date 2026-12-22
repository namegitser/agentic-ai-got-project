import type { Metadata } from "next";
import { Suspense } from "react";
import { RunView } from "@/frontend/views/RunView";

export const metadata: Metadata = { title: "Trial · The Tribunal" };

// The run id is only known at request time, so it is read behind a
// Suspense boundary (Next.js 16 with Cache Components).
export default function RunPage({ params }: PageProps<"/runs/[id]">) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
      <Suspense fallback={<p className="italic text-ash">Loading…</p>}>
        {params.then(({ id }) => (
          <RunView id={id} />
        ))}
      </Suspense>
    </main>
  );
}
