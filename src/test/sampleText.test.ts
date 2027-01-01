import { describe, expect, it } from "vitest";
import { computeAtsScore } from "@/lib/atsScore";
import { SAMPLE_JD, SAMPLE_RESUME_TEXT } from "@/lib/sampleText";

describe("the sample behind Try a sample", () => {
  it("names real skills as missing, not filler words", () => {
    // Visitors see only the first two missing words.
    const { missing_top_keywords } = computeAtsScore(SAMPLE_RESUME_TEXT, SAMPLE_JD);
    expect(missing_top_keywords.slice(0, 2)).toEqual(["media", "planning"]);
  });
});
