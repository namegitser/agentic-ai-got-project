"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { RunStatus, TribunalVersion } from "@/shared/types";
import { VERSION_INFO } from "@/shared/types";

type RunSummary = {
  id: string;
  caseId: string;
  version: TribunalVersion;
  status: RunStatus;
  createdAt: string;
  verdicts: { judge: string; status: string; verdict: string | null }[];
};

const STATUS_LABEL: Record<RunStatus, [string, string]> = {
  running: ["Running", "text-gold-bright"],
  completed: ["Completed", "text-moss"],
  partial: ["Partly failed", "text-gold-bright"],
  failed: ["Failed", "text-blood-bright"],
};

export function RunList() {
  const [runs, setRuns] = useState<RunSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/runs", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error(r.status === 401 ? "Your session has ended. Log in again." : "Couldn't load your runs. Refresh to try again.");
        return r.json();
      })
      .then((d: { runs: RunSummary[] }) => setRuns(d.runs))
      .catch((e: Error) => setError(e.message));
  }, []);

  if (error) {
    return <p role="alert" className="border-l-2 border-blood-bright bg-blood/15 px-4 py-3">{error}</p>;
  }
  if (!runs) return <p className="italic text-ash">Loading…</p>;

  if (runs.length === 0) {
    return (
      <div className="sheet p-8 text-center">
        <h2 className="font-display text-xl tracking-wide">Start your first tribunal</h2>
        <p className="mt-2 text-parchment-dim">You haven&apos;t started any trials yet.</p>
        <Link href="/" className="btn-seal mt-5 inline-block">
          Start a trial
        </Link>
      </div>
    );
  }

  return (
    <ol className="divide-y divide-rule border-y border-rule">
      {runs.map((run) => {
        const [label, tone] = STATUS_LABEL[run.status];
        return (
          <li key={run.id}>
            <Link
              href={`/runs/${run.id}`}
              className="grid gap-2 px-2 py-4 transition-colors hover:bg-iron-2 md:grid-cols-[11rem_1fr_auto] md:items-baseline"
            >
              <span className="text-sm text-ash">
                {new Date(run.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
              </span>
              <span className="flex flex-wrap gap-x-4 gap-y-1">
                <span className="smallcaps text-parchment-dim">{run.caseId}</span>
                <span className="text-[0.95rem] text-gold">{VERSION_INFO[run.version]?.label}</span>
                {run.verdicts.map((v) => (
                  <span key={v.judge} className="text-[0.95rem]">
                    <span className="text-ash">{v.judge}:</span>{" "}
                    {v.verdict ? (
                      <span className={v.verdict === "NOT JUSTIFIED" ? "text-blood-bright" : "text-steel-bright"}>
                        {v.verdict.toLowerCase()}
                      </span>
                    ) : (
                      <span className="italic text-ash">
                        {v.status === "failed" ? "failed" : v.status === "skipped" ? "not run" : "…"}
                      </span>
                    )}
                  </span>
                ))}
              </span>
              <span className={`smallcaps text-sm ${tone}`}>{label}</span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
