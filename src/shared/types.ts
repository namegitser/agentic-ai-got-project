// Shared shapes for the Tribunal. See SPEC.md sections 4–7 and 11.

export const ADVOCATE_KEYS = ["jon_snow", "tyrion", "daenerys", "grey_worm"] as const;
export const JUDGE_KEYS = ["judge_a", "judge_b", "judge_c"] as const;
export const AGENT_KEYS = [...ADVOCATE_KEYS, ...JUDGE_KEYS] as const;

export type AdvocateKey = (typeof ADVOCATE_KEYS)[number];
export type JudgeKey = (typeof JUDGE_KEYS)[number];
export type AgentKey = (typeof AGENT_KEYS)[number];

export type Role = "advocate" | "judge";
export type Side = "Defence" | "Prosecution" | "Judge";

export type AgentInfo = {
  key: AgentKey;
  name: string;
  side: Side;
  epithet: string;
  promptFile: string;
};

export const AGENTS: Record<AgentKey, AgentInfo> = {
  jon_snow: {
    key: "jon_snow",
    name: "Jon Snow",
    side: "Defence",
    epithet: "The reluctant protector",
    promptFile: "advocates/jon-snow.md",
  },
  tyrion: {
    key: "tyrion",
    name: "Tyrion Lannister",
    side: "Defence",
    epithet: "The strategist who weighs outcomes",
    promptFile: "advocates/tyrion.md",
  },
  daenerys: {
    key: "daenerys",
    name: "Daenerys Targaryen",
    side: "Prosecution",
    epithet: "The betrayed queen",
    promptFile: "advocates/daenerys.md",
  },
  grey_worm: {
    key: "grey_worm",
    name: "Grey Worm",
    side: "Prosecution",
    epithet: "The soldier who demands justice",
    promptFile: "advocates/grey-worm.md",
  },
  judge_a: {
    key: "judge_a",
    name: "Judge A",
    side: "Judge",
    epithet: "Duty and right · after Kant",
    promptFile: "judges/judge-a-kant.md",
  },
  judge_b: {
    key: "judge_b",
    name: "Judge B",
    side: "Judge",
    epithet: "Harm and liberty · after Mill",
    promptFile: "judges/judge-b-mill.md",
  },
  judge_c: {
    key: "judge_c",
    name: "Judge C",
    side: "Judge",
    epithet: "Power and responsibility · after Arendt",
    promptFile: "judges/judge-c-arendt.md",
  },
};

export const VERDICTS = ["JUSTIFIED", "NOT JUSTIFIED"] as const;
export type Verdict = (typeof VERDICTS)[number];

export type ChargeSheet = {
  caseId: string;
  defendant: string;
  deceased: string;
  question: string;
  whatHappened: string;
  agreedFacts: string;
  openQuestions: string;
  evidenceRules: string;
};

export type AdvocateOutput = {
  position: string;
  points: [string, string, string];
  strongestPointAgainst: { objection: string; answer: string };
  doubt: string;
  closing: string;
};

export type JudgeOutput = {
  verdict: Verdict;
  mainPrinciple: string;
  reasons: string[];
  strongestObjection: { objection: string; answer: string };
  doubt: string;
};

// The two versions of the Tribunal (SPEC.md section 5.1). Everything
// except the choice of models is the same in both.
export const VERSIONS = ["single", "multi"] as const;
export type TribunalVersion = (typeof VERSIONS)[number];

export const VERSION_INFO: Record<TribunalVersion, { label: string; summary: string }> = {
  single: { label: "Version 1", summary: "One model plays all seven" },
  multi: { label: "Version 2", summary: "Seven different models, one each" },
};

export type RunStatus = "running" | "completed" | "partial" | "failed";
export type OutputStatus = "pending" | "running" | "ok" | "failed" | "skipped";

export type RunRow = {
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

export type OutputRow = {
  agent: AgentKey;
  role: Role;
  model: string | null;
  status: OutputStatus;
  content: AdvocateOutput | JudgeOutput | null;
  error: string | null;
  started_at: string | null;
  finished_at: string | null;
};
