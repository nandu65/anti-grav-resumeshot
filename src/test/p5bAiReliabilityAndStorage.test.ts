import { describe, it, expect, beforeEach } from "vitest";
import {
  clearSessionScopedStorage,
  discardLegacyQuarantine,
  getActiveUserId,
  getLegacyQuarantine,
  getScopedItem,
  getScopedKey,
  migrateLegacyUnscopedStorage,
  recoverLegacyQuarantineToUser,
  SCOPED_STORAGE_KEYS,
  setActiveUserId,
  setCompactActiveVersionMeta,
  setScopedItem,
} from "@/lib/builder/userScopedStorage";
import { verifyCoverLetterParagraph } from "@/lib/ats-engine-v2/coverLetter/coverLetterEngine";
import { classifyContextualClaims } from "@/lib/ats-engine-v2/tailoring/claimClassifier";
import { buildJobApplicationContext } from "@/lib/ats-engine-v2/context/jobApplicationContext";

describe("P5B User-Scoped Storage Isolation", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("isolates User A, User B, and guest keys cleanly", () => {
    setActiveUserId("user-a");
    setScopedItem("rs-current-resume-v2", JSON.stringify({ ownerId: "user-a", name: "User A Resume" }));
    setScopedItem("rs-current-template", "harvard-classic");

    // Sign out User A
    clearSessionScopedStorage("user-a");
    expect(getActiveUserId()).toBeNull();
    expect(getScopedItem("rs-current-resume-v2", "user-a")).toBeNull();
    expect(getScopedItem("rs-current-template", "user-a")).toBeNull();

    // User B logs in on the same browser
    setActiveUserId("user-b");
    expect(getScopedItem("rs-current-resume-v2")).toBeNull();
    expect(getScopedItem("rs-current-template")).toBeNull();

    setScopedItem("rs-current-resume-v2", JSON.stringify({ ownerId: "user-b", name: "User B Resume" }));
    expect(getScopedKey("rs-current-resume-v2")).toBe("rs:u:user-b:rs-current-resume-v2");
    expect(getScopedItem("rs-current-resume-v2", "user-a")).toBeNull();
  });

  it("quarantines ambiguous legacy unscoped storage instead of leaking it to next user", () => {
    localStorage.setItem("rs-current-resume", JSON.stringify({ name: "Legacy Unknown Owner" }));
    localStorage.setItem("rs-current-template", "modern");

    const res = migrateLegacyUnscopedStorage("user-b");
    expect(res.status).toBe("quarantined");

    // Unscoped keys must be cleared and NOT copied into user-b
    expect(localStorage.getItem("rs-current-resume")).toBeNull();
    expect(localStorage.getItem("rs-current-template")).toBeNull();
    expect(getScopedItem("rs-current-resume", "user-b")).toBeNull();

    const bundle = getLegacyQuarantine();
    expect(bundle).not.toBeNull();
    expect(bundle?.entries["rs-current-resume"]).toContain("Legacy Unknown Owner");

    // Explicit recovery works when requested, and discard clears it
    expect(recoverLegacyQuarantineToUser("user-a")).toBe(true);
    expect(getScopedItem("rs-current-resume", "user-a")).toContain("Legacy Unknown Owner");
    expect(getLegacyQuarantine()).toBeNull();

    discardLegacyQuarantine();
    expect(getLegacyQuarantine()).toBeNull();
  });

  it("migrates legacy unscoped storage only when ownerId matches the signing-in user", () => {
    localStorage.setItem(
      "rs-current-resume-v2",
      JSON.stringify({ schemaVersion: "2.0.0", ownerId: "user-a", content: { personal: { name: "Aarav" } } }),
    );
    localStorage.setItem("rs-current-template", "sidebar-dark");

    const wrongUser = migrateLegacyUnscopedStorage("user-b");
    expect(wrongUser.status).toBe("quarantined");
    expect(getScopedItem("rs-current-resume-v2", "user-b")).toBeNull();

    // Reset legacy with matching ownerId for user-a
    discardLegacyQuarantine();
    localStorage.setItem(
      "rs-current-resume-v2",
      JSON.stringify({ schemaVersion: "2.0.0", ownerId: "user-a", content: { personal: { name: "Aarav" } } }),
    );
    const rightUser = migrateLegacyUnscopedStorage("user-a");
    expect(rightUser.status).toBe("migrated");
    expect(getScopedItem("rs-current-resume-v2", "user-a")).toContain("Aarav");
    expect(localStorage.getItem("rs-current-resume-v2")).toBeNull();
  });

  it("stores compact rs-active-version-meta pointer without duplicating full resume payload", () => {
    setActiveUserId("user-a");
    setCompactActiveVersionMeta({
      versionId: "ver_master",
      title: "Master Resume",
      updatedAt: "2026-12-06T00:00:00.000Z",
      source: "builder",
    });

    const raw = getScopedItem("rs-active-version-meta");
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw!);
    expect(parsed.versionId).toBe("ver_master");
    expect(parsed.content).toBeUndefined();
    expect(parsed.experience).toBeUndefined();
    expect(SCOPED_STORAGE_KEYS).toContain("rs-active-version-meta");
  });
});

describe("P5B Cover Letter Intent vs Factual Claim Classification", () => {
  it("classifies application intent separately from candidate claims and flags unverified numbers", () => {
    const claims = classifyContextualClaims(
      "I am applying for the FP&A Manager position at Infosys.",
      { targetJobTitle: "FP&A Manager", targetCompany: "Infosys" },
    );
    expect(claims.length).toBeGreaterThan(0);
    expect(claims[0].claimType).toBe("candidate_intention");
    expect(claims[0].requiresFactualVerification).toBe(false);

    const ctx = buildJobApplicationContext({
      resumeText: [
        "Aarav Mehta",
        "aarav@example.com",
        "SUMMARY: Senior Financial Analyst with FP&A experience.",
        "EXPERIENCE:",
        "Senior Financial Analyst | Deloitte | 2021 - Present",
        "- Built automated FP&A variance reporting in Excel and SQL, reducing close cycle time by 18%.",
        "EDUCATION:",
        "MBA Finance | IIM",
        "SKILLS: Financial Modeling, SQL, Excel, Variance Analysis, Tableau, SAP",
      ].join("\n"),
      jobDescription: "Looking for an FP&A Manager with Excel, SQL, and financial modeling experience.",
      targetJobTitle: "FP&A Manager",
      targetCompany: "Infosys",
    });

    const verified = verifyCoverLetterParagraph(
      {
        paragraphId: "p1",
        paragraphType: "opening",
        text: "I am applying for the FP&A Manager position. At Deloitte, I built automated FP&A variance reporting in Excel and SQL, reducing close cycle time by 18%.",
      },
      { context: ctx },
    );
    expect(["verified", "supported_clarification"]).toContain(verified.verificationStatus);

    const unverified = verifyCoverLetterParagraph(
      {
        paragraphId: "p2",
        paragraphType: "experience_alignment",
        text: "I managed a 12-person global treasury team and saved $99M across 14 countries.",
      },
      { context: ctx },
    );
    expect(["unsupported", "requires_confirmation", "contradicted"]).toContain(
      unverified.verificationStatus,
    );
  });
});
