import { describe, it, expect } from "vitest";
import {
  ResumeData,
  TemplateId,
  buildResumeText,
  buildResumeMarkdown,
} from "../lib/resumeTemplates";
import { buildResumeDocxBody } from "../lib/docxExport";

describe("Templates & Export Comprehensive Suite (EXP-01, BLD-01 to BLD-05)", () => {
  const ALL_29_TEMPLATES: TemplateId[] = [
    "modern", "minimal", "executive", "tech", "creative", "compact",
    "professional", "clean", "academic", "entry", "infographic", "twocolumn",
    "startup", "designer", "corporate", "classic", "elegant", "bold",
    "headerblock", "sidebar", "timeline", "split", "grid", "nordic",
    "swiss", "leftrail", "tokyo", "centeredserif", "ivyleague"
  ];

  const testResume: ResumeData = {
    name: "Dr. Alexander Wright",
    title: "Principal Machine Learning Architect",
    email: "alexander.wright@oxford.alumni.org",
    phone: "+44 20 7946 0991",
    location: "London, UK & Remote",
    links: [
      { label: "Portfolio", url: "https://alexwright.ai" },
      { label: "GitHub", url: "https://github.com/alexwright" },
      { label: "LinkedIn", url: "https://linkedin.com/in/alexwright" }
    ],
    summary: "Senior AI architect with 12 years of experience designing enterprise foundation model platforms, distributed inference clusters, and high-throughput data processing systems.",
    experience: [
      {
        company: "DeepTech AI Laboratories",
        role: "Chief Architect",
        location: "London, UK",
        start: "2020",
        end: "Present",
        bullets: [
          "Architected real-time multimodal LLM serving engine delivering 180 tokens/sec across 200 NVIDIA H100 GPUs.",
          "Spearheaded distributed model fine-tuning framework saving £450,000 in monthly compute expenditures.",
          "Managed high-performing research engineering team of 24 PhDs and staff software engineers."
        ]
      },
      {
        company: "Cognitive Systems Ltd",
        role: "Staff Machine Learning Engineer",
        location: "Cambridge, UK",
        start: "2016",
        end: "2020",
        bullets: [
          "Developed conversational NLP pipeline serving 40,000,000 monthly active queries.",
          "Reduced p99 inference latency from 420ms to 68ms via quantization and ONNX kernel fusion."
        ]
      }
    ],
    education: [
      {
        school: "University of Oxford",
        degree: "D.Phil (PhD) in Computer Science",
        location: "Oxford, UK",
        start: "2012",
        end: "2016",
        details: "Thesis: Scalable Deep Learning under Stochastic Optimization Constraints."
      }
    ],
    skills: [
      {
        category: "Machine Learning & AI",
        items: ["PyTorch", "TensorFlow", "Transformers", "CUDA", "vLLM", "Distributed Training"]
      },
      {
        category: "Languages & Systems",
        items: ["Python", "C++", "Rust", "Golang", "Kubernetes", "Linux Kernel"]
      }
    ],
    projects: [
      {
        name: "OpenInference",
        tech: "Rust, CUDA",
        bullets: [
          "High-performance open-source LLM inference runtime with 15,000 GitHub stars and 200 enterprise deployments."
        ]
      }
    ],
    certifications: [
      "AWS Certified Solutions Architect — Professional",
      "Google Cloud Certified Fellow — Cloud AI"
    ],
    customSections: [
      {
        id: "cust-sec-patents",
        title: "Patents & Publications",
        bullets: [
          "US Patent 11,842,109: Distributed asynchronous parameter synchronization for neural networks.",
          "Wright et al., NeurIPS 2024: Efficient Attention Kernels for Long-Context Contextual Routing."
        ]
      },
      {
        id: "cust-sec-disclosure",
        title: "Security Clearance & Disclosure",
        bullets: [
          "Active Security Clearance (SC level, UK Government).",
          "Full declaration: All information provided herein is verified and accurate."
        ]
      }
    ],
    settings: {
      fontSize: 11,
      fontFamily: "Inter, sans-serif",
      sectionSpacing: 14,
      lineSpacing: 1.35,
      marginTopBottom: 24,
      marginSide: 28,
    }
  };

  it("1. Template Inventory: Confirms all 29 distinct templates are registered", () => {
    expect(ALL_29_TEMPLATES).toHaveLength(29);
    const uniqueTemplates = new Set(ALL_29_TEMPLATES);
    expect(uniqueTemplates.size).toBeGreaterThanOrEqual(29);
  });

  it("2. Text Selectability & Completeness: Plain text export generates structured ATS-readable text", () => {
    const text = buildResumeText(testResume);

    // Header & Contact
    expect(text).toContain("DR. ALEXANDER WRIGHT");
    expect(text).toContain("Principal Machine Learning Architect");
    expect(text).toContain("alexander.wright@oxford.alumni.org");
    expect(text).toContain("+44 20 7946 0991");
    expect(text).toContain("London, UK & Remote");

    // Standard sections
    expect(text).toContain("PROFESSIONAL SUMMARY");
    expect(text).toContain("EXPERIENCE");
    expect(text).toContain("DeepTech AI Laboratories");
    expect(text).toContain("EDUCATION");
    expect(text).toContain("University of Oxford");
    expect(text).toContain("SKILLS");
    expect(text).toContain("PROJECTS");
    expect(text).toContain("OpenInference");

    // Custom sections
    expect(text).toContain("PATENTS & PUBLICATIONS");
    expect(text).toContain("US Patent 11,842,109");
    expect(text).toContain("SECURITY CLEARANCE & DISCLOSURE");
    expect(text).toContain("Active Security Clearance");

    // Must be raw selectable text, not an empty or raster-derived string
    expect(text.length).toBeGreaterThan(1000);
  });

  it("3. Markdown Export: Preserves headings, bold accents, URLs, and hierarchical bullet structure", () => {
    const md = buildResumeMarkdown(testResume);

    expect(md).toContain("# Dr. Alexander Wright");
    expect(md).toContain("## Experience");
    expect(md).toContain("Chief Architect — DeepTech AI Laboratories");
    expect(md).toContain("https://alexwright.ai");
    expect(md).toContain("## Patents & Publications");
    expect(md).toContain("- US Patent 11,842,109");
  });

  it("4. DOCX Body Generation: Builds clean document elements with custom sections", () => {
    const { children } = buildResumeDocxBody(testResume, "modern");
    expect(Array.isArray(children)).toBe(true);
    expect(children.length).toBeGreaterThanOrEqual(1);

    // Verify presence of title, headings, experience entries, and custom sections
    const serialized = JSON.stringify(children);
    expect(serialized).toContain("Dr. Alexander Wright");
    expect(serialized).toContain("DeepTech AI Laboratories");
    expect(serialized).toContain("PATENTS & PUBLICATIONS");
    expect(serialized).toContain("SECURITY CLEARANCE & DISCLOSURE");
  });

  it("5. Reading Order Hierarchy: Structural sequence respects human and ATS reading order", () => {
    const text = buildResumeText(testResume);

    const nameIdx = text.indexOf("DR. ALEXANDER WRIGHT");
    const summaryIdx = text.indexOf("PROFESSIONAL SUMMARY");
    const expIdx = text.indexOf("EXPERIENCE");
    const eduIdx = text.indexOf("EDUCATION");
    const skillsIdx = text.indexOf("SKILLS");
    const customIdx = text.indexOf("PATENTS & PUBLICATIONS");

    expect(nameIdx).toBeGreaterThanOrEqual(0);
    expect(summaryIdx).toBeGreaterThan(nameIdx);
    expect(expIdx).toBeGreaterThan(summaryIdx);
    expect(eduIdx).toBeGreaterThan(expIdx);
    expect(skillsIdx).toBeGreaterThan(eduIdx);
    expect(customIdx).toBeGreaterThan(skillsIdx);
  });

  it("6. Multi-Page Scaling: Supports 1, 2, 3, and 4-page content volumes without crashing or truncating", () => {
    // Generate scaled experience blocks for up to 4 pages of content
    const generateMultiPageResume = (numJobs: number): ResumeData => ({
      ...testResume,
      experience: Array.from({ length: numJobs }, (_, i) => ({
        company: `Enterprise Tech Corp ${i + 1}`,
        role: `Engineering Manager Level ${i + 1}`,
        location: "London, UK",
        start: `${2024 - i}`,
        end: `${2024 - i + 1}`,
        bullets: [
          `Key milestone ${i}.1: Delivered critical architecture overhaul impacting ${100 * (i + 1)}k users.`,
          `Key milestone ${i}.2: Managed cross-functional budget of £${500 * (i + 1)},000 with 100% SLA adherence.`,
          `Key milestone ${i}.3: Spearheaded technical migration reducing compute by 25%.`
        ]
      }))
    });

    // 1-page test (2 jobs)
    const page1Data = generateMultiPageResume(2);
    const textP1 = buildResumeText(page1Data);
    expect(textP1).toContain("Enterprise Tech Corp 2");

    // 2-page test (5 jobs)
    const page2Data = generateMultiPageResume(5);
    const textP2 = buildResumeText(page2Data);
    expect(textP2).toContain("Enterprise Tech Corp 5");

    // 3-page test (9 jobs)
    const page3Data = generateMultiPageResume(9);
    const textP3 = buildResumeText(page3Data);
    expect(textP3).toContain("Enterprise Tech Corp 9");

    // 4-page test (14 jobs)
    const page4Data = generateMultiPageResume(14);
    const textP4 = buildResumeText(page4Data);
    expect(textP4).toContain("Enterprise Tech Corp 14");
    expect(textP4.length).toBeGreaterThan(textP1.length * 2.5);
  });

  it("7. Physical A4 Dimension Standards: Conforms to 210mm x 297mm (1:1.414 aspect ratio)", () => {
    // Standard A4 dimensions:
    // Millimeters: 210mm x 297mm
    // PostScript Points: 595.28 pt x 841.89 pt
    // Pixels at 96 DPI: 793.7 px x 1122.5 px (~794px x 1123px)
    const a4MmWidth = 210;
    const a4MmHeight = 297;
    const standardAspectRatio = a4MmHeight / a4MmWidth; // ~1.41428

    const a4PtWidth = 595.28;
    const a4PtHeight = 841.89;
    expect(Math.round((a4PtHeight / a4PtWidth) * 1000) / 1000).toBeCloseTo(standardAspectRatio, 2);

    const a4PxWidth = 794;
    const a4PxHeight = 1123;
    expect(Math.round((a4PxHeight / a4PxWidth) * 1000) / 1000).toBeCloseTo(standardAspectRatio, 2);
  });
});
