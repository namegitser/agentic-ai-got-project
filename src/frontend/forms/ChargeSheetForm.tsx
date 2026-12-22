"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import type { FieldErrors } from "@/shared/validate";
import { validateChargeSheet } from "@/shared/validate";
import type { ChargeSheet } from "@/shared/types";

type FieldDef = { key: keyof ChargeSheet; label: string; rows?: number };

const SHORT: FieldDef[] = [
  { key: "caseId", label: "Case number" },
  { key: "defendant", label: "Accused" },
  { key: "deceased", label: "Victim" },
];

const LONG: FieldDef[] = [
  { key: "question", label: "The question", rows: 3 },
  { key: "whatHappened", label: "What happened", rows: 2 },
  { key: "agreedFacts", label: "Facts both sides agree on", rows: 10 },
  { key: "openQuestions", label: "Questions still open", rows: 6 },
  { key: "evidenceRules", label: "Rules for using the facts", rows: 6 },
];

export function ChargeSheetForm({ initial }: { initial: ChargeSheet }) {
  const router = useRouter();
  const [sheet, setSheet] = useState<ChargeSheet>(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [aiReady, setAiReady] = useState<boolean | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { aiReady?: boolean } | null) => setAiReady(d?.aiReady ?? null))
      .catch(() => setAiReady(null));
  }, []);

  const edited = (Object.keys(initial) as (keyof ChargeSheet)[]).some((k) => sheet[k] !== initial[k]);

  function update(key: keyof ChargeSheet, value: string) {
    setSheet((s) => ({ ...s, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setFormError(null);

    const check = validateChargeSheet(sheet);
    if (!check.ok) {
      setErrors(check.errors);
      setShowDetails(true);
      setFormError("Some case details need fixing. They are marked in red below.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chargeSheet: check.value }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        runId?: string;
        error?: string;
        fieldErrors?: FieldErrors;
      };
      if (res.ok && data.runId) {
        router.push(`/runs/${data.runId}`);
        return;
      }
      if (data.fieldErrors) {
        setErrors(data.fieldErrors);
        setShowDetails(true);
      }
      if (res.status === 401) {
        setFormError("You've been logged out. Log in again to start.");
      } else {
        setFormError(data.error ?? `Something went wrong (${res.status}). Try again.`);
      }
    } catch {
      setFormError("Couldn't reach the server. Check your internet and try again.");
    }
    setBusy(false);
  }

  const field = (f: FieldDef) => (
    <label key={f.key} className="flex flex-col gap-1.5">
      <span className="text-[0.95rem] text-parchment-dim">{f.label}</span>
      {f.rows ? (
        <textarea
          rows={f.rows}
          value={sheet[f.key]}
          onChange={(e) => update(f.key, e.target.value)}
          aria-invalid={Boolean(errors[f.key])}
          className="field resize-y leading-relaxed"
        />
      ) : (
        <input
          value={sheet[f.key]}
          onChange={(e) => update(f.key, e.target.value)}
          aria-invalid={Boolean(errors[f.key])}
          className="field"
        />
      )}
      {errors[f.key] && <span className="text-sm text-blood-bright">{errors[f.key]}</span>}
    </label>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {aiReady === false && (
        <p role="status" className="border-l-2 border-gold bg-gold/10 px-4 py-3">
          <strong className="font-semibold">The AI service is not set up yet.</strong>{" "}
          <span className="text-parchment-dim">Trials can start once the AI key is added on the server.</span>
        </p>
      )}
      {formError && (
        <p role="alert" className="border-l-2 border-blood-bright bg-blood/15 px-4 py-3">
          {formError}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <button type="submit" disabled={busy || aiReady === false} className="btn-seal text-base">
          {busy ? "Starting…" : "Start the tribunal"}
        </button>
        <span className="italic text-ash">
          {aiReady === false ? "Waiting for the AI key." : "Takes about a minute or two."}
        </span>
      </div>

      <div className="sheet mt-4">
        <button
          type="button"
          onClick={() => setShowDetails((v) => !v)}
          aria-expanded={showDetails}
          className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left hover:bg-iron-3/40"
        >
          <span>
            <span className="text-parchment">Read or change the case details</span>
            <span className="ml-2 text-sm italic text-ash">
              {edited ? "(you changed it)" : "(optional)"}
            </span>
          </span>
          <span className="text-gold" aria-hidden>
            {showDetails ? "▲" : "▼"}
          </span>
        </button>

        {showDetails && (
          <div className="flex flex-col gap-5 border-t border-rule px-6 pt-5 pb-6">
            <div className="grid gap-5 md:grid-cols-3">{SHORT.map(field)}</div>
            {LONG.map(field)}
            <p className="text-[0.95rem] text-ash">
              The judges can only answer JUSTIFIED or NOT JUSTIFIED.
            </p>
            {edited && (
              <button
                type="button"
                onClick={() => {
                  setSheet(initial);
                  setErrors({});
                }}
                className="self-start text-sm italic text-ash underline decoration-rule underline-offset-4 hover:text-parchment"
              >
                Undo my changes
              </button>
            )}
          </div>
        )}
      </div>
    </form>
  );
}
