import { describe, expect, it } from "vitest";
import {
  extractJson,
  parseAdvocateOutput,
  parseJudgeOutput,
  validateChargeSheet,
} from "@/shared/validate";
import { goodAdvocate, goodJudge, sheet } from "./fixtures";

const json = (v: unknown) => JSON.stringify(v);

describe("charge sheet", () => {
  it("accepts a complete sheet", () => {
    expect(validateChargeSheet(sheet).ok).toBe(true);
  });

  it("reports each broken field by name", () => {
    const r = validateChargeSheet({ ...sheet, question: "short", caseId: "" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.question).toMatch(/at least 10/);
      expect(r.errors.caseId).toMatch(/required/);
    }
  });

  it("rejects a missing sheet", () => {
    expect(validateChargeSheet(undefined).ok).toBe(false);
  });
});

describe("extractJson", () => {
  it("removes one surrounding code fence", () => {
    expect(extractJson("```json\n{\"a\":1}\n```")).toEqual({ ok: true, value: { a: 1 } });
  });

  it("fails on text around the JSON", () => {
    expect(extractJson('Here you go: {"a":1}').ok).toBe(false);
  });
});

describe("advocate output", () => {
  it("accepts a valid answer", () => {
    expect(parseAdvocateOutput(json(goodAdvocate)).ok).toBe(true);
  });

  it("fails when points is not exactly 3", () => {
    const r = parseAdvocateOutput(json({ ...goodAdvocate, points: ["a", "b"] }));
    expect(r).toEqual({ ok: false, error: "points must have exactly 3 items" });
  });

  it("fails when the closing is over 120 words, and says how long it was", () => {
    const closing = Array.from({ length: 143 }, () => "word").join(" ");
    const r = parseAdvocateOutput(json({ ...goodAdvocate, closing }));
    expect(r).toEqual({ ok: false, error: "closing is 143 words (max 120)" });
  });

  it("fails when a field is empty", () => {
    expect(parseAdvocateOutput(json({ ...goodAdvocate, doubt: "  " })).ok).toBe(false);
  });

  it("fails on invalid JSON", () => {
    const r = parseAdvocateOutput("I think Jon was justified.");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/not valid JSON/);
  });
});

describe("judge output", () => {
  it("accepts both allowed verdicts", () => {
    expect(parseJudgeOutput(json(goodJudge)).ok).toBe(true);
    expect(parseJudgeOutput(json({ ...goodJudge, verdict: "JUSTIFIED" })).ok).toBe(true);
  });

  it.each(["justified", "Not justified", "JUSTIFIED, mostly", "PARTLY JUSTIFIED", ""])(
    "rejects verdict %j",
    (verdict) => {
      const r = parseJudgeOutput(json({ ...goodJudge, verdict }));
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toMatch(/exactly "JUSTIFIED" or "NOT JUSTIFIED"/);
    },
  );

  it("fails with fewer than 2 reasons", () => {
    const r = parseJudgeOutput(json({ ...goodJudge, reasons: ["only one"] }));
    expect(r).toEqual({ ok: false, error: "reasons must have at least 2 items" });
  });
});
