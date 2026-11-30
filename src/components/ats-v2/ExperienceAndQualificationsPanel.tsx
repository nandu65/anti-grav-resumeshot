import { AlertTriangle, Award, Briefcase, CheckCircle2, GraduationCap, HelpCircle, Layers, Users } from "lucide-react";
import type { AtsEngineV2Result } from "@/lib/ats-engine-v2";

function formatMonths(months: number): string {
  const yrs = Math.floor(months / 12);
  const rem = months % 12;
  if (yrs === 0) return `${rem} mo`;
  if (rem === 0) return `${yrs} yr${yrs > 1 ? "s" : ""}`;
  return `${yrs} yr${yrs > 1 ? "s" : ""} ${rem} mo`;
}

export function ExperienceIntelligencePanel({ result }: { result: AtsEngineV2Result }) {
  const exp = result.experienceAnalysis;
  const work = result.canonicalResume.workExperience;
  const internships = result.canonicalResume.internshipExperience;
  const projects = result.canonicalResume.projects;
  const leadership = result.canonicalResume.leadership;

  return (
    <div className="space-y-5" data-testid="experience-intelligence-panel">
      {/* Top Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Total Professional Experience</div>
          <div className="text-2xl font-bold text-foreground mt-1">{formatMonths(exp.totalExperienceMonths)}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Relevant Experience</div>
          <div className="text-2xl font-bold text-primary mt-1">{formatMonths(exp.relevantExperienceMonths)}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Internship Experience</div>
          <div className="text-2xl font-bold text-foreground mt-1">{formatMonths(exp.internshipMonths)}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Inferred Career Level</div>
          <div className="text-lg font-bold text-foreground mt-1 capitalize">
            {exp.inferredCareerLevel.replace(/_/g, " ")}
          </div>
        </div>
      </div>

      {/* Overlapping / Incomplete Date / Inflation Notes */}
      {(exp.overlappingMonthsDeduplicated > 0 || exp.roleTitleInflationDetected || exp.notes.length > 0 || !result.documentDiagnostics.dateFormatConsistency.consistent) && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200 space-y-1.5">
          <div className="font-semibold flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4" /> Timeline & Tenure Notes
          </div>
          {exp.overlappingMonthsDeduplicated > 0 && (
            <p>Concurrent roles detected: {exp.overlappingMonthsDeduplicated} overlapping month(s) were deduplicated from total tenure.</p>
          )}
          {!result.documentDiagnostics.dateFormatConsistency.consistent && (
            <p>{result.documentDiagnostics.dateFormatConsistency.issues.join(" ")}</p>
          )}
          {exp.notes.map((n, i) => (
            <p key={i}>{n}</p>
          ))}
        </div>
      )}

      {/* Work Experience Timeline */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Briefcase className="h-4 w-4 text-primary" />
          <h3 className="text-base font-semibold text-foreground">Professional Employment Timeline</h3>
        </div>
        {work.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No full-time work experience entries detected (fresher, student, or internship-focused profile).
          </p>
        ) : (
          <div className="space-y-3">
            {work.map((w) => (
              <div key={w.id} className="rounded-lg border border-border bg-background/50 p-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-sm font-semibold text-foreground">{w.role.value}</span>
                    <span className="text-xs text-muted-foreground"> · {w.company.value}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono">
                    <span>{w.dates.rawStart || "?"} – {w.dates.rawEnd || (w.dates.isCurrent ? "Present" : "?")}</span>
                    {w.dates.startPrecision === "year" && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                        Year-only date
                      </span>
                    )}
                  </div>
                </div>
                {w.bullets.length > 0 && (
                  <ul className="list-disc pl-4 text-xs text-muted-foreground space-y-0.5">
                    {w.bullets.slice(0, 4).map((b, bi) => (
                      <li key={bi}>{b.value}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Internships, Projects & Leadership (strictly separated from professional employment) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-border bg-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-sky-500" />
            <h3 className="text-sm font-semibold text-foreground">Internships & Projects (Non-Full-Time)</h3>
          </div>
          {internships.length === 0 && projects.length === 0 ? (
            <p className="text-xs text-muted-foreground">No internships or project entries extracted.</p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {internships.map((it) => (
                <div key={it.id} className="rounded-lg border border-border p-2.5">
                  <div className="font-medium text-foreground">{it.role.value} · {it.company.value}</div>
                  <div className="text-[11px] text-muted-foreground font-mono">{it.dates.rawStart} – {it.dates.rawEnd}</div>
                </div>
              ))}
              {projects.map((p) => (
                <div key={p.id} className="rounded-lg border border-border p-2.5">
                  <div className="font-medium text-foreground">
                    {p.name.value} {p.isAcademic && <span className="text-[10px] text-muted-foreground">(Academic)</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border bg-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-emerald-500" />
            <h3 className="text-sm font-semibold text-foreground">Leadership & Extracurriculars</h3>
          </div>
          {leadership.length === 0 ? (
            <p className="text-xs text-muted-foreground">No leadership or volunteering entries extracted.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {leadership.map((l) => (
                <div key={l.id} className="rounded-lg border border-border p-2.5">
                  <div className="font-medium text-foreground">{l.role.value}</div>
                  <div className="text-[11px] text-muted-foreground">{l.organization.value}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function QualificationsPanel({ result }: { result: AtsEngineV2Result }) {
  const { education, certifications, professionalLicenses, languages } = result.canonicalResume;
  const jd = result.structuredJd;
  const exp = result.experienceAnalysis;

  const qualMatches = result.requirementMatches.filter((m) =>
    ["education", "certification", "license", "language", "eligibility"].includes(m.requirement.category)
  );

  return (
    <div className="space-y-5" data-testid="qualifications-panel">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Education Alignment</div>
          <div className="text-lg font-bold text-foreground mt-1 capitalize">{exp.educationAlignment.replace(/_/g, " ")}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Certification Alignment</div>
          <div className="text-lg font-bold text-foreground mt-1 capitalize">{exp.certificationAlignment.replace(/_/g, " ")}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Explicit Eligibility</div>
          <div className="text-lg font-bold text-foreground mt-1">
            {exp.eligibilityMet === true ? "Confirmed" : exp.eligibilityMet === false ? "Not Met" : jd?.explicitEligibility.length ? "Unconfirmed" : "Not Specified"}
          </div>
        </div>
      </div>

      {/* Logical Alternatives & JD Qualification Checks */}
      {qualMatches.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-5 space-y-3">
          <h3 className="text-base font-semibold text-foreground">JD Qualification & Alternative Checks</h3>
          <div className="divide-y divide-border rounded-lg border border-border">
            {qualMatches.map((m) => {
              const ok = ["direct_match", "equivalent_match", "contextually_supported"].includes(m.classification);
              return (
                <div key={m.requirementId} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5">
                    <div className="font-medium text-foreground flex items-center gap-1.5">
                      {ok ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> : <HelpCircle className="h-3.5 w-3.5 text-amber-500" />}
                      {m.requirement.originalText}
                    </div>
                    {m.requirement.alternatives.length > 0 && (
                      <div className="text-[11px] text-primary">
                        Logical OR alternatives: {m.requirement.alternatives.join(" OR ")}
                      </div>
                    )}
                    <div className="text-[11px] text-muted-foreground">{m.explanation}</div>
                  </div>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded border border-border bg-muted/50 shrink-0">
                    {m.classification.replace(/_/g, " ")}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-muted-foreground">
            Only add degrees, certifications, or licenses that you genuinely hold.
          </p>
        </div>
      )}

      {/* Candidate Extracted Credentials */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-border bg-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">Extracted Education</h3>
          </div>
          {education.length === 0 ? (
            <p className="text-xs text-muted-foreground">No education entries extracted.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {education.map((e) => (
                <div key={e.id} className="rounded-lg border border-border p-2.5">
                  <div className="font-medium text-foreground">{e.degree.value}</div>
                  <div className="text-muted-foreground">{e.institution.value} · Level: {e.normalizedLevel.replace(/_/g, " ")}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border bg-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-emerald-500" />
            <h3 className="text-sm font-semibold text-foreground">Certifications, Licenses & Languages</h3>
          </div>
          {certifications.length === 0 && professionalLicenses.length === 0 && languages.length === 0 ? (
            <p className="text-xs text-muted-foreground">No certifications, licenses, or languages extracted.</p>
          ) : (
            <ul className="space-y-1.5 text-xs text-foreground">
              {certifications.map((c) => <li key={c.id}>• Cert: {c.name.value}</li>)}
              {professionalLicenses.map((l) => <li key={l.id}>• License: {l.name.value}</li>)}
              {languages.map((lang, idx) => <li key={idx}>• Language: {lang.language.value}</li>)}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
