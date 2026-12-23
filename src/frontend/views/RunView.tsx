"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CrownEmblem, Seal, SwordEmblem } from "@/frontend/components/Emblems";
import type {
  AdvocateKey,
  AdvocateOutput,
  AgentKey,
  ChargeSheet,
  JudgeKey,
  JudgeOutput,
  OutputRow,
  RunStatus,
  TribunalVersion,
} from "@/shared/types";
import { ADVOCATE_KEYS, AGENTS, JUDGE_KEYS, VERSION_INFO } from "@/shared/types";

type RunData = {
  run: {
    id: string;
    case_id: string;
    charge_sheet: ChargeSheet;
    version: TribunalVersion;
    model: string;
    status: RunStatus;
    error: string | null;
    created_at: string;
    finished_at: string | null;
  };
  outputs: OutputRow[];
};

const POLL_MS = 2000;

export function RunView({ id }: { id: string }) {
  const [data, setData] = useState<RunData | null>(null);
  const [problem, setProblem] = useState<"not-found" | "signed-out" | "offline" | null>(null);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      try {
        const res = await fetch(`/api/runs/${id}`, { cache: "no-store" });
        if (stopped) return;
        if (res.status === 404) return setProblem("not-found");
        if (res.status === 401) return setProblem("signed-out");
        if (!res.ok) throw new Error(String(res.status));
        const next = (await res.json()) as RunData;
        if (stopped) return;
        setData(next);
        setProblem(null);
        if (next.run.status === "running") timer = setTimeout(poll, POLL_MS);
      } catch {
        if (stopped) return;
        setProblem("offline");
        timer = setTimeout(poll, POLL_MS * 2);
      }
    }
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [id]);

  if (problem === "not-found") {
    return (
      <Notice title="Trial not found">
        This trial doesn&apos;t exist, or it belongs to someone else.{" "}
        <Link href="/runs" className="text-gold-bright underline underline-offset-4">
          Go to my trials
        </Link>
        .
      </Notice>
    );
  }
  if (problem === "signed-out") {
    return (
      <Notice title="You&apos;ve been logged out">
        <Link href="/login" className="text-gold-bright underline underline-offset-4">
          Log in again
        </Link>{" "}
        to see this trial.
      </Notice>
    );
  }
  if (!data) return <p className="italic text-ash">Loading…</p>;

  const byAgent = Object.fromEntries(data.outputs.map((o) => [o.agent, o])) as Record<AgentKey, OutputRow>;
  const { run } = data;
  // In version 2 each card names the model that played it.
  const multi = run.version === "multi";

  return (
    <article className="flex flex-col gap-10">
      {problem === "offline" && (
        <p role="status" className="border-l-2 border-gold bg-gold/10 px-4 py-2 text-[0.95rem]">
          Lost connection. Retrying…
        </p>
      )}

      <StatusLine run={run} />

      <section aria-labelledby="verdicts">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 id="verdicts" className="font-display text-xl tracking-wider text-gold-bright">
            What the judges decided
          </h2>
          <span className="text-sm italic text-ash">Each judge decided alone</span>
        </div>
        <div className="grid gap-5 lg:grid-cols-3">
          {JUDGE_KEYS.map((k) => (
            <VerdictCard key={k} agent={k} output={byAgent[k]} showModel={multi} />
          ))}
        </div>
        <p className="mt-5 text-center italic text-parchment-dim">
          These verdicts are separate. They are not combined. The judgment is yours.
        </p>
      </section>

      <div className="ornament text-xs" aria-hidden>
        ◆
      </div>

      <section aria-labelledby="arguments">
        <h2 id="arguments" className="mb-4 font-display text-xl tracking-wider text-gold-bright">
          What the lawyers said
        </h2>
        <div className="grid gap-5 md:grid-cols-2">
          <div className="flex flex-col gap-5">
            <SideTitle side="Defence" />
            {ADVOCATE_KEYS.slice(0, 2).map((k) => (
              <AdvocateCard key={k} agent={k} output={byAgent[k]} showModel={multi} />
            ))}
          </div>
          <div className="flex flex-col gap-5">
            <SideTitle side="Prosecution" />
            {ADVOCATE_KEYS.slice(2).map((k) => (
              <AdvocateCard key={k} agent={k} output={byAgent[k]} showModel={multi} />
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-rule pt-4 text-sm text-ash">
        Run {run.id.slice(0, 8)} · {VERSION_INFO[run.version].label} · {multi ? "a different model for each participant" : <>model {run.model}</>} · started {fmt(run.created_at)}
        {run.finished_at && <> · finished {fmt(run.finished_at)}</>}
      </footer>
    </article>
  );
}

function fmt(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="sheet mx-auto max-w-xl p-8 text-center">
      <h1 className="font-display text-2xl tracking-wide">{title}</h1>
      <p className="mt-3 text-parchment-dim">{children}</p>
    </div>
  );
}

function StatusLine({ run }: { run: RunData["run"] }) {
  const lines: Record<RunStatus, { label: string; tone: string; text: string }> = {
    running: {
      label: "Running",
      tone: "text-gold-bright",
      text: "The four lawyers speak first, then the three judges decide. This page updates by itself.",
    },
    completed: {
      label: "Completed",
      tone: "text-moss",
      text: "All three judges have decided.",
    },
    partial: {
      label: "Partly failed",
      tone: "text-gold-bright",
      text: "At least one judge failed. The other answers are shown below.",
    },
    failed: {
      label: "Failed",
      tone: "text-blood-bright",
      text: "This run failed: no verdicts were produced.",
    },
  };
  const l = lines[run.status];
  return (
    <header className="flex flex-col gap-3">
      <p className="smallcaps text-gold">
        Case {run.case_id} · {VERSION_INFO[run.version].label}: {VERSION_INFO[run.version].summary.toLowerCase()}
      </p>
      <h1 className="max-w-4xl font-display text-2xl leading-snug tracking-wide md:text-3xl">
        {run.charge_sheet.question.split("\n")[0]}
      </h1>
      <div
        role="status"
        className={`flex flex-wrap items-baseline gap-x-3 border-y border-rule py-3 ${run.status === "failed" ? "bg-blood/10" : ""}`}
      >
        <span className={`smallcaps text-lg ${l.tone} ${run.status === "running" ? "candle" : ""}`}>
          {l.label}
        </span>
        <span className="text-parchment-dim">{l.text}</span>
        {run.error && run.status === "failed" && <span className="text-parchment">{run.error}</span>}
      </div>
    </header>
  );
}

function SideTitle({ side }: { side: "Defence" | "Prosecution" }) {
  const defence = side === "Defence";
  return (
    <p className={`flex items-center gap-2 smallcaps ${defence ? "text-steel-bright" : "text-blood-bright"}`}>
      {defence ? <SwordEmblem className="h-5 w-5" /> : <CrownEmblem className="h-5 w-5" />}
      {defence ? "Defence (for Jon)" : "Prosecution (against Jon)"}
    </p>
  );
}

function StateTag({ output }: { output: OutputRow | undefined }) {
  const status = output?.status ?? "pending";
  const map = {
    pending: ["Waiting", "text-ash"],
    running: ["Working…", "text-gold-bright candle"],
    ok: ["Done", "text-moss"],
    failed: ["Failed", "text-blood-bright"],
    skipped: ["Not run", "text-ash"],
  } as const;
  const [label, cls] = map[status];
  return <span className={`smallcaps text-sm ${cls}`}>{label}</span>;
}

function FailureBody({ output }: { output: OutputRow }) {
  if (output.status === "failed") {
    return (
      <p className="border-l-2 border-blood-bright bg-blood/15 px-3 py-2 text-[0.95rem]">
        <strong className="font-semibold">Failed:</strong> {output.error ?? "no reason was recorded."}
      </p>
    );
  }
  return <p className="italic text-ash">{output.error ?? "Not run."}</p>;
}

function Waiting({ output }: { output: OutputRow | undefined }) {
  return (
    <p className="italic text-ash">
      {output?.status === "running" ? "Working on it. The answer will appear here." : "Waiting to start."}
    </p>
  );
}

function VerdictCard({
  agent,
  output,
  showModel,
}: {
  agent: JudgeKey;
  output: OutputRow | undefined;
  showModel: boolean;
}) {
  const info = AGENTS[agent];
  const letter = agent.slice(-1).toUpperCase();
  const content = output?.status === "ok" ? (output.content as JudgeOutput) : null;
  const notJustified = content?.verdict === "NOT JUSTIFIED";
  const failed = output?.status === "failed";

  return (
    <section
      aria-label={info.name}
      className={`sheet flex flex-col gap-4 p-6 ${failed ? "border-blood-bright/60" : ""}`}
    >
      <div className="flex items-center gap-3">
        <Seal letter={letter} tone={content ? (notJustified ? "blood" : "steel") : "ash"} />
        <div className="flex-1">
          <h3 className="font-display tracking-wide">{info.name}</h3>
          <p className="text-sm italic text-ash">{info.epithet}</p>
          <ModelTag output={output} show={showModel} />
        </div>
        <StateTag output={output} />
      </div>

      {content ? (
        <>
          <p
            className={`font-display text-2xl tracking-[0.08em] ${notJustified ? "text-blood-bright" : "text-steel-bright"}`}
          >
            {content.verdict}
          </p>
          <Block title="Main rule used">{content.mainPrinciple}</Block>
          <Block title="Reasons">
            <ol className="ml-5 list-decimal space-y-1.5">
              {content.reasons.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ol>
          </Block>
          <Block title="Best argument against, and the reply">
            <p>{content.strongestObjection.objection}</p>
            <p className="mt-1.5 border-l border-gold/50 pl-3 text-parchment-dim">
              {content.strongestObjection.answer}
            </p>
          </Block>
          <Block title="What could change the answer">{content.doubt}</Block>
        </>
      ) : output && (output.status === "failed" || output.status === "skipped") ? (
        <FailureBody output={output} />
      ) : (
        <Waiting output={output} />
      )}
    </section>
  );
}

function AdvocateCard({
  agent,
  output,
  showModel,
}: {
  agent: AdvocateKey;
  output: OutputRow | undefined;
  showModel: boolean;
}) {
  const info = AGENTS[agent];
  const content = output?.status === "ok" ? (output.content as AdvocateOutput) : null;
  const defence = info.side === "Defence";
  return (
    <section
      aria-label={info.name}
      className={`sheet flex flex-col gap-4 border-t-2 p-6 ${defence ? "border-t-steel/70" : "border-t-blood/80"}`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <h3 className="font-display text-lg tracking-wide">{info.name}</h3>
          <p className="text-sm italic text-ash">{info.epithet}</p>
          <ModelTag output={output} show={showModel} />
        </div>
        <StateTag output={output} />
      </div>

      {content ? (
        <>
          <p className="text-lg leading-relaxed">{content.position}</p>
          <Block title="Main points">
            <ol className="ml-5 list-decimal space-y-1.5">
              {content.points.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ol>
          </Block>
          <Block title="Best argument against, and the reply">
            <p>{content.strongestPointAgainst.objection}</p>
            <p className="mt-1.5 border-l border-gold/50 pl-3 text-parchment-dim">
              {content.strongestPointAgainst.answer}
            </p>
          </Block>
          <Block title="What they are unsure about">{content.doubt}</Block>
          <blockquote className="border-l-2 border-gold/60 pl-4 italic text-parchment-dim">
            {content.closing}
          </blockquote>
        </>
      ) : output && (output.status === "failed" || output.status === "skipped") ? (
        <FailureBody output={output} />
      ) : (
        <Waiting output={output} />
      )}
    </section>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="smallcaps mb-1 text-sm text-gold">{title}</h4>
      <div className="leading-relaxed">{children}</div>
    </div>
  );
}

function ModelTag({ output, show }: { output: OutputRow | undefined; show: boolean }) {
  if (!show || !output?.model) return null;
  return <p className="mt-0.5 break-all text-xs text-steel-bright/80">Played by {output.model}</p>;
}
