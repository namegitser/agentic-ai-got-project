// Sample answers used ONLY as test data. The app never shows these.

import type { AdvocateOutput, ChargeSheet, JudgeOutput } from "@/shared/types";

export const sheet: ChargeSheet = {
  caseId: "TRB-TEST-001",
  defendant: "Test defendant",
  deceased: "Test deceased",
  question: "Was the test act justified at that moment?",
  whatHappened: "Something happened in the test scenario.",
  agreedFacts: "Fact one. Fact two. Fact three.",
  openQuestions: "Urgency? Necessity? Authority?",
  evidenceRules: "Use only the agreed facts in this sheet.",
};

export const goodAdvocate: AdvocateOutput = {
  position: "It was justified because the danger was real.",
  points: ["First point.", "Second point.", "Third point."],
  strongestPointAgainst: { objection: "There was no trial.", answer: "There was no time." },
  doubt: "Whether restraint was possible.",
  closing: "Judge the act by what was known then.",
};

export const goodJudge: JudgeOutput = {
  verdict: "NOT JUSTIFIED",
  mainPrinciple: "No one may execute on private authority.",
  reasons: ["Reason one.", "Reason two."],
  strongestObjection: { objection: "Many lives were at stake.", answer: "A good result does not make the rule right." },
  doubt: "Whether any public authority remained.",
};

export const library = {
  profiles: {
    jon_snow: "PROFILE:jon_snow",
    tyrion: "PROFILE:tyrion",
    daenerys: "PROFILE:daenerys",
    grey_worm: "PROFILE:grey_worm",
    judge_a: "PROFILE:judge_a",
    judge_b: "PROFILE:judge_b",
    judge_c: "PROFILE:judge_c",
  },
  advocateFormat: "FORMAT:advocate",
  judgeFormat: "FORMAT:judge",
};
