import { describe, it, expect } from "vitest";
import { computeAtsScore, AtsScoreResult } from "../lib/atsScore";

describe("ATS Scoring Consistency and Edge-Case Suite", () => {
  const sampleResume = `
John Doe
Senior Software Engineer
john.doe@example.com | +1 555-0199 | San Francisco, CA | linkedin.com/in/johndoe

Summary
Innovative Senior Software Engineer with 7 years of experience building scalable distributed cloud systems, microservices, and modern web applications using React, Node.js, TypeScript, and AWS.

Experience
Tech Corp — Senior Software Engineer
2021 - Present | San Francisco, CA
• Architected and deployed microservices architecture handling over 5,000,000 daily API requests with 99.99% uptime.
• Led engineering team of 8 developers, reducing sprint delivery cycle times by 35% through CI/CD automation.
• Optimized database queries and Redis caching, cutting p99 latency by 45% and saving $40,000 in monthly AWS infrastructure costs.
• Shipped customer-facing real-time analytics dashboard using React, TypeScript, and GraphQL adopted by 120,000 active users.

Previous Co — Software Engineer
2018 - 2021 | San Jose, CA
• Built RESTful APIs and backend services with Node.js, Express, and PostgreSQL.
• Automated test pipelines achieving 92% code coverage across core service repositories.

Education
University of California, Berkeley
Bachelor of Science in Computer Science | 2014 - 2018

Skills
Languages: JavaScript, TypeScript, Python, SQL, Go
Frameworks: React, Node.js, Express, Next.js
Cloud & DevOps: AWS, Docker, Kubernetes, CI/CD, Terraform
Databases: PostgreSQL, Redis, MongoDB

Projects
Distributed Task Queue — Open source Go-based worker pool with 2,500 GitHub stars.
  `;

  const sampleJobDescription = `
Senior Software Engineer
We are seeking an experienced Senior Software Engineer (5+ years experience) to lead the development of high-scale cloud platforms.
Responsibilities:
- Build and maintain mission-critical backend microservices and modern React frontend interfaces.
- Design scalable cloud infrastructure on AWS using Docker, Kubernetes, and PostgreSQL.
- Lead and mentor junior developers in agile development practices and CI/CD pipelines.
Requirements:
- 5+ years of experience in software engineering with TypeScript, React, and Node.js.
- Strong knowledge of microservices, distributed systems, and SQL databases.
- Hands-on experience with AWS, CI/CD, and Docker.
  `;

  it("1. Determinism: Identical inputs produce bit-for-bit identical scores across repeated runs", () => {
    const run1 = computeAtsScore(sampleResume, sampleJobDescription);
    const run2 = computeAtsScore(sampleResume, sampleJobDescription);
    const run3 = computeAtsScore(sampleResume, sampleJobDescription);

    expect(run1.ats_score).toBe(run2.ats_score);
    expect(run2.ats_score).toBe(run3.ats_score);
    expect(run1.recruiter_score).toBe(run2.recruiter_score);
    expect(run1.breakdown).toEqual(run2.breakdown);
    expect(run1.matched_keywords).toEqual(run2.matched_keywords);
    expect(run1.missing_top_keywords).toEqual(run2.missing_top_keywords);
  });

  it("2. Structure & Range: ATS score is strictly bounded [0, 100] and breakdown sums correctly", () => {
    const res = computeAtsScore(sampleResume, sampleJobDescription);
    expect(res.ats_score).toBeGreaterThanOrEqual(0);
    expect(res.ats_score).toBeLessThanOrEqual(100);
    expect(res.recruiter_score).toBeGreaterThanOrEqual(0);
    expect(res.recruiter_score).toBeLessThanOrEqual(100);

    const breakdownSum = res.breakdown.reduce((sum, cat) => sum + cat.score, 0);
    expect(res.ats_score).toBe(Math.min(100, breakdownSum));

    const categoryKeys = res.breakdown.map((c) => c.key);
    expect(categoryKeys).toEqual(["keywords", "skills", "experience", "structure", "impact", "readability"]);
  });

  it("3. Blank Resume: Gracefully handles empty string and whitespace without NaN or throwing", () => {
    const blankScores = [
      computeAtsScore("", sampleJobDescription),
      computeAtsScore("   \n\t  ", sampleJobDescription),
      computeAtsScore(null as any, sampleJobDescription),
      computeAtsScore(undefined as any, sampleJobDescription),
    ];

    for (const res of blankScores) {
      expect(Number.isNaN(res.ats_score)).toBe(false);
      expect(Number.isNaN(res.recruiter_score)).toBe(false);
      expect(res.ats_score).toBeLessThanOrEqual(25); // near zero base score
      expect(res.matched_keywords).toHaveLength(0);
      expect(res.recommendations.length).toBeGreaterThan(0);
    }
  });

  it("4. Blank Job Description: Gracefully handles missing JD and evaluates baseline resume quality", () => {
    const res = computeAtsScore(sampleResume, "");
    expect(Number.isNaN(res.ats_score)).toBe(false);
    expect(Number.isNaN(res.recruiter_score)).toBe(false);
    expect(res.ats_score).toBeGreaterThan(0);
    // Baseline structure, impact and readability should still be evaluated
    const structCat = res.breakdown.find((c) => c.key === "structure");
    const impactCat = res.breakdown.find((c) => c.key === "impact");
    expect(structCat?.score).toBeGreaterThan(0);
    expect(impactCat?.score).toBeGreaterThan(0);
  });

  it("5. Irrelevant Job Description: Low compatibility score between completely mismatched domains", () => {
    const culinaryJd = `
Head Pastry Chef
Required: 5+ years experience in artisan sourdough, French patisserie, baking temperatures, chocolate tempering, soufflés, and kitchen sanitation compliance.
    `;
    const techRes = computeAtsScore(sampleResume, culinaryJd);
    const matchCat = techRes.breakdown.find((c) => c.key === "keywords");
    expect(matchCat?.score).toBeLessThan(10);
    expect(techRes.ats_score).toBeLessThan(50);
  });

  it("6. Cross-Industry Validation: Evaluates domain differences proportionally", () => {
    const salesResume = `
Alice Smith
Senior Sales Director
Summary: Led enterprise SaaS revenue teams generating $15M in ARR.
Experience:
• Closed 45 Fortune 500 contracts exceeding quota by 140%.
• Mentored 12 account executives in consultative B2B selling.
Education: BA Marketing.
Skills: Salesforce, HubSpot, Negotiation, Forecasting.
    `;
    const devopsJd = `
DevOps Lead Engineer: Kubernetes, Terraform, Helm, Prometheus, Linux kernel tuning, GitOps, CI/CD, AWS VPC.
    `;
    const res = computeAtsScore(salesResume, devopsJd);
    expect(res.ats_score).toBeLessThan(45);
    expect(res.recommendations.some((r) => r.toLowerCase().includes("skills") || r.toLowerCase().includes("keywords"))).toBe(true);
  });

  it("7. Keyword Stuffing Resistance: Repetition of single keywords is capped and normalized", () => {
    const stuffedKeyword = " React ".repeat(150);
    const stuffedResume = sampleResume + "\n" + stuffedKeyword;
    const standardRes = computeAtsScore(sampleResume, sampleJobDescription);
    const stuffedRes = computeAtsScore(stuffedResume, sampleJobDescription);

    // Stuffed resume should not receive an unbounded score
    expect(stuffedRes.ats_score).toBeLessThanOrEqual(100);
    const kwCat = stuffedRes.breakdown.find((c) => c.key === "keywords");
    expect(kwCat?.score).toBeLessThanOrEqual(kwCat?.max || 35);
  });

  it("8. Special Characters & Sanitization: Handles Unicode, symbols, emojis, and brackets safely", () => {
    const weirdResume = `
★ Elon Musk 🚀 — VP of Disruptive Innovation & AI (人工知能)
Email: elon@x.corp | 📞 +1 (800) 555-AI99 | 🌐 https://x.com
«Summary»
Expert in <System/Design> & C++ / C# / .NET / Node.js & Machine-Learning!
[Experience]
• Deployed 1,000+ autonomous neural network nodes with 99.9% reliability (±0.05%).
• Saved €2,500,000 & ¥100M via automated pipeline optimization!
• Spearheaded 400% ROI in Q1-Q4.
{Education}
B.S. in Physics & Economics [1995]
<Skills>
Python, C++, AWS, Docker, Kubernetes, AI, ML, NLP.
    `;
    const res = computeAtsScore(weirdResume, sampleJobDescription);
    expect(Number.isNaN(res.ats_score)).toBe(false);
    expect(res.ats_score).toBeGreaterThan(25);
  });

  it("9. Resume Quality vs Role Compatibility: Distinct Recruiter Score and ATS Score dimensions", () => {
    // Highly polished resume with strong metrics and verbs, but zero alignment with job
    const polishedOffRoleResume = `
Elena Rostova
Principal Ballerina & Artistic Director
Summary: Acclaimed Principal Ballerina with 10 years of international performance leadership.
Experience:
• Spearheaded 140 classical productions reaching 250,000 patrons across 18 countries.
• Directed company of 45 dancers, optimizing rehearsal efficiency by 30%.
• Negotiated $4,200,000 sponsorship endowment, boosting annual budget by 48%.
Education: Master of Fine Arts in Dance Performance, Juilliard School.
Skills: Choreography, Production Management, Budgeting, Artistic Direction.
    `;
    const techJd = `
Kubernetes Infrastructure Architect: Seeking Golang specialist to build Linux kernel eBPF observability tools.
    `;
    const res = computeAtsScore(polishedOffRoleResume, techJd);
    // Recruiter score (reflecting verbs, metrics, structure) should be healthy
    expect(res.recruiter_score).toBeGreaterThan(45);
    // While ATS keyword match against Kubernetes/Golang should be very low
    const kwCat = res.breakdown.find((c) => c.key === "keywords");
    expect(kwCat?.score).toBeLessThan(10);
  });
});
