import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MousePointer2, Palette, Check, X, RotateCcw, GripVertical, ArrowUp, ArrowDown } from "lucide-react";
import { toast } from "sonner";
import { ResumeContextMenu, ContextMenuPosition } from "../components/ResumeContextMenu";
import {
  applyFormatToSelection,
  copyFormatFromSelection,
  pasteFormatToSelection,
  describeFormat,
  TextFormat,
} from "./richFormat";
import {
  HarvardClassicPreview,
  IndianMbaPlacementPreview,
  IndianFresherPreview,
  IbConsultingPreview,
  TechSpecialistPreview,
  AcademicCvPreview,
} from "./templates/p4cTemplates";


export function saveBlob(blob: Blob, filename: string) {
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  }
}

/** Canonical ISO A4 Portrait Dimensions (Single Source of Truth across Preview & PDF Export) */
export const A4_WIDTH_PX = 794; // 210mm at 96 CSS DPI
export const A4_HEIGHT_PX = 1123; // 297mm at 96 CSS DPI (794 * 297 / 210 = 1122.94 ≈ 1123px)
export const A4_RATIO = 297 / 210; // 1.414285714
export const A4_WIDTH_PT = 595.28; // 210mm at 72 PDF points/in
export const A4_HEIGHT_PT = 841.89; // 297mm at 72 PDF points/in




export interface ResumeSettings {
  fontSize?: number;
  headingSize?: number;
  fontFamily?: string;
  textOpacity?: number;
  primaryColor?: string;
  accentColor?: string;
  headerBg?: string;
  sidebarBg?: string;
  skillsLayout?: "horizontal" | "columns" | "vertical";
  sectionSpacing?: number;
  paragraphSpacing?: number;
  lineSpacing?: number;
  marginTopBottom?: number;
  marginSide?: number;
  paragraphIndent?: number;
  sections?: Partial<Record<ResumeSectionKey, SectionStyle>>;
  sectionOrder?: string[];
  hiddenSections?: string[];
  paperSize?: "A4" | "LETTER";
  customSectionTitles?: Partial<Record<string, string>>;
  photoSize?: number;
  logoSize?: number;
  photoAlign?: "left" | "center" | "right";
  photoOffsetX?: number;
  photoOffsetY?: number;
  logoAlign?: "left" | "center" | "right";
  logoOffsetX?: number;
  logoOffsetY?: number;
}

export interface CustomResumeSection {
  id: string;
  title: string;
  content?: string;
  bullets?: string[];
}

export interface ResumeData {
  name: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  links: { label: string; url: string }[];
  summary: string;
  experience: { company: string; role: string; location: string; start: string; end: string; bullets: string[] }[];
  leadership?: { role: string; organization: string; location?: string; start?: string; end?: string; bullets: string[] }[];
  education: { school: string; degree: string; location: string; start: string; end: string; details: string }[];
  projects: { name: string; tech: string; bullets: string[] }[];
  skills: { category: string; items: string[] }[];
  certifications: string[];
  customSections?: CustomResumeSection[];
  photoUrl?: string;
  logoUrl?: string;
  settings?: ResumeSettings;

  _isPolished?: boolean;
}

export type ResumeSectionKey =
  | "headings" | "summary" | "experience" | "leadership" | "education" | "skills" | "projects" | "certifications";


export interface SectionStyle {
  fontSize?: number;
  fontFamily?: string;
  bold?: boolean;
  italic?: boolean;
  letterSpacing?: number;
}

export const RESUME_SECTIONS: { key: ResumeSectionKey; label: string }[] = [
  { key: "headings", label: "Section headings" },
  { key: "summary", label: "Summary" },
  { key: "experience", label: "Experience" },
  { key: "leadership", label: "Leadership Experience" },
  { key: "education", label: "Education" },
  { key: "skills", label: "Skills" },
  { key: "projects", label: "Projects" },
  { key: "certifications", label: "Certifications" },
];



export type TemplateId =
  | "modern" | "classic" | "compact" | "executive" | "creative" | "minimal"
  | "timeline" | "elegant" | "sidebar-dark" | "photo-header"
  | "centered-serif" | "banner-photo" | "teal-left" | "photo-grid" | "logo-boxed"
  | "nordic" | "ivy-league" | "tech-dark"
  | "monogram-blue-frame" | "emerald-timeline" | "hexagon-editorial" | "slate-node-timeline"
  | "centered-dual-column" | "teal-duo-banner" | "taupe-header-split" | "amber-ribbon"
  | "slate-frame-sidebar" | "burgundy-boxed-monogram"
  | "christ-template"
  | "harvard-classic" | "indian-mba-placement" | "indian-fresher"
  | "ib-consulting" | "tech-specialist" | "academic-cv";

export interface TemplateDefinition {
  id: TemplateId;
  name: string;
  desc: string;
  tag?: string;
  category?: "popular" | "modern" | "ats" | "executive" | "creative" | "academic";
  previewUrl?: string;
}

export const SAMPLE_RESUME_DATA: ResumeData = {
  name: "Asha Rao",
  title: "Senior Software Engineer",
  email: "asha.rao@example.com",
  phone: "+91 98765 43210",
  location: "Bangalore, India",
  links: [
    { label: "LinkedIn", url: "linkedin.com/in/asharao-sample" },
    { label: "GitHub", url: "github.com/asharao-sample" }
  ],
  summary: "Results-driven Senior Software Engineer with 6+ years of experience architecting high-scale distributed systems and modern web applications. Proven track record in leading engineering teams, improving frontend latency, and shipping AI-powered platforms.",
  experience: [
    {
      company: "Tech Solutions Inc.",
      role: "Senior Full Stack Developer",
      location: "Bangalore",
      start: "2021",
      end: "Present",
      bullets: [
        "Led the migration of legacy architecture to modern microservices, improving system reliability by 40%.",
        "Mentored a team of 5 junior developers, fostering a culture of clean code and rigorous testing.",
        "Optimized frontend performance, reducing page load times by 50% across the main product suite."
      ]
    },
    {
      company: "Innovate Web Systems",
      role: "Software Developer",
      location: "Chennai",
      start: "2018",
      end: "2021",
      bullets: [
        "Developed and maintained critical customer-facing features using React, TypeScript, and Node.js.",
        "Implemented automated CI/CD pipelines, reducing deployment errors by 30%.",
        "Collaborated with design teams to ensure pixel-perfect implementation of UI/UX requirements."
      ]
    }
  ],
  leadership: [
    {
      role: "President & Lead Organizer",
      organization: "Cloud & Open Source Community",
      location: "Bangalore",
      start: "2019",
      end: "2021",
      bullets: [
        "Organized national annual hackathon with 400+ participants and 20 industry tech speakers.",
        "Conducted 12+ hands-on technical workshops on cloud architectures and DevOps."
      ]
    }
  ],
  education: [
    {
      school: "National Institute of Technology",
      degree: "Bachelor of Technology in Computer Science",
      location: "India",
      start: "2014",
      end: "2018",
      details: "Graduated with Honors. Specialized in Distributed Systems."
    }
  ],
  projects: [
    {
      name: "ResumeShot AI",
      tech: "React, Supabase, Tailwind CSS",
      bullets: [
        "Built a high-performance resume builder with real-time AI optimization and instant formatting.",
        "Integrated multi-format export engine supporting pixel-perfect PDF and DOCX."
      ]
    }
  ],
  skills: [
    { category: "Languages", items: ["TypeScript", "JavaScript", "Python", "SQL", "Go"] },
    { category: "Frameworks & Libraries", items: ["React", "Next.js", "Node.js", "Express", "Tailwind CSS"] },
    { category: "Cloud & Tools", items: ["Docker", "AWS", "Git", "Kubernetes", "PostgreSQL"] }
  ],
  certifications: ["AWS Certified Solutions Architect", "Google Professional Cloud Developer"],
  settings: {
    fontSize: 11,
    headingSize: 14,
    fontFamily: "Arial, sans-serif",
    sectionSpacing: 16,
    paragraphSpacing: 6,
    lineSpacing: 1.35,
    marginTopBottom: 0,
    marginSide: 0,
    paragraphIndent: 0,
    sections: {}
  }
};

export const TEMPLATES: TemplateDefinition[] = [
  {
    id: "modern",
    name: "Modern Professional",
    desc: "Clean sidebar layout with emerald accents, ideal for technology and design roles.",
    tag: "Most Popular",
    category: "popular",
  },
  {
    id: "classic",
    name: "Classic ATS-Optimized",
    desc: "Single-column format designed for maximum compatibility with tracking systems.",
    tag: "ATS Friendly",
    category: "ats",
  },
  {
    id: "compact",
    name: "Compact Density",
    desc: "High-density clean single column, ideal for technical resumes and 1-page limits.",
    tag: "Compact",
    category: "modern",
  },
  {
    id: "executive",
    name: "Executive Serif",
    desc: "Distinguished typography with amber-toned headers for senior leadership positions.",
    tag: "Senior Roles",
    category: "executive",
  },
  {
    id: "creative",
    name: "Creative Indigo",
    desc: "Bold gradient header and two-column structure for marketing and creative professionals.",
    tag: "Creative",
    category: "creative",
  },
  {
    id: "minimal",
    name: "Ultra Minimal",
    desc: "Sophisticated use of whitespace and light weights for a modern, airy aesthetic.",
    tag: "Minimal",
    category: "modern",
  },
  {
    id: "timeline",
    name: "Timeline Rail",
    desc: "Left date rail with teal accents, perfect for showing clear career progression.",
    tag: "Timeline",
    category: "modern",
  },
  {
    id: "elegant",
    name: "Warm Editorial",
    desc: "Centered serif header with warm stone tones and refined editorial typography.",
    tag: "Editorial",
    category: "executive",
  },
  {
    id: "sidebar-dark",
    name: "Dark Sidebar Pro",
    desc: "Deep teal right sidebar with avatar, structured summary, and visual chips.",
    tag: "Sidebar",
    category: "modern",
  },
  {
    id: "photo-header",
    name: "Header Slate & Photo",
    desc: "Slate header banner with avatar circle and balanced 2-column layout.",
    tag: "Photo Ready",
    category: "creative",
  },
  {
    id: "centered-serif",
    name: "Centered Classic Serif",
    desc: "Alexander Taylor style with clean dividing rules and centered classic header.",
    tag: "Traditional",
    category: "ats",
  },
  {
    id: "banner-photo",
    name: "Navy Banner Modern",
    desc: "Navy header banner with profile initials badge and achievement highlights.",
    tag: "Modern",
    category: "modern",
  },
  {
    id: "teal-left",
    name: "Teal Split Sidebar",
    desc: "Solid teal left rail with achievement stars and crisp white main section.",
    tag: "Split View",
    category: "modern",
  },
  {
    id: "photo-grid",
    name: "Grid & Highlights",
    desc: "Centered header with 3-column key achievement boxes and clean timeline.",
    tag: "Visual Grid",
    category: "creative",
  },
  {
    id: "logo-boxed",
    name: "Brand Boxed",
    desc: "Centered header with company initial badges for clear brand recognition.",
    tag: "Branded",
    category: "ats",
  },
  {
    id: "nordic",
    name: "Nordic Crisp Minimal",
    desc: "Clean Scandinavian aesthetic with slate-gray accents, pill tags, and sleek lines.",
    tag: "New",
    category: "modern",
  },
  {
    id: "ivy-league",
    name: "Ivy League Academic",
    desc: "Prestigious academic serif layout with centered header and formal divider rules.",
    tag: "Academic",
    category: "academic",
  },
  {
    id: "tech-dark",
    name: "Modern Tech Lead",
    desc: "Dark charcoal slate header, cyan tech accents, and monospace code-styled skills.",
    tag: "Tech Lead",
    category: "modern",
  },
  {
    id: "monogram-blue-frame",
    name: "Classic Monogram Blue Frame",
    desc: "Centered circular monogram avatar, royal blue border frame, and 2-column experience split.",
    tag: "Framed",
    category: "popular",
  },
  {
    id: "emerald-timeline",
    name: "Emerald Left Timeline",
    desc: "High-converting ResumeNow style with two-tone header, left date timeline, and 2-column skills grid.",
    tag: "ATS Friendly",
    category: "popular",
  },
  {
    id: "hexagon-editorial",
    name: "Hexagon Monogram Editorial",
    desc: "Geometric hexagon initials badge, blue serif headline, and 35/65 split two-column layout.",
    tag: "Editorial",
    category: "executive",
  },
  {
    id: "slate-node-timeline",
    name: "Slate Node Timeline Spine",
    desc: "Dark slate header bar, boxed contact strip, and central dot-spine timeline layout.",
    tag: "Executive",
    category: "executive",
  },
  {
    id: "centered-dual-column",
    name: "Centered Minimalist Dual-Column",
    desc: "Clean centered title, dual-column balanced layout, and right-aligned dates.",
    tag: "Minimalist",
    category: "modern",
  },
  {
    id: "teal-duo-banner",
    name: "Teal Duo-Tone Executive",
    desc: "Charcoal & teal top banner with left-aligned section labels and right-aligned content.",
    tag: "Executive",
    category: "executive",
  },
  {
    id: "taupe-header-split",
    name: "Warm Taupe Executive Split",
    desc: "Warm sand/taupe header block with clean vertical divider and left section labels.",
    tag: "Editorial",
    category: "executive",
  },
  {
    id: "amber-ribbon",
    name: "Amber Gold Ribbon Classic",
    desc: "Golden amber accent ribbon, two-tone bold name, and deep wine section headers.",
    tag: "Classic",
    category: "ats",
  },
  {
    id: "slate-frame-sidebar",
    name: "Slate Frame Modern Sidebar",
    desc: "Full slate border frame, compact 35% left sidebar for skills & education, and spacious experience column.",
    tag: "Framed",
    category: "modern",
  },
  {
    id: "burgundy-boxed-monogram",
    name: "Burgundy Boxed Monogram",
    desc: "Square monogram box, deep burgundy header banner, contact icon strip, and dual-column structure.",
    tag: "Executive",
    category: "executive",
  },
  {
    id: "christ-template",
    name: "University & Campus Format",
    desc: "Structured campus placement & academic format supporting educational qualification details, skills, projects, and optional user-provided photo or institution logo.",
    tag: "University",
    category: "academic",
  },
  {
    id: "harvard-classic",
    name: "Harvard-Style Professional",
    desc: "Traditional single-column layout with crisp horizontal rules, right-aligned dates, and restrained finance/consulting hierarchy.",
    tag: "Consulting",
    category: "ats",
  },
  {
    id: "indian-mba-placement",
    name: "Indian MBA Placement",
    desc: "Structured academic qualification table (Degree, Institution/Board, Year, CGPA/%) with Summer Internships, Projects, and PORs.",
    tag: "MBA Campus",
    category: "academic",
  },
  {
    id: "indian-fresher",
    name: "Indian Undergraduate / Fresher",
    desc: "Education-first layout highlighting academic scores, internships, capstone projects, skills, and leadership without requiring a photo.",
    tag: "Fresher",
    category: "ats",
  },
  {
    id: "ib-consulting",
    name: "Investment Banking & Advisory",
    desc: "Dense single-column layout with crisp 10pt typography, right-aligned dates, and achievement-focused deal/impact bullets.",
    tag: "Finance",
    category: "classic" as any,
  },
  {
    id: "tech-specialist",
    name: "Technology Specialist",
    desc: "Engineering-focused single-column layout featuring technical skills matrix, GitHub/portfolio links, experience, and system projects.",
    tag: "Engineering",
    category: "modern",
  },
  {
    id: "academic-cv",
    name: "Academic & Research CV",
    desc: "Multi-page-ready academic CV highlighting qualifications, publications, research, conferences, teaching, and memberships.",
    tag: "Research CV",
    category: "academic",
  },
];


/* ---------- Inline editable primitive ---------- */
const RICH_TAG = /<\/?(b|i|u|s|strong|em|span|font|mark|sub|sup|a|br|div|p|ul|ol|li)\b[^>]*>/i;
const FORMAT_TAG = /<(b|i|u|s|strong|em|span|font|mark|sub|sup|a)\b/i;

/** Undo HTML escaping in plain text, including text escaped several times by older saved resumes. */
function decodeEntities(text: string): string {
  let out = text;
  for (let i = 0; i < 6; i++) {
    const next = out
      .replace(/&nbsp;/g, " ")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, "&");
    if (next === out) break;
    out = next;
  }
  return out;
}

/** The markup to show for a stored value: formatted values are HTML, everything else is literal text. */
export function editableValueToHtml(value?: string | null): string {
  const v = value === undefined || value === null || /^(undefined|null|NaN|Invalid Date)$/.test(value) ? "" : String(value);
  return RICH_TAG.test(v) ? v : escapeHtml(decodeEntities(v));
}

/** Read an edited element back: plain text unless the user applied formatting. */
export function readEditableValue(el: HTMLElement, multiline = false): string {
  const newline = multiline ? "\n" : " ";
  const html = el.innerHTML
    .replace(/<div><br\s*\/?><\/div>/gi, newline)
    .replace(/<(div|p)\b[^>]*>/gi, newline)
    .replace(/<\/(div|p)>/gi, "")
    .replace(/<br\s*\/?>/gi, newline)
    .replace(/\u200B/g, "");
  const value = FORMAT_TAG.test(html)
    ? html.replace(/&nbsp;/g, " ")
    : decodeEntities(html.replace(/<[^>]*>/g, "")).replace(/\u00A0/g, " ");
  return multiline ? value.trim() : value.replace(/\s+/g, " ").trim();
}

export const Editable = React.memo(function Editable({
  value, onChange, className, as = "span", multiline = false, style
}: {
  value: string;
  onChange?: (v: string) => void;
  className?: string;
  as?: any;
  multiline?: boolean;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLElement>(null);
  const html = editableValueToHtml(value);
  // React must never re-render this text: replacing it while someone types moves the caret to the start.
  const initialHtml = useRef({ __html: html });
  const ownEdit = useRef(false);
  const [blurCount, setBlurCount] = useState(0);

  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const isTyping = ownEdit.current && document.activeElement === el;
    ownEdit.current = false;
    if (!isTyping && el.innerHTML !== html) el.innerHTML = html;
  }, [html, blurCount]);

  const editable = !!onChange;
  const Tag: any = as;

  const emit = (el: HTMLElement, leaving = false) => {
    const next = readEditableValue(el, multiline);
    if (next === value) return;
    // Many templates hide a field once it is empty, so an emptied field is only saved when the user leaves it.
    if (!next && !leaving) return;
    ownEdit.current = true;
    onChange!(next);
  };

  return (
    <Tag
      ref={ref}
      contentEditable={editable}
      suppressContentEditableWarning
      className={
        (className || "") +
        (editable
          ? " outline-none focus:bg-primary/5 focus:ring-1 focus:ring-primary/40 rounded px-0.5"
          : "")
      }
      style={{ ...style, cursor: editable ? "text" : "default" }}
      onPointerDown={(e: React.PointerEvent) => {
        if (editable) {
          // Check if we are already focused. If not, don't stop propagation immediately
          // to allow the drag handle to work if they are dragging by the handle.
          // react-beautiful-dnd drag handle has its own listener.
          const isFocused = document.activeElement === ref.current;
          if (isFocused) e.stopPropagation();
        }
      }}
      onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => {
        if (!editable) return;

        // If in that row nothing is there (no letter, nothing), clicking Backspace makes the row disappear
        if (e.key === "Backspace") {
          const el = ref.current;
          if (el) {
            const raw = (el.innerText || el.textContent || "").replace(/[\u200B-\u200D\uFEFF\u00A0\s•\-\*]/g, "");
            if (raw === "") {
              e.preventDefault();
              el.innerHTML = "";
              onChange?.("");
              const editables = Array.from(document.querySelectorAll('[contenteditable="true"]')) as HTMLElement[];
              const idx = editables.indexOf(el);
              if (idx > 0) {
                const prev = editables[idx - 1];
                prev.focus();
                const sel = window.getSelection();
                if (sel) {
                  const r = document.createRange();
                  r.selectNodeContents(prev);
                  r.collapse(false);
                  sel.removeAllRanges();
                  sel.addRange(r);
                }
              }
              return;
            }
          }
        }

        // Shortcut: Alt+B, Alt+8, or Ctrl+Shift+8 to toggle bullet point (add or remove)
        if (
          (e.altKey && (e.key === "b" || e.key === "B" || e.key === "8")) ||
          (e.ctrlKey && e.shiftKey && e.key === "8")
        ) {
          e.preventDefault();
          const el = ref.current;
          if (el) {
            const raw = (el.innerText || el.textContent || "").trim();
            const BULLET_REGEX = /^[\s\uFEFF\u00A0]*([•\-\*\u2022\u25E6\u25AA▪\u2013\u2014–—.]|&bull;|&#8226;)\s*/i;
            if (BULLET_REGEX.test(raw)) {
              // Remove bullet point
              el.innerHTML = el.innerHTML.replace(/^([\s\uFEFF\u00A0]|&nbsp;)*([•\-\*\u2022\u25E6\u25AA▪\u2013\u2014–—.]|&bull;|&#8226;)\s*/i, "");
            } else {
              // Add bullet point
              el.innerHTML = "• " + el.innerHTML;
            }
            el.dispatchEvent(new Event("input", { bubbles: true }));
            el.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
          }
          return;
        }

        // Auto convert "- " or "* " to "• " when pressing space
        if (e.key === " ") {
          const sel = window.getSelection();
          if (sel && sel.isCollapsed && sel.anchorNode) {
            const node = sel.anchorNode;
            const offset = sel.anchorOffset;
            const text = node.textContent || "";
            const textBefore = text.slice(0, offset);
            if (/(?:^|[\n\r])[-*]$/.test(textBefore)) {
              e.preventDefault();
              const range = sel.getRangeAt(0);
              range.setStart(node, offset - 1);
              range.deleteContents();
              document.execCommand("insertText", false, "• ");
              return;
            }
          }
        }
      }}
      onInput={editable ? (e: any) => emit(e.currentTarget) : undefined}
      onBlur={
        editable
          ? (e: any) => {
            emit(e.currentTarget, true);
            setBlurCount((n) => n + 1);
          }
          : undefined
      }
      dangerouslySetInnerHTML={initialHtml.current}
    />
  );
});


/** Bullets editor: one <li> per bullet, editable, splits on Enter via onBlur parse. */
export function BulletsEditor({
  bullets, onChange, className,
}: { bullets: string[]; onChange?: (v: string[]) => void; className?: string }) {
  const editable = !!onChange;
  const ref = useRef<HTMLUListElement>(null);
  const text = bullets.join("\n");

  useEffect(() => {
    if (!ref.current) return;
    const isFocused = ref.current.contains(document.activeElement);
    if (isFocused) return;
    const current = Array.from(ref.current.querySelectorAll("li"))
      .map((li) => (li.innerHTML || "").trim())
      .join("\n");
    if (current !== bullets.map(editableValueToHtml).join("\n")) {
      ref.current.innerHTML = bullets.map((b, i) => `<li data-bullet-line="true" data-bullet-index="${i}">${editableValueToHtml(b)}</li>`).join("");
    }
  }, [text, bullets]);

  useEffect(() => {
    const ul = ref.current;
    if (!ul || !onChange) return;
    const handler = (e: CustomEvent<string[]>) => {
      if (e.detail && Array.isArray(e.detail)) {
        onChange(e.detail);
      }
    };
    ul.addEventListener("bullets-update", handler as EventListener);
    return () => ul.removeEventListener("bullets-update", handler as EventListener);
  }, [onChange]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLUListElement>) => {
    if (!editable) return;

    // If in that row nothing is there (no letter, nothing), clicking Backspace makes the row disappear
    if (e.key === "Backspace") {
      const sel = window.getSelection();
      if (!sel || !ref.current) return;
      const li = sel.anchorNode ? (sel.anchorNode instanceof HTMLElement ? sel.anchorNode.closest("li") : sel.anchorNode.parentElement?.closest("li")) : null;
      if (li && ref.current.contains(li)) {
        const raw = (li.textContent || "").replace(/[\u200B-\u200D\uFEFF\u00A0\s•\-\*]/g, "");
        if (raw === "") {
          e.preventDefault();
          const lis = Array.from(ref.current.querySelectorAll("li"));
          const idx = lis.indexOf(li);
          if (idx !== -1) {
            const prevLi = lis[idx - 1] || lis[idx + 1];
            li.remove();
            if (prevLi) {
              prevLi.focus();
              const range = document.createRange();
              range.selectNodeContents(prevLi);
              range.collapse(false);
              sel.removeAllRanges();
              sel.addRange(range);
            }
            const remaining = Array.from(ref.current.querySelectorAll("li"))
              .map((li) => readEditableValue(li))
              .filter(Boolean);
            onChange?.(remaining);
            return;
          }
        }
      }
    }

    // Alt + ArrowUp to move active bullet line up
    if (e.altKey && e.key === "ArrowUp") {
      e.preventDefault();
      const sel = window.getSelection();
      if (!sel || !ref.current) return;
      const li = sel.anchorNode ? (sel.anchorNode instanceof HTMLElement ? sel.anchorNode.closest("li") : sel.anchorNode.parentElement?.closest("li")) : null;
      if (li && ref.current.contains(li)) {
        const lis = Array.from(ref.current.querySelectorAll("li"));
        const idx = lis.indexOf(li);
        if (idx > 0) {
          const newBullets = [...bullets];
          const temp = newBullets[idx];
          newBullets[idx] = newBullets[idx - 1];
          newBullets[idx - 1] = temp;
          onChange?.(newBullets);
        }
      }
      return;
    }

    // Alt + ArrowDown to move active bullet line down
    if (e.altKey && e.key === "ArrowDown") {
      e.preventDefault();
      const sel = window.getSelection();
      if (!sel || !ref.current) return;
      const li = sel.anchorNode ? (sel.anchorNode instanceof HTMLElement ? sel.anchorNode.closest("li") : sel.anchorNode.parentElement?.closest("li")) : null;
      if (li && ref.current.contains(li)) {
        const lis = Array.from(ref.current.querySelectorAll("li"));
        const idx = lis.indexOf(li);
        if (idx !== -1 && idx < lis.length - 1) {
          const newBullets = [...bullets];
          const temp = newBullets[idx];
          newBullets[idx] = newBullets[idx + 1];
          newBullets[idx + 1] = temp;
          onChange?.(newBullets);
        }
      }
      return;
    }

    // Shortcut: Alt+B, Alt+8, or Ctrl+Shift+8 to toggle bullet point (add or remove)
    if (
      (e.altKey && (e.key === "b" || e.key === "B" || e.key === "8")) ||
      (e.ctrlKey && e.shiftKey && e.key === "8")
    ) {
      e.preventDefault();
      const sel = window.getSelection();
      if (!sel || !ref.current) return;
      const li = sel.anchorNode ? (sel.anchorNode instanceof HTMLElement ? sel.anchorNode.closest("li") : sel.anchorNode.parentElement?.closest("li")) : null;
      if (li && ref.current.contains(li)) {
        const raw = (li.innerText || li.textContent || "").trim();
        const BULLET_REGEX = /^[\s\uFEFF\u00A0]*([•\-\*\u2022\u25E6\u25AA▪\u2013\u2014–—.]|&bull;|&#8226;)\s*/i;
        if (BULLET_REGEX.test(raw)) {
          li.innerHTML = li.innerHTML.replace(/^([\s\uFEFF\u00A0]|&nbsp;)*([•\-\*\u2022\u25E6\u25AA▪\u2013\u2014–—.]|&bull;|&#8226;)\s*/i, "");
        } else if (li.style.listStyleType === "none" || li.classList.contains("list-none")) {
          li.style.listStyleType = "";
          li.classList.remove("list-none");
        } else {
          li.style.listStyleType = "none";
          li.classList.add("list-none");
        }
        const lis = Array.from(ref.current.querySelectorAll("li"));
        const textArr = lis.map((li) => readEditableValue(li));
        onChange?.(textArr);
      }
      return;
    }
  };

  return (
    <ul
      ref={ref}
      contentEditable={editable}
      suppressContentEditableWarning
      onKeyDown={handleKeyDown}
      className={
        (className || "") +
        (editable ? " outline-none focus:bg-primary/5 focus:ring-1 focus:ring-primary/40 rounded px-1 min-h-[1em]" : "")
      }
      onInput={
        editable
          ? (e) => {
            const items = Array.from(e.currentTarget.querySelectorAll("li"))
              .map((li) => readEditableValue(li))
              .filter(Boolean);
            onChange!(items);
          }
          : undefined
      }
      onBlur={
        editable
          ? (e) => {
            const items = Array.from(e.currentTarget.querySelectorAll("li"))
              .map((li) => readEditableValue(li))
              .filter(Boolean);
            onChange!(items);
          }
          : undefined
      }
    />
  );
}


function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

export function cloneResumeData(r: ResumeData): ResumeData {
  return JSON.parse(JSON.stringify(r));
}



/* ---------- Update helpers passed down to previews ---------- */
type UpdateFn = ((patch: Partial<ResumeData>) => void) | undefined;

function makeExpUpdater(update: UpdateFn, r: ResumeData, i: number) {
  return (patch: Partial<ResumeData["experience"][number]>) =>
    update?.({ experience: r.experience.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
}
function makeLeadershipUpdater(update: UpdateFn, r: ResumeData, i: number) {
  return (patch: Partial<NonNullable<ResumeData["leadership"]>[number]>) =>
    update?.({ leadership: (r.leadership || []).map((x, j) => (j === i ? { ...x, ...patch } : x)) });
}
function makeEduUpdater(update: UpdateFn, r: ResumeData, i: number) {
  return (patch: Partial<ResumeData["education"][number]>) =>
    update?.({ education: r.education.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
}
function makeProjUpdater(update: UpdateFn, r: ResumeData, i: number) {
  return (patch: Partial<ResumeData["projects"][number]>) =>
    update?.({ projects: r.projects.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
}
function makeSkillUpdater(update: UpdateFn, r: ResumeData, i: number) {
  return (patch: Partial<ResumeData["skills"][number]>) =>
    update?.({ skills: r.skills.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
}
function makeCustomSectionUpdater(update: UpdateFn, r: ResumeData, i: number) {
  return (patch: Partial<NonNullable<ResumeData["customSections"]>[number]>) =>
    update?.({ customSections: (r.customSections || []).map((x, j) => (j === i ? { ...x, ...patch } : x)) });
}

export function getCustomSectionFromKey(r: ResumeData, key: string): { sec: CustomResumeSection; idx: number } | null {
  if (!key.startsWith("custom_") && !key.startsWith("custom-")) return null;
  const customId = key.replace(/^custom[_-]/, "");
  const idx = (r.customSections || []).findIndex(s => s.id === customId || s.id === key || `custom_${s.id}` === key);
  if (idx === -1 || !r.customSections?.[idx]) return null;
  return { sec: r.customSections[idx], idx };
}

export function renderCustomSectionGeneric(
  sec: CustomResumeSection,
  upd: (patch: Partial<CustomResumeSection>) => void,
  update?: UpdateFn
) {
  const hasBullets = sec.bullets && sec.bullets.length > 0;
  return (
    <div className="space-y-1">
      {hasBullets ? (
        <BulletsEditor
          bullets={sec.bullets!}
          onChange={update && (v => upd({ bullets: v, content: v.join("\n") }))}
          className="list-disc pl-4 space-y-0.5 text-[10px]"
        />
      ) : sec.content ? (
        <Editable
          as="p"
          multiline
          value={sec.content}
          onChange={update && (v => upd({ content: v, bullets: v.split("\n").filter(Boolean) }))}
          className="whitespace-pre-wrap leading-relaxed text-[10px]"
        />
      ) : null}
    </div>
  );
}

export function renderStaticCustomSections(
  r: ResumeData,
  update?: UpdateFn,
  options?: {
    headClass?: string;
    lineClass?: string;
    titleClass?: string;
    textClass?: string;
  }
) {
  if (!r.customSections || r.customSections.length === 0) return null;
  return r.customSections.map((sec, idx) => {
    if (!sec.title && !sec.content && (!sec.bullets || sec.bullets.length === 0)) return null;
    const upd = makeCustomSectionUpdater(update, r, idx);
    const key = `custom_${sec.id || idx}`;
    return (
      <section key={key} data-rs-sec="custom" data-rs-key={sec.id?.startsWith("custom_") ? sec.id : key} className="space-y-1.5 mt-3 mb-2">
        <div className={options?.headClass || "font-bold text-xs uppercase tracking-wider text-slate-900 flex items-center gap-2"}>
          <span data-rs-head="1" className={options?.titleClass}>
            <Editable value={sec.title || "CUSTOM SECTION"} onChange={update && (v => upd({ title: v }))} />
          </span>
          {options?.lineClass && <span className={options.lineClass} />}
        </div>
        {renderCustomSectionGeneric(sec, upd, update)}
      </section>
    );
  });
}


/** A skill group category label. Hidden when the category is generic (e.g. "Skills"),
 *  so the section heading isn't repeated for every single skill row. */
export function isGenericSkillCategory(c?: string) {
  return !c || /^(skills?|general|others?|misc|key skills)$/i.test(c.trim());
}

function SkillCat({ value, onChange, className, as, colon }: {
  value: string;
  onChange?: (v: string) => void;
  className?: string;
  as?: any;
  colon?: boolean;
}) {
  if (isGenericSkillCategory(value)) return null;
  return (
    <span className={className}>
      <Editable as={as} value={value} onChange={onChange} className={as ? className : undefined} />
      {colon ? ":" : null}
    </span>
  );
}

/** Normalize skill groups while preserving user-defined distinct groups and multiline formatting. */
export function normalizeResumeSkills<T extends { skills?: { category: string; items: string[] }[]; leadership?: { role: string; organization: string; location?: string; start?: string; end?: string; bullets: string[] }[]; settings?: ResumeSettings }>(r: T): T {
  let res: any = r;
  if (res?.skills?.length) {
    const merged: { category: string; items: string[] }[] = [];
    for (const g of res.skills) {
      const isGeneric = isGenericSkillCategory(g.category);
      const cat = isGeneric ? "Skills" : (g.category || "Skills").trim();
      const rawItems = Array.isArray(g.items) ? g.items : (g.items ? [g.items] : []);
      const items = rawItems
        .map((s: string) => (s || "").replace(/^[•\-\–\—\*\u2022\u25E6\u25AA▪\|\s]+/, "").trim())
        .filter(Boolean);

      if (isGeneric) {
        const existingGeneric = merged.find(m => isGenericSkillCategory(m.category));
        if (existingGeneric) {
          items.forEach(it => {
            if (!existingGeneric.items.includes(it)) existingGeneric.items.push(it);
          });
        } else {
          merged.push({ category: "Skills", items });
        }
      } else {
        const existing = merged.find(m => m.category.toLowerCase() === cat.toLowerCase());
        if (existing) {
          items.forEach(it => {
            if (!existing.items.includes(it)) existing.items.push(it);
          });
        } else {
          merged.push({ category: cat, items });
        }
      }
    }
    res = { ...res, skills: merged };
  }
  if (res?.leadership?.length) {
    const leadership = res.leadership.map((l: any) => ({
      ...l,
      role: (l.role || "").trim(),
      bullets: (Array.isArray(l.bullets) ? l.bullets : (l.bullets ? [l.bullets] : [])).map((b: string) =>
        (b || "").trim()
      ),
    }));
    res = { ...res, leadership };
  }
  return res;
}

/** Accurately calculate the furthest bottom of real visible text/image content within the resume */
export function getTrueContentBottom(container: HTMLElement | null): number {
  if (!container || typeof document === "undefined") return A4_HEIGHT_PX;
  const containerRect = container.getBoundingClientRect();
  const unscaledWidth = container.offsetWidth || A4_WIDTH_PX;
  const scale = unscaledWidth > 0 && containerRect.width > 0 ? (containerRect.width / unscaledWidth) : 1;
  let maxBottom = 0;

  const walker = document.createTreeWalker(
    container,
    NodeFilter.SHOW_ELEMENT,
    {
      acceptNode(node) {
        const el = node as HTMLElement;
        if (
          el.hasAttribute("data-page-indicator") ||
          el.hasAttribute("data-page-badge") ||
          el.classList.contains("preview-only-badge") ||
          el.getAttribute("role") === "menu" ||
          el.getAttribute("role") === "tooltip" ||
          el.tagName === "STYLE" ||
          el.tagName === "SCRIPT"
        ) {
          return NodeFilter.FILTER_REJECT;
        }
        if (el.tagName === "IMG" || el.tagName === "CANVAS" || el.tagName === "SVG") {
          return NodeFilter.FILTER_ACCEPT;
        }
        let hasDirectText = false;
        for (let i = 0; i < el.childNodes.length; i++) {
          const child = el.childNodes[i];
          if (child.nodeType === Node.TEXT_NODE && (child.textContent || "").trim().length > 0) {
            hasDirectText = true;
            break;
          }
        }
        return hasDirectText ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
    }
  );

  let node: Node | null;
  while ((node = walker.nextNode())) {
    const el = node as HTMLElement;
    const rect = el.getBoundingClientRect();
    if (rect.height > 0 && rect.width > 0) {
      const bottom = (rect.bottom - containerRect.top) / scale;
      if (bottom > maxBottom) {
        maxBottom = bottom;
      }
    }
  }

  return maxBottom > 0 ? Math.round(maxBottom) : (container.scrollHeight || A4_HEIGHT_PX);
}

/** Check if a canvas slice has any non-white/visible pixels */
export function isCanvasBlank(canvas: HTMLCanvasElement): boolean {
  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) return true;
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;
    const len = data.length;
    for (let p = 0; p < len; p += 16) {
      const a = data[p + 3];
      if (a > 20) {
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        if (r < 248 || g < 248 || b < 248) {
          return false;
        }
      }
    }
    return true;
  } catch {
    return false;
  }
}

/** Universal Skills Section Renderer supporting Horizontal, 2-Column Grid, and Vertical layouts */
export function renderSkillsSection({
  skills = [],
  settings,
  update,
  on,
  dotColor = "text-neutral-700",
  className = "",
}: {
  skills?: ResumeData["skills"];
  settings?: ResumeSettings;
  update?: UpdateFn;
  on?: (patch: Partial<ResumeData>) => void;
  dotColor?: string;
  className?: string;
}) {
  const layout = settings?.skillsLayout || "horizontal";
  const allItems = (skills || []).flatMap(s => s.items || []).filter(Boolean);
  if ((!skills || skills.length === 0) && allItems.length === 0) return null;

  // 1. Horizontal / Row format (compact, comma/inline flow)
  if (layout === "horizontal") {
    const categorized = (skills || []).filter(s => !isGenericSkillCategory(s.category) && (s.items || []).length > 0);
    if (categorized.length > 0) {
      return (
        <div className={`space-y-1 text-[10px] leading-relaxed ${className}`}>
          {(skills || []).map((s, i) => {
            const upd = makeSkillUpdater(update, { skills } as any, i);
            return (
              <div key={i} className="leading-snug">
                <SkillCat value={s.category} onChange={update && (v => upd({ category: v }))} className="font-bold mr-1" colon />
                <Editable
                  as="span"
                  multiline
                  value={formatSkillsForEditor(s.items)}
                  onChange={update && (v => upd({ items: parseSkillsFromEditor(v) }))}
                  className="whitespace-pre-wrap"
                />
              </div>
            );
          })}
        </div>
      );
    }

    return (
      <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] leading-relaxed ${className}`}>
        {(skills || []).map((s, i) => {
          const upd = makeSkillUpdater(update, { skills } as any, i);
          return (
            <Editable
              key={i}
              as="span"
              multiline
              value={formatSkillsForEditor(s.items)}
              onChange={update && (v => upd({ items: parseSkillsFromEditor(v) }))}
              className="whitespace-pre-wrap"
            />
          );
        })}
      </div>
    );
  }

  // 2. 2-Columns Grid format
  if (layout === "columns") {
    const categorized = (skills || []).filter(s => !isGenericSkillCategory(s.category) && (s.items || []).length > 0);
    if (categorized.length > 1) {
      const half = Math.ceil(categorized.length / 2);
      const col1 = categorized.slice(0, half);
      const col2 = categorized.slice(half);

      return (
        <div className={`grid grid-cols-2 gap-x-6 text-[10px] leading-relaxed ${className}`}>
          <div className="space-y-1">
            {col1.map((s, i) => {
              const realIdx = (skills || []).indexOf(s);
              const upd = makeSkillUpdater(update, { skills } as any, realIdx >= 0 ? realIdx : i);
              return (
                <div key={i} className="leading-snug">
                  <SkillCat value={s.category} onChange={update && (v => upd({ category: v }))} className="font-bold mr-1" colon />
                  <Editable
                    as="span"
                    multiline
                    value={formatSkillsForEditor(s.items)}
                    onChange={update && (v => upd({ items: parseSkillsFromEditor(v) }))}
                    className="whitespace-pre-wrap"
                  />
                </div>
              );
            })}
          </div>
          <div className="space-y-1">
            {col2.map((s, i) => {
              const realIdx = (skills || []).indexOf(s);
              const upd = makeSkillUpdater(update, { skills } as any, realIdx >= 0 ? realIdx : half + i);
              return (
                <div key={i} className="leading-snug">
                  <SkillCat value={s.category} onChange={update && (v => upd({ category: v }))} className="font-bold mr-1" colon />
                  <Editable
                    as="span"
                    multiline
                    value={formatSkillsForEditor(s.items)}
                    onChange={update && (v => upd({ items: parseSkillsFromEditor(v) }))}
                    className="whitespace-pre-wrap"
                  />
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    const half = Math.ceil(allItems.length / 2);
    const col1 = allItems.slice(0, half);
    const col2 = allItems.slice(half);

    return (
      <div className={`grid grid-cols-2 gap-x-6 text-[10px] leading-relaxed ${className}`}>
        <ul className="space-y-1">
          {col1.map((item, idx) => (
            <li key={idx} className="flex items-start gap-1.5">
              <span className={`text-[10px] leading-none mt-0.5 ${dotColor}`}>•</span>
              <Editable
                as="span"
                value={item}
                onChange={update && (v => {
                  const newItems = [...allItems];
                  newItems[idx] = v;
                  on?.({ skills: [{ category: (skills?.[0]?.category || "Skills"), items: newItems.filter(Boolean) }] });
                })}
              />
            </li>
          ))}
        </ul>
        <ul className="space-y-1">
          {col2.map((item, idx) => (
            <li key={idx} className="flex items-start gap-1.5">
              <span className={`text-[10px] leading-none mt-0.5 ${dotColor}`}>•</span>
              <Editable
                as="span"
                value={item}
                onChange={update && (v => {
                  const newItems = [...allItems];
                  newItems[half + idx] = v;
                  on?.({ skills: [{ category: (skills?.[0]?.category || "Skills"), items: newItems.filter(Boolean) }] });
                })}
              />
            </li>
          ))}
        </ul>
      </div>
    );
  }

  // 3. Vertical list format (1 skill per line)
  const categorized = (skills || []).filter(s => !isGenericSkillCategory(s.category) && (s.items || []).length > 0);
  if (categorized.length > 0) {
    return (
      <ul className={`space-y-1 text-[10px] leading-relaxed ${className}`}>
        {(skills || []).map((s, i) => {
          const upd = makeSkillUpdater(update, { skills } as any, i);
          return (
            <li key={i} className="flex items-start gap-1.5 leading-snug">
              <span className={`text-[10px] leading-none mt-0.5 ${dotColor}`}>•</span>
              <div>
                <SkillCat value={s.category} onChange={update && (v => upd({ category: v }))} className="font-bold mr-1" colon />
                <Editable
                  as="span"
                  multiline
                  value={formatSkillsForEditor(s.items)}
                  onChange={update && (v => upd({ items: parseSkillsFromEditor(v) }))}
                  className="whitespace-pre-wrap"
                />
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <ul className={`space-y-1 text-[10px] leading-relaxed ${className}`}>
      {allItems.map((item, idx) => (
        <li key={idx} className="flex items-start gap-1.5">
          <span className={`text-[10px] leading-none mt-0.5 ${dotColor}`}>•</span>
          <Editable
            as="span"
            value={item}
            onChange={update && (v => {
              const newItems = [...allItems];
              newItems[idx] = v;
              on?.({ skills: [{ category: (skills?.[0]?.category || "Skills"), items: newItems.filter(Boolean) }] });
            })}
          />
        </li>
      ))}
    </ul>
  );
}

/** Format skill items for display/editing in templates, preserving comma-separated horizontal layout. */
export function formatSkillsForEditor(items?: string[]): string {
  if (!items || !items.length) return "";
  return items.join(", ");
}

/** Parse edited skill text back into items array, splitting by commas or line breaks. */
export function parseSkillsFromEditor(text: string): string[] {
  if (!text) return [];
  return text.split(/[\n,]/).map(x => x.trim()).filter(Boolean);
}


export type RichSegment = { text: string; bold: boolean; italic: boolean; underline: boolean; fontSize?: number; fontFamily?: string };

/** Parse inline HTML produced by the editable preview into styled segments used by PDF/DOCX export. */
export function parseRichSegments(html: string): RichSegment[] {
  if (!html) return [{ text: "", bold: false, italic: false, underline: false }];
  if (!/[<&]/.test(html)) {
    return [{ text: html, bold: false, italic: false, underline: false }];
  }

  if (typeof document !== "undefined") {
    const root = document.createElement("div");
    root.innerHTML = html;
    const out: RichSegment[] = [];
    const walk = (node: Node, inherited: Omit<RichSegment, "text">) => {
      node.childNodes.forEach(child => {
        if (child.nodeType === Node.TEXT_NODE) {
          const text = child.textContent || "";
          if (text) out.push({ ...inherited, text });
          return;
        }
        if (child.nodeType !== Node.ELEMENT_NODE) return;
        const el = child as HTMLElement;
        const tag = el.tagName.toLowerCase();
        const style = el.style;
        const next: Omit<RichSegment, "text"> = {
          bold: inherited.bold || tag === "b" || tag === "strong" || parseInt(style.fontWeight || "0", 10) >= 600 || style.fontWeight === "bold",
          italic: inherited.italic || tag === "i" || tag === "em" || style.fontStyle === "italic",
          underline: inherited.underline || tag === "u" || (style.textDecoration || "").includes("underline"),
          fontSize: style.fontSize ? parseFloat(style.fontSize) : inherited.fontSize,
          fontFamily: style.fontFamily || inherited.fontFamily,
        };
        walk(el, next);
        if (tag === "br" || tag === "div" || tag === "p" || tag === "li") out.push({ ...next, text: "\n" });
      });
    };
    walk(root, { bold: false, italic: false, underline: false });
    const merged = out.filter(s => s.text !== "");
    return merged.length ? merged : [{ text: "", bold: false, italic: false, underline: false }];
  }

  // Fast isomorphic fallback when running in server/test environments without DOM
  const out: RichSegment[] = [];
  const tokenRegex = /(<[^>]+>|[^<]+)/g;
  let bold = false;
  let italic = false;
  let underline = false;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(html)) !== null) {
    const token = match[0];
    if (token.startsWith("<")) {
      const lowerTag = token.toLowerCase();
      const isClosing = lowerTag.startsWith("</");
      const tagName = lowerTag.replace(/[</>]/g, "").trim().split(/\s+/)[0];
      if (tagName === "b" || tagName === "strong") bold = !isClosing;
      else if (tagName === "i" || tagName === "em") italic = !isClosing;
      else if (tagName === "u") underline = !isClosing;
    } else {
      out.push({ text: token, bold, italic, underline });
    }
  }

  return out.length ? out : [{ text: html, bold: false, italic: false, underline: false }];
}

/** Plain text of inline HTML (used where styling can't be represented). */
export function richToPlain(html: string) {
  return parseRichSegments(html).map(s => s.text).join("").replace(/\s+/g, " ").trim();
}

export function getNormalizedSectionOrder(order?: string[], r?: ResumeData): string[] {
  const baseOrder = Array.isArray(order) && order.length > 0
    ? [...order]
    : ["summary", "experience", "leadership", "projects", "education", "skills", "certifications"];

  if (!baseOrder.includes("leadership")) {
    const expIdx = baseOrder.indexOf("experience");
    if (expIdx !== -1) {
      baseOrder.splice(expIdx + 1, 0, "leadership");
    } else {
      const eduIdx = baseOrder.indexOf("education");
      if (eduIdx !== -1) {
        baseOrder.splice(eduIdx, 0, "leadership");
      } else {
        baseOrder.push("leadership");
      }
    }
  }

  // Ensure any custom sections defined in r are present in the order
  if (r?.customSections && r.customSections.length > 0) {
    for (const cs of r.customSections) {
      const key = cs.id ? (cs.id.startsWith("custom_") ? cs.id : `custom_${cs.id}`) : `custom_sec`;
      if (!baseOrder.includes(key) && !baseOrder.includes(cs.id)) {
        baseOrder.push(key);
      }
    }
  }

  return baseOrder;
}

const STANDARD_ORDER = "summary,experience,projects,education,skills,certifications";

/**
 * The order the user chose, or null while it is still the standard one.
 * Templates with their own arrangement (education first, two columns) keep it until the user moves something.
 */
export function getChosenSectionOrder(r: ResumeData): string[] | null {
  const order = r.settings?.sectionOrder;
  if (!Array.isArray(order) || order.length === 0) return null;
  const builtIn = order.filter(k => !k.startsWith("custom") && k !== "achievements");
  const withoutLeadership = builtIn.filter(k => k !== "leadership").join(",");
  const leadershipAt = builtIn.indexOf("leadership");
  const leadershipMoved = leadershipAt !== -1 && leadershipAt !== builtIn.length - 1 && builtIn[leadershipAt - 1] !== "experience";
  const firstCustom = order.findIndex(k => k.startsWith("custom"));
  const customMoved = firstCustom !== -1 && order.slice(firstCustom).some(k => !k.startsWith("custom") && k !== "leadership" && k !== "achievements");
  if (withoutLeadership === STANDARD_ORDER && !leadershipMoved && !customMoved) return null;
  return getNormalizedSectionOrder(order, r);
}

/** The resume without the sections the user switched off. */
export function withoutHiddenSections(r: ResumeData): ResumeData {
  const hidden = r.settings?.hiddenSections || [];
  if (hidden.length === 0) return r;
  const visible: ResumeData = { ...r };
  if (hidden.includes("summary")) visible.summary = "";
  for (const key of ["experience", "leadership", "projects", "education", "skills", "certifications"] as const) {
    if (hidden.includes(key)) visible[key] = [] as never;
  }
  if (visible.customSections?.length) {
    visible.customSections = visible.customSections.filter(cs => !isCustomSectionHidden(cs, hidden));
  }
  return visible;
}

function isCustomSectionHidden(section: CustomResumeSection, hidden: string[]) {
  return hidden.includes(section.id) || hidden.includes(`custom_${section.id}`);
}

export function getSectionTitle(r: ResumeData, key: string, fallback: string): string {
  if (key.startsWith("custom_") || key.startsWith("custom-")) {
    const custom = getCustomSectionFromKey(r, key);
    if (custom?.sec?.title) return custom.sec.title;
  }
  return r.settings?.customSectionTitles?.[key] || fallback;
}

export function updateSectionTitle(
  r: ResumeData,
  on: ((patch: Partial<ResumeData>) => void) | undefined,
  key: string,
  newTitle: string
) {
  if (!on) return;
  on({
    settings: {
      ...r.settings,
      customSectionTitles: {
        ...(r.settings?.customSectionTitles || {}),
        [key]: newTitle,
      },
    },
  });
}

export function makeSectionReorderHandler(r: ResumeData, on?: (patch: Partial<ResumeData>) => void) {
  return (sourceKey: string, targetKey: string) => {
    if (!on || sourceKey === targetKey) return;
    const currentOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);
    const fromIndex = currentOrder.indexOf(sourceKey);
    const toIndex = currentOrder.indexOf(targetKey);
    if (fromIndex === -1 || toIndex === -1) return;

    const newOrder = [...currentOrder];
    const [moved] = newOrder.splice(fromIndex, 1);
    newOrder.splice(toIndex, 0, moved);

    on({
      settings: {
        ...r.settings,
        sectionOrder: newOrder,
      },
    });
  };
}

export function makeSectionMoveHandler(r: ResumeData, on?: (patch: Partial<ResumeData>) => void) {
  return (key: string, direction: "up" | "down") => {
    if (!on) return;
    const currentOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);
    const index = currentOrder.indexOf(key);
    if (index === -1) return;
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= currentOrder.length) return;

    const newOrder = [...currentOrder];
    const [moved] = newOrder.splice(index, 1);
    newOrder.splice(targetIndex, 0, moved);

    on({
      settings: {
        ...r.settings,
        sectionOrder: newOrder,
      },
    });
  };
}

export function SortableSection({
  keyId,
  index,
  total,
  onMoveUp,
  onMoveDown,
  onReorder,
  children,
  className = "mb-3",
  isEditable = true,
}: {
  keyId: string;
  index: number;
  total: number;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onReorder?: (sourceKey: string, targetKey: string) => void;
  children: React.ReactNode;
  className?: string;
  isEditable?: boolean;
}) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  return (
    <div
      data-section-key={keyId}
      className={`group/sec relative transition-all duration-150 ${className} ${isDragging ? "opacity-85 ring-2 ring-primary ring-offset-2 bg-primary/5 rounded-lg shadow-xl scale-[1.01]" : ""
        } ${isDragOver ? "border-t-2 border-primary pt-0.5" : ""}`}
      onDragOver={(e) => {
        if (!isEditable) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (!isDragOver) setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        if (!isEditable) return;
        e.preventDefault();
        setIsDragOver(false);
        const sourceKey = e.dataTransfer.getData("text/plain");
        if (sourceKey && sourceKey !== keyId && onReorder) {
          onReorder(sourceKey, keyId);
        }
      }}
    >
      {isEditable && (
        <div className="absolute -left-7 top-0 opacity-0 group-hover/sec:opacity-100 transition-opacity flex items-center gap-0.5 bg-background/95 border border-border shadow-xs rounded-lg p-0.5 z-20 select-none">
          <div
            draggable
            onDragStart={(e) => {
              setIsDragging(true);
              e.dataTransfer.setData("text/plain", keyId);
              e.dataTransfer.effectAllowed = "move";
            }}
            onDragEnd={() => {
              setIsDragging(false);
              setIsDragOver(false);
            }}
            className="cursor-grab active:cursor-grabbing p-0.5 hover:bg-muted rounded text-muted-foreground hover:text-primary transition-colors"
            title="Drag to reorder section"
          >
            <GripVertical className="h-3.5 w-3.5 text-primary" />
          </div>
          {onMoveUp && index > 0 && (
            <button
              type="button"
              onClick={onMoveUp}
              title="Move section up"
              className="p-0.5 hover:bg-muted rounded text-muted-foreground hover:text-primary transition-colors"
            >
              <ArrowUp className="h-2.5 w-2.5" />
            </button>
          )}
          {onMoveDown && index < total - 1 && (
            <button
              type="button"
              onClick={onMoveDown}
              title="Move section down"
              className="p-0.5 hover:bg-muted rounded text-muted-foreground hover:text-primary transition-colors"
            >
              <ArrowDown className="h-2.5 w-2.5" />
            </button>
          )}
        </div>
      )}
      {children}
    </div>
  );
}

/* ---------- Pieces shared by the templates, so that no template drops a detail ---------- */

/** Start and end dates. The separator appears only when both are filled in. */
function dateRange(
  item: { start?: string; end?: string },
  upd: ((patch: { start?: string; end?: string }) => void) | undefined,
  separator: string
) {
  return (
    <>
      {item.start ? <Editable key="start" value={item.start} onChange={upd && (v => upd({ start: v }))} /> : null}
      {item.start && item.end ? separator : null}
      {item.end ? <Editable key="end" value={item.end} onChange={upd && (v => upd({ end: v }))} /> : null}
    </>
  );
}

/** Email, phone, location and links on one line, each editable on its own. */
function contactLine(r: ResumeData, update: UpdateFn, separator: string) {
  const parts: { key: string; node: React.ReactNode }[] = [];
  for (const field of ["email", "phone", "location"] as const) {
    if (!r[field]?.trim()) continue;
    parts.push({ key: field, node: <Editable value={r[field]} onChange={update && (v => update({ [field]: v }))} /> });
  }
  (r.links || []).forEach((l, i) => {
    if (!l || !(l.url || l.label)) return;
    parts.push({ key: `link-${i}`, node: linkText(r, update, i) });
  });
  return parts.map((p, i) => (
    <React.Fragment key={p.key}>
      {i > 0 && <span className="whitespace-pre">{separator}</span>}
      {p.node}
    </React.Fragment>
  ));
}

/** Read "LinkedIn: linkedin.com/in/me" back into a label and an address. */
function parseLabelledLink(text: string, previous: { label: string; url: string }) {
  const match = text.match(/^([^:/]+):\s*(?!\/\/)(.*)$/);
  if (match) return { label: match[1].trim(), url: match[2].trim() };
  return previous.url ? { ...previous, url: text.trim() } : { ...previous, label: text.trim() };
}

function linkText(r: ResumeData, update: UpdateFn, i: number, as: "span" | "div" = "span") {
  const field = r.links[i].url ? "url" : "label";
  return (
    <Editable
      as={as}
      value={r.links[i][field]}
      onChange={update && (v => update({ links: r.links.map((x, j) => (j === i ? { ...x, [field]: v } : x)) }))}
    />
  );
}

/** Links for headers that list one contact detail per line or separate them with a mark. */
function headerLinks(r: ResumeData, update: UpdateFn, options: { as?: "span" | "div"; separator?: string } = {}) {
  return (r.links || []).map((l, i) =>
    l && (l.url || l.label) ? (
      <React.Fragment key={i}>
        {options.separator && <span>{options.separator}</span>}
        {linkText(r, update, i, options.as)}
      </React.Fragment>
    ) : null
  );
}

/** CGPA, percentage, honours: whatever the user wrote about a degree. */
function educationDetails(
  e: ResumeData["education"][number],
  upd: ((patch: Partial<ResumeData["education"][number]>) => void) | undefined,
  className = "text-[0.92em] opacity-80"
) {
  if (!e.details?.trim()) return null;
  return <Editable as="div" value={e.details} onChange={upd && (v => upd({ details: v }))} className={className} />;
}

function projectItems(r: ResumeData, update: UpdateFn) {
  return r.projects.map((p, i) => {
    const upd = makeProjUpdater(update, r, i);
    return (
      <div key={i} className="mb-2 text-left">
        <div className="font-semibold text-[10.5px]">
          <Editable value={p.name} onChange={update && (v => upd({ name: v }))} />
          {p.tech ? <span className="font-normal text-[9.5px] opacity-75"> · <Editable value={p.tech} onChange={update && (v => upd({ tech: v }))} /></span> : null}
        </div>
        <BulletsEditor bullets={p.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px] space-y-0.5" />
      </div>
    );
  });
}

function certificationItems(r: ResumeData, update: UpdateFn) {
  return (
    <BulletsEditor
      bullets={(r.certifications || []).filter(Boolean)}
      onChange={update && (v => update({ certifications: v }))}
      className="list-disc pl-4 text-[10px] space-y-0.5"
    />
  );
}

/* ---------- HTML Preview components ---------- */
function ModernPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const sectionOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);
  const reorderSection = makeSectionReorderHandler(r, on);
  const moveSection = makeSectionMoveHandler(r, on);


  const renderSection = (key: string, index: number) => {
    let content = null;
    let title = "";

    switch (key) {
      case "summary":
        if (r.summary && r.summary.trim()) {
          title = "Summary";
          content = <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="text-[10px] whitespace-pre-wrap" />;
        }
        break;
      case "experience":
        if (r.experience?.length > 0) {
          title = "Experience";
          content = r.experience.map((e, i) => {
            const upd = makeExpUpdater(update, r, i);
            return (
              <div key={i} className="mb-2">
                <div className="flex justify-between font-semibold text-[11px] gap-2">
                  <span className="flex-1">
                    <Editable value={e.role} onChange={update && (v => upd({ role: v }))} /> · <Editable value={e.company} onChange={update && (v => upd({ company: v }))} />
                  </span>
                  <span className="text-neutral-500 text-[9px] whitespace-nowrap">
                    {dateRange(e, update && upd, " – ")}
                  </span>
                </div>
                {e.location ? (
                  <div className="text-[9px] text-neutral-500">
                    <Editable value={e.location} onChange={update && (v => upd({ location: v }))} />
                  </div>
                ) : null}
                <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px] space-y-0.5" />
              </div>
            );
          });
        }
        break;
      case "leadership":
        if (r.leadership && r.leadership.length > 0) {
          title = "Leadership Experience";
          content = r.leadership.map((l, i) => {
            const upd = makeLeadershipUpdater(update, r, i);
            return (
              <div key={i} className="mb-2">
                <div className="flex justify-between font-semibold text-[11px] gap-2">
                  <span className="flex-1">
                    <Editable value={l.role} onChange={update && (v => upd({ role: v }))} /> · <Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} />
                  </span>
                  <span className="text-neutral-500 text-[9px] whitespace-nowrap">
                    {dateRange(l, update && upd, " – ")}
                  </span>
                </div>
                {l.location && (
                  <div className="text-[9px] text-neutral-500">
                    <Editable value={l.location} onChange={update && (v => upd({ location: v }))} />
                  </div>
                )}
                <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px] space-y-0.5" />
              </div>
            );
          });
        }
        break;
      case "projects":
        if (r.projects?.length > 0) {
          title = "Projects";
          content = r.projects.map((p, i) => {
            const upd = makeProjUpdater(update, r, i);
            return (
              <div key={i} className="mb-2">
                <div className="font-semibold text-[11px]">
                  <Editable value={p.name} onChange={update && (v => upd({ name: v }))} />{" "}
                  <span className="text-neutral-500 font-normal text-[9px]">· <Editable value={p.tech} onChange={update && (v => upd({ tech: v }))} /></span>
                </div>
                <BulletsEditor bullets={p.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px] space-y-0.5" />
              </div>
            );
          });
        }
        break;
      case "education":
        if (r.education?.length > 0) {
          title = "Education";
          content = r.education.map((e, i) => {
            const upd = makeEduUpdater(update, r, i);
            return (
              <div key={i} className="mb-1">
                <div className="flex justify-between font-semibold text-[11px] gap-2">
                  <span className="flex-1">
                    <Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} />, <Editable value={e.school} onChange={update && (v => upd({ school: v }))} />
                  </span>
                  <span className="text-neutral-500 text-[9px] whitespace-nowrap">
                    {dateRange(e, update && upd, " – ")}
                  </span>
                </div>
                <Editable as="div" value={e.details} onChange={update && (v => upd({ details: v }))} className="text-[10px] text-neutral-600" />
              </div>
            );
          });
        }
        break;
      case "skills":
        return null;
      case "certifications":
        return null;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          title = custom.sec.title || "Custom Section";
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          content = renderCustomSectionGeneric(custom.sec, upd, update);
        }
        break;
      }
    }

    if (!content) return null;

    return (
      <SortableSection
        key={key}
        keyId={key}
        index={index}
        total={sectionOrder.length}
        onMoveUp={() => moveSection(key, "up")}
        onMoveDown={() => moveSection(key, "down")}
        onReorder={reorderSection}
        isEditable={!!update}
        className="mb-4"
      >
        <section className="relative">
          <h3 className="uppercase tracking-wider text-[10px] font-bold text-emerald-800 border-b-2 border-emerald-800 pb-1 mb-2">
            <Editable
              value={getSectionTitle(r, key, title)}
              onChange={update && (v => updateSectionTitle(r, on, key, v))}
            />
          </h3>
          <div>{content}</div>
        </section>
      </SortableSection>
    );
  };

  return (
    <div
      className="bg-white text-neutral-900 shadow-elegant rounded-none overflow-hidden font-sans text-[11px] leading-snug flex flex-col flex-1 w-full"
      style={{
        minHeight: "var(--page-h, 1123px)",
        fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined,
        fontFamily: r.settings?.fontFamily || undefined
      }}
    >
      <div className="grid grid-cols-[35%_65%] flex-1 min-h-[inherit] w-full items-stretch" style={{ minHeight: "var(--page-h, 1123px)" }}>
        <div
          className="relative text-white p-5 group/sidebar cursor-pointer transition-colors flex flex-col h-full"
          style={{ backgroundColor: r.settings?.sidebarBg || r.settings?.primaryColor || "#065f46", minHeight: "100%" }}
          data-color-target="sidebar"
          data-color-label="Left Sidebar"
          data-current-color={r.settings?.sidebarBg || r.settings?.primaryColor || "#065f46"}
          title={update ? "Click to change color" : undefined}
        >
          {update && (
            <div className="preview-only-badge absolute top-2 right-2 opacity-0 group-hover/sidebar:opacity-100 transition-opacity bg-black/60 hover:bg-black/80 text-white text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 pointer-events-none shadow backdrop-blur-sm z-10">
              <span>🎨 Color</span>
            </div>
          )}
          <Editable as="div" value={r.name || "Your Name"} onChange={update && (v => on({ name: v }))} className="font-bold text-lg leading-tight" />
          <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-emerald-100 text-[10px] mt-0.5" />
          <div className="mt-4 space-y-1 text-[10px] text-emerald-50 break-words">
            <Editable as="div" value={r.email} onChange={update && (v => on({ email: v }))} />
            <Editable as="div" value={r.phone} onChange={update && (v => on({ phone: v }))} />
            <Editable as="div" value={r.location} onChange={update && (v => on({ location: v }))} />
            {r.links?.map((l, i) => (
              <Editable
                key={i}
                as="div"
                value={l.label && l.url ? `${l.label}: ${l.url}` : (l.url || l.label)}
                onChange={update && (v => {
                  on({ links: r.links.map((x, j) => j === i ? parseLabelledLink(v, x) : x) });
                })}
              />
            ))}
          </div>
          <div className="flex flex-col">
          {r.skills?.length > 0 && (
            <div className="mt-5" style={{ order: sectionOrder.indexOf("skills") }}>
              <div className="uppercase tracking-wider text-[9px] font-bold border-b border-emerald-600 pb-1 mb-2">
                <Editable value={getSectionTitle(r, "skills", "Skills")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} />
              </div>
              {renderSkillsSection({
                skills: r.skills,
                settings: r.settings,
                update,
                on,
                dotColor: "text-emerald-300",
                className: "text-[9.5px]"
              })}
            </div>
          )}
          {r.certifications?.length > 0 && (
            <div className="mt-5" style={{ order: sectionOrder.indexOf("certifications") }}>
              <div className="uppercase tracking-wider text-[9px] font-bold border-b border-emerald-600 pb-1 mb-2">
                <Editable value={getSectionTitle(r, "certifications", "Certifications")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} />
              </div>
              <Editable as="div" multiline value={r.certifications.join("\n")} onChange={update && (v => on({ certifications: v.split("\n").map(x => x.trim()).filter(Boolean) }))} className="text-[10px] whitespace-pre-wrap" />
            </div>
          )}
          </div>
        </div>
        <div className="p-5">
          <div>
            {sectionOrder.map((key, index) => renderSection(key, index))}
          </div>
        </div>
      </div>
    </div>
  );
}


function ClassicPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const sectionOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);
  const reorderSection = makeSectionReorderHandler(r, on);
  const moveSection = makeSectionMoveHandler(r, on);

  const renderSection = (key: string, index: number) => {
    let content = null;
    let title = "";

    switch (key) {
      case "summary":
        if (r.summary && r.summary.trim()) {
          title = "Summary";
          content = <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="whitespace-pre-wrap" />;
        }
        break;
      case "experience":
        if (r.experience?.length > 0) {
          title = "Experience";
          content = r.experience.map((e, i) => {
            const upd = makeExpUpdater(update, r, i);
            return (
              <div key={i} className="mb-2">
                <div className="flex justify-between gap-2">
                  <span className="font-bold flex-1"><Editable value={e.role} onChange={update && (v => upd({ role: v }))} />, <Editable value={e.company} onChange={update && (v => upd({ company: v }))} /></span>
                  <span className="text-[10px] whitespace-nowrap">{dateRange(e, update && upd, " – ")}</span>
                </div>
                {e.location && e.location.trim() ? (
                  <Editable as="div" value={e.location} onChange={update && (v => upd({ location: v }))} className="italic text-[10px]" />
                ) : null}
                <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5" />
              </div>
            );
          });
        }
        break;
      case "leadership":
        if (r.leadership && r.leadership.length > 0) {
          title = "Leadership Experience";
          content = r.leadership.map((l, i) => {
            const upd = makeLeadershipUpdater(update, r, i);
            return (
              <div key={i} className="mb-2">
                <div className="flex justify-between gap-2">
                  <span className="font-bold flex-1"><Editable value={l.role} onChange={update && (v => upd({ role: v }))} />, <Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} /></span>
                  <span className="text-[10px] whitespace-nowrap">{dateRange(l, update && upd, " – ")}</span>
                </div>
                {l.location && l.location.trim() ? (
                  <Editable as="div" value={l.location} onChange={update && (v => upd({ location: v }))} className="italic text-[10px]" />
                ) : null}
                <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5" />
              </div>
            );
          });
        }
        break;
      case "education":
        if (r.education?.length > 0) {
          title = "Education";
          content = r.education.map((e, i) => {
            const upd = makeEduUpdater(update, r, i);
            return (
              <div key={i} className="mb-1">
                <div className="flex justify-between gap-2"><span className="font-bold flex-1"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} />, <Editable value={e.school} onChange={update && (v => upd({ school: v }))} /></span><span className="text-[10px] whitespace-nowrap">{dateRange(e, update && upd, " – ")}</span></div>
                {e.details && e.details.trim() ? (
                  <Editable as="div" value={e.details} onChange={update && (v => upd({ details: v }))} className="text-[10px]" />
                ) : null}
              </div>
            );
          });
        }
        break;
      case "projects":
        if (r.projects?.length > 0) {
          title = "Projects";
          content = r.projects.map((p, i) => {
            const upd = makeProjUpdater(update, r, i);
            return (
              <div key={i} className="mb-1">
                <div className="font-bold"><Editable value={p.name} onChange={update && (v => upd({ name: v }))} /> <span className="italic font-normal">— <Editable value={p.tech} onChange={update && (v => upd({ tech: v }))} /></span></div>
                <BulletsEditor bullets={p.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4" />
              </div>
            );
          });
        }
        break;
      case "skills":
        if (r.skills?.length > 0) {
          title = "Skills";
          content = renderSkillsSection({ skills: r.skills, settings: r.settings, update, on });
        }
        break;
      case "certifications":
        if (r.certifications?.length > 0) {
          title = "Certifications";
          content = <Editable value={r.certifications.join(" • ")} onChange={update && (v => on({ certifications: v.split("•").map(x => x.trim()).filter(Boolean) }))} />;
        }
        break;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          title = custom.sec.title || "Custom Section";
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          content = renderCustomSectionGeneric(custom.sec, upd, update);
        }
        break;
      }
    }

    if (!content) return null;

    return (
      <SortableSection
        key={key}
        keyId={key}
        index={index}
        total={sectionOrder.length}
        onMoveUp={() => moveSection(key, "up")}
        onMoveDown={() => moveSection(key, "down")}
        onReorder={reorderSection}
        isEditable={!!update}
        className="mb-3"
      >
        <section className="relative">
          <h3 className="uppercase text-[11px] font-bold tracking-widest border-b border-neutral-400 pb-1 mb-1.5 mt-2 pt-1">
            <Editable
              value={getSectionTitle(r, key, title)}
              onChange={update && (v => updateSectionTitle(r, on, key, v))}
            />
          </h3>
          <div>{content}</div>
        </section>
      </SortableSection>
    );
  };

  return (
    <div
      className="bg-white text-neutral-900 shadow-elegant rounded-lg p-8 font-serif text-[11px] leading-snug"
      style={{
        minHeight: "var(--page-h, auto)",
        fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined,
        fontFamily: r.settings?.fontFamily || undefined
      }}
    >
      <div className="text-center border-b-2 border-neutral-900 pb-2 mb-3">
        <Editable as="div" value={r.name || "Your Name"} onChange={update && (v => on({ name: v }))} className="font-bold text-2xl tracking-tight" />
        <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-[11px] mt-0.5" />
        <div className="text-[10px] mt-1 text-neutral-700">
          {contactLine(r, update, "  •  ")}
        </div>
      </div>

      <div>
        {sectionOrder.map((key, index) => renderSection(key, index))}
      </div>
    </div>
  );
}

function CompactPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const sectionOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);
  const reorderSection = makeSectionReorderHandler(r, on);
  const moveSection = makeSectionMoveHandler(r, on);


  const renderSection = (key: string, index: number) => {
    let content = null;
    let title = "";

    switch (key) {
      case "summary":
        if (r.summary && r.summary.trim()) {
          title = "Summary";
          content = <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="mb-2 text-[10px] whitespace-pre-wrap" />;
        }
        break;
      case "experience":
        if (r.experience?.length > 0) {
          title = "Experience";
          content = r.experience.map((e, i) => {
            const upd = makeExpUpdater(update, r, i);
            return (
              <div key={i} className="mb-1.5">
                <div className="flex justify-between text-[10px] gap-2">
                  <span className="font-semibold flex-1"><Editable value={e.role} onChange={update && (v => upd({ role: v }))} /> — <Editable value={e.company} onChange={update && (v => upd({ company: v }))} /></span>
                  <span className="text-neutral-500 whitespace-nowrap">{dateRange(e, update && upd, " – ")}</span>
                </div>
                {e.location ? <div className="text-[9px] text-neutral-500"><Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></div> : null}
                <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-3.5" />
              </div>
            );
          });
        }
        break;
      case "leadership":
        if (r.leadership && r.leadership.length > 0) {
          title = "Leadership";
          content = r.leadership.map((l, i) => {
            const upd = makeLeadershipUpdater(update, r, i);
            return (
              <div key={i} className="mb-1.5">
                <div className="flex justify-between text-[10px] gap-2">
                  <span className="font-semibold flex-1"><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /> — <Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} /></span>
                  <span className="text-neutral-500 whitespace-nowrap">{dateRange(l, update && upd, " – ")}</span>
                </div>
                {l.location && <div className="text-[9px] text-neutral-500"><Editable value={l.location} onChange={update && (v => upd({ location: v }))} /></div>}
                <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-3.5" />
              </div>
            );
          });
        }
        break;
      case "education":
        if (r.education?.length > 0) {
          title = "Education";
          content = r.education.map((e, i) => {
            const upd = makeEduUpdater(update, r, i);
            return (
              <div key={i}>
                <Editable as="div" value={e.degree} onChange={update && (v => upd({ degree: v }))} className="font-semibold" />
                <div><Editable value={e.school} onChange={update && (v => upd({ school: v }))} />, {dateRange(e, update && upd, "–")}</div>
                {educationDetails(e, update && upd)}
              </div>
            );
          });
        }
        break;
      case "projects":
        if (r.projects?.length > 0) {
          title = "Projects";
          content = projectItems(r, update);
        }
        break;
      case "skills":
        if (r.skills?.length > 0) {
          title = "Skills";
          content = renderSkillsSection({ skills: r.skills, settings: r.settings, update, on });
        }
        break;
      case "certifications":
        if (r.certifications?.length > 0) {
          title = "Certifications";
          content = <Editable as="div" multiline value={r.certifications.map(c => "• " + c).join("\n")}
            onChange={update && (v => on({ certifications: v.split("\n").map(x => x.replace(/^•\s*/, "").trim()).filter(Boolean) }))}
            className="whitespace-pre-wrap" />;
        }
        break;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          title = custom.sec.title || "Custom Section";
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          content = renderCustomSectionGeneric(custom.sec, upd, update);
        }
        break;
      }
    }

    if (!content) return null;

    return (
      <SortableSection
        key={key}
        keyId={key}
        index={index}
        total={sectionOrder.length}
        onMoveUp={() => moveSection(key, "up")}
        onMoveDown={() => moveSection(key, "down")}
        onReorder={reorderSection}
        isEditable={!!update}
        className="mb-2"
      >
        <section className="relative">
          {title && (
            <h3 className="font-bold text-[10px] uppercase tracking-wide text-neutral-700 mb-0.5">
              <Editable
                value={getSectionTitle(r, key, title)}
                onChange={update && (v => updateSectionTitle(r, on, key, v))}
              />
            </h3>
          )}
          <div>{content}</div>
        </section>
      </SortableSection>
    );
  };

  return (
    <div className="bg-white text-neutral-900 shadow-elegant rounded-lg p-6 font-sans text-[10px] leading-tight" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      <div className="flex justify-between items-end border-b-2 border-neutral-900 pb-1.5 mb-2">
        <div>
          <Editable as="div" value={r.name || "Your Name"} onChange={update && (v => on({ name: v }))} className="font-extrabold text-xl" />
          <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-[10px] text-neutral-600" />
        </div>
        <div className="text-right text-[9px] text-neutral-700">
          <Editable as="div" value={r.email} onChange={update && (v => on({ email: v }))} />
          <Editable as="div" value={r.phone} onChange={update && (v => on({ phone: v }))} />
          <Editable as="div" value={r.location} onChange={update && (v => on({ location: v }))} />
          {r.links?.map((l, i) => (
            <Editable key={i} as="div" value={l.url}
              onChange={update && (v => on({ links: r.links.map((x, j) => j === i ? { ...x, url: v } : x) }))} />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-1">
        {sectionOrder.map((key, index) => renderSection(key, index))}
      </div>
    </div>
  );
}

/* ---------- Executive: elegant serif, right-aligned metadata ---------- */
function ExecutivePreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const sectionOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);
  const reorderSection = makeSectionReorderHandler(r, on);
  const moveSection = makeSectionMoveHandler(r, on);


  const renderSection = (key: string, index: number) => {
    let content = null;
    let title = "";

    switch (key) {
      case "summary":
        if (r.summary && r.summary.trim()) {
          title = "Profile";
          content = <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="whitespace-pre-wrap" />;
        }
        break;
      case "experience":
        if (r.experience?.length > 0) {
          title = "Professional Experience";
          content = r.experience.map((e, i) => {
            const upd = makeExpUpdater(update, r, i);
            return (
              <div key={i} className="mb-2">
                <div className="flex justify-between gap-2">
                  <span className="font-bold flex-1"><Editable value={e.role} onChange={update && (v => upd({ role: v }))} /></span>
                  <span className="text-[10px] italic text-neutral-600 whitespace-nowrap">{dateRange(e, update && upd, " – ")}</span>
                </div>
                <div className="italic text-[10px] text-neutral-700"><Editable value={e.company} onChange={update && (v => upd({ company: v }))} />{e.location ? ", " : ""}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></div>
                <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5" />
              </div>
            );
          });
        }
        break;
      case "leadership":
        if (r.leadership && r.leadership.length > 0) {
          title = "Leadership & Activities";
          content = r.leadership.map((l, i) => {
            const upd = makeLeadershipUpdater(update, r, i);
            return (
              <div key={i} className="mb-2">
                <div className="flex justify-between gap-2">
                  <span className="font-bold flex-1"><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /></span>
                  <span className="text-[10px] italic text-neutral-600 whitespace-nowrap">{dateRange(l, update && upd, " – ")}</span>
                </div>
                <div className="italic text-[10px] text-neutral-700"><Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} />{l.location ? ", " : ""}<Editable value={l.location || ""} onChange={update && (v => upd({ location: v }))} /></div>
                <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5" />
              </div>
            );
          });
        }
        break;
      case "education":
        if (r.education?.length > 0) {
          title = "Education";
          content = r.education.map((e, i) => {
            const upd = makeEduUpdater(update, r, i);
            return (
              <div key={i} className="mb-1">
                <div className="flex justify-between gap-2">
                  <span className="font-bold flex-1"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} />, <Editable value={e.school} onChange={update && (v => upd({ school: v }))} /></span>
                  <span className="text-[10px] italic text-neutral-600 whitespace-nowrap">{dateRange(e, update && upd, " – ")}</span>
                </div>
                <Editable as="div" value={e.details} onChange={update && (v => upd({ details: v }))} className="text-[10px]" />
              </div>
            );
          });
        }
        break;
      case "projects":
        if (r.projects?.length > 0) {
          title = "Key Projects";
          content = r.projects.map((p, i) => {
            const upd = makeProjUpdater(update, r, i);
            return (
              <div key={i} className="mb-1">
                <div className="font-bold text-amber-900"><Editable value={p.name} onChange={update && (v => upd({ name: v }))} />{p.tech ? <span className="font-normal italic text-[10px] text-neutral-600"> · <Editable value={p.tech} onChange={update && (v => upd({ tech: v }))} /></span> : null}</div>
                <BulletsEditor bullets={p.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5" />
              </div>
            );
          });
        }
        break;
      case "skills":
        if (r.skills?.length > 0) {
          title = "Core Competencies";
          content = renderSkillsSection({ skills: r.skills, settings: r.settings, update, on, dotColor: "text-amber-800" });
        }
        break;
      case "certifications":
        if (r.certifications?.length > 0) {
          title = "Certifications";
          content = <Editable value={r.certifications.join(" • ")} onChange={update && (v => on({ certifications: v.split("•").map(x => x.trim()).filter(Boolean) }))} />;
        }
        break;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          title = custom.sec.title || "Custom Section";
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          content = renderCustomSectionGeneric(custom.sec, upd, update);
        }
        break;
      }
    }

    if (!content) return null;

    return (
      <SortableSection
        key={key}
        keyId={key}
        index={index}
        total={sectionOrder.length}
        onMoveUp={() => moveSection(key, "up")}
        onMoveDown={() => moveSection(key, "down")}
        onReorder={reorderSection}
        isEditable={!!update}
        className="mb-3"
      >
        <section className="relative">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-800 mb-1">
            <Editable
              value={getSectionTitle(r, key, title)}
              onChange={update && (v => updateSectionTitle(r, on, key, v))}
            />
          </h3>
          <div>{content}</div>
        </section>
      </SortableSection>
    );
  };

  return (
    <div className="bg-white text-neutral-900 shadow-elegant rounded-lg p-8 font-serif text-[11px] leading-snug" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      <div className="pb-3 mb-4 border-b-4 border-amber-800">
        <Editable as="div" value={r.name || "Your Name"} onChange={update && (v => on({ name: v }))} className="font-bold text-3xl tracking-tight text-amber-900" />
        <div className="flex justify-between items-end mt-1">
          <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="italic text-[12px] text-neutral-700" />
          <div className="text-right text-[9px] text-neutral-600">
            <Editable as="div" value={r.email} onChange={update && (v => on({ email: v }))} />
            <Editable as="div" value={r.phone} onChange={update && (v => on({ phone: v }))} />
            <Editable as="div" value={r.location} onChange={update && (v => on({ location: v }))} />
            {headerLinks(r, update, { as: "div" })}
          </div>
        </div>
      </div>

      <div>
        {sectionOrder.map((key, index) => renderSection(key, index))}
      </div>
    </div>
  );
}

/* ---------- Creative: bold indigo header banner, two-column ---------- */
function CreativePreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const sectionOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);

  const renderSection = (key: string) => {
    switch (key) {
      case "summary":
        if (r.summary && r.summary.trim()) {
          return (
            <section key="summary" className="mb-3">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-indigo-700 mb-1">
                <Editable value={getSectionTitle(r, "summary", "About")} onChange={update && (v => updateSectionTitle(r, on, "summary", v))} />
              </h3>
              <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="whitespace-pre-wrap text-[10px]" />
            </section>
          );
        }
        return null;
      case "experience":
        if (r.experience?.length > 0) {
          return (
            <section key="experience" className="mb-3">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-indigo-700 mb-1">
                <Editable value={getSectionTitle(r, "experience", "Experience")} onChange={update && (v => updateSectionTitle(r, on, "experience", v))} />
              </h3>
              {r.experience.map((e, i) => {
                const upd = makeExpUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2 pl-3 border-l-2 border-indigo-200">
                    <div className="font-semibold text-[11px]"><Editable value={e.role} onChange={update && (v => upd({ role: v }))} /> · <span className="text-indigo-700"><Editable value={e.company} onChange={update && (v => upd({ company: v }))} /></span></div>
                    <div className="text-[9px] text-neutral-500">{dateRange(e, update && upd, " – ")}</div>
                    {e.location ? <div className="text-[9px] text-neutral-500"><Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></div> : null}
                    <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px]" />
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "projects":
        if (r.projects?.length > 0) {
          return (
            <section key="projects" className="mb-3">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-indigo-700 mb-1">
                <Editable value={getSectionTitle(r, "projects", "Projects")} onChange={update && (v => updateSectionTitle(r, on, "projects", v))} />
              </h3>
              {r.projects.map((p, i) => {
                const upd = makeProjUpdater(update, r, i);
                return (
                  <div key={i} className="mb-1.5">
                    <div className="font-semibold text-[11px]"><Editable value={p.name} onChange={update && (v => upd({ name: v }))} /> <span className="text-neutral-500 font-normal text-[9px]">— <Editable value={p.tech} onChange={update && (v => upd({ tech: v }))} /></span></div>
                    <BulletsEditor bullets={p.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px]" />
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "leadership":
        if (r.leadership && r.leadership.length > 0) {
          return (
            <section key="leadership" className="mb-3">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-indigo-700 mb-1">
                <Editable value={getSectionTitle(r, "leadership", "Leadership")} onChange={update && (v => updateSectionTitle(r, on, "leadership", v))} />
              </h3>
              {r.leadership.map((l, i) => {
                const upd = makeLeadershipUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2 pl-3 border-l-2 border-indigo-200">
                    <div className="font-semibold text-[11px]"><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /> · <span className="text-indigo-700"><Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} /></span></div>
                    <div className="text-[9px] text-neutral-500">{dateRange(l, update && upd, " – ")}</div>
                    <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px]" />
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "skills":
        if (r.skills?.length > 0) {
          return (
            <section key="skills" className="mb-3">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-indigo-700 mb-1">
                <Editable value={getSectionTitle(r, "skills", "Skills")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} />
              </h3>
              {renderSkillsSection({ skills: r.skills, settings: r.settings, update, on, dotColor: "text-indigo-600" })}
            </section>
          );
        }
        return null;
      case "education":
        if (r.education?.length > 0) {
          return (
            <section key="education" className="mb-3">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-indigo-700 mb-1">
                <Editable value={getSectionTitle(r, "education", "Education")} onChange={update && (v => updateSectionTitle(r, on, "education", v))} />
              </h3>
              {r.education.map((e, i) => {
                const upd = makeEduUpdater(update, r, i);
                return (
                  <div key={i} className="mb-1">
                    <Editable as="div" value={e.degree} onChange={update && (v => upd({ degree: v }))} className="font-semibold text-[10px]" />
                    <Editable as="div" value={e.school} onChange={update && (v => upd({ school: v }))} className="text-[10px]" />
                    <div className="text-[9px] text-neutral-500">{dateRange(e, update && upd, "–")}</div>
                    {educationDetails(e, update && upd)}
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "certifications":
        if (r.certifications?.length > 0) {
          return (
            <section key="certifications">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-indigo-700 mb-1">
                <Editable value={getSectionTitle(r, "certifications", "Certifications")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} />
              </h3>
              <Editable as="div" multiline value={r.certifications.join("\n")} onChange={update && (v => on({ certifications: v.split("\n").map(x => x.trim()).filter(Boolean) }))} className="text-[10px] whitespace-pre-wrap" />
            </section>
          );
        }
        return null;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          return (
            <section key={key} data-rs-sec="custom" className="mb-3">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-indigo-700 mb-1">
                <Editable value={custom.sec.title || "Custom Section"} onChange={update && (v => upd({ title: v }))} />
              </h3>
              {renderCustomSectionGeneric(custom.sec, upd, update)}
            </section>
          );
        }
        return null;
      }
    }
  };

  const leftKeys = ["summary", "experience", "leadership", "projects"];
  const rightKeys = ["skills", "education", "certifications"];

  return (
    <div className="bg-white text-neutral-900 shadow-elegant rounded-none overflow-hidden font-sans text-[11px] leading-snug" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      <div
        className="p-5 text-white relative group/header cursor-pointer transition-colors"
        style={{ background: r.settings?.headerBg || r.settings?.primaryColor || "linear-gradient(to right, #4338ca, #4f46e5, #c026d3)" }}
        data-color-target="header"
        data-color-label="Indigo Creative Header"
        data-current-color={r.settings?.headerBg || r.settings?.primaryColor || "#4338ca"}
        title={update ? "Click to change color" : undefined}
      >
        {update && (
          <div className="preview-only-badge absolute top-2 right-2 opacity-0 group-hover/header:opacity-100 transition-opacity bg-black/60 hover:bg-black/80 text-white text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 pointer-events-none shadow backdrop-blur-sm z-10">
            <span>🎨 Color</span>
          </div>
        )}
        <Editable as="div" value={r.name || "Your Name"} onChange={update && (v => on({ name: v }))} className="font-extrabold text-2xl tracking-tight" />
        <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-indigo-100 text-[11px]" />
        <div className="flex flex-wrap gap-x-3 mt-2 text-[10px] text-indigo-50">
          <Editable value={r.email} onChange={update && (v => on({ email: v }))} />
          <Editable value={r.phone} onChange={update && (v => on({ phone: v }))} />
          <Editable value={r.location} onChange={update && (v => on({ location: v }))} />
          {r.links?.filter(l => l && (l.url || l.label)).map((l, i) => (
            <Editable key={i} value={l.url || l.label} onChange={update && (v => on({ links: r.links.map((x, j) => j === i ? { ...x, url: v } : x) }))} />
          ))}
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_230px] gap-4 p-5">
        <div>
          {sectionOrder.filter(k => leftKeys.includes(k) || k.startsWith("custom_")).map(k => renderSection(k))}
        </div>
        <div>
          {sectionOrder.filter(k => rightKeys.includes(k)).map(k => renderSection(k))}
        </div>
      </div>
    </div>
  );
}

/* ---------- Minimal: airy, mono-weight, generous whitespace ---------- */
function MinimalPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const sectionOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);
  const reorderSection = makeSectionReorderHandler(r, on);
  const moveSection = makeSectionMoveHandler(r, on);


  const renderSection = (key: string, index: number) => {
    let content = null;
    let title = "";

    switch (key) {
      case "summary":
        if (r.summary && r.summary.trim()) {
          title = "Summary";
          content = <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="whitespace-pre-wrap text-[11px]" />;
        }
        break;
      case "experience":
        if (r.experience?.length > 0) {
          title = "Experience";
          content = r.experience.map((e, i) => {
            const upd = makeExpUpdater(update, r, i);
            return (
              <div key={i} className="mb-3 grid grid-cols-[80px_1fr] gap-4">
                <div className="text-[9px] text-neutral-400 pt-0.5"><Editable value={e.start} onChange={update && (v => upd({ start: v }))} /><br /><Editable value={e.end} onChange={update && (v => upd({ end: v }))} /></div>
                <div>
                  <div className="font-medium text-[11px]"><Editable value={e.role} onChange={update && (v => upd({ role: v }))} /></div>
                  <div className="text-neutral-500 text-[10px]"><Editable value={e.company} onChange={update && (v => upd({ company: v }))} />{e.location ? <> · <Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null}</div>
                  <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-1 text-[10px] space-y-0.5" />
                </div>
              </div>
            );
          });
        }
        break;
      case "leadership":
        if (r.leadership && r.leadership.length > 0) {
          title = "Leadership";
          content = r.leadership.map((l, i) => {
            const upd = makeLeadershipUpdater(update, r, i);
            return (
              <div key={i} className="mb-3 grid grid-cols-[80px_1fr] gap-4">
                <div className="text-[9px] text-neutral-400 pt-0.5"><Editable value={l.start || ""} onChange={update && (v => upd({ start: v }))} /><br /><Editable value={l.end || ""} onChange={update && (v => upd({ end: v }))} /></div>
                <div>
                  <div className="font-medium text-[11px]"><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /></div>
                  <div className="text-neutral-500 text-[10px]"><Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} /></div>
                  <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-1 text-[10px] space-y-0.5" />
                </div>
              </div>
            );
          });
        }
        break;
      case "education":
        if (r.education?.length > 0) {
          title = "Education";
          content = r.education.map((e, i) => {
            const upd = makeEduUpdater(update, r, i);
            return (
              <div key={i} className="mb-1 grid grid-cols-[80px_1fr] gap-4">
                <div className="text-[9px] text-neutral-400 pt-0.5">{dateRange(e, update && upd, "–")}</div>
                <div>
                  <div className="font-medium text-[11px]"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} /></div>
                  <div className="text-neutral-500 text-[10px]"><Editable value={e.school} onChange={update && (v => upd({ school: v }))} /></div>
                  {educationDetails(e, update && upd)}
                </div>
              </div>
            );
          });
        }
        break;
      case "projects":
        if (r.projects?.length > 0) {
          title = "Projects";
          content = r.projects.map((p, i) => {
            const upd = makeProjUpdater(update, r, i);
            return (
              <div key={i} className="mb-2 grid grid-cols-[80px_1fr] gap-4">
                <div className="text-[9px] text-neutral-400 pt-0.5"><Editable value={p.tech} onChange={update && (v => upd({ tech: v }))} /></div>
                <div>
                  <div className="font-medium text-[11px]"><Editable value={p.name} onChange={update && (v => upd({ name: v }))} /></div>
                  <BulletsEditor bullets={p.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-1 text-[10px]" />
                </div>
              </div>
            );
          });
        }
        break;
      case "skills":
        if (r.skills?.length > 0) {
          title = "Skills";
          content = renderSkillsSection({ skills: r.skills, settings: r.settings, update, on, dotColor: "text-neutral-700" });
        }
        break;
      case "certifications":
        if (r.certifications?.length > 0) {
          title = "Certifications";
          content = <Editable value={r.certifications.join(" · ")} onChange={update && (v => on({ certifications: v.split("·").map(x => x.trim()).filter(Boolean) }))} />;
        }
        break;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          title = custom.sec.title || "Custom Section";
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          content = renderCustomSectionGeneric(custom.sec, upd, update);
        }
        break;
      }
    }

    if (!content) return null;

    return (
      <SortableSection
        key={key}
        keyId={key}
        index={index}
        total={sectionOrder.length}
        onMoveUp={() => moveSection(key, "up")}
        onMoveDown={() => moveSection(key, "down")}
        onReorder={reorderSection}
        isEditable={!!update}
        className="mb-5"
      >
        <section className="relative">
          <h3 className="text-[9px] font-semibold uppercase tracking-[0.3em] text-neutral-400 mb-2">
            <Editable
              value={getSectionTitle(r, key, title)}
              onChange={update && (v => updateSectionTitle(r, on, key, v))}
            />
          </h3>
          <div>{content}</div>
        </section>
      </SortableSection>
    );
  };

  return (
    <div className="bg-white text-neutral-900 shadow-elegant rounded-lg p-10 font-sans text-[11px] leading-relaxed" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      <div className="mb-6">
        <Editable as="div" value={r.name || "Your Name"} onChange={update && (v => on({ name: v }))} className="font-light text-3xl tracking-tight text-neutral-900" />
        <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-neutral-500 text-[11px] mt-1" />
        <div className="mt-2 text-[10px] text-neutral-500">
          {contactLine(r, update, "   ·   ")}
        </div>
      </div>

      <div>
        {sectionOrder.map((key, index) => renderSection(key, index))}
      </div>
    </div>
  );
}

/**
 * Wraps a template preview and:
 *  - sets --page-h strictly to A4_HEIGHT_PX (1123px) so the sheet always shows a full canonical A4 page
 *  - overlays dashed "Page 2 / 3 / ..." break lines when content overflows one A4 page (1123px)
 *    so users can visually confirm content spilling onto additional pages.
 */
function PagedSheet({ children, isMini, isExport }: { children: React.ReactNode; isMini?: boolean; isExport?: boolean }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [totalH, setTotalH] = React.useState(A4_HEIGHT_PX);

  React.useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;

    const measure = () => {
      // Clear inflated min-height and --page-h before measuring to avoid sticky multi-page / runaway ResizeObserver loops
      el.style.minHeight = `${A4_HEIGHT_PX}px`;
      el.style.setProperty("--page-h", `${A4_HEIGHT_PX}px`);
      const trueBottom = getTrueContentBottom(el);
      const count = trueBottom <= A4_HEIGHT_PX + 15 
        ? 1 
        : Math.max(1, Math.ceil((trueBottom - 15) / A4_HEIGHT_PX));
      const targetH = count * A4_HEIGHT_PX;
      setTotalH((prev) => (prev === targetH ? prev : targetH));
      el.style.setProperty("--page-h", `${targetH}px`);
      el.style.setProperty("min-height", `${targetH}px`);
    };

    measure();

    if (isMini || isExport) return;

    const ro = new ResizeObserver(() => {
      measure();
    });
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild as Element);
    return () => ro.disconnect();
  }, [isMini, isExport, children]);

  if (isMini) {
    return (
      <div
        ref={wrapRef}
        className="relative w-full min-h-full flex flex-col flex-1"
        style={{ minHeight: `${A4_HEIGHT_PX}px`, "--page-h": `${A4_HEIGHT_PX}px` } as React.CSSProperties}
      >
        {children}
      </div>
    );
  }

  if (isExport) {
    return (
      <div
        ref={wrapRef}
        className="relative w-full min-h-full flex flex-col flex-1 bg-white"
        style={{ minHeight: "100%", backgroundColor: "#ffffff" } as React.CSSProperties}
      >
        {children}
      </div>
    );
  }

  const pageCount = totalH <= A4_HEIGHT_PX + 15 ? 1 : Math.max(1, Math.ceil((totalH - 15) / A4_HEIGHT_PX));
  const pageBreaks: number[] = [];
  for (let i = 1; i < pageCount; i++) pageBreaks.push(i * A4_HEIGHT_PX);

  return (
    <div
      ref={wrapRef}
      className="relative w-full min-h-full flex flex-col flex-1 bg-white"
      style={{
        minHeight: `${pageCount * A4_HEIGHT_PX}px`,
        "--page-h": `${pageCount * A4_HEIGHT_PX}px`,
        backgroundColor: "#ffffff",
      } as React.CSSProperties}
    >
      {children}

      {/* Multi-page break indicators: Red cutoff and green safe margin lines */}
      {pageCount > 1 && pageBreaks.map((top, i) => (
        <React.Fragment key={i}>
          {/* Green line: Safe ATS margin limit */}
          <div
            aria-hidden="true"
            data-page-indicator="true"
            className="preview-only-badge pointer-events-none absolute left-0 right-0 z-20"
            style={{ top: top - 35 }}
          >
            <div className="border-t-2 border-dashed border-emerald-500 shadow-sm" />
            <div className="absolute -top-2.5 left-3 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-bold shadow-md flex items-center gap-1">
              <span>✓ Page {i + 1} Safe ATS Limit</span>
            </div>
          </div>

          {/* Red line: Cutoff / Overflow boundary into next page */}
          <div
            aria-hidden="true"
            data-page-indicator="true"
            className="preview-only-badge pointer-events-none absolute left-0 right-0 z-20"
            style={{ top: top - 1 }}
          >
            <div className="border-t-2 border-dashed border-rose-500 shadow-sm" />
            <div className="absolute -top-2.5 right-3 px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[9.5px] font-bold shadow-md flex items-center gap-1">
              <span>✂ Page {i + 1} Cutoff (Overflows to Page {i + 2})</span>
            </div>
            <div className="absolute top-1.5 left-3 px-2 py-0.5 rounded bg-zinc-900/90 text-zinc-200 border border-white/20 text-[8.5px] font-semibold tracking-wide uppercase shadow">
              <span>Page {i + 2} Begins Here</span>
            </div>
          </div>
        </React.Fragment>
      ))}

      {/* When 1 page, show clear safe line and cutoff line so the user always knows the page limits */}
      {pageCount === 1 && (
        <React.Fragment>
          <div
            aria-hidden="true"
            data-page-indicator="true"
            className="preview-only-badge pointer-events-none absolute left-0 right-0 z-20 opacity-80 hover:opacity-100 transition-opacity"
            style={{ top: A4_HEIGHT_PX - 35 }}
          >
            <div className="border-t border-dashed border-emerald-500/70" />
            <div className="absolute -top-2 left-3 px-2 py-0.5 rounded-full bg-emerald-600/90 text-white text-[8.5px] font-semibold shadow-sm flex items-center gap-1">
              <span>✓ Page 1 Safe ATS Margin</span>
            </div>
          </div>
          <div
            aria-hidden="true"
            data-page-indicator="true"
            className="preview-only-badge pointer-events-none absolute left-0 right-0 z-20 opacity-80 hover:opacity-100 transition-opacity"
            style={{ top: A4_HEIGHT_PX - 1 }}
          >
            <div className="border-t border-dashed border-rose-400/80" />
            <div className="absolute -top-2 right-3 px-2 py-0.5 rounded-full bg-rose-600/90 text-white text-[8.5px] font-semibold shadow-sm flex items-center gap-1">
              <span>✂ Page 1 Cutoff Line</span>
            </div>
          </div>
        </React.Fragment>
      )}

      {pageCount > 1 && (
        <div
          aria-hidden="true"
          data-page-badge="true"
          className="preview-only-badge pointer-events-none absolute top-2 right-2 z-20 px-2.5 py-0.5 rounded-full bg-rose-600/90 text-white text-[9.5px] font-bold shadow-md"
        >
          {pageCount} Pages (Overflow)
        </div>
      )}
    </div>
  );
}

function initials(name: string) {
  return (name || "You")
    .split(/\s+/).filter(Boolean).slice(0, 2)
    .map(w => w[0]?.toUpperCase() ?? "").join("") || "Y";
}

/* ---------- Timeline: left date rail, teal accents ---------- */
function TimelinePreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const sectionOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);
  const reorderSection = makeSectionReorderHandler(r, on);
  const moveSection = makeSectionMoveHandler(r, on);

  const renderSection = (key: string, index: number) => {
    let content = null;
    let defaultTitle = "";
    switch (key) {
      case "summary":
        if (r.summary && r.summary.trim()) {
          defaultTitle = "Summary";
          content = <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="whitespace-pre-wrap text-[11px]" />;
        }
        break;
      case "experience":
        if (r.experience?.length > 0) {
          defaultTitle = "Experience";
          content = (
            <div>
              {r.experience.map((e, i) => {
                const upd = makeExpUpdater(update, r, i);
                return (
                  <div key={i} className="grid grid-cols-[90px_1fr] gap-3 mb-3">
                    <div className="text-[10px] text-teal-700 font-semibold pt-0.5 border-r-2 border-teal-200 pr-2">
                      <div><Editable value={e.start} onChange={update && (v => upd({ start: v }))} /></div>
                      <div className="text-neutral-500 font-normal"><Editable value={e.end} onChange={update && (v => upd({ end: v }))} /></div>
                      <div className="text-neutral-500 font-normal mt-0.5 text-[9px]"><Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></div>
                    </div>
                    <div>
                      <div className="font-semibold text-[11px]"><Editable value={e.role} onChange={update && (v => upd({ role: v }))} /></div>
                      <div className="text-teal-700 text-[10px]"><Editable value={e.company} onChange={update && (v => upd({ company: v }))} /></div>
                      <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px] space-y-0.5" />
                    </div>
                  </div>
                );
              })}
            </div>
          );
        }
        break;
      case "leadership":
        if (r.leadership && r.leadership.length > 0) {
          defaultTitle = "Leadership";
          content = (
            <div>
              {r.leadership.map((l, i) => {
                const upd = makeLeadershipUpdater(update, r, i);
                return (
                  <div key={i} className="grid grid-cols-[90px_1fr] gap-3 mb-3">
                    <div className="text-[10px] text-teal-700 font-semibold pt-0.5 border-r-2 border-teal-200 pr-2">
                      <div><Editable value={l.start || ""} onChange={update && (v => upd({ start: v }))} /></div>
                      <div className="text-neutral-500 font-normal"><Editable value={l.end || ""} onChange={update && (v => upd({ end: v }))} /></div>
                      {l.location && <div className="text-neutral-500 font-normal mt-0.5 text-[9px]"><Editable value={l.location} onChange={update && (v => upd({ location: v }))} /></div>}
                    </div>
                    <div>
                      <div className="font-semibold text-[11px]"><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /></div>
                      <div className="text-teal-700 text-[10px]"><Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} /></div>
                      <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px] space-y-0.5" />
                    </div>
                  </div>
                );
              })}
            </div>
          );
        }
        break;
      case "education":
        if (r.education?.length > 0) {
          defaultTitle = "Education";
          content = (
            <div>
              {r.education.map((e, i) => {
                const upd = makeEduUpdater(update, r, i);
                return (
                  <div key={i} className="grid grid-cols-[90px_1fr] gap-3 mb-2">
                    <div className="text-[10px] text-teal-700 font-semibold border-r-2 border-teal-200 pr-2">
                      {dateRange(e, update && upd, "–")}
                    </div>
                    <div>
                      <div className="font-semibold text-[11px]"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} /></div>
                      <div className="text-neutral-600 text-[10px]"><Editable value={e.school} onChange={update && (v => upd({ school: v }))} /></div>
                      {educationDetails(e, update && upd)}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        }
        break;
      case "projects":
        if (r.projects?.length > 0) {
          defaultTitle = "Projects";
          content = projectItems(r, update);
        }
        break;
      case "skills":
        if (r.skills?.length > 0) {
          defaultTitle = "Skills";
          content = renderSkillsSection({ skills: r.skills, settings: r.settings, update, on, dotColor: "text-teal-700" });
        }
        break;
      case "certifications":
        if (r.certifications?.length > 0) {
          defaultTitle = "Certifications";
          content = (
            <Editable value={r.certifications.join(" • ")} onChange={update && (v => on({ certifications: v.split("•").map(x => x.trim()).filter(Boolean) }))} className="text-[10px]" />
          );
        }
        break;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          defaultTitle = custom.sec.title || "Custom Section";
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          content = renderCustomSectionGeneric(custom.sec, upd, update);
        }
        break;
      }
    }
    if (!content) return null;

    return (
      <SortableSection
        key={key}
        keyId={key}
        index={index}
        total={sectionOrder.length}
        onMoveUp={() => moveSection(key, "up")}
        onMoveDown={() => moveSection(key, "down")}
        onReorder={reorderSection}
        isEditable={!!update}
        className="mb-4"
      >
        <section className="relative">
          <h3 className="text-[11px] font-bold tracking-widest uppercase text-teal-700 border-b border-teal-200 pb-0.5 mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 flex-1">
              <Editable
                value={getSectionTitle(r, key, defaultTitle)}
                onChange={update && (v => updateSectionTitle(r, on, key, v))}
                className="inline-block"
              />
            </span>
          </h3>
          <div>{content}</div>
        </section>
      </SortableSection>
    );
  };

  return (
    <div className="bg-white text-neutral-900 shadow-elegant rounded-lg p-8 font-sans text-[11px] leading-snug" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      <div className="mb-4">
        <Editable as="div" value={r.name || "Your Name"} onChange={update && (v => on({ name: v }))} className="font-bold text-2xl tracking-tight" />
        <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-teal-700 text-[11px] font-medium" />
        <div className="mt-1 text-[10px] text-neutral-600 flex flex-wrap gap-x-3">
          <Editable value={r.email} onChange={update && (v => on({ email: v }))} />
          <Editable value={r.phone} onChange={update && (v => on({ phone: v }))} />
          <Editable value={r.location} onChange={update && (v => on({ location: v }))} />
          {r.links?.map((l, i) => (
            <Editable key={i} value={l.url} onChange={update && (v => on({ links: r.links.map((x, j) => j === i ? { ...x, url: v } : x) }))} />
          ))}
        </div>
      </div>

      <div>
        {sectionOrder.map((key, index) => renderSection(key, index))}
      </div>
    </div>
  );
}

/* ---------- Elegant: cream bg, centered serif with italic summary ---------- */
function ElegantPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const sectionOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);
  const reorderSection = makeSectionReorderHandler(r, on);
  const moveSection = makeSectionMoveHandler(r, on);

  const renderSection = (key: string, index: number) => {
    let content = null;
    let defaultTitle = "";
    switch (key) {
      case "summary":
        if (r.summary && r.summary.trim()) {
          defaultTitle = "Summary";
          content = (
            <div className="max-w-[85%] mx-auto text-center">
              <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="italic text-[11px] whitespace-pre-wrap" />
            </div>
          );
        }
        break;
      case "experience":
        if (r.experience?.length > 0) {
          defaultTitle = "Experience";
          content = (
            <div>
              {r.experience.map((e, i) => {
                const upd = makeExpUpdater(update, r, i);
                return (
                  <div key={i} className="mb-3">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold text-[12px]"><Editable value={e.role} onChange={update && (v => upd({ role: v }))} /> — <span className="italic font-normal"><Editable value={e.company} onChange={update && (v => upd({ company: v }))} />{e.location && <>, <Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></>}</span></span>
                      <span className="text-[10px] italic text-stone-500 whitespace-nowrap">{dateRange(e, update && upd, " – ")}</span>
                    </div>
                    <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-1 text-[10.5px] space-y-0.5" />
                  </div>
                );
              })}
            </div>
          );
        }
        break;
      case "leadership":
        if (r.leadership && r.leadership.length > 0) {
          defaultTitle = "Leadership";
          content = (
            <div>
              {r.leadership.map((l, i) => {
                const upd = makeLeadershipUpdater(update, r, i);
                return (
                  <div key={i} className="mb-3">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold text-[12px]"><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /> — <span className="italic font-normal"><Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} />{l.location && <>, <Editable value={l.location} onChange={update && (v => upd({ location: v }))} /></>}</span></span>
                      <span className="text-[10px] italic text-stone-500 whitespace-nowrap">{dateRange(l, update && upd, " – ")}</span>
                    </div>
                    <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-1 text-[10.5px] space-y-0.5" />
                  </div>
                );
              })}
            </div>
          );
        }
        break;
      case "education":
        if (r.education?.length > 0) {
          defaultTitle = "Education";
          content = (
            <div>
              {r.education.map((e, i) => {
                const upd = makeEduUpdater(update, r, i);
                return (
                  <div key={i} className="text-center mb-1">
                    <div className="font-semibold"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} /></div>
                    <div className="italic text-[10px] text-stone-600"><Editable value={e.school} onChange={update && (v => upd({ school: v }))} /> · {dateRange(e, update && upd, "–")}</div>
                    {educationDetails(e, update && upd)}
                  </div>
                );
              })}
            </div>
          );
        }
        break;
      case "projects":
        if (r.projects?.length > 0) {
          defaultTitle = "Projects";
          content = projectItems(r, update);
        }
        break;
      case "skills":
        if (r.skills?.length > 0) {
          defaultTitle = "Skills";
          content = renderSkillsSection({ skills: r.skills, settings: r.settings, update, on, dotColor: "text-stone-700" });
        }
        break;
      case "certifications":
        if (r.certifications?.length > 0) {
          defaultTitle = "Certifications";
          content = (
            <div className="text-center"><Editable value={r.certifications.join(" • ")} onChange={update && (v => on({ certifications: v.split("•").map(x => x.trim()).filter(Boolean) }))} /></div>
          );
        }
        break;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          defaultTitle = custom.sec.title || "Custom Section";
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          content = renderCustomSectionGeneric(custom.sec, upd, update);
        }
        break;
      }
    }
    if (!content) return null;

    return (
      <SortableSection
        key={key}
        keyId={key}
        index={index}
        total={sectionOrder.length}
        onMoveUp={() => moveSection(key, "up")}
        onMoveDown={() => moveSection(key, "down")}
        onReorder={reorderSection}
        isEditable={!!update}
        className="mb-4"
      >
        <section className="relative">
          <h3 className="text-center text-[10px] font-semibold uppercase tracking-[0.35em] text-stone-600 my-3 flex items-center justify-center gap-2">
            <Editable
              value={getSectionTitle(r, key, defaultTitle)}
              onChange={update && (v => updateSectionTitle(r, on, key, v))}
            />
          </h3>
          <div>{content}</div>
        </section>
      </SortableSection>
    );
  };

  return (
    <div className="bg-stone-50 text-stone-900 shadow-elegant rounded-lg p-10 font-serif text-[11px] leading-relaxed" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      <div className="text-center">
        <Editable as="div" value={r.name || "Your Name"} onChange={update && (v => on({ name: v }))} className="font-normal text-[36px] italic tracking-tight" />
        <div className="mt-1 text-[10px] uppercase tracking-[0.3em] text-stone-600">
          <Editable value={r.title} onChange={update && (v => on({ title: v }))} />
        </div>
        <div className="mt-2 text-[10px] text-stone-600 flex justify-center flex-wrap gap-x-3">
          <Editable value={r.phone} onChange={update && (v => on({ phone: v }))} />
          <Editable value={r.email} onChange={update && (v => on({ email: v }))} />
          <Editable value={r.location} onChange={update && (v => on({ location: v }))} />
          {headerLinks(r, update)}
        </div>
      </div>
      <div className="my-4 flex justify-center gap-2 text-stone-400">
        <span>•</span><span>•</span><span>•</span>
      </div>

      <div>
        {sectionOrder.map((key, index) => renderSection(key, index))}
      </div>
    </div>
  );
}

/* ---------- Sidebar Dark: main content left, dark teal right rail with avatar ---------- */
function SidebarDarkPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const sectionOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);
  const leftKeys = ["summary", "experience", "leadership", "education", "projects"];
  const rightKeys = ["skills", "certifications", "languages", "custom"];

  const renderMainSection = (key: string) => {
    switch (key) {
      case "summary":
        if (r.summary && r.summary.trim()) {
          return (
            <section key="summary" className="mt-4">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                <Editable value={getSectionTitle(r, "summary", "Summary")} onChange={update && (v => updateSectionTitle(r, on, "summary", v))} />
              </h3>
              <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="whitespace-pre-wrap text-[10.5px]" />
            </section>
          );
        }
        return null;
      case "experience":
        if (r.experience?.length > 0) {
          return (
            <section key="experience" className="mt-4">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                <Editable value={getSectionTitle(r, "experience", "Experience")} onChange={update && (v => updateSectionTitle(r, on, "experience", v))} />
              </h3>
              {r.experience.map((e, i) => {
                const upd = makeExpUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold text-[11px]"><Editable value={e.role} onChange={update && (v => upd({ role: v }))} /></span>
                      <span className="text-[9px] text-neutral-500 whitespace-nowrap">{dateRange(e, update && upd, " – ")}</span>
                    </div>
                    <div className="text-[10px] text-teal-700"><Editable value={e.company} onChange={update && (v => upd({ company: v }))} />{e.location && <> · <Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></>}</div>
                    <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px] space-y-0.5" />
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "leadership":
        if (r.leadership && r.leadership.length > 0) {
          return (
            <section key="leadership" className="mt-4">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                <Editable value={getSectionTitle(r, "leadership", "Leadership")} onChange={update && (v => updateSectionTitle(r, on, "leadership", v))} />
              </h3>
              {r.leadership.map((l, i) => {
                const upd = makeLeadershipUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold text-[11px]"><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /></span>
                      <span className="text-[9px] text-neutral-500 whitespace-nowrap">{dateRange(l, update && upd, " – ")}</span>
                    </div>
                    <div className="text-[10px] text-teal-700"><Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} />{l.location && <> · <Editable value={l.location} onChange={update && (v => upd({ location: v }))} /></>}</div>
                    <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px] space-y-0.5" />
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "education":
        if (r.education?.length > 0) {
          return (
            <section key="education" className="mt-3">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                <Editable value={getSectionTitle(r, "education", "Education")} onChange={update && (v => updateSectionTitle(r, on, "education", v))} />
              </h3>
              {r.education.map((e, i) => {
                const upd = makeEduUpdater(update, r, i);
                const anyE = e as unknown as Record<string, unknown>;
                const baseScore =
                  (e.details || "").trim() ||
                  (typeof anyE.gpa === "string" ? anyE.gpa.trim() : "") ||
                  (anyE.cgpa ? `${String(anyE.cgpa)} CGPA` : "") ||
                  (typeof anyE.percentage === "string" ? anyE.percentage.trim() : "");
                const statusSuffix =
                  anyE.status === "pursuing" && !/\b(pursuing|expected|ongoing)\b/i.test(baseScore)
                    ? "Pursuing"
                    : "";
                const scoreLine = [baseScore, statusSuffix].filter(Boolean).join(" · ");
                return (
                  <div key={i} className="mb-1.5">
                    <div className="font-semibold text-[10.5px]"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} /></div>
                    <div className="text-[10px] text-neutral-600"><Editable value={e.school} onChange={update && (v => upd({ school: v }))} /> · {dateRange(e, update && upd, "–")}</div>
                    {scoreLine && (
                      <div className="text-[9.5px] font-medium text-teal-800">
                        <Editable value={scoreLine} onChange={update && (v => upd({ details: v }))} />
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "projects":
        if (r.projects?.length > 0) {
          return (
            <section key="projects" className="mt-3">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                <Editable value={getSectionTitle(r, "projects", "Projects")} onChange={update && (v => updateSectionTitle(r, on, "projects", v))} />
              </h3>
              {r.projects.map((p, i) => {
                const upd = makeProjUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2">
                    <div className="font-semibold text-[11px]"><Editable value={p.name} onChange={update && (v => upd({ name: v }))} /> <span className="text-[9.5px] text-neutral-500 font-normal">· <Editable value={p.tech} onChange={update && (v => upd({ tech: v }))} /></span></div>
                    <BulletsEditor bullets={p.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px]" />
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          return (
            <section key={key} data-rs-sec="custom" className="mt-3">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                <Editable value={custom.sec.title || "Custom Section"} onChange={update && (v => upd({ title: v }))} />
              </h3>
              {renderCustomSectionGeneric(custom.sec, upd, update)}
            </section>
          );
        }
        return null;
      }
    }
  };

  const renderSideSection = (key: string) => {
    switch (key) {
      case "skills":
        if (r.skills?.length > 0) {
          return (
            <div key="skills" className="mb-4">
              <div className="uppercase tracking-widest text-[9px] font-bold border-b border-teal-500 pb-1 mb-2">
                <Editable value={getSectionTitle(r, "skills", "Skills")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} />
              </div>
              {renderSkillsSection({ skills: r.skills, settings: r.settings, update, on, dotColor: "text-teal-300" })}
            </div>
          );
        }
        return null;
      case "certifications":
        if (r.certifications?.length > 0) {
          return (
            <div key="certifications">
              <div className="uppercase tracking-widest text-[9px] font-bold border-b border-teal-500 pb-1 mb-2">
                <Editable value={getSectionTitle(r, "certifications", "Certifications")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} />
              </div>
              <Editable as="div" multiline value={r.certifications.join("\n")} onChange={update && (v => on({ certifications: v.split("\n").map(x => x.trim()).filter(Boolean) }))} className="text-[10px] whitespace-pre-wrap" />
            </div>
          );
        }
        return null;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          return (
            <section key={key} data-rs-sec="custom" className="mt-3">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                <Editable value={custom.sec.title || "Custom Section"} onChange={update && (v => upd({ title: v }))} />
              </h3>
              {renderCustomSectionGeneric(custom.sec, upd, update)}
            </section>
          );
        }
        return null;
      }
    }
  };

  return (
    <div className="bg-white text-neutral-900 shadow-elegant rounded-none overflow-hidden font-sans text-[11px] leading-snug flex flex-col flex-1 w-full" style={{ minHeight: "var(--page-h, 1123px)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      <div className="grid grid-cols-[minmax(0,1fr)_240px] flex-1 min-h-[inherit] w-full items-stretch" style={{ minHeight: "var(--page-h, 1123px)" }}>
        <div className="p-6 flex flex-col flex-1 min-h-full">
          <Editable as="div" value={r.name || "Your Name"} onChange={update && (v => on({ name: v }))} className="font-bold text-2xl tracking-tight" />
          <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-teal-700 text-[11px] font-medium mt-0.5" />
          <div className="mt-1 text-[10px] text-neutral-600 flex flex-wrap gap-x-3">
            <Editable value={r.phone} onChange={update && (v => on({ phone: v }))} />
            <Editable value={r.email} onChange={update && (v => on({ email: v }))} />
            <Editable value={r.location} onChange={update && (v => on({ location: v }))} />
          </div>
          {sectionOrder.filter(k => leftKeys.includes(k)).map(k => renderMainSection(k))}
          {(r.customSections || []).map((cs, ci) => {
            const customKey = `custom:${cs.id || ci}`;
            if (sectionOrder.includes(customKey) || sectionOrder.includes(cs.id)) return null;
            const hasItems = (cs.bullets?.some((b) => b && b.trim()) || (cs.content && cs.content.trim()));
            if (!hasItems) return null;
            const upd = makeCustomSectionUpdater(update, r, ci);
            return (
              <section key={cs.id || ci} data-rs-sec="custom" className="mt-3">
                <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                  <Editable value={cs.title || "Custom Section"} onChange={update && (v => upd({ title: v }))} />
                </h3>
                {renderCustomSectionGeneric(cs, upd, update)}
              </section>
            );
          })}
        </div>
        <div
          className="text-teal-50 p-5 relative group/sidebar cursor-pointer transition-colors flex flex-col h-full"
          style={{ backgroundColor: r.settings?.sidebarBg || r.settings?.primaryColor || "#115e59", minHeight: "100%" }}
          data-color-target="sidebar"
          data-color-label="Dark Teal Sidebar"
          data-current-color={r.settings?.sidebarBg || r.settings?.primaryColor || "#115e59"}
          title={update ? "Click to change color" : undefined}
        >
          {update && (
            <div className="preview-only-badge absolute top-2 right-2 opacity-0 group-hover/sidebar:opacity-100 transition-opacity bg-black/60 hover:bg-black/80 text-white text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 pointer-events-none shadow backdrop-blur-sm z-10">
              <span>🎨 Color</span>
            </div>
          )}
          <div className="mx-auto mb-3 h-16 w-16 rounded-full bg-teal-600 flex items-center justify-center text-xl font-bold text-white ring-2 ring-teal-300/40">
            {initials(r.name)}
          </div>
          {r.links?.filter(l => l && (l.url || l.label))?.length > 0 && (
            <div className="text-[10px] space-y-1 break-words mb-4">
              {r.links.filter(l => l && (l.url || l.label)).map((l, i) => (
                <Editable key={i} as="div" value={l.label && l.url ? `${l.label}: ${l.url}` : (l.url || l.label)} onChange={update && (v => {
                  const [label, ...rest] = v.split(":");
                  on({ links: r.links.map((x, j) => j === i ? { label: (label || "").trim(), url: rest.join(":").trim() } : x) });
                })} />
              ))}
            </div>
          )}
          {sectionOrder.filter(k => rightKeys.includes(k)).map(k => renderSideSection(k))}
        </div>
      </div>
    </div>
  );
}

/* ---------- Photo Header: dark banner with avatar circle on the right ---------- */
function PhotoHeaderPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const sectionOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);
  const leftKeys = ["summary", "experience", "leadership", "education", "projects"];
  const rightKeys = ["skills", "certifications", "languages", "custom"];

  const renderMainSection = (key: string) => {
    switch (key) {
      case "summary":
        if (r.summary && r.summary.trim()) {
          return (
            <section key="summary" className="mb-4">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-800 border-b border-slate-300 pb-1 mb-2.5">
                <Editable value={getSectionTitle(r, "summary", "Summary")} onChange={update && (v => updateSectionTitle(r, on, "summary", v))} />
              </h3>
              <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="whitespace-pre-wrap text-[10.5px] leading-relaxed" />
            </section>
          );
        }
        return null;
      case "experience":
        if (r.experience?.length > 0) {
          return (
            <section key="experience" className="mb-4">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-800 border-b border-slate-300 pb-1 mb-2.5">
                <Editable value={getSectionTitle(r, "experience", "Experience")} onChange={update && (v => updateSectionTitle(r, on, "experience", v))} />
              </h3>
              {r.experience.map((e, i) => {
                const upd = makeExpUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2.5 last:mb-0">
                    <div className="font-semibold text-[11px] leading-tight mb-0.5"><Editable value={e.role} onChange={update && (v => upd({ role: v }))} /></div>
                    <div className="flex justify-between items-baseline text-[10px] text-slate-600 gap-2 mb-1">
                      <span className="min-w-0"><Editable value={e.company} onChange={update && (v => upd({ company: v }))} />{e.location && <> · <Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></>}</span>
                      <span className="shrink-0 text-right whitespace-nowrap">{dateRange(e, update && upd, " – ")}</span>
                    </div>
                    <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-1 text-[10px] space-y-1" />
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "leadership":
        if (r.leadership && r.leadership.length > 0) {
          return (
            <section key="leadership" className="mb-4">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-800 border-b border-slate-300 pb-1 mb-2.5">
                <Editable value={getSectionTitle(r, "leadership", "Leadership")} onChange={update && (v => updateSectionTitle(r, on, "leadership", v))} />
              </h3>
              {r.leadership.map((l, i) => {
                const upd = makeLeadershipUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2.5 last:mb-0">
                    <div className="font-semibold text-[11px] leading-tight mb-0.5"><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /></div>
                    <div className="flex justify-between items-baseline text-[10px] text-slate-600 gap-2 mb-1">
                      <span className="min-w-0"><Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} />{l.location && <> · <Editable value={l.location} onChange={update && (v => upd({ location: v }))} /></>}</span>
                      <span className="shrink-0 text-right whitespace-nowrap">{dateRange(l, update && upd, " – ")}</span>
                    </div>
                    <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-1 text-[10px] space-y-1" />
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "education":
        if (r.education?.length > 0) {
          return (
            <section key="education" className="mb-4">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-800 border-b border-slate-300 pb-1 mb-2.5">
                <Editable value={getSectionTitle(r, "education", "Education")} onChange={update && (v => updateSectionTitle(r, on, "education", v))} />
              </h3>
              {r.education.map((e, i) => {
                const upd = makeEduUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2 last:mb-0">
                    <div className="font-semibold text-[10.5px] leading-tight mb-0.5"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} /></div>
                    <div className="text-[10px] text-slate-600 leading-snug"><Editable value={e.school} onChange={update && (v => upd({ school: v }))} /> · {dateRange(e, update && upd, "–")}</div>
                      {educationDetails(e, update && upd)}
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "projects":
        if (r.projects?.length > 0) {
          return (
            <section key="projects" className="mb-4">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-800 border-b border-slate-300 pb-1 mb-2.5">
                <Editable value={getSectionTitle(r, "projects", "Projects")} onChange={update && (v => updateSectionTitle(r, on, "projects", v))} />
              </h3>
              {r.projects.map((p, i) => {
                const upd = makeProjUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2.5 last:mb-0">
                    <div className="font-semibold text-[11px] leading-tight mb-0.5"><Editable value={p.name} onChange={update && (v => upd({ name: v }))} /></div>
                    {p.tech && <div className="text-[10px] text-slate-600 mb-1"><Editable value={p.tech} onChange={update && (v => upd({ tech: v }))} /></div>}
                    <BulletsEditor bullets={p.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-1 text-[10px] space-y-1" />
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          return (
            <section key={key} data-rs-sec="custom" className="mt-3">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                <Editable value={custom.sec.title || "Custom Section"} onChange={update && (v => upd({ title: v }))} />
              </h3>
              {renderCustomSectionGeneric(custom.sec, upd, update)}
            </section>
          );
        }
        return null;
      }
    }
  };

  const renderSideSection = (key: string) => {
    switch (key) {
      case "skills":
        if (r.skills?.length > 0) {
          return (
            <section key="skills" className="mb-4">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-sky-700 border-b border-sky-200 pb-1 mb-2.5">
                <Editable value={getSectionTitle(r, "skills", "Skills")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} />
              </h3>
              {renderSkillsSection({ skills: r.skills, settings: r.settings, update, on, dotColor: "text-sky-700" })}
            </section>
          );
        }
        return null;
      case "certifications":
        if (r.certifications?.length > 0) {
          return (
            <section key="certifications" className="mb-4">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-sky-700 border-b border-sky-200 pb-1 mb-2.5">
                <Editable value={getSectionTitle(r, "certifications", "Certifications")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} />
              </h3>
              <Editable as="div" multiline value={r.certifications.join("\n")} onChange={update && (v => on({ certifications: v.split("\n").map(x => x.trim()).filter(Boolean) }))} className="text-[10px] whitespace-pre-wrap leading-relaxed" />
            </section>
          );
        }
        return null;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          return (
            <section key={key} data-rs-sec="custom" className="mt-3">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                <Editable value={custom.sec.title || "Custom Section"} onChange={update && (v => upd({ title: v }))} />
              </h3>
              {renderCustomSectionGeneric(custom.sec, upd, update)}
            </section>
          );
        }
        return null;
      }
    }
  };

  return (
    <div className="bg-white text-neutral-900 shadow-elegant rounded-none overflow-hidden font-sans text-[11px] leading-snug" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      <div
        className="relative text-white px-6 py-5 flex items-center gap-4 group/header cursor-pointer transition-colors"
        style={{ backgroundColor: r.settings?.headerBg || r.settings?.primaryColor || "#1e293b" }}
        data-color-target="header"
        data-color-label="Header Banner"
        data-current-color={r.settings?.headerBg || r.settings?.primaryColor || "#1e293b"}
        title={update ? "Click to change color" : undefined}
      >
        {update && (
          <div className="preview-only-badge absolute top-2 right-2 opacity-0 group-hover/header:opacity-100 transition-opacity bg-black/60 hover:bg-black/80 text-white text-[10px] font-semibold px-2.5 py-1 rounded-full flex items-center gap-1.5 pointer-events-none shadow backdrop-blur-sm z-10">
            <span>🎨 Change Color</span>
          </div>
        )}
        <div className="flex-1 min-w-0">
          <Editable as="div" value={r.name || "Your Name"} onChange={update && (v => on({ name: v }))} className="font-extrabold text-2xl tracking-tight" />
          <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-sky-300 text-[11px] font-medium mt-0.5" />
          <div className="flex flex-wrap gap-x-3 mt-2 text-[10px] text-slate-200">
            <Editable value={r.phone} onChange={update && (v => on({ phone: v }))} />
            <Editable value={r.email} onChange={update && (v => on({ email: v }))} />
            <Editable value={r.location} onChange={update && (v => on({ location: v }))} />
            {r.links?.filter(l => l && (l.url || l.label)).map((l, i) => (
              <Editable key={i} value={l.url || l.label} onChange={update && (v => on({ links: r.links.map((x, j) => j === i ? { ...x, url: v } : x) }))} />
            ))}
          </div>
        </div>
        <div className="h-16 w-16 rounded-full bg-white/20 ring-2 ring-white/30 flex items-center justify-center text-lg font-bold shrink-0">
          {initials(r.name)}
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_240px] gap-5 p-6">
        <div>
          {sectionOrder.filter(k => leftKeys.includes(k)).map(k => renderMainSection(k))}
          {(r.customSections || []).map((cs, ci) => {
            const customKey = `custom:${cs.id || ci}`;
            if (sectionOrder.includes(customKey) || sectionOrder.includes(cs.id)) return null;
            const hasItems = (cs.bullets?.some((b) => b && b.trim()) || (cs.content && cs.content.trim()));
            if (!hasItems) return null;
            const upd = makeCustomSectionUpdater(update, r, ci);
            return (
              <section key={cs.id || ci} data-rs-sec="custom" className="mt-3">
                <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                  <Editable value={cs.title || "Custom Section"} onChange={update && (v => upd({ title: v }))} />
                </h3>
                {renderCustomSectionGeneric(cs, upd, update)}
              </section>
            );
          })}
        </div>
        <div>
          {sectionOrder.filter(k => rightKeys.includes(k)).map(k => renderSideSection(k))}
        </div>
      </div>
    </div>
  );
}

/* ---------- Centered Serif (Alexander Taylor): centered header, rule-lined sections ---------- */
function CenteredSerifPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const sectionOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);

  const renderSection = (key: string) => {
    let content = null;
    let defaultTitle = "";
    switch (key) {
      case "summary":
        if (r.summary && r.summary.trim()) {
          defaultTitle = "Summary";
          content = <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="text-left text-[10.5px] whitespace-pre-wrap px-1" />;
        }
        break;
      case "experience":
        if (r.experience?.length > 0) {
          defaultTitle = "Experience";
          content = (
            <div>
              {r.experience.map((e, i) => {
                const upd = makeExpUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2">
                    <div className="flex justify-between"><span className="font-semibold text-neutral-700"><Editable value={e.company} onChange={update && (v => upd({ company: v }))} /></span><span className="text-[10px] text-neutral-600"><Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></span></div>
                    <div className="flex justify-between italic"><span><Editable value={e.role} onChange={update && (v => upd({ role: v }))} /></span><span className="text-[10px]">{dateRange(e, update && upd, " – ")}</span></div>
                    <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-5 mt-0.5 text-[10.5px] space-y-0.5" />
                  </div>
                );
              })}
            </div>
          );
        }
        break;
      case "leadership":
        if (r.leadership && r.leadership.length > 0) {
          defaultTitle = "Leadership";
          content = (
            <div>
              {r.leadership.map((l, i) => {
                const upd = makeLeadershipUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2">
                    <div className="flex justify-between"><span className="font-semibold text-neutral-700"><Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} /></span><span className="text-[10px] text-neutral-600"><Editable value={l.location || ""} onChange={update && (v => upd({ location: v }))} /></span></div>
                    <div className="flex justify-between italic"><span><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /></span><span className="text-[10px]">{dateRange(l, update && upd, " – ")}</span></div>
                    <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-5 mt-0.5 text-[10.5px] space-y-0.5" />
                  </div>
                );
              })}
            </div>
          );
        }
        break;
      case "skills":
        if (r.skills?.length > 0) {
          defaultTitle = "Skills";
          content = renderSkillsSection({ skills: r.skills, settings: r.settings, update, on, dotColor: "text-neutral-800" });
        }
        break;
      case "education":
        if (r.education?.length > 0) {
          defaultTitle = "Education";
          content = (
            <div>
              {r.education.map((e, i) => {
                const upd = makeEduUpdater(update, r, i);
                return (
                  <div key={i} className="mb-1">
                    <div className="flex justify-between gap-2">
                      <span><Editable value={e.school} onChange={update && (v => upd({ school: v }))} /> — <span className="italic"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} /></span></span>
                      <span className="text-[10px]">{dateRange(e, update && upd, " – ")}</span>
                    </div>
                    {educationDetails(e, update && upd)}
                  </div>
                );
              })}
            </div>
          );
        }
        break;
      case "certifications":
        if (r.certifications?.length > 0) {
          defaultTitle = "Certifications";
          content = (
            <div className="text-center text-[10.5px]">
              <Editable value={r.certifications.join(" • ")} onChange={update && (v => on({ certifications: v.split("•").map(x => x.trim()).filter(Boolean) }))} />
            </div>
          );
        }
        break;
      case "projects":
        if (r.projects && r.projects.length > 0) {
          defaultTitle = "Projects";
          content = (
            <div className="space-y-2">
              {r.projects.map((p, i) => {
                const upd = makeProjUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2">
                    <div className="flex justify-between font-bold text-neutral-800">
                      <span><Editable value={p.name} onChange={update && (v => upd({ name: v }))} /></span>
                      {p.tech && <span className="font-normal italic text-neutral-600"><Editable value={p.tech} onChange={update && (v => upd({ tech: v }))} /></span>}
                    </div>
                    {p.bullets && p.bullets.length > 0 && (
                      <BulletsEditor bullets={p.bullets} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-5 mt-0.5 text-[10.5px] space-y-0.5" />
                    )}
                  </div>
                );
              })}
            </div>
          );
        }
        break;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          defaultTitle = custom.sec.title || "Custom Section";
          content = renderCustomSectionGeneric(custom.sec, makeCustomSectionUpdater(update, r, custom.idx), update);
        }
        break;
      }
    }
    if (!content) return null;

    return (
      <div key={key} className="mb-3">
        <div className="relative my-3">
          <div className="absolute inset-0 flex items-center" aria-hidden="true">
            <div className="w-full border-t border-neutral-300" />
          </div>
          <div className="relative flex justify-start">
            <span className="bg-white pr-3 text-[11px] font-bold uppercase tracking-wider text-neutral-800">
              <Editable
                value={getSectionTitle(r, key, defaultTitle)}
                onChange={update && (v => updateSectionTitle(r, on, key, v))}
              />
            </span>
          </div>
        </div>
        {content}
      </div>
    );
  };

  return (
    <div className="bg-white text-neutral-900 shadow-elegant rounded-lg p-8 font-serif text-[11px] leading-snug" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      <div className="text-center">
        <Editable as="div" value={r.name || "Your Name"} onChange={update && (v => on({ name: v }))} className="font-bold text-[26px] tracking-tight" />
        <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-neutral-700 text-[11px] mt-0.5" />
        <div className="text-[10px] text-neutral-600 mt-1 flex flex-wrap gap-x-3 justify-center">
          <Editable value={r.phone} onChange={update && (v => on({ phone: v }))} />
          <Editable value={r.email} onChange={update && (v => on({ email: v }))} />
          {r.links?.filter(l => l && (l.label || l.url)).map((l, i) => (<Editable key={i} value={l.url || l.label} onChange={update && (v => on({ links: r.links.map((x, j) => j === i ? (l.url ? { ...x, url: v } : { ...x, label: v }) : x) }))} />))}
          <Editable value={r.location} onChange={update && (v => on({ location: v }))} />
        </div>
      </div>
      {sectionOrder.map(k => renderSection(k))}
    </div>
  );
}

/* ---------- Banner Photo (Harper Garcia): navy top banner + photo, two-col body ---------- */
function BannerPhotoPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const sectionOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);
  const leftKeys = ["summary", "experience", "leadership", "education", "projects"];
  const rightKeys = ["skills", "certifications", "languages", "custom"];

  const renderMainSection = (key: string) => {
    switch (key) {
      case "summary":
        if (r.summary && r.summary.trim()) {
          return (
            <section key="summary" className="mb-3">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-[#0f2340] mb-1">
                <Editable value={getSectionTitle(r, "summary", "Summary")} onChange={update && (v => updateSectionTitle(r, on, "summary", v))} />
              </h3>
              <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="whitespace-pre-wrap text-[10.5px]" />
            </section>
          );
        }
        return null;
      case "experience":
        if (r.experience?.length > 0) {
          return (
            <section key="experience" className="mb-3">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-[#0f2340] border-b border-slate-300 pb-0.5 mb-1.5">
                <Editable value={getSectionTitle(r, "experience", "Experience")} onChange={update && (v => updateSectionTitle(r, on, "experience", v))} />
              </h3>
              {r.experience.map((e, i) => {
                const upd = makeExpUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2">
                    <div className="font-semibold text-[11px]"><Editable value={e.role} onChange={update && (v => upd({ role: v }))} /></div>
                    <div className="flex justify-between text-[10px] text-slate-600"><span><Editable value={e.company} onChange={update && (v => upd({ company: v }))} />{e.location ? <>{" · "}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null}</span><span>{dateRange(e, update && upd, " – ")}</span></div>
                    <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px] space-y-0.5" />
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "leadership":
        if (r.leadership && r.leadership.length > 0) {
          return (
            <section key="leadership" className="mb-3">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-[#0f2340] border-b border-slate-300 pb-0.5 mb-1.5">
                <Editable value={getSectionTitle(r, "leadership", "Leadership")} onChange={update && (v => updateSectionTitle(r, on, "leadership", v))} />
              </h3>
              {r.leadership.map((l, i) => {
                const upd = makeLeadershipUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2">
                    <div className="font-semibold text-[11px]"><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /></div>
                    <div className="flex justify-between text-[10px] text-slate-600"><span><Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} />{l.location ? <>{" · "}<Editable value={l.location} onChange={update && (v => upd({ location: v }))} /></> : null}</span><span>{dateRange(l, update && upd, " – ")}</span></div>
                    <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px] space-y-0.5" />
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "education":
        if (r.education?.length > 0) {
          return (
            <section key="education">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-[#0f2340] border-b border-slate-300 pb-0.5 mb-1.5">
                <Editable value={getSectionTitle(r, "education", "Education")} onChange={update && (v => updateSectionTitle(r, on, "education", v))} />
              </h3>
              {r.education.map((e, i) => {
                const upd = makeEduUpdater(update, r, i);
                return (
                  <div key={i} className="mb-1">
                    <div className="font-semibold text-[10.5px]"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} /></div>
                    <div className="text-[10px] text-slate-600"><Editable value={e.school} onChange={update && (v => upd({ school: v }))} /> · {dateRange(e, update && upd, "–")}</div>
                    {educationDetails(e, update && upd)}
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "projects":
        if (r.projects?.length > 0) {
          return (
            <section key="projects" className="mb-3">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-[#0f2340] border-b border-slate-300 pb-0.5 mb-1.5">
                <Editable value={getSectionTitle(r, "projects", "Projects")} onChange={update && (v => updateSectionTitle(r, on, "projects", v))} />
              </h3>
              {projectItems(r, update)}
            </section>
          );
        }
        return null;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          return (
            <section key={key} data-rs-sec="custom" className="mt-3">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                <Editable value={custom.sec.title || "Custom Section"} onChange={update && (v => upd({ title: v }))} />
              </h3>
              {renderCustomSectionGeneric(custom.sec, upd, update)}
            </section>
          );
        }
        return null;
      }
    }
  };

  const renderSideSection = (key: string) => {
    switch (key) {
      case "skills":
        if (r.skills?.length > 0) {
          return (
            <section key="skills" className="mb-3 bg-emerald-50 rounded-lg p-3 border border-emerald-100">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-emerald-800 mb-1.5">
                <Editable value={getSectionTitle(r, "skills", "Skills")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} />
              </h3>
              {renderSkillsSection({ skills: r.skills, settings: r.settings, update, on, dotColor: "text-emerald-700" })}
            </section>
          );
        }
        return null;
      case "certifications":
        if (r.certifications?.length > 0) {
          return (
            <section key="certifications">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-[#0f2340] mb-1">
                <Editable value={getSectionTitle(r, "certifications", "Training / Courses")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} />
              </h3>
              <Editable as="div" multiline value={r.certifications.join("\n")} onChange={update && (v => on({ certifications: v.split("\n").map(x => x.trim()).filter(Boolean) }))} className="text-[10px] whitespace-pre-wrap" />
            </section>
          );
        }
        return null;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          return (
            <section key={key} data-rs-sec="custom" className="mt-3">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                <Editable value={custom.sec.title || "Custom Section"} onChange={update && (v => upd({ title: v }))} />
              </h3>
              {renderCustomSectionGeneric(custom.sec, upd, update)}
            </section>
          );
        }
        return null;
      }
    }
  };

  return (
    <div className="bg-white text-neutral-900 shadow-elegant rounded-none overflow-hidden font-sans text-[11px] leading-snug" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      <div
        className="text-white px-6 py-6 flex items-center gap-5 relative group/header cursor-pointer transition-colors"
        style={{ backgroundColor: r.settings?.headerBg || r.settings?.primaryColor || "#0f2340" }}
        data-color-target="header"
        data-color-label="Navy Header Banner"
        data-current-color={r.settings?.headerBg || r.settings?.primaryColor || "#0f2340"}
        title={update ? "Click to change color" : undefined}
      >
        {update && (
          <div className="preview-only-badge absolute top-2 right-2 opacity-0 group-hover/header:opacity-100 transition-opacity bg-black/60 hover:bg-black/80 text-white text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 pointer-events-none shadow backdrop-blur-sm z-10">
            <span>🎨 Color</span>
          </div>
        )}
        <div className="flex-1 min-w-0">
          <Editable as="div" value={r.name || "Your Name"} onChange={update && (v => on({ name: v }))} className="font-bold text-2xl tracking-tight uppercase" />
          <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-sky-200 text-[11px] mt-1" />
          <div className="flex flex-wrap gap-x-4 mt-3 text-[10px] text-slate-100">
            <Editable value={r.phone} onChange={update && (v => on({ phone: v }))} />
            <Editable value={r.email} onChange={update && (v => on({ email: v }))} />
            <Editable value={r.location} onChange={update && (v => on({ location: v }))} />
            {r.links?.filter(l => l && (l.url || l.label)).map((l, i) => (
              <Editable key={i} value={l.url || l.label} onChange={update && (v => on({ links: r.links.map((x, j) => j === i ? { ...x, url: v } : x) }))} />
            ))}
          </div>
        </div>
        <div className="h-20 w-20 rounded-full bg-white/10 ring-4 ring-white/30 flex items-center justify-center text-xl font-bold shrink-0">{initials(r.name)}</div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_240px] gap-5 p-6">
        <div>
          {sectionOrder.filter(k => leftKeys.includes(k)).map(k => renderMainSection(k))}
          {(r.customSections || []).map((cs, ci) => {
            const customKey = `custom:${cs.id || ci}`;
            if (sectionOrder.includes(customKey) || sectionOrder.includes(cs.id)) return null;
            const hasItems = (cs.bullets?.some((b) => b && b.trim()) || (cs.content && cs.content.trim()));
            if (!hasItems) return null;
            const upd = makeCustomSectionUpdater(update, r, ci);
            return (
              <section key={cs.id || ci} data-rs-sec="custom" className="mt-3">
                <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                  <Editable value={cs.title || "Custom Section"} onChange={update && (v => upd({ title: v }))} />
                </h3>
                {renderCustomSectionGeneric(cs, upd, update)}
              </section>
            );
          })}
        </div>
        <div>
          {sectionOrder.filter(k => rightKeys.includes(k)).map(k => renderSideSection(k))}
        </div>
      </div>
    </div>
  );
}

/* ---------- Teal Left (Emma Smith): solid teal left rail ---------- */
function TealLeftPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const sectionOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);
  const leftKeys = ["skills", "certifications", "languages", "custom"];
  const rightKeys = ["summary", "experience", "leadership", "education", "projects"];

  const renderSideSection = (key: string) => {
    switch (key) {
      case "skills":
        if (r.skills?.length > 0) {
          return (
            <div key="skills" className="mt-5">
              <div className="uppercase tracking-widest text-[9px] font-bold border-b border-teal-400 pb-1 mb-2">
                <Editable value={getSectionTitle(r, "skills", "Key Skills & Achievements")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} />
              </div>
              {renderSkillsSection({ skills: r.skills, settings: r.settings, update, on, dotColor: "text-teal-300" })}
            </div>
          );
        }
        return null;
      case "certifications":
        if (r.certifications?.length > 0) {
          return (
            <div key="certifications" className="mt-4">
              <div className="uppercase tracking-widest text-[9px] font-bold border-b border-teal-400 pb-1 mb-2">
                <Editable value={getSectionTitle(r, "certifications", "Certifications")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} />
              </div>
              <Editable as="div" multiline value={r.certifications.join("\n")} onChange={update && (v => on({ certifications: v.split("\n").map(x => x.trim()).filter(Boolean) }))} className="text-[10px] whitespace-pre-wrap" />
            </div>
          );
        }
        return null;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          return (
            <section key={key} data-rs-sec="custom" className="mt-3">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                <Editable value={custom.sec.title || "Custom Section"} onChange={update && (v => upd({ title: v }))} />
              </h3>
              {renderCustomSectionGeneric(custom.sec, upd, update)}
            </section>
          );
        }
        return null;
      }
    }
  };

  const renderMainSection = (key: string) => {
    switch (key) {
      case "summary":
        if (r.summary && r.summary.trim()) {
          return (
            <section key="summary" className="mb-3">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 border-b-2 border-teal-800 pb-1 mb-2">
                <Editable value={getSectionTitle(r, "summary", "Summary")} onChange={update && (v => updateSectionTitle(r, on, "summary", v))} />
              </h3>
              <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="whitespace-pre-wrap text-[10.5px]" />
            </section>
          );
        }
        return null;
      case "experience":
        if (r.experience?.length > 0) {
          return (
            <section key="experience" className="mb-3">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 border-b-2 border-teal-800 pb-1 mb-2">
                <Editable value={getSectionTitle(r, "experience", "Experience")} onChange={update && (v => updateSectionTitle(r, on, "experience", v))} />
              </h3>
              {r.experience.map((e, i) => {
                const upd = makeExpUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2">
                    <div className="flex justify-between"><span className="font-semibold text-[11px]"><Editable value={e.role} onChange={update && (v => upd({ role: v }))} /></span><span className="text-[10px] text-neutral-600">{dateRange(e, update && upd, " – ")}</span></div>
                    <div className="text-[10px] text-teal-700"><Editable value={e.company} onChange={update && (v => upd({ company: v }))} />{e.location && <> · <Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></>}</div>
                    <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px] space-y-0.5" />
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "leadership":
        if (r.leadership && r.leadership.length > 0) {
          return (
            <section key="leadership" className="mb-3">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 border-b-2 border-teal-800 pb-1 mb-2">
                <Editable value={getSectionTitle(r, "leadership", "Leadership")} onChange={update && (v => updateSectionTitle(r, on, "leadership", v))} />
              </h3>
              {r.leadership.map((l, i) => {
                const upd = makeLeadershipUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2">
                    <div className="flex justify-between"><span className="font-semibold text-[11px]"><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /></span><span className="text-[10px] text-neutral-600">{dateRange(l, update && upd, " – ")}</span></div>
                    <div className="text-[10px] text-teal-700"><Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} />{l.location && <> · <Editable value={l.location} onChange={update && (v => upd({ location: v }))} /></>}</div>
                    <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px] space-y-0.5" />
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "education":
        if (r.education?.length > 0) {
          return (
            <section key="education">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 border-b-2 border-teal-800 pb-1 mb-2">
                <Editable value={getSectionTitle(r, "education", "Education")} onChange={update && (v => updateSectionTitle(r, on, "education", v))} />
              </h3>
              {r.education.map((e, i) => {
                const upd = makeEduUpdater(update, r, i);
                const anyE = e as unknown as Record<string, unknown>;
                const baseScore =
                  (e.details || "").trim() ||
                  (typeof anyE.gpa === "string" ? anyE.gpa.trim() : "") ||
                  (anyE.cgpa ? `${String(anyE.cgpa)} CGPA` : "") ||
                  (typeof anyE.percentage === "string" ? anyE.percentage.trim() : "");
                const statusSuffix =
                  anyE.status === "pursuing" && !/\b(pursuing|expected|ongoing)\b/i.test(baseScore)
                    ? "Pursuing"
                    : "";
                const scoreLine = [baseScore, statusSuffix].filter(Boolean).join(" · ");
                return (
                  <div key={i} className="mb-1.5">
                    <div className="font-semibold text-[10.5px]"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} /></div>
                    <div className="text-[10px] text-neutral-600"><Editable value={e.school} onChange={update && (v => upd({ school: v }))} /> · {dateRange(e, update && upd, "–")}</div>
                    {scoreLine && (
                      <div className="text-[9.5px] font-medium text-teal-800">
                        <Editable value={scoreLine} onChange={update && (v => upd({ details: v }))} />
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "projects":
        if (r.projects?.length > 0) {
          return (
            <section key="projects" className="mt-3">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 border-b-2 border-teal-800 pb-1 mb-2">
                <Editable value={getSectionTitle(r, "projects", "Projects")} onChange={update && (v => updateSectionTitle(r, on, "projects", v))} />
              </h3>
              {projectItems(r, update)}
            </section>
          );
        }
        return null;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          return (
            <section key={key} data-rs-sec="custom" className="mt-3">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                <Editable value={custom.sec.title || "Custom Section"} onChange={update && (v => upd({ title: v }))} />
              </h3>
              {renderCustomSectionGeneric(custom.sec, upd, update)}
            </section>
          );
        }
        return null;
      }
    }
  };

  return (
    <div className="bg-white text-neutral-900 shadow-elegant rounded-none overflow-hidden font-sans text-[11px] leading-snug flex flex-col flex-1 w-full" style={{ minHeight: "var(--page-h, 1123px)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      <div className="grid grid-cols-[240px_minmax(0,1fr)] flex-1 min-h-[inherit] w-full items-stretch" style={{ minHeight: "var(--page-h, 1123px)" }}>
        <div
          className="text-teal-50 p-5 relative group/sidebar cursor-pointer transition-colors flex flex-col h-full"
          style={{ backgroundColor: r.settings?.sidebarBg || r.settings?.primaryColor || "#0f766e", minHeight: "100%" }}
          data-color-target="sidebar"
          data-color-label="Teal Left Sidebar"
          data-current-color={r.settings?.sidebarBg || r.settings?.primaryColor || "#0f766e"}
          title={update ? "Click to change color" : undefined}
        >
          {update && (
            <div className="preview-only-badge absolute top-2 right-2 opacity-0 group-hover/sidebar:opacity-100 transition-opacity bg-black/60 hover:bg-black/80 text-white text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 pointer-events-none shadow backdrop-blur-sm z-10">
              <span>🎨 Color</span>
            </div>
          )}
          <Editable as="div" value={r.name || "Your Name"} onChange={update && (v => on({ name: v }))} className="font-bold text-lg leading-tight uppercase" />
          <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-teal-100 text-[10px] mt-1" />
          <div className="mt-3 text-[10px] space-y-1 break-words">
            <Editable as="div" value={r.phone} onChange={update && (v => on({ phone: v }))} />
            <Editable as="div" value={r.email} onChange={update && (v => on({ email: v }))} />
            <Editable as="div" value={r.location} onChange={update && (v => on({ location: v }))} />
            {r.links?.filter(l => l && (l.label || l.url)).map((l, i) => (<Editable key={i} as="div" value={l.label && l.url ? l.label + ": " + l.url : (l.url || l.label)} onChange={update && (v => on({ links: r.links.map((x, j) => j === i ? parseLabelledLink(v, x) : x) }))} />))}
          </div>
          {sectionOrder.filter(k => leftKeys.includes(k)).map(k => renderSideSection(k))}
        </div>
        <div className="p-5 flex flex-col flex-1 min-h-full">
          {sectionOrder.filter(k => rightKeys.includes(k) || k.startsWith("custom_")).map(k => renderMainSection(k))}
        </div>
      </div>
    </div>
  );
}

/* ---------- Photo Grid (Jackson Miller): centered photo header + 3-col achievement boxes ---------- */
function PhotoGridPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const sectionOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);

  const renderSection = (key: string) => {
    switch (key) {
      case "summary":
        if (r.summary && r.summary.trim()) {
          return (
            <section key="summary" className="mt-3">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-neutral-800 mb-1">
                <Editable value={getSectionTitle(r, "summary", "Summary")} onChange={update && (v => updateSectionTitle(r, on, "summary", v))} />
              </h3>
              <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="whitespace-pre-wrap text-[10.5px]" />
            </section>
          );
        }
        return null;
      case "skills":
        if (r.skills?.length > 0) {
          return (
            <section key="skills" className="mt-3">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-neutral-800 mb-2 text-center">
                <Editable value={getSectionTitle(r, "skills", "Skills")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} />
              </h3>
              {renderSkillsSection({ skills: r.skills, settings: r.settings, update, on, dotColor: "text-neutral-800" })}
            </section>
          );
        }
        return null;
      case "experience":
        if (r.experience?.length > 0) {
          return (
            <section key="experience" className="mt-3">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-neutral-800 mb-1">
                <Editable value={getSectionTitle(r, "experience", "Experience")} onChange={update && (v => updateSectionTitle(r, on, "experience", v))} />
              </h3>
              {r.experience.map((e, i) => {
                const upd = makeExpUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2">
                    <div className="flex justify-between"><span className="font-semibold text-[11px]"><Editable value={e.role} onChange={update && (v => upd({ role: v }))} /></span><span className="text-[10px] text-neutral-600">{dateRange(e, update && upd, " – ")}</span></div>
                    <div className="text-[10px] text-sky-700"><Editable value={e.company} onChange={update && (v => upd({ company: v }))} />{e.location ? <>{" · "}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null}</div>
                    <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px] space-y-0.5" />
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "leadership":
        if (r.leadership && r.leadership.length > 0) {
          return (
            <section key="leadership" className="mt-3">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-neutral-800 mb-1">
                <Editable value={getSectionTitle(r, "leadership", "Leadership")} onChange={update && (v => updateSectionTitle(r, on, "leadership", v))} />
              </h3>
              {r.leadership.map((l, i) => {
                const upd = makeLeadershipUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2">
                    <div className="flex justify-between"><span className="font-semibold text-[11px]"><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /></span><span className="text-[10px] text-neutral-600">{dateRange(l, update && upd, " – ")}</span></div>
                    <div className="text-[10px] text-sky-700"><Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} />{l.location ? <>{" · "}<Editable value={l.location} onChange={update && (v => upd({ location: v }))} /></> : null}</div>
                    <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px] space-y-0.5" />
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "education":
        if (r.education?.length > 0) {
          return (
            <section key="education" className="mt-2">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-neutral-800 mb-1">
                <Editable value={getSectionTitle(r, "education", "Education")} onChange={update && (v => updateSectionTitle(r, on, "education", v))} />
              </h3>
              {r.education.map((e, i) => {
                const upd = makeEduUpdater(update, r, i);
                return (
                  <div key={i} className="mb-1">
                    <div className="flex justify-between gap-2">
                      <span><span className="font-semibold"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} /></span> · <Editable value={e.school} onChange={update && (v => upd({ school: v }))} /></span>
                      <span className="text-[10px] text-neutral-600">{dateRange(e, update && upd, "–")}</span>
                    </div>
                    {educationDetails(e, update && upd)}
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "projects":
        if (r.projects?.length > 0) {
          return (
            <section key="projects" className="mt-3">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-neutral-800 mb-1">
                <Editable value={getSectionTitle(r, "projects", "Projects")} onChange={update && (v => updateSectionTitle(r, on, "projects", v))} />
              </h3>
              {projectItems(r, update)}
            </section>
          );
        }
        return null;
      case "certifications":
        if (r.certifications?.length > 0) {
          return (
            <section key="certifications" className="mt-3">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-neutral-800 mb-1">
                <Editable value={getSectionTitle(r, "certifications", "Certifications")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} />
              </h3>
              {certificationItems(r, update)}
            </section>
          );
        }
        return null;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          return (
            <section key={key} data-rs-sec="custom" className="mt-3">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                <Editable value={custom.sec.title || "Custom Section"} onChange={update && (v => upd({ title: v }))} />
              </h3>
              {renderCustomSectionGeneric(custom.sec, upd, update)}
            </section>
          );
        }
        return null;
      }
    }
  };

  return (
    <div className="bg-white text-neutral-900 shadow-elegant rounded-lg p-8 font-sans text-[11px] leading-snug" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      <div className="flex flex-col items-center text-center pb-4 border-b border-neutral-300">
        <div className="h-16 w-16 rounded-full bg-neutral-200 ring-2 ring-neutral-300 flex items-center justify-center text-lg font-bold text-neutral-700 mb-2">{initials(r.name)}</div>
        <Editable as="div" value={r.name || "Your Name"} onChange={update && (v => on({ name: v }))} className="font-bold text-[22px] tracking-tight" />
        <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-sky-700 text-[11px] mt-0.5" />
        <div className="text-[10px] text-neutral-600 mt-1 flex flex-wrap gap-x-3 justify-center">
          <Editable value={r.phone} onChange={update && (v => on({ phone: v }))} />
          <Editable value={r.email} onChange={update && (v => on({ email: v }))} />
          <Editable value={r.location} onChange={update && (v => on({ location: v }))} />
          {headerLinks(r, update)}
        </div>
      </div>
      {sectionOrder.map(k => renderSection(k))}
    </div>
  );
}

/* ---------- Logo Boxed (Olivia Davis): centered header, initials-tile per company ---------- */
function LogoBoxedPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const sectionOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);

  const logoTile = (name: string) => {
    const c = (name || "?").trim().charAt(0).toUpperCase();
    const palette = ["bg-sky-100 text-sky-700", "bg-emerald-100 text-emerald-700", "bg-amber-100 text-amber-700", "bg-rose-100 text-rose-700", "bg-indigo-100 text-indigo-700"];
    const cls = palette[(c.charCodeAt(0) || 0) % palette.length];
    return <div className={`h-7 w-7 rounded ${cls} flex items-center justify-center text-[12px] font-bold shrink-0`}>{c}</div>;
  };

  const renderSection = (key: string) => {
    switch (key) {
      case "summary":
        if (r.summary && r.summary.trim()) {
          return (
            <div key="summary">
              <div className="text-center text-[12px] font-semibold tracking-wide text-neutral-800 border-b border-neutral-300 pb-1 mb-2 mt-3">
                <Editable value={getSectionTitle(r, "summary", "Summary")} onChange={update && (v => updateSectionTitle(r, on, "summary", v))} />
              </div>
              <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="whitespace-pre-wrap text-[10.5px]" />
            </div>
          );
        }
        return null;
      case "experience":
        if (r.experience?.length > 0) {
          return (
            <div key="experience">
              <div className="text-center text-[12px] font-semibold tracking-wide text-neutral-800 border-b border-neutral-300 pb-1 mb-2 mt-3">
                <Editable value={getSectionTitle(r, "experience", "Experience")} onChange={update && (v => updateSectionTitle(r, on, "experience", v))} />
              </div>
              {r.experience.map((e, i) => {
                const upd = makeExpUpdater(update, r, i);
                return (
                  <div key={i} className="mb-3 flex gap-3">
                    {logoTile(e.company)}
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between gap-2"><span className="font-semibold text-sky-800"><Editable value={e.company} onChange={update && (v => upd({ company: v }))} /></span><span className="text-[10px] text-neutral-600 whitespace-nowrap"><Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></span></div>
                      <div className="flex justify-between text-[10px]"><span className="italic"><Editable value={e.role} onChange={update && (v => upd({ role: v }))} /></span><span>{dateRange(e, update && upd, " – ")}</span></div>
                      <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px] space-y-0.5" />
                    </div>
                  </div>
                );
              })}
            </div>
          );
        }
        return null;
      case "leadership":
        if (r.leadership && r.leadership.length > 0) {
          return (
            <div key="leadership">
              <div className="text-center text-[12px] font-semibold tracking-wide text-neutral-800 border-b border-neutral-300 pb-1 mb-2 mt-3">
                <Editable value={getSectionTitle(r, "leadership", "Leadership")} onChange={update && (v => updateSectionTitle(r, on, "leadership", v))} />
              </div>
              {r.leadership.map((l, i) => {
                const upd = makeLeadershipUpdater(update, r, i);
                return (
                  <div key={i} className="mb-3 flex gap-3">
                    {logoTile(l.organization)}
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between gap-2"><span className="font-semibold text-sky-800"><Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} /></span><span className="text-[10px] text-neutral-600 whitespace-nowrap"><Editable value={l.location || ""} onChange={update && (v => upd({ location: v }))} /></span></div>
                      <div className="flex justify-between text-[10px]"><span className="italic"><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /></span><span>{dateRange(l, update && upd, " – ")}</span></div>
                      <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px] space-y-0.5" />
                    </div>
                  </div>
                );
              })}
            </div>
          );
        }
        return null;
      case "education":
        if (r.education?.length > 0) {
          return (
            <div key="education">
              <div className="text-center text-[12px] font-semibold tracking-wide text-neutral-800 border-b border-neutral-300 pb-1 mb-2 mt-3">
                <Editable value={getSectionTitle(r, "education", "Education")} onChange={update && (v => updateSectionTitle(r, on, "education", v))} />
              </div>
              {r.education.map((e, i) => {
                const upd = makeEduUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2 flex gap-3">
                    {logoTile(e.school)}
                    <div className="flex-1">
                      <div className="flex justify-between"><span className="font-semibold text-sky-800"><Editable value={e.school} onChange={update && (v => upd({ school: v }))} /></span><span className="text-[10px] text-neutral-600">{dateRange(e, update && upd, "–")}</span></div>
                      <div className="italic text-[10.5px]"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} /></div>
                      {educationDetails(e, update && upd)}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        }
        return null;
      case "skills":
        if (r.skills?.length > 0) {
          return (
            <div key="skills">
              <div className="text-center text-[12px] font-semibold tracking-wide text-neutral-800 border-b border-neutral-300 pb-1 mb-2 mt-3">
                <Editable value={getSectionTitle(r, "skills", "Skills")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} />
              </div>
              {renderSkillsSection({ skills: r.skills, settings: r.settings, update, on, dotColor: "text-sky-800" })}
            </div>
          );
        }
        return null;
      case "certifications":
        if (r.certifications?.length > 0) {
          return (
            <div key="certifications">
              <div className="text-center text-[12px] font-semibold tracking-wide text-neutral-800 border-b border-neutral-300 pb-1 mb-2 mt-3">
                <Editable value={getSectionTitle(r, "certifications", "Certifications")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} />
              </div>
              <Editable as="div" multiline value={r.certifications.join("\n")} onChange={update && (v => on({ certifications: v.split("\n").map(x => x.trim()).filter(Boolean) }))} className="text-[10.5px] whitespace-pre-wrap" />
            </div>
          );
        }
        return null;
      case "projects":
        if (r.projects?.length > 0) {
          return (
            <div key="projects">
              <div className="text-center text-[12px] font-semibold tracking-wide text-neutral-800 border-b border-neutral-300 pb-1 mb-2 mt-3">
                <Editable value={getSectionTitle(r, "projects", "Projects")} onChange={update && (v => updateSectionTitle(r, on, "projects", v))} />
              </div>
              {projectItems(r, update)}
            </div>
          );
        }
        return null;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          return (
            <section key={key} data-rs-sec="custom" className="mt-3">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                <Editable value={custom.sec.title || "Custom Section"} onChange={update && (v => upd({ title: v }))} />
              </h3>
              {renderCustomSectionGeneric(custom.sec, upd, update)}
            </section>
          );
        }
        return null;
      }
    }
  };

  return (
    <div className="bg-white text-neutral-900 shadow-elegant rounded-lg p-8 font-sans text-[11px] leading-snug" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      <div className="text-center pb-2">
        <Editable as="div" value={r.name || "Your Name"} onChange={update && (v => on({ name: v }))} className="font-bold text-[22px] text-sky-800 tracking-tight" />
        <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-neutral-700 text-[11px] mt-0.5" />
        <div className="text-[10px] text-neutral-600 mt-1 flex flex-wrap gap-x-3 justify-center">
          <Editable value={r.phone} onChange={update && (v => on({ phone: v }))} />
          <Editable value={r.email} onChange={update && (v => on({ email: v }))} />
          <Editable value={r.location} onChange={update && (v => on({ location: v }))} />
          {headerLinks(r, update)}
        </div>
      </div>
      {sectionOrder.map(k => renderSection(k))}
    </div>
  );
}

/* ---------- Nordic Minimal: Scandinavian aesthetic with slate-gray accents, tag pills, sleek border ---------- */
function NordicPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const sectionOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);

  const renderSection = (key: string) => {
    switch (key) {
      case "summary":
        if (r.summary && r.summary.trim()) {
          return (
            <section key="summary" className="mb-4">
              <h3 className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-slate-700 border-l-2 border-slate-700 pl-2.5 mb-2">
                <Editable value={getSectionTitle(r, "summary", "Summary")} onChange={update && (v => updateSectionTitle(r, on, "summary", v))} />
              </h3>
              <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="text-[10.5px] text-slate-700 leading-relaxed whitespace-pre-wrap pl-2.5" />
            </section>
          );
        }
        return null;
      case "experience":
        if (r.experience?.length > 0) {
          return (
            <section key="experience" className="mb-4">
              <h3 className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-slate-700 border-l-2 border-slate-700 pl-2.5 mb-2">
                <Editable value={getSectionTitle(r, "experience", "Experience")} onChange={update && (v => updateSectionTitle(r, on, "experience", v))} />
              </h3>
              <div className="space-y-3 pl-2.5">
                {r.experience.map((e, i) => {
                  const upd = makeExpUpdater(update, r, i);
                  return (
                    <div key={i} className="mb-2">
                      <div className="flex justify-between font-bold text-[11px] text-slate-900 gap-2">
                        <span><Editable value={e.role} onChange={update && (v => upd({ role: v }))} /> <span className="font-normal text-slate-500">· <Editable value={e.company} onChange={update && (v => upd({ company: v }))} /></span></span>
                        <span className="text-[9.5px] font-medium text-slate-500 whitespace-nowrap">{dateRange(e, update && upd, " – ")}</span>
                      </div>
                      {e.location && <div className="text-[9px] text-slate-400"><Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></div>}
                      <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-1 text-[10px] space-y-0.5 text-slate-700" />
                    </div>
                  );
                })}
              </div>
            </section>
          );
        }
        return null;
      case "leadership":
        if (r.leadership && r.leadership.length > 0) {
          return (
            <section key="leadership" className="mb-4">
              <h3 className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-slate-700 border-l-2 border-slate-700 pl-2.5 mb-2">
                <Editable value={getSectionTitle(r, "leadership", "Leadership")} onChange={update && (v => updateSectionTitle(r, on, "leadership", v))} />
              </h3>
              <div className="space-y-3 pl-2.5">
                {r.leadership.map((l, i) => {
                  const upd = makeLeadershipUpdater(update, r, i);
                  return (
                    <div key={i} className="mb-2">
                      <div className="flex justify-between font-bold text-[11px] text-slate-900 gap-2">
                        <span><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /> <span className="font-normal text-slate-500">· <Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} /></span></span>
                        <span className="text-[9.5px] font-medium text-slate-500 whitespace-nowrap">{dateRange(l, update && upd, " – ")}</span>
                      </div>
                      {l.location && <div className="text-[9px] text-slate-400"><Editable value={l.location} onChange={update && (v => upd({ location: v }))} /></div>}
                      <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-1 text-[10px] space-y-0.5 text-slate-700" />
                    </div>
                  );
                })}
              </div>
            </section>
          );
        }
        return null;
      case "education":
        if (r.education?.length > 0) {
          return (
            <section key="education" className="mb-4">
              <h3 className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-slate-700 border-l-2 border-slate-700 pl-2.5 mb-2">
                <Editable value={getSectionTitle(r, "education", "Education")} onChange={update && (v => updateSectionTitle(r, on, "education", v))} />
              </h3>
              <div className="space-y-2 pl-2.5">
                {r.education.map((e, i) => {
                  const upd = makeEduUpdater(update, r, i);
                  return (
                    <div key={i} className="flex justify-between text-[10.5px]">
                      <div>
                        <span className="font-bold text-slate-900"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} /></span>
                        <span className="text-slate-600">, <Editable value={e.school} onChange={update && (v => upd({ school: v }))} /></span>
                        {e.details && <div className="text-[9.5px] text-slate-500"><Editable value={e.details} onChange={update && (v => upd({ details: v }))} /></div>}
                      </div>
                      <span className="text-[9.5px] text-slate-500 whitespace-nowrap">{dateRange(e, update && upd, " – ")}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        }
        return null;
      case "projects":
        if (r.projects?.length > 0) {
          return (
            <section key="projects" className="mb-4">
              <h3 className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-slate-700 border-l-2 border-slate-700 pl-2.5 mb-2">
                <Editable value={getSectionTitle(r, "projects", "Projects")} onChange={update && (v => updateSectionTitle(r, on, "projects", v))} />
              </h3>
              <div className="space-y-2 pl-2.5">
                {r.projects.map((p, i) => {
                  const upd = makeProjUpdater(update, r, i);
                  return (
                    <div key={i} className="mb-1">
                      <div className="font-bold text-[11px] text-slate-900"><Editable value={p.name} onChange={update && (v => upd({ name: v }))} /> <span className="font-normal text-[9.5px] text-slate-500">· <Editable value={p.tech} onChange={update && (v => upd({ tech: v }))} /></span></div>
                      <BulletsEditor bullets={p.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px] space-y-0.5 text-slate-700" />
                    </div>
                  );
                })}
              </div>
            </section>
          );
        }
        return null;
      case "skills":
        if (r.skills?.length > 0) {
          return (
            <section key="skills" className="mb-4">
              <h3 className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-slate-700 border-l-2 border-slate-700 pl-2.5 mb-2">
                <Editable value={getSectionTitle(r, "skills", "Skills & Competencies")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} />
              </h3>
              <div className="pl-2.5">
                {renderSkillsSection({ skills: r.skills, settings: r.settings, update, on, dotColor: "text-slate-600" })}
              </div>
            </section>
          );
        }
        return null;
      case "certifications":
        if (r.certifications?.length > 0) {
          return (
            <section key="certifications">
              <h3 className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-slate-700 border-l-2 border-slate-700 pl-2.5 mb-2">
                <Editable value={getSectionTitle(r, "certifications", "Certifications")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} />
              </h3>
              <div className="pl-2.5 text-[10px] text-slate-700">
                <Editable value={r.certifications.join("  •  ")} onChange={update && (v => on({ certifications: v.split("•").map(x => x.trim()).filter(Boolean) }))} />
              </div>
            </section>
          );
        }
        return null;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          return (
            <section key={key} data-rs-sec="custom" className="mt-3">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                <Editable value={custom.sec.title || "Custom Section"} onChange={update && (v => upd({ title: v }))} />
              </h3>
              {renderCustomSectionGeneric(custom.sec, upd, update)}
            </section>
          );
        }
        return null;
      }
    }
  };

  return (
    <div
      className="bg-white text-slate-900 shadow-elegant rounded-lg p-8 font-sans text-[11px] leading-snug border-t-4 border-slate-700"
      style={{
        minHeight: "var(--page-h, auto)",
        fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined,
        fontFamily: r.settings?.fontFamily || undefined,
      }}
    >
      <div className="flex justify-between items-baseline pb-4 mb-4 border-b border-slate-200">
        <div>
          <Editable as="div" value={r.name || "Your Name"} onChange={update && (v => on({ name: v }))} className="font-extrabold text-[24px] tracking-tight text-slate-900" />
          <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-slate-600 text-[11px] font-medium tracking-wide mt-0.5" />
        </div>
        <div className="text-right text-[9.5px] text-slate-500 space-y-0.5">
          <Editable as="div" value={r.email} onChange={update && (v => on({ email: v }))} />
          <Editable as="div" value={r.phone} onChange={update && (v => on({ phone: v }))} />
          <Editable as="div" value={r.location} onChange={update && (v => on({ location: v }))} />
          {r.links?.filter(l => l && (l.url || l.label)).map((l, i) => (
            <Editable key={i} as="div" value={l.url || l.label} onChange={update && (v => on({ links: r.links.map((x, j) => j === i ? { ...x, url: v } : x) }))} />
          ))}
        </div>
      </div>
      {sectionOrder.map(k => renderSection(k))}
    </div>
  );
}

/* ---------- Ivy League Academic: Formal serif, centered header, horizontal rules ---------- */
function IvyLeaguePreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const sectionOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);

  const renderSection = (key: string) => {
    let content = null;
    let defaultTitle = "";
    switch (key) {
      case "summary":
        if (r.summary && r.summary.trim()) {
          defaultTitle = "Professional Summary";
          content = <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="text-[10.5px] leading-relaxed text-justify whitespace-pre-wrap" />;
        }
        break;
      case "education":
        if (r.education?.length > 0) {
          defaultTitle = "Education";
          content = (
            <div>
              {r.education.map((e, i) => {
                const upd = makeEduUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2">
                    <div className="flex justify-between font-bold text-[11.5px]">
                      <span><Editable value={e.school} onChange={update && (v => upd({ school: v }))} />{e.location ? <>{", "}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null}</span>
                      <span className="font-normal text-[10px] italic">{dateRange(e, update && upd, " – ")}</span>
                    </div>
                    <div className="italic text-[10.5px]"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} /></div>
                    {e.details && <div className="text-[10px] text-neutral-700 mt-0.5"><Editable value={e.details} onChange={update && (v => upd({ details: v }))} /></div>}
                  </div>
                );
              })}
            </div>
          );
        }
        break;
      case "experience":
        if (r.experience?.length > 0) {
          defaultTitle = "Professional Experience";
          content = (
            <div>
              {r.experience.map((e, i) => {
                const upd = makeExpUpdater(update, r, i);
                return (
                  <div key={i} className="mb-3">
                    <div className="flex justify-between font-bold text-[11.5px]">
                      <span><Editable value={e.company} onChange={update && (v => upd({ company: v }))} />{e.location ? `, ` : ""}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></span>
                      <span className="font-normal text-[10px] italic">{dateRange(e, update && upd, " – ")}</span>
                    </div>
                    <div className="italic text-[10.5px] font-semibold text-neutral-800"><Editable value={e.role} onChange={update && (v => upd({ role: v }))} /></div>
                    <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-5 mt-1 text-[10.5px] space-y-0.5 leading-relaxed" />
                  </div>
                );
              })}
            </div>
          );
        }
        break;
      case "leadership":
        if (r.leadership && r.leadership.length > 0) {
          defaultTitle = "Leadership & Service";
          content = (
            <div>
              {r.leadership.map((l, i) => {
                const upd = makeLeadershipUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2">
                    <div className="flex justify-between font-bold text-[11.5px]">
                      <span><Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} />{l.location ? `, ` : ""}<Editable value={l.location || ""} onChange={update && (v => upd({ location: v }))} /></span>
                      <span className="font-normal text-[10px] italic">{dateRange(l, update && upd, " – ")}</span>
                    </div>
                    <div className="italic text-[10.5px]"><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /></div>
                    <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-5 mt-0.5 text-[10.5px] space-y-0.5 leading-relaxed" />
                  </div>
                );
              })}
            </div>
          );
        }
        break;
      case "projects":
        if (r.projects?.length > 0) {
          defaultTitle = "Selected Projects & Publications";
          content = (
            <div>
              {r.projects.map((p, i) => {
                const upd = makeProjUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2">
                    <div className="font-bold text-[11px]"><Editable value={p.name} onChange={update && (v => upd({ name: v }))} /> <span className="font-normal italic text-[10px]">· <Editable value={p.tech} onChange={update && (v => upd({ tech: v }))} /></span></div>
                    <BulletsEditor bullets={p.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-5 mt-0.5 text-[10.5px]" />
                  </div>
                );
              })}
            </div>
          );
        }
        break;
      case "skills":
        if (r.skills?.length > 0 || r.certifications?.length > 0) {
          defaultTitle = "Skills & Certifications";
          content = (
            <div className="space-y-1 text-[10.5px] leading-relaxed">
              {renderSkillsSection({ skills: r.skills, settings: r.settings, update, on, dotColor: "text-slate-900" })}
              {r.certifications?.length > 0 && (
                <div className="mt-1">
                  <span className="font-bold">Certifications: </span>
                  <Editable value={r.certifications.join(", ")} onChange={update && (v => on({ certifications: v.split(",").map(x => x.trim()).filter(Boolean) }))} />
                </div>
              )}
            </div>
          );
        }
        break;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          defaultTitle = custom.sec.title || "Custom Section";
          content = renderCustomSectionGeneric(custom.sec, makeCustomSectionUpdater(update, r, custom.idx), update);
        }
        break;
      }
    }
    if (!content) return null;

    return (
      <section key={key} className="mb-3">
        <div className="my-3 border-b-2 border-slate-900 pb-1.5 mb-2.5">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.15em] text-slate-900">
            <Editable
              value={getSectionTitle(r, key, defaultTitle)}
              onChange={update && (v => updateSectionTitle(r, on, key, v))}
            />
          </h3>
        </div>
        {content}
      </section>
    );
  };

  return (
    <div
      className="bg-white text-neutral-900 shadow-elegant rounded-lg p-10 font-serif text-[11px] leading-snug"
      style={{
        minHeight: "var(--page-h, auto)",
        fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined,
        fontFamily: r.settings?.fontFamily || "'Times New Roman', Times, serif",
      }}
    >
      <div className="text-center pb-3 mb-2 border-b border-neutral-300">
        <Editable as="div" value={r.name || "Your Name"} onChange={update && (v => on({ name: v }))} className="font-bold text-[28px] tracking-tight uppercase" />
        <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="italic text-[12px] text-neutral-700 mt-0.5" />
        <div className="text-[10px] text-neutral-600 mt-2 flex flex-wrap justify-center gap-x-3">
          <Editable value={r.location} onChange={update && (v => on({ location: v }))} />
          <span>•</span>
          <Editable value={r.email} onChange={update && (v => on({ email: v }))} />
          <span>•</span>
          <Editable value={r.phone} onChange={update && (v => on({ phone: v }))} />
          {r.links?.filter(l => l && (l.url || l.label)).map((l, i) => (
            <React.Fragment key={i}>
              <span>•</span>
              <Editable value={l.label && l.url ? l.label + ": " + l.url : (l.url || l.label)} onChange={update && (v => {
                const [lbl, ...rst] = v.split(":");
                on({ links: r.links.map((x, j) => j === i ? { label: (lbl || "").trim(), url: rst.join(":").trim() } : x) });
              })} />
            </React.Fragment>
          ))}
        </div>
      </div>
      {sectionOrder.map(k => renderSection(k))}
    </div>
  );
}

/* ---------- Modern Tech Lead: Charcoal slate header, cyan accents, monospace skills ---------- */
function TechDarkPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const sectionOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);
  const leftKeys = ["summary", "experience", "leadership", "projects"];
  const rightKeys = ["skills", "education", "certifications", "languages", "custom"];

  const renderMainSection = (key: string) => {
    switch (key) {
      case "summary":
        if (r.summary && r.summary.trim()) {
          return (
            <section key="summary" className="mb-4">
              <h3 className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1 mb-2 flex items-center gap-1.5">
                <span className="text-cyan-600">//</span>
                <Editable value={getSectionTitle(r, "summary", "Summary")} onChange={update && (v => updateSectionTitle(r, on, "summary", v))} />
              </h3>
              <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="text-[10.5px] text-slate-700 leading-relaxed whitespace-pre-wrap" />
            </section>
          );
        }
        return null;
      case "experience":
        if (r.experience?.length > 0) {
          return (
            <section key="experience" className="mb-4">
              <h3 className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1 mb-2 flex items-center gap-1.5">
                <span className="text-cyan-600">//</span>
                <Editable value={getSectionTitle(r, "experience", "Experience")} onChange={update && (v => updateSectionTitle(r, on, "experience", v))} />
              </h3>
              {r.experience.map((e, i) => {
                const upd = makeExpUpdater(update, r, i);
                return (
                  <div key={i} className="mb-3">
                    <div className="flex justify-between font-bold text-[11px] text-slate-900">
                      <span><Editable value={e.role} onChange={update && (v => upd({ role: v }))} /></span>
                      <span className="text-[9.5px] font-mono text-slate-500 whitespace-nowrap">{dateRange(e, update && upd, " – ")}</span>
                    </div>
                    <div className="text-[10px] text-cyan-700 font-medium"><Editable value={e.company} onChange={update && (v => upd({ company: v }))} />{e.location ? ` · ` : ""}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></div>
                    <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-1 text-[10px] space-y-0.5 text-slate-700" />
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "leadership":
        if (r.leadership && r.leadership.length > 0) {
          return (
            <section key="leadership" className="mb-4">
              <h3 className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1 mb-2 flex items-center gap-1.5">
                <span className="text-cyan-600">//</span>
                <Editable value={getSectionTitle(r, "leadership", "Leadership")} onChange={update && (v => updateSectionTitle(r, on, "leadership", v))} />
              </h3>
              {r.leadership.map((l, i) => {
                const upd = makeLeadershipUpdater(update, r, i);
                return (
                  <div key={i} className="mb-3">
                    <div className="flex justify-between font-bold text-[11px] text-slate-900">
                      <span><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /></span>
                      <span className="text-[9.5px] font-mono text-slate-500 whitespace-nowrap">{dateRange(l, update && upd, " – ")}</span>
                    </div>
                    <div className="text-[10px] text-cyan-700 font-medium"><Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} /></div>
                    <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-1 text-[10px] space-y-0.5 text-slate-700" />
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "projects":
        if (r.projects?.length > 0) {
          return (
            <section key="projects" className="mb-4">
              <h3 className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1 mb-2 flex items-center gap-1.5">
                <span className="text-cyan-600">//</span>
                <Editable value={getSectionTitle(r, "projects", "Featured Projects")} onChange={update && (v => updateSectionTitle(r, on, "projects", v))} />
              </h3>
              {r.projects.map((p, i) => {
                const upd = makeProjUpdater(update, r, i);
                return (
                  <div key={i} className="mb-2">
                    <div className="font-bold text-[11px] text-slate-900"><Editable value={p.name} onChange={update && (v => upd({ name: v }))} /> <span className="font-mono text-[9px] text-cyan-600 font-normal">[ <Editable value={p.tech} onChange={update && (v => upd({ tech: v }))} /> ]</span></div>
                    <BulletsEditor bullets={p.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 mt-0.5 text-[10px] text-slate-700" />
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          return (
            <section key={key} data-rs-sec="custom" className="mt-3">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                <Editable value={custom.sec.title || "Custom Section"} onChange={update && (v => upd({ title: v }))} />
              </h3>
              {renderCustomSectionGeneric(custom.sec, upd, update)}
            </section>
          );
        }
        return null;
      }
    }
  };

  const renderSideSection = (key: string) => {
    switch (key) {
      case "skills":
        if (r.skills?.length > 0) {
          return (
            <section key="skills" className="bg-slate-50 p-3.5 rounded-lg border border-slate-200">
              <h3 className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1 mb-2 flex items-center gap-1.5">
                <span className="text-cyan-600">#</span>
                <Editable value={getSectionTitle(r, "skills", "Tech Stack")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} />
              </h3>
              {renderSkillsSection({ skills: r.skills, settings: r.settings, update, on, dotColor: "text-cyan-600 font-mono" })}
            </section>
          );
        }
        return null;
      case "education":
        if (r.education?.length > 0) {
          return (
            <section key="education" className="bg-slate-50 p-3.5 rounded-lg border border-slate-200">
              <h3 className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1 mb-2 flex items-center gap-1.5">
                <span className="text-cyan-600">#</span>
                <Editable value={getSectionTitle(r, "education", "Education")} onChange={update && (v => updateSectionTitle(r, on, "education", v))} />
              </h3>
              {r.education.map((e, i) => {
                const upd = makeEduUpdater(update, r, i);
                return (
                  <div key={i} className="mb-1 text-[10px]">
                    <div className="font-bold text-slate-900"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} /></div>
                    <div className="text-slate-600"><Editable value={e.school} onChange={update && (v => upd({ school: v }))} /></div>
                    <div className="font-mono text-[9px] text-slate-400">{dateRange(e, update && upd, "–")}</div>
                      {educationDetails(e, update && upd)}
                  </div>
                );
              })}
            </section>
          );
        }
        return null;
      case "certifications":
        if (r.certifications?.length > 0) {
          return (
            <section key="certifications" className="bg-slate-50 p-3.5 rounded-lg border border-slate-200">
              <h3 className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1 mb-2 flex items-center gap-1.5">
                <span className="text-cyan-600">#</span>
                <Editable value={getSectionTitle(r, "certifications", "Certifications")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} />
              </h3>
              <Editable as="div" multiline value={r.certifications.join("\n")} onChange={update && (v => on({ certifications: v.split("\n").map(x => x.trim()).filter(Boolean) }))} className="text-[9.5px] font-mono text-slate-700 whitespace-pre-wrap leading-relaxed" />
            </section>
          );
        }
        return null;
      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          return (
            <section key={key} data-rs-sec="custom" className="mt-3">
              <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                <Editable value={custom.sec.title || "Custom Section"} onChange={update && (v => upd({ title: v }))} />
              </h3>
              {renderCustomSectionGeneric(custom.sec, upd, update)}
            </section>
          );
        }
        return null;
      }
    }
  };

  return (
    <div
      className="bg-white text-slate-900 shadow-elegant rounded-none overflow-hidden font-sans text-[11px] leading-snug w-full"
      style={{
        minHeight: "var(--page-h, auto)",
        fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined,
        fontFamily: r.settings?.fontFamily || undefined,
      }}
    >
      <div
        className="text-white p-6 border-b-2 border-cyan-500 relative group/header cursor-pointer transition-colors"
        style={{ backgroundColor: r.settings?.headerBg || r.settings?.primaryColor || "#020617" }}
        data-color-target="header"
        data-color-label="Dark Tech Header"
        data-current-color={r.settings?.headerBg || r.settings?.primaryColor || "#020617"}
        title={update ? "Click to change color" : undefined}
      >
        {update && (
          <div className="preview-only-badge absolute top-2 right-2 opacity-0 group-hover/header:opacity-100 transition-opacity bg-black/60 hover:bg-black/80 text-white text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 pointer-events-none shadow backdrop-blur-sm z-10">
            <span>🎨 Color</span>
          </div>
        )}
        <div className="flex justify-between items-start">
          <div>
            <div className="flex items-center gap-2">
              <Editable as="div" value={r.name || "Your Name"} onChange={update && (v => on({ name: v }))} className="font-black text-2xl tracking-tight text-white" />
              <span className="px-2 py-0.5 rounded-full text-[9px] font-mono bg-cyan-950 text-cyan-400 border border-cyan-500/40">TECH LEAD</span>
            </div>
            <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-cyan-400 font-mono text-[11px] mt-0.5" />
          </div>
          <div className="text-right text-[9.5px] font-mono text-slate-300 space-y-0.5">
            <Editable as="div" value={r.email} onChange={update && (v => on({ email: v }))} />
            <Editable as="div" value={r.phone} onChange={update && (v => on({ phone: v }))} />
            <Editable as="div" value={r.location} onChange={update && (v => on({ location: v }))} />
          </div>
        </div>
        {r.links?.filter(l => l && (l.url || l.label))?.length > 0 && (
          <div className="mt-3 pt-2 border-t border-slate-800 flex flex-wrap gap-x-4 text-[9.5px] font-mono text-slate-400">
            {r.links.filter(l => l && (l.url || l.label)).map((l, i) => (
              <Editable key={i} value={l.label && l.url ? `${l.label}: ${l.url}` : (l.url || l.label)} onChange={update && (v => {
                const [lbl, ...rst] = v.split(":");
                on({ links: r.links.map((x, j) => j === i ? { label: (lbl || "").trim(), url: rst.join(":").trim() } : x) });
              })} />
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_250px] gap-5 p-6">
        <div>
          {sectionOrder.filter(k => leftKeys.includes(k)).map(k => renderMainSection(k))}
          {(r.customSections || []).map((cs, ci) => {
            const customKey = `custom:${cs.id || ci}`;
            if (sectionOrder.includes(customKey) || sectionOrder.includes(cs.id)) return null;
            const hasItems = (cs.bullets?.some((b) => b && b.trim()) || (cs.content && cs.content.trim()));
            if (!hasItems) return null;
            const upd = makeCustomSectionUpdater(update, r, ci);
            return (
              <section key={cs.id || ci} data-rs-sec="custom" className="mt-3">
                <h3 className="uppercase text-[10px] font-bold tracking-widest text-teal-800 mb-1">
                  <Editable value={cs.title || "Custom Section"} onChange={update && (v => upd({ title: v }))} />
                </h3>
                {renderCustomSectionGeneric(cs, upd, update)}
              </section>
            );
          })}
        </div>
        <div className="space-y-4">
          {sectionOrder.filter(k => rightKeys.includes(k)).map(k => renderSideSection(k))}
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
 * 10 NEW HIGH-CONVERTING TEMPLATES (MATCHING EXACT UPLOADED DESIGNS)
 * ========================================================================= */

function getInitials(name: string): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function renderBulletSkills2Col(skills: ResumeData["skills"] = [], update?: UpdateFn, dotColor = "text-black", r?: ResumeData) {
  return renderSkillsSection({
    skills,
    settings: r?.settings,
    update,
    dotColor,
  });
}

/** The name in two colours. While it is being edited it is a single field. */
function TwoToneName({ value, onChange, className, firstColor, restColor }: {
  value: string; onChange?: (v: string) => void; className?: string; firstColor: string; restColor: string;
}) {
  const [editing, setEditing] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);
  const [first, ...rest] = (richToPlain(value || "") || "Your Name").split(" ");

  React.useLayoutEffect(() => {
    const el = editing ? hostRef.current?.querySelector<HTMLElement>("[contenteditable=true]") : null;
    if (!el) return;
    el.focus();
    window.getSelection()?.selectAllChildren(el);
    window.getSelection()?.collapseToEnd();
  }, [editing]);

  if (editing && onChange) {
    return (
      <div ref={hostRef} onBlur={() => setEditing(false)}>
        <Editable as="h1" value={value || ""} onChange={onChange} className={className} style={{ color: restColor }} />
      </div>
    );
  }
  return (
    <h1
      className={className}
      style={{ cursor: onChange ? "text" : undefined }}
      tabIndex={onChange ? 0 : undefined}
      onFocus={onChange && (() => setEditing(true))}
      onClick={onChange && ((e) => { e.stopPropagation(); setEditing(true); })}
    >
      <span style={{ color: firstColor }}>{first}</span>{" "}
      <span style={{ color: restColor }}>{rest.join(" ")}</span>
    </h1>
  );
}


/* 1. Classic Monogram Blue Frame */
function MonogramBlueFramePreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const initials = getInitials(r.name);

  return (
    <div className="bg-white text-black p-6 font-sans text-[10.5px] leading-snug w-full min-h-[var(--page-h,auto)]" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      <div className="border-[3px] border-[#2563eb] rounded-2xl p-7 space-y-4">
        {/* Header */}
        <div className="text-center space-y-1.5">
          {initials && (
            <div className="h-16 w-16 rounded-full border-2 border-slate-700 flex items-center justify-center font-bold text-xl text-slate-800 mx-auto">
              {initials}
            </div>
          )}
          <Editable as="h1" value={r.name || ""} onChange={update && (v => on({ name: v }))} className="text-2xl font-black tracking-wider uppercase text-slate-900 text-center" />
          {r.title && <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-[11px] text-slate-600 text-center" />}
          <div className="text-[9.5px] text-slate-600 text-center flex justify-center items-center gap-2 flex-wrap">
            {r.email && <Editable value={r.email} onChange={update && (v => on({ email: v }))} />}
            {r.email && r.phone && <span>|</span>}
            {r.phone && <Editable value={r.phone} onChange={update && (v => on({ phone: v }))} />}
            {(r.email || r.phone) && r.location && <span>|</span>}
            {r.location && <Editable value={r.location} onChange={update && (v => on({ location: v }))} />}
            {headerLinks(r, update, { separator: "|" })}
          </div>
        </div>

        {/* Summary */}
        {r.summary?.trim() && (
          <section data-rs-sec="summary" className="space-y-1.5">
            <div className="font-bold text-xs uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <span data-rs-head="1"><Editable value={getSectionTitle(r, "summary", "Summary")} onChange={update && (v => updateSectionTitle(r, on, "summary", v))} /></span>
              <span className="flex-1 border-b border-slate-300" />
            </div>
            <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="text-[10px] leading-relaxed text-black whitespace-pre-wrap" />
          </section>
        )}

        {/* Skills */}
        {r.skills?.some(s => (s.items || []).filter(Boolean).length > 0) && (
          <section data-rs-sec="skills" className="space-y-1.5">
            <div className="font-bold text-xs uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <span data-rs-head="1"><Editable value={getSectionTitle(r, "skills", "Skills")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} /></span>
              <span className="flex-1 border-b border-slate-300" />
            </div>
            {renderBulletSkills2Col(r.skills, update, "text-black", r)}
          </section>
        )}

        {/* Experience */}
        {r.experience?.length > 0 && (
          <section data-rs-sec="experience" className="space-y-2">
            <div className="font-bold text-xs uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <span data-rs-head="1"><Editable value={getSectionTitle(r, "experience", "Experience")} onChange={update && (v => updateSectionTitle(r, on, "experience", v))} /></span>
              <span className="flex-1 border-b border-slate-300" />
            </div>
            <div className="space-y-3">
              {r.experience.map((e, i) => {
                const upd = makeExpUpdater(update, r, i);
                return (
                  <div key={i} className="grid grid-cols-[170px_1fr] gap-4">
                    <div>
                      <div className="text-[9.5px] text-slate-700 font-medium">
                        <Editable value={e.company} onChange={update && (v => upd({ company: v }))} />
                        {e.location && <span>{e.location ? <>{" | "}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null}</span>}
                      </div>
                      <div className="font-bold text-[10.5px] text-black">
                        <Editable value={e.role} onChange={update && (v => upd({ role: v }))} />
                      </div>
                      <div className="text-[9px] italic text-slate-600">
                        {dateRange(e, update && upd, " - ")}
                      </div>
                    </div>
                    <div>
                      <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-1 text-black" />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Leadership */}
        {r.leadership && r.leadership.length > 0 && (
          <section data-rs-sec="leadership" className="space-y-2">
            <div className="font-bold text-xs uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <span data-rs-head="1"><Editable value={getSectionTitle(r, "leadership", "Leadership Experience")} onChange={update && (v => updateSectionTitle(r, on, "leadership", v))} /></span>
              <span className="flex-1 border-b border-slate-300" />
            </div>
            <div className="space-y-3">
              {r.leadership.map((l, i) => {
                const upd = makeLeadershipUpdater(update, r, i);
                return (
                  <div key={i} className="grid grid-cols-[170px_1fr] gap-4">
                    <div>
                      <div className="text-[9.5px] text-slate-700 font-medium">
                        <Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} />
                        {l.location && <span>{l.location ? <>{" | "}<Editable value={l.location} onChange={update && (v => upd({ location: v }))} /></> : null}</span>}
                      </div>
                      <div className="font-bold text-[10.5px] text-black">
                        <Editable value={l.role} onChange={update && (v => upd({ role: v }))} />
                      </div>
                      <div className="text-[9px] italic text-slate-600">
                        {dateRange(l, update && upd, " - ")}
                      </div>
                    </div>
                    <div>
                      <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-1 text-black" />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Education and Training */}
        {r.education?.length > 0 && (
          <section data-rs-sec="education" className="space-y-1.5">
            <div className="font-bold text-xs uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <span data-rs-head="1"><Editable value={getSectionTitle(r, "education", "Education and Training")} onChange={update && (v => updateSectionTitle(r, on, "education", v))} /></span>
              <span className="flex-1 border-b border-slate-300" />
            </div>
            <div className="space-y-2">
              {r.education.map((e, i) => {
                const upd = makeEduUpdater(update, r, i);
                return (
                  <div key={i} className="text-[10px]">
                    <div className="text-slate-700 font-medium">
                      <Editable value={e.school} onChange={update && (v => upd({ school: v }))} />
                      {e.location && <span>{e.location ? <>{" | "}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null}</span>}
                    </div>
                    <div className="font-bold text-black">
                      <Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} />
                    </div>
                    <div className="text-[9px] italic text-slate-600">
                      {dateRange(e, update && upd, " – ")}
                    </div>
                    {educationDetails(e, update && upd)}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Projects */}
        {r.projects?.length > 0 && (
          <section data-rs-sec="projects" className="space-y-1.5">
            <div className="font-bold text-xs uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <span data-rs-head="1"><Editable value={getSectionTitle(r, "projects", "Projects")} onChange={update && (v => updateSectionTitle(r, on, "projects", v))} /></span>
              <span className="flex-1 border-b border-slate-300" />
            </div>
            <div className="space-y-2">
              {r.projects.map((p, i) => {
                const upd = makeProjUpdater(update, r, i);
                return (
                  <div key={i} className="text-[10px]">
                    <div className="font-bold text-black"><Editable value={p.name} onChange={update && (v => upd({ name: v }))} />{p.tech ? <span className="font-normal text-slate-600"> · <Editable value={p.tech} onChange={update && (v => upd({ tech: v }))} /></span> : null}</div>
                    <BulletsEditor bullets={p.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black" />
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Certifications */}
        {r.certifications?.filter(Boolean).length > 0 && (
          <section data-rs-sec="certifications" className="space-y-1.5">
            <div className="font-bold text-xs uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <span data-rs-head="1"><Editable value={getSectionTitle(r, "certifications", "Certifications")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} /></span>
              <span className="flex-1 border-b border-slate-300" />
            </div>
            <div className="text-[10px] space-y-0.5">
              {certificationItems(r, update)}
            </div>
          </section>
        )}


        {/* Custom Sections */}
        {renderStaticCustomSections(r, update, {
          headClass: "font-bold text-xs uppercase tracking-wider text-slate-900 flex items-center gap-2",
          lineClass: "flex-1 border-b border-slate-300",
        })}
      </div>
    </div>
  );
}

/* 2. Emerald Left Timeline */
function EmeraldTimelinePreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);

  return (
    <div className="bg-white text-black p-8 font-sans text-[10.5px] leading-snug w-full min-h-[var(--page-h,auto)] space-y-4" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      {/* Header */}
      <div className="space-y-1">
        <TwoToneName value={r.name} onChange={update && (v => on({ name: v }))} className="text-3xl font-black tracking-wide" firstColor="#06b6d4" restColor="#059669" />
        {r.title && <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-[11px] text-slate-600" />}
        <div className="text-[9.5px] text-slate-700 flex items-center gap-2 flex-wrap">
          {r.location && <Editable value={r.location} onChange={update && (v => on({ location: v }))} />}
          {r.location && r.phone && <span>|</span>}
          {r.phone && <Editable value={r.phone} onChange={update && (v => on({ phone: v }))} />}
          {(r.location || r.phone) && r.email && <span>|</span>}
          {r.email && <Editable value={r.email} onChange={update && (v => on({ email: v }))} />}
            {headerLinks(r, update, { separator: "|" })}
        </div>
      </div>

      {/* Summary */}
      {r.summary?.trim() && (
        <section data-rs-sec="summary" className="space-y-1">
          <div data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-[#059669]"><Editable value={getSectionTitle(r, "summary", "SUMMARY")} onChange={update && (v => updateSectionTitle(r, on, "summary", v))} /></div>
          <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="text-[10px] leading-relaxed text-black whitespace-pre-wrap" />
        </section>
      )}

      {/* Skills */}
      {r.skills?.some(s => (s.items || []).filter(Boolean).length > 0) && (
        <section data-rs-sec="skills" className="space-y-1.5">
          <div data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-[#059669]"><Editable value={getSectionTitle(r, "skills", "SKILLS")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} /></div>
          {renderBulletSkills2Col(r.skills, update, "text-[#059669]", r)}
        </section>
      )}

      {/* Experience */}
      {r.experience?.length > 0 && (
        <section data-rs-sec="experience" className="space-y-2">
          <div data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-[#059669]"><Editable value={getSectionTitle(r, "experience", "EXPERIENCE")} onChange={update && (v => updateSectionTitle(r, on, "experience", v))} /></div>
          <div className="space-y-3">
            {r.experience.map((e, i) => {
              const upd = makeExpUpdater(update, r, i);
              return (
                <div key={i} className="grid grid-cols-[115px_1fr] gap-3">
                  <div className="text-[9.5px] font-bold text-slate-900">
                    {dateRange(e, update && upd, " - ")}
                  </div>
                  <div className="space-y-0.5">
                    <div className="font-bold text-[10.5px] text-black">
                      <Editable value={e.role} onChange={update && (v => upd({ role: v }))} />
                    </div>
                    <div className="text-[9.5px] font-semibold text-slate-800">
                      <Editable value={e.company} onChange={update && (v => upd({ company: v }))} />
                      {e.location && <span className="font-normal text-slate-600">{e.location ? <>{" - "}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null}</span>}
                    </div>
                    <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black mt-1" />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Education */}
      {r.education?.length > 0 && (
        <section data-rs-sec="education" className="space-y-1.5">
          <div data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-[#059669]"><Editable value={getSectionTitle(r, "education", "EDUCATION AND TRAINING")} onChange={update && (v => updateSectionTitle(r, on, "education", v))} /></div>
          <div className="space-y-2">
            {r.education.map((e, i) => {
              const upd = makeEduUpdater(update, r, i);
              return (
                <div key={i} className="grid grid-cols-[115px_1fr] gap-3 text-[10px]">
                  <div className="text-[9.5px] font-bold text-slate-900">
                    {dateRange(e, update && upd, " – ")}
                  </div>
                  <div>
                    <div className="font-bold text-black"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} /></div>
                    <div className="text-[9.5px] font-semibold text-slate-800">
                      <Editable value={e.school} onChange={update && (v => upd({ school: v }))} />
                      {e.location && <span className="font-normal text-slate-600">{e.location ? <>{" - "}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null}</span>}
                    </div>
                    {educationDetails(e, update && upd)}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Leadership */}
      {r.leadership && r.leadership.length > 0 && (
        <section data-rs-sec="leadership" className="space-y-1.5">
          <div data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-[#059669]"><Editable value={getSectionTitle(r, "leadership", "LEADERSHIP EXPERIENCE")} onChange={update && (v => updateSectionTitle(r, on, "leadership", v))} /></div>
          <div className="space-y-2">
            {r.leadership.map((l, i) => {
              const upd = makeLeadershipUpdater(update, r, i);
              return (
                <div key={i} className="grid grid-cols-[115px_1fr] gap-3 text-[10px]">
                  <div className="text-[9.5px] font-bold text-slate-900">{dateRange(l, update && upd, " - ")}</div>
                  <div>
                    <div className="font-bold text-black"><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /></div>
                    <div className="text-[9.5px] font-semibold text-slate-800"><Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} /></div>
                    <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black mt-0.5" />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Projects */}
      {r.projects?.length > 0 && (
        <section data-rs-sec="projects" className="space-y-1.5">
          <div data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-[#059669]"><Editable value={getSectionTitle(r, "projects", "PROJECTS")} onChange={update && (v => updateSectionTitle(r, on, "projects", v))} /></div>
          <div className="space-y-2">
            {r.projects.map((p, i) => {
              const upd = makeProjUpdater(update, r, i);
              return (
                <div key={i} className="text-[10px]">
                  <div className="font-bold text-black"><Editable value={p.name} onChange={update && (v => upd({ name: v }))} />{p.tech ? <span className="font-normal text-slate-600"> · <Editable value={p.tech} onChange={update && (v => upd({ tech: v }))} /></span> : null}</div>
                  <BulletsEditor bullets={p.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black" />
                </div>
              );
            })}
          </div>
        </section>
      )}

        {r.certifications?.filter(Boolean).length > 0 && (
          <section data-rs-sec="certifications" className="space-y-1.5">
            <div data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-[#059669]"><Editable value={getSectionTitle(r, "certifications", "CERTIFICATIONS")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} /></div>
            {certificationItems(r, update)}
          </section>
        )}

      {/* Custom Sections */}
      {renderStaticCustomSections(r, update, {
        headClass: "font-bold text-xs uppercase tracking-wider text-[#059669]",
      })}
    </div>
  );
}

/* 3. Hexagon Monogram Editorial Two-Column */
function HexagonEditorialPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const initials = getInitials(r.name);

  return (
    <div className="bg-white text-black p-8 font-sans text-[10.5px] leading-snug w-full min-h-[var(--page-h,auto)] space-y-4" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      {/* Header with Hexagon Badge */}
      <div className="flex justify-between items-center pb-4 border-b border-slate-300">
        <div className="flex items-center gap-4">
          {initials && (
            <div className="relative h-16 w-16 flex items-center justify-center">
              <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full stroke-[#2563eb] stroke-[3] fill-none">
                <polygon points="50 3, 93 25, 93 75, 50 97, 7 75, 7 25" />
              </svg>
              <span className="font-serif font-bold text-2xl text-[#2563eb] z-10">{initials}</span>
            </div>
          )}
          <div>
            <Editable as="h1" value={r.name || ""} onChange={update && (v => on({ name: v }))} className="font-serif text-3xl font-bold text-[#1d4ed8]" />
            {r.title && <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-xs text-slate-600 mt-0.5" />}
          </div>
        </div>
        <div className="text-right text-[9.5px] text-slate-700 space-y-0.5">
          {r.email && <Editable as="div" value={r.email} onChange={update && (v => on({ email: v }))} />}
          {r.phone && <Editable as="div" value={r.phone} onChange={update && (v => on({ phone: v }))} />}
          {r.location && <Editable as="div" value={r.location} onChange={update && (v => on({ location: v }))} />}
          {headerLinks(r, update, { as: "div" })}
        </div>
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-[0.38fr_0.62fr] gap-6">
        {/* Left Column */}
        <div className="space-y-4">
          {r.summary?.trim() && (
            <section data-rs-sec="summary" className="space-y-1.5">
              <h3 data-rs-head="1" className="font-serif font-bold text-sm text-[#1d4ed8] border-b border-slate-200 pb-1"><Editable value={getSectionTitle(r, "summary", "Summary")} onChange={update && (v => updateSectionTitle(r, on, "summary", v))} /></h3>
              <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="text-[10px] leading-relaxed text-black whitespace-pre-wrap" />
            </section>
          )}

          {r.skills?.some(s => (s.items || []).filter(Boolean).length > 0) && (
            <section data-rs-sec="skills" className="space-y-1.5">
              <h3 data-rs-head="1" className="font-serif font-bold text-sm text-[#1d4ed8] border-b border-slate-200 pb-1"><Editable value={getSectionTitle(r, "skills", "Skills")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} /></h3>
              {renderSkillsSection({ skills: r.skills, settings: r.settings, update, on, dotColor: "text-[#2563eb]" })}
            </section>
          )}

          {r.education?.length > 0 && (
            <section data-rs-sec="education" className="space-y-1.5">
              <h3 data-rs-head="1" className="font-serif font-bold text-sm text-[#1d4ed8] border-b border-slate-200 pb-1"><Editable value={getSectionTitle(r, "education", "Education and Training")} onChange={update && (v => updateSectionTitle(r, on, "education", v))} /></h3>
              {r.education.map((e, i) => {
                const upd = makeEduUpdater(update, r, i);
                return (
                  <div key={i} className="text-[10px] space-y-0.5">
                    <div className="font-bold text-black"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} /></div>
                    <div className="text-slate-700"><Editable value={e.school} onChange={update && (v => upd({ school: v }))} /></div>
                    <div className="text-slate-500 text-[9px]"><Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></div>
                    <div className="text-slate-600 font-semibold text-[9px]">{dateRange(e, update && upd, " – ")}</div>
                    {educationDetails(e, update && upd)}
                  </div>
                );
              })}
            </section>
          )}
        </div>

        {/* Right Column */}
        <div className="space-y-4">
          {r.experience?.length > 0 && (
            <section data-rs-sec="experience" className="space-y-2">
              <h3 data-rs-head="1" className="font-serif font-bold text-sm text-[#1d4ed8] border-b border-slate-200 pb-1"><Editable value={getSectionTitle(r, "experience", "Experience")} onChange={update && (v => updateSectionTitle(r, on, "experience", v))} /></h3>
              <div className="space-y-3">
                {r.experience.map((e, i) => {
                  const upd = makeExpUpdater(update, r, i);
                  return (
                    <div key={i} className="space-y-1">
                      <div className="font-bold text-[11px] uppercase tracking-wide text-black">
                        <Editable value={e.company} onChange={update && (v => upd({ company: v }))} />
                      </div>
                      <div className="flex justify-between items-center text-[10px] text-slate-700 italic">
                        <span><Editable value={e.role} onChange={update && (v => upd({ role: v }))} />{e.location ? <>{" | "}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null}</span>
                        <span className="not-italic font-medium text-slate-800">{dateRange(e, update && upd, " to ")}</span>
                      </div>
                      <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black" />
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {r.leadership && r.leadership.length > 0 && (
            <section data-rs-sec="leadership" className="space-y-2">
              <h3 data-rs-head="1" className="font-serif font-bold text-sm text-[#1d4ed8] border-b border-slate-200 pb-1"><Editable value={getSectionTitle(r, "leadership", "Leadership Experience")} onChange={update && (v => updateSectionTitle(r, on, "leadership", v))} /></h3>
              <div className="space-y-3">
                {r.leadership.map((l, i) => {
                  const upd = makeLeadershipUpdater(update, r, i);
                  return (
                    <div key={i} className="space-y-1">
                      <div className="font-bold text-[11px] uppercase tracking-wide text-black">
                        <Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} />
                      </div>
                      <div className="flex justify-between items-center text-[10px] text-slate-700 italic">
                        <span><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /></span>
                        <span className="not-italic font-medium text-slate-800">{dateRange(l, update && upd, " to ")}</span>
                      </div>
                      <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black" />
                    </div>
                  );
                })}
              </div>
            </section>
          )}

        {r.projects?.filter(Boolean).length > 0 && (
          <section data-rs-sec="projects" className="space-y-1.5">
            <h3 data-rs-head="1" className="font-serif font-bold text-sm text-[#1d4ed8] border-b border-slate-200 pb-1"><Editable value={getSectionTitle(r, "projects", "Projects")} onChange={update && (v => updateSectionTitle(r, on, "projects", v))} /></h3>
            {projectItems(r, update)}
          </section>
        )}

        {r.certifications?.filter(Boolean).length > 0 && (
          <section data-rs-sec="certifications" className="space-y-1.5">
            <h3 data-rs-head="1" className="font-serif font-bold text-sm text-[#1d4ed8] border-b border-slate-200 pb-1"><Editable value={getSectionTitle(r, "certifications", "Certifications")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} /></h3>
            {certificationItems(r, update)}
          </section>
        )}


          {/* Custom Sections */}
          {renderStaticCustomSections(r, update, {
            headClass: "font-serif font-bold text-sm text-[#1d4ed8] pb-1",
          })}
        </div>
      </div>
    </div>
  );
}

/* 4. Slate Node Timeline Spine */
function SlateNodeTimelinePreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);

  return (
    <div className="bg-white text-black font-sans text-[10.5px] leading-snug w-full min-h-[var(--page-h,auto)]" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      {/* Dark Slate Top Bar */}
      <div className="bg-[#334155] h-5 w-full" />
      <div className="p-8 space-y-3">
        {/* Name Header */}
        <div className="text-center">
          <Editable as="h1" value={r.name || ""} onChange={update && (v => on({ name: v }))} className="text-3xl font-extrabold tracking-wider uppercase text-slate-900" />
          {r.title && <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-[11px] text-slate-600" />}
          <div className="text-[10px] text-slate-600 text-center py-2 border-y border-slate-200 mt-2 flex justify-center items-center gap-3">
            {r.location && <Editable value={r.location} onChange={update && (v => on({ location: v }))} />}
            {r.location && r.phone && <span>•</span>}
            {r.phone && <Editable value={r.phone} onChange={update && (v => on({ phone: v }))} />}
            {(r.location || r.phone) && r.email && <span>•</span>}
            {r.email && <Editable value={r.email} onChange={update && (v => on({ email: v }))} />}
            {headerLinks(r, update, { separator: "•" })}
          </div>
        </div>

        {/* Dual Column with Dot Spine */}
        <div className="grid grid-cols-[0.62fr_0.38fr] gap-8 pt-3 relative">
          {/* Left Column */}
          <div className="space-y-4 pr-4">
            {r.summary?.trim() && (
              <section data-rs-sec="summary" className="space-y-1">
                <h3 data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-slate-900"><Editable value={getSectionTitle(r, "summary", "SUMMARY")} onChange={update && (v => updateSectionTitle(r, on, "summary", v))} /></h3>
                <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="text-[10px] leading-relaxed text-black whitespace-pre-wrap" />
              </section>
            )}

            {r.experience?.length > 0 && (
              <section data-rs-sec="experience" className="space-y-2">
                <h3 data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-slate-900"><Editable value={getSectionTitle(r, "experience", "EXPERIENCE")} onChange={update && (v => updateSectionTitle(r, on, "experience", v))} /></h3>
                <div className="space-y-3">
                  {r.experience.map((e, i) => {
                    const upd = makeExpUpdater(update, r, i);
                    return (
                      <div key={i} className="space-y-0.5">
                        <div className="font-bold text-[10.5px] text-black">
                          <Editable value={e.role} onChange={update && (v => upd({ role: v }))} />, <span className="font-normal text-slate-700">{dateRange(e, update && upd, " - ")}</span>
                        </div>
                        <div className="font-semibold text-slate-900 text-[10px]">
                          <Editable value={e.company} onChange={update && (v => upd({ company: v }))} />{e.location ? <>{" - "}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null}
                        </div>
                        <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black" />
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {r.leadership && r.leadership.length > 0 && (
              <section data-rs-sec="leadership" className="space-y-2">
                <h3 data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-slate-900"><Editable value={getSectionTitle(r, "leadership", "LEADERSHIP EXPERIENCE")} onChange={update && (v => updateSectionTitle(r, on, "leadership", v))} /></h3>
                <div className="space-y-3">
                  {r.leadership.map((l, i) => {
                    const upd = makeLeadershipUpdater(update, r, i);
                    return (
                      <div key={i} className="space-y-0.5">
                        <div className="font-bold text-[10.5px] text-black">
                          <Editable value={l.role} onChange={update && (v => upd({ role: v }))} />
                        </div>
                        <div className="font-semibold text-slate-900 text-[10px]">
                          <Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} />
                        </div>
                        <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black" />
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

          </div>

          {/* Right Column with Spine Border */}
          <div className="border-l-2 border-slate-300 pl-6 space-y-4 relative">
            {r.skills?.some(s => (s.items || []).filter(Boolean).length > 0) && (
              <section data-rs-sec="skills" className="space-y-1.5">
                <div className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-slate-700" />
                <h3 data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-slate-900"><Editable value={getSectionTitle(r, "skills", "SKILLS")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} /></h3>
                {renderSkillsSection({ skills: r.skills, settings: r.settings, update, on, dotColor: "text-slate-800" })}
              </section>
            )}

            {r.education?.length > 0 && (
              <section data-rs-sec="education" className="space-y-1.5 relative pt-2">
                <div className="absolute -left-[31px] top-3.5 h-2 w-2 rounded-full bg-slate-700" />
                <h3 data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-slate-900"><Editable value={getSectionTitle(r, "education", "EDUCATION AND TRAINING")} onChange={update && (v => updateSectionTitle(r, on, "education", v))} /></h3>
                {r.education.map((e, i) => {
                  const upd = makeEduUpdater(update, r, i);
                  return (
                    <div key={i} className="text-[10px] space-y-0.5">
                      <div className="font-bold text-black"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} />, {dateRange(e, update && upd, " – ")}</div>
                      <div className="font-semibold text-slate-800"><Editable value={e.school} onChange={update && (v => upd({ school: v }))} />{e.location ? <>{" - "}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null}</div>
                    {educationDetails(e, update && upd)}
                    </div>
                  );
                })}
              </section>
            )}

            {r.projects?.length > 0 && (
              <section data-rs-sec="projects" className="space-y-1.5 relative pt-2">
                <h3 data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-slate-900"><Editable value={getSectionTitle(r, "projects", "PROJECTS")} onChange={update && (v => updateSectionTitle(r, on, "projects", v))} /></h3>
                {r.projects.map((p, i) => {
                  const upd = makeProjUpdater(update, r, i);
                  return (
                    <div key={i} className="text-[10px] space-y-0.5">
                      <div className="font-bold text-black"><Editable value={p.name} onChange={update && (v => upd({ name: v }))} />{p.tech ? <span className="font-normal text-slate-600"> · <Editable value={p.tech} onChange={update && (v => upd({ tech: v }))} /></span> : null}</div>
                      <BulletsEditor bullets={p.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black" />
                    </div>
                  );
                })}
              </section>
            )}

        {r.certifications?.filter(Boolean).length > 0 && (
          <section data-rs-sec="certifications" className="space-y-1.5">
            <h3 data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-slate-900"><Editable value={getSectionTitle(r, "certifications", "CERTIFICATIONS")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} /></h3>
            {certificationItems(r, update)}
          </section>
        )}

            {/* Custom Sections */}
            {renderStaticCustomSections(r, update, {
              headClass: "font-bold text-xs uppercase tracking-wider text-slate-900",
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* 5. Centered Minimalist Dual-Column */
function CenteredDualColumnPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);

  return (
    <div className="bg-white text-black p-8 font-sans text-[10.5px] leading-snug w-full min-h-[var(--page-h,auto)] space-y-4" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      {/* Header */}
      <div className="text-center pt-2">
        <Editable as="h1" value={r.name || ""} onChange={update && (v => on({ name: v }))} className="text-3xl font-extrabold tracking-tight text-slate-900" />
        {r.title && <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-[11px] text-slate-600" />}
        <div className="text-[9.5px] text-slate-600 text-center py-2 border-y border-slate-200 mt-2 flex justify-center items-center gap-2">
          {r.email && <Editable value={r.email} onChange={update && (v => on({ email: v }))} />}
          {r.email && r.phone && <span>/</span>}
          {r.phone && <Editable value={r.phone} onChange={update && (v => on({ phone: v }))} />}
          {(r.email || r.phone) && r.location && <span>/</span>}
          {r.location && <Editable value={r.location} onChange={update && (v => on({ location: v }))} />}
            {headerLinks(r, update, { separator: "/" })}
        </div>
      </div>

      {/* Dual Column Layout */}
      <div className="grid grid-cols-2 gap-6 pt-2">
        {/* Left Column */}
        <div className="space-y-4">
          {r.summary?.trim() && (
            <section data-rs-sec="summary" className="space-y-1">
              <h3 data-rs-head="1" className="font-bold text-xs text-slate-900"><Editable value={getSectionTitle(r, "summary", "Summary")} onChange={update && (v => updateSectionTitle(r, on, "summary", v))} /></h3>
              <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="text-[10px] leading-relaxed text-black whitespace-pre-wrap" />
            </section>
          )}

          {r.experience?.length > 0 && (
            <section data-rs-sec="experience" className="space-y-2">
              <h3 data-rs-head="1" className="font-bold text-xs text-slate-900"><Editable value={getSectionTitle(r, "experience", "Experience")} onChange={update && (v => updateSectionTitle(r, on, "experience", v))} /></h3>
              <div className="space-y-3">
                {r.experience.map((e, i) => {
                  const upd = makeExpUpdater(update, r, i);
                  return (
                    <div key={i} className="space-y-0.5">
                      <div className="flex justify-between items-center text-[10.5px]">
                        <span className="font-bold text-black"><Editable value={e.company} onChange={update && (v => upd({ company: v }))} /> - <Editable value={e.role} onChange={update && (v => upd({ role: v }))} /></span>
                        <span className="text-[9px] italic text-slate-600">{dateRange(e, update && upd, " - ")}</span>
                      </div>
                      <div className="text-[9.5px] text-slate-700"><Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></div>
                      <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black" />
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {r.leadership && r.leadership.length > 0 && (
            <section data-rs-sec="leadership" className="space-y-2">
              <h3 data-rs-head="1" className="font-bold text-xs text-slate-900"><Editable value={getSectionTitle(r, "leadership", "Leadership Experience")} onChange={update && (v => updateSectionTitle(r, on, "leadership", v))} /></h3>
              <div className="space-y-3">
                {r.leadership.map((l, i) => {
                  const upd = makeLeadershipUpdater(update, r, i);
                  return (
                    <div key={i} className="space-y-0.5">
                      <div className="font-bold text-black"><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /> - <Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} /></div>
                      <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black" />
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Right Column */}
        <div className="space-y-4">
          {r.skills?.some(s => (s.items || []).filter(Boolean).length > 0) && (
            <section data-rs-sec="skills" className="space-y-1">
              <h3 data-rs-head="1" className="font-bold text-xs text-slate-900"><Editable value={getSectionTitle(r, "skills", "Skills")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} /></h3>
              {renderSkillsSection({ skills: r.skills, settings: r.settings, update, on, dotColor: "text-slate-900" })}
            </section>
          )}

          {r.education?.length > 0 && (
            <section data-rs-sec="education" className="space-y-1">
              <h3 data-rs-head="1" className="font-bold text-xs text-slate-900"><Editable value={getSectionTitle(r, "education", "Education and Training")} onChange={update && (v => updateSectionTitle(r, on, "education", v))} /></h3>
              {r.education.map((e, i) => {
                const upd = makeEduUpdater(update, r, i);
                return (
                  <div key={i} className="text-[10px] space-y-0.5">
                    <div className="text-[9px] italic text-slate-600">{dateRange(e, update && upd, " – ")}</div>
                    <div className="font-bold text-black"><Editable value={e.school} onChange={update && (v => upd({ school: v }))} /></div>
                    <div className="text-slate-700"><Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></div>
                    <div className="font-semibold text-slate-900"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} /></div>
                    {educationDetails(e, update && upd)}
                  </div>
                );
              })}
            </section>
          )}

          {r.projects?.length > 0 && (
            <section data-rs-sec="projects" className="space-y-1">
              <h3 data-rs-head="1" className="font-bold text-xs text-slate-900"><Editable value={getSectionTitle(r, "projects", "Projects")} onChange={update && (v => updateSectionTitle(r, on, "projects", v))} /></h3>
              {r.projects.map((p, i) => {
                const upd = makeProjUpdater(update, r, i);
                return (
                  <div key={i} className="text-[10px] space-y-0.5">
                    <div className="font-bold text-black"><Editable value={p.name} onChange={update && (v => upd({ name: v }))} />{p.tech ? <span className="font-normal text-slate-600"> · <Editable value={p.tech} onChange={update && (v => upd({ tech: v }))} /></span> : null}</div>
                    <BulletsEditor bullets={p.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black" />
                  </div>
                );
              })}
            </section>
          )}


        {r.certifications?.filter(Boolean).length > 0 && (
          <section data-rs-sec="certifications" className="space-y-1">
            <h3 data-rs-head="1" className="font-bold text-xs text-slate-900"><Editable value={getSectionTitle(r, "certifications", "Certifications")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} /></h3>
            {certificationItems(r, update)}
          </section>
        )}

          {/* Custom Sections */}
          {renderStaticCustomSections(r, update, {
            headClass: "font-bold text-xs text-slate-900 border-b border-slate-200 pb-1",
          })}
        </div>
      </div>
    </div>
  );
}

/* 6. Teal Duo-Tone Executive */
function TealDuoBannerPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);

  return (
    <div className="bg-white text-black font-sans text-[10.5px] leading-snug w-full min-h-[var(--page-h,auto)]" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      {/* Top Banner */}
      <div className="bg-[#374151] text-white py-3 px-6 text-center text-[10px] flex justify-center items-center gap-6">
        {r.location && <Editable value={r.location} onChange={update && (v => on({ location: v }))} />}
        {r.location && r.phone && <span>|</span>}
        {r.phone && <Editable value={r.phone} onChange={update && (v => on({ phone: v }))} />}
        {(r.location || r.phone) && r.email && <span>|</span>}
        {r.email && <Editable value={r.email} onChange={update && (v => on({ email: v }))} />}
            {headerLinks(r, update, { separator: "|" })}
      </div>
      <div className="h-2 bg-[#0d9488] w-full" />

      {/* Name Title */}
      <div className="p-8 space-y-4">
        <div className="text-center py-2">
          <Editable as="h1" value={r.name || ""} onChange={update && (v => on({ name: v }))} className="text-3xl font-light tracking-wide text-slate-900" />
          {r.title && <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-[11px] text-slate-600" />}
        </div>

        {/* Section Row Layout */}
        <div className="space-y-4 divide-y divide-slate-200">
          {r.summary?.trim() && (
            <div data-rs-sec="summary" className="grid grid-cols-[130px_1fr] gap-4 pt-3">
              <div data-rs-head="1" className="font-bold text-xs text-slate-900"><Editable value={getSectionTitle(r, "summary", "Summary")} onChange={update && (v => updateSectionTitle(r, on, "summary", v))} /></div>
              <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="text-[10px] leading-relaxed text-black whitespace-pre-wrap" />
            </div>
          )}

          {r.skills?.some(s => (s.items || []).filter(Boolean).length > 0) && (
            <div data-rs-sec="skills" className="grid grid-cols-[130px_1fr] gap-4 pt-3">
              <div data-rs-head="1" className="font-bold text-xs text-slate-900"><Editable value={getSectionTitle(r, "skills", "Skills")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} /></div>
              <div>{renderBulletSkills2Col(r.skills, update, "text-[#0d9488]", r)}</div>
            </div>
          )}

          {r.experience?.length > 0 && (
            <div data-rs-sec="experience" className="grid grid-cols-[130px_1fr] gap-4 pt-3">
              <div data-rs-head="1" className="font-bold text-xs text-slate-900"><Editable value={getSectionTitle(r, "experience", "Experience")} onChange={update && (v => updateSectionTitle(r, on, "experience", v))} /></div>
              <div className="space-y-3">
                {r.experience.map((e, i) => {
                  const upd = makeExpUpdater(update, r, i);
                  return (
                    <div key={i} className="space-y-0.5">
                      <div className="font-bold text-[10.5px] text-black">
                        <Editable value={e.role} onChange={update && (v => upd({ role: v }))} /> <span className="font-normal text-slate-700">{dateRange(e, update && upd, " - ")}</span>
                      </div>
                      <div className="font-bold text-slate-800 text-[10px]">
                        <Editable value={e.company} onChange={update && (v => upd({ company: v }))} />{e.location ? <>{", "}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null}
                      </div>
                      <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black mt-1" />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {r.leadership && r.leadership.length > 0 && (
            <div data-rs-sec="leadership" className="grid grid-cols-[130px_1fr] gap-4 pt-3">
              <div data-rs-head="1" className="font-bold text-xs text-slate-900"><Editable value={getSectionTitle(r, "leadership", "Leadership Experience")} onChange={update && (v => updateSectionTitle(r, on, "leadership", v))} /></div>
              <div className="space-y-3">
                {r.leadership.map((l, i) => {
                  const upd = makeLeadershipUpdater(update, r, i);
                  return (
                    <div key={i} className="space-y-0.5">
                      <div className="font-bold text-[10.5px] text-black">
                        <Editable value={l.role} onChange={update && (v => upd({ role: v }))} /> {l.start || l.end ? <span className="font-normal text-slate-700">{dateRange(l, update && upd, " - ")}</span> : null}
                      </div>
                      <div className="font-bold text-slate-800 text-[10px]">
                        <Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} />{l.location ? <>{l.location ? <>{", "}<Editable value={l.location} onChange={update && (v => upd({ location: v }))} /></> : null}</> : null}
                      </div>
                      <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black mt-1" />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {r.education?.length > 0 && (
            <div data-rs-sec="education" className="grid grid-cols-[130px_1fr] gap-4 pt-3">
              <div data-rs-head="1" className="font-bold text-xs text-slate-900"><Editable value={getSectionTitle(r, "education", "Education and Training")} onChange={update && (v => updateSectionTitle(r, on, "education", v))} /></div>
              <div className="space-y-2">
                {r.education.map((e, i) => {
                  const upd = makeEduUpdater(update, r, i);
                  return (
                    <div key={i} className="text-[10px] space-y-0.5">
                      <div className="font-bold text-black"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} />, {dateRange(e, update && upd, " – ")}</div>
                      <div className="text-slate-800 font-semibold"><Editable value={e.school} onChange={update && (v => upd({ school: v }))} />{e.location ? <>{", "}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null}</div>
                    {educationDetails(e, update && upd)}
                    </div>
                  );
                })}
              </div>
            </div>
          )}


        {r.projects?.filter(Boolean).length > 0 && (
          <div data-rs-sec="projects" className="grid grid-cols-[130px_1fr] gap-4 pt-3">
            <div data-rs-head="1" className="font-bold text-xs text-slate-900"><Editable value={getSectionTitle(r, "projects", "Projects")} onChange={update && (v => updateSectionTitle(r, on, "projects", v))} /></div>
            <div>
            {projectItems(r, update)}
          </div>
          </div>
        )}

        {r.certifications?.filter(Boolean).length > 0 && (
          <div data-rs-sec="certifications" className="grid grid-cols-[130px_1fr] gap-4 pt-3">
            <div data-rs-head="1" className="font-bold text-xs text-slate-900"><Editable value={getSectionTitle(r, "certifications", "Certifications")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} /></div>
            <div>
            {certificationItems(r, update)}
          </div>
          </div>
        )}

          {/* Custom Sections */}
          {renderStaticCustomSections(r, update, {
            headClass: "font-bold text-xs uppercase tracking-wider text-[#0d9488]",
          })}
        </div>
      </div>
    </div>
  );
}

/* 7. Warm Taupe Executive Split */
function TaupeHeaderSplitPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);

  return (
    <div className="bg-white text-black font-sans text-[10.5px] leading-snug w-full min-h-[var(--page-h,auto)]" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      {/* Warm Taupe Header */}
      <div className="bg-[#a89689] text-white p-7 flex justify-between items-center">
        <div>
          <Editable as="h1" value={r.name || ""} onChange={update && (v => on({ name: v }))} className="text-3xl font-extrabold tracking-widest uppercase text-white" />
          {r.title && <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-xs text-white/90 mt-0.5" />}
        </div>
        <div className="text-right text-[9.5px] text-white/95 space-y-0.5">
          {r.email && <Editable as="div" value={r.email} onChange={update && (v => on({ email: v }))} />}
          {r.phone && <Editable as="div" value={r.phone} onChange={update && (v => on({ phone: v }))} />}
          {r.location && <Editable as="div" value={r.location} onChange={update && (v => on({ location: v }))} />}
          {headerLinks(r, update, { as: "div" })}
        </div>
      </div>

      {/* Body with Left Column Titles */}
      <div className="p-7 space-y-4">
        {r.summary?.trim() && (
          <div data-rs-sec="summary" className="grid grid-cols-[130px_1fr] gap-5">
            <div data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-[#a89689] text-right pr-4 border-r border-slate-300"><Editable value={getSectionTitle(r, "summary", "SUMMARY")} onChange={update && (v => updateSectionTitle(r, on, "summary", v))} /></div>
            <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="text-[10px] leading-relaxed text-black whitespace-pre-wrap" />
          </div>
        )}

        {r.skills?.some(s => (s.items || []).filter(Boolean).length > 0) && (
          <div data-rs-sec="skills" className="grid grid-cols-[130px_1fr] gap-5">
            <div data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-[#a89689] text-right pr-4 border-r border-slate-300"><Editable value={getSectionTitle(r, "skills", "SKILLS")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} /></div>
            <div>{renderBulletSkills2Col(r.skills, update, "text-[#a89689]", r)}</div>
          </div>
        )}

        {r.experience?.length > 0 && (
          <div data-rs-sec="experience" className="grid grid-cols-[130px_1fr] gap-5">
            <div data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-[#a89689] text-right pr-4 border-r border-slate-300"><Editable value={getSectionTitle(r, "experience", "EXPERIENCE")} onChange={update && (v => updateSectionTitle(r, on, "experience", v))} /></div>
            <div className="space-y-3">
              {r.experience.map((e, i) => {
                const upd = makeExpUpdater(update, r, i);
                return (
                  <div key={i} className="space-y-0.5">
                    <div className="font-bold text-[10.5px] uppercase tracking-wide text-black">
                      <Editable value={e.role} onChange={update && (v => upd({ role: v }))} /> | <span className="font-normal text-slate-700">{dateRange(e, update && upd, " to ")}</span>
                    </div>
                    <div className="font-semibold text-slate-800 text-[10px]">
                      <Editable value={e.company} onChange={update && (v => upd({ company: v }))} />{e.location ? <>{" - "}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null}
                    </div>
                    <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black" />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {r.leadership && r.leadership.length > 0 && (
          <div data-rs-sec="leadership" className="grid grid-cols-[130px_1fr] gap-5">
            <div data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-[#a89689] text-right pr-4 border-r border-slate-300"><Editable value={getSectionTitle(r, "leadership", "LEADERSHIP")} onChange={update && (v => updateSectionTitle(r, on, "leadership", v))} /></div>
            <div className="space-y-3">
              {r.leadership.map((l, i) => {
                const upd = makeLeadershipUpdater(update, r, i);
                return (
                  <div key={i} className="space-y-0.5">
                    <div className="font-bold text-[10.5px] uppercase tracking-wide text-black">
                      <Editable value={l.role} onChange={update && (v => upd({ role: v }))} /> {l.start || l.end ? <span className="font-normal text-slate-700">| {dateRange(l, update && upd, " to ")}</span> : null}
                    </div>
                    <div className="font-semibold text-slate-800 text-[10px]">
                      <Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} />{l.location ? <>{l.location ? <>{" - "}<Editable value={l.location} onChange={update && (v => upd({ location: v }))} /></> : null}</> : null}
                    </div>
                    <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black" />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {r.education?.length > 0 && (
          <div data-rs-sec="education" className="grid grid-cols-[130px_1fr] gap-5">
            <div data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-[#a89689] text-right pr-4 border-r border-slate-300"><Editable value={getSectionTitle(r, "education", "EDUCATION AND TRAINING")} onChange={update && (v => updateSectionTitle(r, on, "education", v))} /></div>
            <div className="space-y-2">
              {r.education.map((e, i) => {
                const upd = makeEduUpdater(update, r, i);
                return (
                  <div key={i} className="text-[10px] space-y-0.5">
                    <div className="text-slate-800 font-semibold"><Editable value={e.school} onChange={update && (v => upd({ school: v }))} />{e.location ? <>{" - "}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null}</div>
                    <div className="font-bold text-black"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} /></div>
                    <div className="text-slate-600 text-[9px]">{dateRange(e, update && upd, " – ")}</div>
                    {educationDetails(e, update && upd)}
                  </div>
                );
              })}
            </div>
          </div>
        )}


        {r.projects?.filter(Boolean).length > 0 && (
          <div data-rs-sec="projects" className="grid grid-cols-[130px_1fr] gap-5">
            <div data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-[#a89689] text-right pr-4 border-r border-slate-300"><Editable value={getSectionTitle(r, "projects", "PROJECTS")} onChange={update && (v => updateSectionTitle(r, on, "projects", v))} /></div>
            <div>
            {projectItems(r, update)}
          </div>
          </div>
        )}

        {r.certifications?.filter(Boolean).length > 0 && (
          <div data-rs-sec="certifications" className="grid grid-cols-[130px_1fr] gap-5">
            <div data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-[#a89689] text-right pr-4 border-r border-slate-300"><Editable value={getSectionTitle(r, "certifications", "CERTIFICATIONS")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} /></div>
            <div>
            {certificationItems(r, update)}
          </div>
          </div>
        )}

        {/* Custom Sections */}
        {renderStaticCustomSections(r, update, {
          headClass: "font-bold text-xs uppercase tracking-wider text-[#a89689]",
        })}
      </div>
    </div>
  );
}

/* 8. Amber Gold Ribbon Classic */
function AmberRibbonPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);

  return (
    <div className="bg-white text-black font-sans text-[10.5px] leading-snug w-full min-h-[var(--page-h,auto)]" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      {/* Amber Golden Ribbon */}
      <div className="bg-[#fbbf24] h-7 w-full" />
      <div className="p-8 space-y-3.5">
        {/* Name Header */}
        <div className="text-center">
          <TwoToneName value={r.name} onChange={update && (v => on({ name: v }))} className="text-3xl font-black tracking-wide" firstColor="#334155" restColor="#7f1d1d" />
          {r.title && <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-[11px] text-slate-600" />}
          <div className="text-[9.5px] text-slate-600 text-center mt-1 flex justify-center items-center gap-2">
            {r.location && <Editable value={r.location} onChange={update && (v => on({ location: v }))} />}
            {r.location && r.phone && <span>|</span>}
            {r.phone && <Editable value={r.phone} onChange={update && (v => on({ phone: v }))} />}
            {(r.location || r.phone) && r.email && <span>|</span>}
            {r.email && <Editable value={r.email} onChange={update && (v => on({ email: v }))} />}
            {headerLinks(r, update, { separator: "|" })}
          </div>
        </div>

        {/* Sections */}
        {r.summary?.trim() && (
          <section data-rs-sec="summary" className="space-y-1">
            <h3 data-rs-head="1" className="font-bold text-xs text-[#7f1d1d] border-b border-slate-200 pb-1.5 mb-1.5"><Editable value={getSectionTitle(r, "summary", "Summary")} onChange={update && (v => updateSectionTitle(r, on, "summary", v))} /></h3>
            <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="text-[10px] leading-relaxed text-black whitespace-pre-wrap" />
          </section>
        )}

        {r.skills?.some(s => (s.items || []).filter(Boolean).length > 0) && (
          <section data-rs-sec="skills" className="space-y-1">
            <h3 data-rs-head="1" className="font-bold text-xs text-[#7f1d1d] border-b border-slate-200 pb-1.5 mb-1.5"><Editable value={getSectionTitle(r, "skills", "Skills")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} /></h3>
            {renderBulletSkills2Col(r.skills, update, "text-[#7f1d1d]", r)}
          </section>
        )}

        {r.experience?.length > 0 && (
          <section data-rs-sec="experience" className="space-y-2">
            <h3 data-rs-head="1" className="font-bold text-xs text-[#7f1d1d] border-b border-slate-200 pb-1.5 mb-1.5"><Editable value={getSectionTitle(r, "experience", "Experience")} onChange={update && (v => updateSectionTitle(r, on, "experience", v))} /></h3>
            <div className="space-y-3">
              {r.experience.map((e, i) => {
                const upd = makeExpUpdater(update, r, i);
                return (
                  <div key={i} className="space-y-0.5">
                    <div className="flex justify-between items-center text-[10.5px]">
                      <span className="font-bold text-black"><Editable value={e.role} onChange={update && (v => upd({ role: v }))} /></span>
                      <span className="text-[9.5px] text-slate-700">{dateRange(e, update && upd, " to ")}</span>
                    </div>
                    <div className="font-bold text-slate-900 text-[10px]">
                      <Editable value={e.company} onChange={update && (v => upd({ company: v }))} />{e.location ? <>{" — "}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null}
                    </div>
                    <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black" />
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {r.leadership && r.leadership.length > 0 && (
          <section data-rs-sec="leadership" className="space-y-2">
            <h3 data-rs-head="1" className="font-bold text-xs text-[#7f1d1d] border-b border-slate-200 pb-1.5 mb-1.5"><Editable value={getSectionTitle(r, "leadership", "Leadership Experience")} onChange={update && (v => updateSectionTitle(r, on, "leadership", v))} /></h3>
            <div className="space-y-3">
              {r.leadership.map((l, i) => {
                const upd = makeLeadershipUpdater(update, r, i);
                return (
                  <div key={i} className="space-y-0.5">
                    <div className="flex justify-between items-center text-[10.5px]">
                      <span className="font-bold text-black"><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /></span>
                      {l.start || l.end ? <span className="text-[9.5px] text-slate-700">{dateRange(l, update && upd, " to ")}</span> : null}
                    </div>
                    <div className="font-bold text-slate-900 text-[10px]">
                      <Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} />{l.location ? <>{l.location ? <>{" — "}<Editable value={l.location} onChange={update && (v => upd({ location: v }))} /></> : null}</> : null}
                    </div>
                    <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black" />
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {r.education?.length > 0 && (
          <section data-rs-sec="education" className="space-y-1.5">
            <h3 data-rs-head="1" className="font-bold text-xs text-[#7f1d1d] border-b border-slate-200 pb-1.5 mb-1.5"><Editable value={getSectionTitle(r, "education", "Education and Training")} onChange={update && (v => updateSectionTitle(r, on, "education", v))} /></h3>
            <div className="space-y-2">
              {r.education.map((e, i) => {
                const upd = makeEduUpdater(update, r, i);
                return (
                  <div key={i} className="text-[10px] space-y-0.5">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-black"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} /></span>
                      <span className="text-[9px] text-slate-600">{dateRange(e, update && upd, " – ")}</span>
                    </div>
                    <div className="text-slate-800"><Editable value={e.school} onChange={update && (v => upd({ school: v }))} />{e.location ? <>{" — "}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null}</div>
                    {educationDetails(e, update && upd)}
                  </div>
                );
              })}
            </div>
          </section>
        )}


        {r.projects?.filter(Boolean).length > 0 && (
          <section data-rs-sec="projects" className="space-y-1.5">
            <h3 data-rs-head="1" className="font-bold text-xs text-[#7f1d1d] border-b border-slate-200 pb-1.5 mb-1.5"><Editable value={getSectionTitle(r, "projects", "Projects")} onChange={update && (v => updateSectionTitle(r, on, "projects", v))} /></h3>
            {projectItems(r, update)}
          </section>
        )}

        {r.certifications?.filter(Boolean).length > 0 && (
          <section data-rs-sec="certifications" className="space-y-1.5">
            <h3 data-rs-head="1" className="font-bold text-xs text-[#7f1d1d] border-b border-slate-200 pb-1.5 mb-1.5"><Editable value={getSectionTitle(r, "certifications", "Certifications")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} /></h3>
            {certificationItems(r, update)}
          </section>
        )}

        {/* Custom Sections */}
        {renderStaticCustomSections(r, update, {
          headClass: "font-bold text-xs text-[#7f1d1d] border-b border-slate-200 pb-1.5 mb-1.5",
        })}
      </div>
    </div>
  );
}

/* 9. Slate Frame Modern Sidebar */
function SlateFrameSidebarPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);

  return (
    <div className="bg-white text-black p-6 font-sans text-[10px] leading-snug w-full min-h-[var(--page-h,auto)]" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      <div className="border-[8px] border-[#475569] p-6 min-h-[1050px]">
        <div className="grid grid-cols-[0.34fr_0.66fr] gap-6">
          {/* Left Sidebar */}
          <div className="space-y-4 pr-4 border-r border-slate-200">
            <div className="space-y-1 text-[9.5px] text-slate-800 font-medium">
              {r.email && <Editable as="div" value={r.email} onChange={update && (v => on({ email: v }))} />}
              {r.phone && <Editable as="div" value={r.phone} onChange={update && (v => on({ phone: v }))} />}
              {r.location && <Editable as="div" value={r.location} onChange={update && (v => on({ location: v }))} />}
              {headerLinks(r, update, { as: "div" })}
            </div>

            {r.skills?.some(s => (s.items || []).filter(Boolean).length > 0) && (
              <section data-rs-sec="skills" className="space-y-1.5">
                <h3 data-rs-head="1" className="font-bold text-xs text-slate-900"><Editable value={getSectionTitle(r, "skills", "Skills")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} /></h3>
                {renderSkillsSection({ skills: r.skills, settings: r.settings, update, on, dotColor: "text-slate-900" })}
              </section>
            )}

            {r.education?.length > 0 && (
              <section data-rs-sec="education" className="space-y-1">
                <h3 data-rs-head="1" className="font-bold text-xs text-slate-900"><Editable value={getSectionTitle(r, "education", "Education and Training")} onChange={update && (v => updateSectionTitle(r, on, "education", v))} /></h3>
                {r.education.map((e, i) => {
                  const upd = makeEduUpdater(update, r, i);
                  return (
                    <div key={i} className="text-[9.5px] space-y-0.5">
                      <div className="italic text-slate-600 text-[8.5px]">{dateRange(e, update && upd, " – ")}</div>
                      <div className="font-bold text-black"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} /></div>
                      <div className="font-semibold text-slate-800"><Editable value={e.school} onChange={update && (v => upd({ school: v }))} /></div>
                      {e.location && <div className="text-slate-600 text-[8.5px]"><Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></div>}
                      {educationDetails(e, update && upd)}
                    </div>
                  );
                })}
              </section>
            )}

          </div>

          {/* Right Main Column */}
          <div className="space-y-4">
            <div className="flex items-center gap-3 pb-2 border-b border-slate-200">
              <div className="w-1.5 h-9 bg-teal-600 rounded-sm" />
              <div>
                <Editable as="h1" value={r.name || ""} onChange={update && (v => on({ name: v }))} className="text-3xl font-light text-slate-900 tracking-wide" />
                {r.title && <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-[11px] text-slate-600" />}
              </div>
            </div>

            {r.summary?.trim() && (
              <section data-rs-sec="summary" className="space-y-1">
                <h3 data-rs-head="1" className="font-bold text-xs text-slate-900"><Editable value={getSectionTitle(r, "summary", "Summary")} onChange={update && (v => updateSectionTitle(r, on, "summary", v))} /></h3>
                <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="text-[10px] leading-relaxed text-black whitespace-pre-wrap" />
              </section>
            )}

            {r.experience?.length > 0 && (
              <section data-rs-sec="experience" className="space-y-2">
                <h3 data-rs-head="1" className="font-bold text-xs text-slate-900"><Editable value={getSectionTitle(r, "experience", "Experience")} onChange={update && (v => updateSectionTitle(r, on, "experience", v))} /></h3>
                <div className="space-y-3">
                  {r.experience.map((e, i) => {
                    const upd = makeExpUpdater(update, r, i);
                    return (
                      <div key={i} className="space-y-0.5">
                        <div className="font-bold text-[10.5px] text-black">
                          <Editable value={e.company} onChange={update && (v => upd({ company: v }))} /> - <Editable value={e.role} onChange={update && (v => upd({ role: v }))} />
                        </div>
                        <div className="text-[9px] italic text-slate-600">
                          <Editable value={e.location} onChange={update && (v => upd({ location: v }))} /> • {dateRange(e, update && upd, " - ")}
                        </div>
                        <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black mt-1" />
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {r.leadership && r.leadership.length > 0 && (
              <section data-rs-sec="leadership" className="space-y-2">
                <h3 data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1"><Editable value={getSectionTitle(r, "leadership", "LEADERSHIP EXPERIENCE")} onChange={update && (v => updateSectionTitle(r, on, "leadership", v))} /></h3>
                <div className="space-y-2.5">
                  {r.leadership.map((l, i) => {
                    const upd = makeLeadershipUpdater(update, r, i);
                    return (
                      <div key={i} className="space-y-0.5">
                        <div className="flex justify-between items-center text-[10px]">
                          <span className="font-bold text-black"><Editable value={l.role} onChange={update && (v => upd({ role: v }))} /></span>
                          {l.start || l.end ? <span className="text-[8.5px] text-slate-600">{dateRange(l, update && upd, " to ")}</span> : null}
                        </div>
                        <div className="text-[9.5px] text-slate-800 font-semibold">
                          <Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} />{l.location ? <>{l.location ? <>{" | "}<Editable value={l.location} onChange={update && (v => upd({ location: v }))} /></> : null}</> : null}
                        </div>
                        <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[9.5px] space-y-0.5 text-black" />
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

        {r.projects?.filter(Boolean).length > 0 && (
          <section data-rs-sec="projects" className="space-y-1">
            <h3 data-rs-head="1" className="font-bold text-xs text-slate-900"><Editable value={getSectionTitle(r, "projects", "Projects")} onChange={update && (v => updateSectionTitle(r, on, "projects", v))} /></h3>
            {projectItems(r, update)}
          </section>
        )}

        {r.certifications?.filter(Boolean).length > 0 && (
          <section data-rs-sec="certifications" className="space-y-1">
            <h3 data-rs-head="1" className="font-bold text-xs text-slate-900"><Editable value={getSectionTitle(r, "certifications", "Certifications")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} /></h3>
            {certificationItems(r, update)}
          </section>
        )}

            {/* Custom Sections */}
            {renderStaticCustomSections(r, update, {
              headClass: "font-bold text-xs uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1",
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* 10. Burgundy Boxed Monogram Executive */
function BurgundyBoxedMonogramPreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const initials = getInitials(r.name);

  return (
    <div className="bg-white text-black font-sans text-[10.5px] leading-snug w-full min-h-[var(--page-h,auto)] p-6" style={{ minHeight: "var(--page-h, auto)", fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined, fontFamily: r.settings?.fontFamily || undefined }}>
      {/* Header Banner */}
      <div className="flex items-stretch mb-4">
        {initials && (
          <div className="h-28 w-28 border-2 border-[#7f1d1d] flex flex-col items-center justify-center font-bold text-3xl text-black shrink-0 bg-white">
            <div className="w-8 h-[2px] bg-slate-400 mb-1" />
            <span>{initials}</span>
            <div className="w-8 h-[2px] bg-slate-400 mt-1" />
          </div>
        )}
        <div className="flex-1 bg-[#6b1d1d] text-white p-6 flex flex-col justify-center">
          <Editable as="h1" value={r.name || ""} onChange={update && (v => on({ name: v }))} className="text-2xl font-black tracking-widest uppercase text-white" />
          {r.title && <Editable as="div" value={r.title} onChange={update && (v => on({ title: v }))} className="text-[11px] text-white/85 mt-1" />}
          <div className="h-2 bg-slate-800 w-full mt-2" />
        </div>
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-[0.32fr_0.68fr] gap-6">
        {/* Left Column */}
        <div className="space-y-4">
          <div className="space-y-1.5 text-[9.5px] text-slate-800 font-medium">
            {r.location && (
              <div className="flex items-center gap-2 p-1 border-b border-slate-200">
                <span className="h-5 w-5 rounded bg-[#6b1d1d] text-white flex items-center justify-center text-[10px]">📍</span>
                <Editable value={r.location} onChange={update && (v => on({ location: v }))} />
              </div>
            )}
            {r.phone && (
              <div className="flex items-center gap-2 p-1 border-b border-slate-200">
                <span className="h-5 w-5 rounded bg-[#6b1d1d] text-white flex items-center justify-center text-[10px]">📞</span>
                <Editable value={r.phone} onChange={update && (v => on({ phone: v }))} />
              </div>
            )}
            {r.email && (
              <div className="flex items-center gap-2 p-1 border-b border-slate-200">
                <span className="h-5 w-5 rounded bg-[#6b1d1d] text-white flex items-center justify-center text-[10px]">✉️</span>
                <Editable value={r.email} onChange={update && (v => on({ email: v }))} />
              </div>
            )}
            <div className="px-1 space-y-1 break-words">{headerLinks(r, update, { as: "div" })}</div>
          </div>

          {r.education?.length > 0 && (
            <section data-rs-sec="education" className="space-y-1.5 pt-2">
              <h3 data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1"><Editable value={getSectionTitle(r, "education", "EDUCATION AND TRAINING")} onChange={update && (v => updateSectionTitle(r, on, "education", v))} /></h3>
              {r.education.map((e, i) => {
                const upd = makeEduUpdater(update, r, i);
                return (
                  <div key={i} className="text-[10px] space-y-0.5">
                    <div className="font-bold text-black"><Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} /></div>
                    <div className="text-slate-800"><Editable value={e.school} onChange={update && (v => upd({ school: v }))} />{e.location ? <>{", "}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null}</div>
                    <div className="text-slate-600 text-[9px]">{dateRange(e, update && upd, " – ")}</div>
                    {educationDetails(e, update && upd)}
                  </div>
                );
              })}
            </section>
          )}
        </div>

        {/* Right Main Column */}
        <div className="space-y-4">
          {r.summary?.trim() && (
            <section data-rs-sec="summary" className="space-y-1">
              <h3 data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1"><Editable value={getSectionTitle(r, "summary", "SUMMARY")} onChange={update && (v => updateSectionTitle(r, on, "summary", v))} /></h3>
              <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="text-[10px] leading-relaxed text-black whitespace-pre-wrap" />
            </section>
          )}

          {r.skills?.some(s => (s.items || []).filter(Boolean).length > 0) && (
            <section data-rs-sec="skills" className="space-y-1">
              <h3 data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1"><Editable value={getSectionTitle(r, "skills", "SKILLS")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} /></h3>
              {renderBulletSkills2Col(r.skills, update, "text-[#6b1d1d]", r)}
            </section>
          )}

          {r.experience?.length > 0 && (
            <section data-rs-sec="experience" className="space-y-2">
              <h3 data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1"><Editable value={getSectionTitle(r, "experience", "EXPERIENCE")} onChange={update && (v => updateSectionTitle(r, on, "experience", v))} /></h3>
              <div className="space-y-3">
                {r.experience.map((e, i) => {
                  const upd = makeExpUpdater(update, r, i);
                  return (
                    <div key={i} className="space-y-0.5">
                      <div className="font-bold text-[10.5px] uppercase tracking-wide text-black">
                        <Editable value={e.role} onChange={update && (v => upd({ role: v }))} />
                      </div>
                      <div className="text-[9.5px] text-slate-700 italic">
                        <Editable value={e.company} onChange={update && (v => upd({ company: v }))} />{e.location ? <>{" | "}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null} | {dateRange(e, update && upd, " - ")}
                      </div>
                      <BulletsEditor bullets={e.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black" />
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {r.leadership && r.leadership.length > 0 && (
            <section data-rs-sec="leadership" className="space-y-2">
              <h3 data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1"><Editable value={getSectionTitle(r, "leadership", "LEADERSHIP EXPERIENCE")} onChange={update && (v => updateSectionTitle(r, on, "leadership", v))} /></h3>
              <div className="space-y-3">
                {r.leadership.map((l, i) => {
                  const upd = makeLeadershipUpdater(update, r, i);
                  return (
                    <div key={i} className="space-y-0.5">
                      <div className="font-bold text-[10.5px] uppercase tracking-wide text-black">
                        <Editable value={l.role} onChange={update && (v => upd({ role: v }))} />
                      </div>
                      <div className="text-[9.5px] text-slate-700 italic">
                        <Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} />{l.location ? <>{l.location ? <>{" | "}<Editable value={l.location} onChange={update && (v => upd({ location: v }))} /></> : null}</> : null}{l.start || l.end ? <> | {dateRange(l, update && upd, " - ")}</> : null}
                      </div>
                      <BulletsEditor bullets={l.bullets || []} onChange={update && (v => upd({ bullets: v }))} className="list-disc pl-4 text-[10px] space-y-0.5 text-black" />
                    </div>
                  );
                })}
              </div>
            </section>
          )}


        {r.projects?.filter(Boolean).length > 0 && (
          <section data-rs-sec="projects" className="space-y-1">
            <h3 data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1"><Editable value={getSectionTitle(r, "projects", "PROJECTS")} onChange={update && (v => updateSectionTitle(r, on, "projects", v))} /></h3>
            {projectItems(r, update)}
          </section>
        )}

        {r.certifications?.filter(Boolean).length > 0 && (
          <section data-rs-sec="certifications" className="space-y-1">
            <h3 data-rs-head="1" className="font-bold text-xs uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1"><Editable value={getSectionTitle(r, "certifications", "CERTIFICATIONS")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} /></h3>
            {certificationItems(r, update)}
          </section>
        )}

          {/* Custom Sections */}
          {renderStaticCustomSections(r, update, {
            headClass: "font-serif font-bold text-xs uppercase tracking-wider text-[#6b1d1d] border-b border-slate-300 pb-1",
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------- Christ Template: Official Academic & Corporate Layout ---------- */
function ChristTemplatePreview({ r, update }: { r: ResumeData; update?: UpdateFn }) {
  const on = (patch: Partial<ResumeData>) => update?.(patch);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        on({ photoUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        on({ logoUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const sectionOrder = getNormalizedSectionOrder(r.settings?.sectionOrder, r);

  const renderSection = (key: string) => {
    switch (key) {
      case "summary":
        if (r.summary && r.summary.trim()) {
          return (
            <section key="summary" data-rs-sec="summary" className="mb-3">
              <h3 data-rs-head="1" className="text-[11.5px] font-bold uppercase tracking-wider text-black mb-1.5 font-serif">
                <Editable value={getSectionTitle(r, "summary", "PROFILE SUMMARY")} onChange={update && (v => updateSectionTitle(r, on, "summary", v))} />
              </h3>
              <Editable as="p" multiline value={r.summary} onChange={update && (v => on({ summary: v }))} className="text-[10.5px] leading-relaxed text-black text-justify" />
            </section>
          );
        }
        return null;

      case "skills":
        if (r.skills && r.skills.length > 0) {
          return (
            <section key="skills" data-rs-sec="skills" className="mb-3">
              <h3 data-rs-head="1" className="text-[11.5px] font-bold uppercase tracking-wider text-black mb-1.5 font-serif">
                <Editable value={getSectionTitle(r, "skills", "SKILLS AND COMPETENCIES")} onChange={update && (v => updateSectionTitle(r, on, "skills", v))} />
              </h3>
              {renderSkillsSection({ skills: r.skills, settings: r.settings, update, on, dotColor: "text-black" })}
            </section>
          );
        }
        return null;

      case "education":
        if (r.education && r.education.length > 0) {
          return (
            <section key="education" data-rs-sec="education" className="mb-3">
              <h3 data-rs-head="1" className="text-[11.5px] font-bold uppercase tracking-wider text-black mb-1.5 font-serif">
                <Editable value={getSectionTitle(r, "education", "EDUCATIONAL QUALIFICATION")} onChange={update && (v => updateSectionTitle(r, on, "education", v))} />
              </h3>
              <ul className="list-disc pl-5 space-y-1 text-[10px] text-black">
                {r.education.map((e, i) => {
                  const upd = makeEduUpdater(update, r, i);
                  return (
                    <li key={i} className="leading-snug">
                      <strong className="font-bold text-black">
                        <Editable value={e.degree} onChange={update && (v => upd({ degree: v }))} />
                      </strong>
                      {e.school ? (
                        <span> | <Editable value={e.school} onChange={update && (v => upd({ school: v }))} /></span>
                      ) : null}
                      {e.location ? (
                        <span>{e.location ? <>{" | "}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null}</span>
                      ) : null}
                      {e.details ? (
                        <span> | <Editable value={e.details} onChange={update && (v => upd({ details: v }))} /></span>
                      ) : null}
                      {e.start || e.end ? (
                        <span className="text-slate-700"> | {dateRange(e, update && upd, " – ")}</span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        }
        return null;

      case "leadership":
        if (r.leadership && r.leadership.length > 0) {
          const hasAnyBullets = r.leadership.some(l => l.bullets && l.bullets.length > 0);
          const isTwoCol = !hasAnyBullets && r.leadership.length >= 2;
          return (
            <section key="leadership" data-rs-sec="leadership" className="mb-3">
              <h3 data-rs-head="1" className="text-[11.5px] font-bold uppercase tracking-wider text-black mb-1.5 font-serif">
                <Editable value={getSectionTitle(r, "leadership", "SIGNIFICANT CONTRIBUTIONS")} onChange={update && (v => updateSectionTitle(r, on, "leadership", v))} />
              </h3>
              <ul className={`${isTwoCol ? "grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1" : "space-y-1.5"} list-disc pl-5 text-[10px] text-black`}>
                {r.leadership.map((l, i) => {
                  const upd = makeLeadershipUpdater(update, r, i);
                  return (
                    <li key={i} className="leading-snug">
                      <strong className="font-bold text-black">
                        <Editable
                          value={l.role}
                          onChange={update && (v => upd({ role: v }))}
                        />
                      </strong>
                      {l.organization ? (
                        <span> | <Editable value={l.organization} onChange={update && (v => upd({ organization: v }))} /></span>
                      ) : null}
                      {l.location ? (
                        <span>{l.location ? <>{", "}<Editable value={l.location} onChange={update && (v => upd({ location: v }))} /></> : null}</span>
                      ) : null}
                      {l.start || l.end ? (
                        <span className="text-slate-600"> ({l.start}${l.start && l.end ? " – " : ""}${l.end})</span>
                      ) : null}
                      {l.bullets && l.bullets.length > 0 ? (
                        <div className="mt-0.5 space-y-0.5 pl-2 text-[9.5px]">
                          {l.bullets.map((b, bi) => {
                            return (
                              <div key={bi} className="leading-tight">
                                <Editable
                                  value={b}
                                  onChange={update && (v => {
                                    const newB = [...(l.bullets || [])];
                                    newB[bi] = v;
                                    upd({ bullets: newB });
                                  })}
                                />
                              </div>
                            );
                          })}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        }
        return null;

      case "experience":
        if (r.experience && r.experience.length > 0) {
          return (
            <section key="experience" data-rs-sec="experience" className="mb-3">
              <h3 data-rs-head="1" className="text-[11.5px] font-bold uppercase tracking-wider text-black mb-1.5 font-serif">
                <Editable value={getSectionTitle(r, "experience", "WORK EXPERIENCE")} onChange={update && (v => updateSectionTitle(r, on, "experience", v))} />
              </h3>
              <ul className="list-disc pl-5 space-y-2 text-[10px] text-black">
                {r.experience.map((e, i) => {
                  const upd = makeExpUpdater(update, r, i);
                  return (
                    <li key={i} className="leading-snug">
                      <div className="flex justify-between items-baseline">
                        <span className="font-bold text-black">
                          <Editable value={e.role} onChange={update && (v => upd({ role: v }))} />
                          {e.company ? (
                            <span className="font-semibold text-slate-800"> — <Editable value={e.company} onChange={update && (v => upd({ company: v }))} /></span>
                          ) : null}
                          {e.location ? <span className="font-normal text-slate-600">{e.location ? <>{", "}<Editable value={e.location} onChange={update && (v => upd({ location: v }))} /></> : null}</span> : null}
                        </span>
                        {e.start || e.end ? (
                          <span className="text-[9.5px] text-slate-600 shrink-0 whitespace-nowrap ml-2">
                            {dateRange(e, update && upd, " – ")}
                          </span>
                        ) : null}
                      </div>
                      {e.bullets && e.bullets.length > 0 ? (
                        <BulletsEditor
                          bullets={e.bullets}
                          onChange={update && (v => upd({ bullets: v }))}
                          className="list-disc pl-4 mt-1 text-[9.5px] space-y-0.5"
                        />
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        }
        return null;

      case "projects":
        if (r.projects && r.projects.length > 0) {
          return (
            <section key="projects" data-rs-sec="projects" className="mb-3">
              <h3 data-rs-head="1" className="text-[11.5px] font-bold uppercase tracking-wider text-black mb-1.5 font-serif">
                <Editable value={getSectionTitle(r, "projects", "PROJECTS & RESEARCH")} onChange={update && (v => updateSectionTitle(r, on, "projects", v))} />
              </h3>
              <ul className="list-disc pl-5 space-y-1.5 text-[10px] text-black">
                {r.projects.map((p, i) => {
                  const upd = makeProjUpdater(update, r, i);
                  return (
                    <li key={i} className="leading-snug">
                      <strong className="font-bold text-black">
                        <Editable value={p.name} onChange={update && (v => upd({ name: v }))} />
                      </strong>
                      {p.tech ? (
                        <span className="text-slate-700 italic"> — <Editable value={p.tech} onChange={update && (v => upd({ tech: v }))} /></span>
                      ) : null}
                      {p.bullets && p.bullets.length > 0 ? (
                        <div className="mt-0.5 space-y-0.5 pl-2 text-[9.5px]">
                          {p.bullets.map((b, bi) => (
                            <div key={bi} className="leading-tight">
                              <Editable
                                value={b}
                                onChange={update && (v => {
                                  const newB = [...(p.bullets || [])];
                                  newB[bi] = v;
                                  upd({ bullets: newB });
                                })}
                              />
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        }
        return null;

      case "certifications":
        if (r.certifications && r.certifications.length > 0) {
          return (
            <section key="certifications" data-rs-sec="certifications" className="mb-3">
              <h3 data-rs-head="1" className="text-[11.5px] font-bold uppercase tracking-wider text-black mb-1.5 font-serif">
                <Editable value={getSectionTitle(r, "certifications", "CERTIFICATIONS & AWARDS")} onChange={update && (v => updateSectionTitle(r, on, "certifications", v))} />
              </h3>
              <ul className="list-disc pl-5 space-y-1 text-[10px] text-black">
                {r.certifications.map((c, i) => (
                  <li key={i} className="leading-snug">
                    <Editable
                      value={c}
                      onChange={update && (v => {
                        const next = [...r.certifications];
                        next[i] = v;
                        on({ certifications: next.filter(Boolean) });
                      })}
                    />
                  </li>
                ))}
              </ul>
            </section>
          );
        }
        return null;

      default: {
        const custom = getCustomSectionFromKey(r, key);
        if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
          const upd = makeCustomSectionUpdater(update, r, custom.idx);
          return (
            <section key={key} data-rs-sec="custom" className="mb-3">
              <h3 data-rs-head="1" className="text-[11.5px] font-bold uppercase tracking-wider text-black mb-1.5 font-serif">
                <Editable value={custom.sec.title || "CUSTOM SECTION"} onChange={update && (v => upd({ title: v }))} />
              </h3>
              {custom.sec.bullets && custom.sec.bullets.length > 0 ? (
                <ul className="list-disc pl-5 space-y-1 text-[10px] text-black">
                  {custom.sec.bullets.map((b, bi) => {
                    return (
                      <li key={bi} className="leading-snug">
                        <Editable
                          value={b}
                          onChange={update && (v => {
                            const newB = [...(custom.sec.bullets || [])];
                            newB[bi] = v;
                            upd({ bullets: newB, content: newB.join("\n") });
                          })}
                        />
                      </li>
                    );
                  })}
                </ul>
              ) : custom.sec.content ? (
                <Editable as="p" multiline value={custom.sec.content} onChange={update && (v => upd({ content: v, bullets: v.split("\n").filter(Boolean) }))} className="text-[10.5px] leading-relaxed text-black text-justify mb-1" />
              ) : null}
            </section>
          );
        }
        return null;
      }
    }
  };

  const photoWidth = r.settings?.photoSize || 85;
  const photoHeight = Math.round(photoWidth * 1.28);
  const logoWidth = r.settings?.logoSize || 120;
  const logoMaxHeight = Math.round(logoWidth * 0.38);

  const photoOffsetX = r.settings?.photoOffsetX || 0;
  const photoOffsetY = r.settings?.photoOffsetY || 0;
  const logoOffsetX = r.settings?.logoOffsetX || 0;
  const logoOffsetY = r.settings?.logoOffsetY || 0;
  const photoAlign = r.settings?.photoAlign || "right";
  const logoAlign = r.settings?.logoAlign || "right";

  const hasPhoto = Boolean(r.photoUrl);
  const hasLogo = Boolean(r.logoUrl);

  const isPhotoMoved = photoOffsetX !== 0 || photoOffsetY !== 0;
  const isLogoMoved = logoOffsetX !== 0 || logoOffsetY !== 0;

  // Floating overlay badge toolbar for Logo
  const renderLogoToolbar = () => (
    <div className="preview-only-badge absolute top-full mt-2 right-0 bg-neutral-900/95 text-white px-3 py-2 rounded-xl shadow-2xl border border-white/20 backdrop-blur-md opacity-0 group-hover/logo:opacity-100 transition-all duration-150 pointer-events-none group-hover/logo:pointer-events-auto z-50 min-w-[240px] flex flex-col items-center gap-2">
      <div className="flex items-center justify-between w-full border-b border-white/10 pb-1.5 gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            window.dispatchEvent(new CustomEvent("rs-open-cropper", { detail: { type: "logo", src: r.logoUrl } }));
          }}
          className="px-2 py-0.5 text-[9px] bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded flex items-center gap-1 shadow cursor-pointer"
        >
          ✂ Crop
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Reduce logo size"
            onClick={(e) => {
              e.stopPropagation();
              const current = r.settings?.logoSize || 120;
              on({ settings: { ...r.settings, logoSize: Math.max(40, current - 15) } });
            }}
            className="h-5 w-5 bg-white/10 hover:bg-white text-white hover:text-black rounded text-[10px] font-bold flex items-center justify-center cursor-pointer"
          >−</button>
          <span className="text-[9px] text-emerald-400 font-mono font-bold px-1">{logoWidth}px</span>
          <button
            type="button"
            title="Increase logo size"
            onClick={(e) => {
              e.stopPropagation();
              const current = r.settings?.logoSize || 120;
              on({ settings: { ...r.settings, logoSize: Math.min(300, current + 15) } });
            }}
            className="h-5 w-5 bg-white/10 hover:bg-white text-white hover:text-black rounded text-[10px] font-bold flex items-center justify-center cursor-pointer"
          >+</button>
        </div>
      </div>
      <div className="flex items-center justify-between w-full border-b border-white/10 pb-1.5 gap-1">
        <span className="text-[8.5px] text-zinc-400 font-medium">Position:</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Move Left"
            onClick={(e) => {
              e.stopPropagation();
              on({ settings: { ...r.settings, logoOffsetX: logoOffsetX - 10 } });
            }}
            className="h-5 w-5 bg-white/10 hover:bg-emerald-500 text-white rounded text-[9px] flex items-center justify-center cursor-pointer"
          >◀</button>
          <button
            type="button"
            title="Move Up"
            onClick={(e) => {
              e.stopPropagation();
              on({ settings: { ...r.settings, logoOffsetY: logoOffsetY - 10 } });
            }}
            className="h-5 w-5 bg-white/10 hover:bg-emerald-500 text-white rounded text-[9px] flex items-center justify-center cursor-pointer"
          >▲</button>
          <button
            type="button"
            title="Move Down"
            onClick={(e) => {
              e.stopPropagation();
              on({ settings: { ...r.settings, logoOffsetY: logoOffsetY + 10 } });
            }}
            className="h-5 w-5 bg-white/10 hover:bg-emerald-500 text-white rounded text-[9px] flex items-center justify-center cursor-pointer"
          >▼</button>
          <button
            type="button"
            title="Move Right"
            onClick={(e) => {
              e.stopPropagation();
              on({ settings: { ...r.settings, logoOffsetX: logoOffsetX + 10 } });
            }}
            className="h-5 w-5 bg-white/10 hover:bg-emerald-500 text-white rounded text-[9px] flex items-center justify-center cursor-pointer"
          >▶</button>
          <button
            type="button"
            title="Reset Position"
            onClick={(e) => {
              e.stopPropagation();
              on({ settings: { ...r.settings, logoOffsetX: 0, logoOffsetY: 0 } });
            }}
            className="h-5 px-1 bg-white/10 hover:bg-white text-zinc-300 hover:text-black rounded text-[8px] flex items-center justify-center cursor-pointer"
          >↺ 0,0</button>
        </div>
      </div>
      <div className="flex items-center justify-end w-full gap-1.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            logoInputRef.current?.click();
          }}
          className="px-2 py-0.5 text-[8.5px] bg-white/20 hover:bg-white text-white hover:text-black font-bold rounded transition-colors cursor-pointer"
        >Change</button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            on({ logoUrl: "" });
          }}
          className="px-2 py-0.5 text-[8.5px] bg-red-600/80 hover:bg-red-600 text-white font-bold rounded transition-colors cursor-pointer"
        >Remove</button>
      </div>
    </div>
  );

  // Floating overlay badge toolbar for Photo
  const renderPhotoToolbar = () => (
    <div className="preview-only-badge absolute top-full mt-2 right-0 bg-neutral-900/95 text-white px-3 py-2 rounded-xl shadow-2xl border border-white/20 backdrop-blur-md opacity-0 group-hover/photo:opacity-100 transition-all duration-150 pointer-events-none group-hover/photo:pointer-events-auto z-50 min-w-[240px] flex flex-col items-center gap-2">
      <div className="flex items-center justify-between w-full border-b border-white/10 pb-1.5 gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            window.dispatchEvent(new CustomEvent("rs-open-cropper", { detail: { type: "photo", src: r.photoUrl } }));
          }}
          className="px-2 py-0.5 text-[9px] bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded flex items-center gap-1 shadow cursor-pointer"
        >
          ✂ Crop
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Reduce photo size"
            onClick={(e) => {
              e.stopPropagation();
              const current = r.settings?.photoSize || 85;
              on({ settings: { ...r.settings, photoSize: Math.max(40, current - 10) } });
            }}
            className="h-5 w-5 bg-white/10 hover:bg-white text-white hover:text-black rounded text-[10px] font-bold flex items-center justify-center cursor-pointer"
          >−</button>
          <span className="text-[9px] text-emerald-400 font-mono font-bold px-1">{photoWidth}px</span>
          <button
            type="button"
            title="Increase photo size"
            onClick={(e) => {
              e.stopPropagation();
              const current = r.settings?.photoSize || 85;
              on({ settings: { ...r.settings, photoSize: Math.min(200, current + 10) } });
            }}
            className="h-5 w-5 bg-white/10 hover:bg-white text-white hover:text-black rounded text-[10px] font-bold flex items-center justify-center cursor-pointer"
          >+</button>
        </div>
      </div>
      <div className="flex items-center justify-between w-full border-b border-white/10 pb-1.5 gap-1">
        <span className="text-[8.5px] text-zinc-400 font-medium">Position:</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Move Left"
            onClick={(e) => {
              e.stopPropagation();
              on({ settings: { ...r.settings, photoOffsetX: photoOffsetX - 10 } });
            }}
            className="h-5 w-5 bg-white/10 hover:bg-emerald-500 text-white rounded text-[9px] flex items-center justify-center cursor-pointer"
          >◀</button>
          <button
            type="button"
            title="Move Up"
            onClick={(e) => {
              e.stopPropagation();
              on({ settings: { ...r.settings, photoOffsetY: photoOffsetY - 10 } });
            }}
            className="h-5 w-5 bg-white/10 hover:bg-emerald-500 text-white rounded text-[9px] flex items-center justify-center cursor-pointer"
          >▲</button>
          <button
            type="button"
            title="Move Down"
            onClick={(e) => {
              e.stopPropagation();
              on({ settings: { ...r.settings, photoOffsetY: photoOffsetY + 10 } });
            }}
            className="h-5 w-5 bg-white/10 hover:bg-emerald-500 text-white rounded text-[9px] flex items-center justify-center cursor-pointer"
          >▼</button>
          <button
            type="button"
            title="Move Right"
            onClick={(e) => {
              e.stopPropagation();
              on({ settings: { ...r.settings, photoOffsetX: photoOffsetX + 10 } });
            }}
            className="h-5 w-5 bg-white/10 hover:bg-emerald-500 text-white rounded text-[9px] flex items-center justify-center cursor-pointer"
          >▶</button>
          <button
            type="button"
            title="Reset Position"
            onClick={(e) => {
              e.stopPropagation();
              on({ settings: { ...r.settings, photoOffsetX: 0, photoOffsetY: 0 } });
            }}
            className="h-5 px-1 bg-white/10 hover:bg-white text-zinc-300 hover:text-black rounded text-[8px] flex items-center justify-center cursor-pointer"
          >↺ 0,0</button>
        </div>
      </div>
      <div className="flex items-center justify-end w-full gap-1.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            photoInputRef.current?.click();
          }}
          className="px-2 py-0.5 text-[8.5px] bg-white/20 hover:bg-white text-white hover:text-black font-bold rounded transition-colors cursor-pointer"
        >Change</button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            on({ photoUrl: "" });
          }}
          className="px-2 py-0.5 text-[8.5px] bg-red-600/80 hover:bg-red-600 text-white font-bold rounded transition-colors cursor-pointer"
        >Remove</button>
      </div>
    </div>
  );

  return (
    <div
      className="bg-white text-black p-8 shadow-elegant rounded-none font-serif text-[10.5px] leading-normal relative overflow-visible"
      style={{
        minHeight: "var(--page-h, auto)",
        fontSize: r.settings?.fontSize ? `${r.settings.fontSize}px` : undefined,
        fontFamily: r.settings?.fontFamily || "'Times New Roman', Times, Georgia, serif",
      }}
    >
      {/* Hidden file inputs for photo and logo */}
      {update && (
        <>
          <input
            ref={photoInputRef}
            type="file"
            accept="image/png,image/jpeg,image/jpg,image/webp"
            className="hidden"
            onChange={handlePhotoUpload}
          />
          <input
            ref={logoInputRef}
            type="file"
            accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml"
            className="hidden"
            onChange={handleLogoUpload}
          />
        </>
      )}

      {/* FLOATING LAYER: If Logo is moved to custom coordinates */}
      {hasLogo && isLogoMoved && (
        <div
          className="absolute group/logo transition-transform"
          style={{
            top: "32px",
            [logoAlign === "left" ? "left" : "right"]: "32px",
            transform: `translate(${logoOffsetX}px, ${logoOffsetY}px)`,
            zIndex: 30,
            maxWidth: `${logoWidth}px`,
          }}
        >
          <img
            src={r.logoUrl}
            alt="Logo"
            className="object-contain"
            style={{ width: `${logoWidth}px`, maxHeight: `${logoMaxHeight}px` }}
          />
          {update && renderLogoToolbar()}
        </div>
      )}

      {/* FLOATING LAYER: If Photo is moved to custom coordinates */}
      {hasPhoto && isPhotoMoved && (
        <div
          className="absolute group/photo border border-black bg-slate-100 overflow-visible shadow-xs transition-transform"
          style={{
            top: hasLogo && logoAlign !== "left" && !isLogoMoved ? "76px" : "32px",
            [photoAlign === "left" ? "left" : "right"]: "32px",
            transform: `translate(${photoOffsetX}px, ${photoOffsetY}px)`,
            zIndex: 30,
            width: `${photoWidth}px`,
            height: `${photoHeight}px`,
          }}
        >
          <img src={r.photoUrl} alt={r.name || "Photo"} className="w-full h-full object-cover" />
          {update && renderPhotoToolbar()}
        </div>
      )}

      {/* TOP HEADER */}
      <div className="flex justify-between items-start gap-4 mb-3 pb-2.5 border-b border-black relative" style={{ borderBottom: "1.5px solid #000" }}>
        {/* Left Side Media (if Left-Aligned & not custom moved) */}
        {((hasLogo && logoAlign === "left" && !isLogoMoved) || (hasPhoto && photoAlign === "left" && !isPhotoMoved)) && (
          <div className="flex flex-col items-start shrink-0 gap-2">
            {hasLogo && logoAlign === "left" && !isLogoMoved && (
              <div
                className="relative group/logo transition-transform"
                style={{
                  maxWidth: `${logoWidth}px`,
                  position: "relative",
                  zIndex: 10,
                }}
              >
                <img
                  src={r.logoUrl}
                  alt="Logo"
                  className="object-contain"
                  style={{ width: `${logoWidth}px`, maxHeight: `${logoMaxHeight}px` }}
                />
                {update && renderLogoToolbar()}
              </div>
            )}

            {hasPhoto && photoAlign === "left" && !isPhotoMoved && (
              <div
                className="relative group/photo border border-black bg-slate-100 overflow-visible shadow-xs shrink-0 transition-transform"
                style={{
                  width: `${photoWidth}px`,
                  height: `${photoHeight}px`,
                  position: "relative",
                  zIndex: 10,
                }}
              >
                <img src={r.photoUrl} alt={r.name || "Photo"} className="w-full h-full object-cover" />
                {update && renderPhotoToolbar()}
              </div>
            )}
          </div>
        )}

        {/* Center / Main Column: Name, Subtitle Line, Contact info */}
        <div className="flex-1 min-w-0">
          <h1 className="text-3xl font-extrabold text-black tracking-tight leading-none mb-1 font-serif">
            <Editable value={r.name || "Your Name"} onChange={update && (v => on({ name: v }))} />
          </h1>

          {/* Subheader Line */}
          <div className="text-[10.5px] font-bold text-black mt-1 mb-1.5 leading-snug">
            <Editable
              value={r.title || (r.education?.[0] ? `${r.education[0].degree} | ${r.education[0].school}${r.education[0].details ? ` | ${r.education[0].details}` : ""}` : "")}
              onChange={update && (v => on({ title: v }))}
              placeholder="Degree / Specialization | Date Range | Institution | Score"
            />
          </div>

          {/* Contact Details (Stacked) */}
          <div className="space-y-0.5 text-[10px] text-black">
            {r.email ? (
              <div className="flex items-baseline gap-1">
                <span className="font-bold">Email:</span>
                <Editable value={r.email} onChange={update && (v => on({ email: v }))} />
              </div>
            ) : update ? (
              <div className="flex items-baseline gap-1 text-slate-500">
                <span className="font-bold text-black">Email:</span>
                <Editable value={r.email} onChange={v => on({ email: v })} placeholder="your.email@example.com" />
              </div>
            ) : null}

            {r.links && r.links.length > 0 ? (
              r.links.map((l, i) => (
                <div key={i} className="flex items-baseline gap-1">
                  <span className="font-bold">{l.label || "LinkedIn"}:</span>
                  <Editable
                    value={l.url}
                    onChange={update && (v => on({ links: r.links.map((x, j) => j === i ? { ...x, url: v } : x) }))}
                  />
                </div>
              ))
            ) : update ? (
              <div className="flex items-baseline gap-1 text-slate-500">
                <span className="font-bold text-black">LinkedIn:</span>
                <Editable value="" onChange={v => on({ links: [{ label: "LinkedIn", url: v }] })} placeholder="linkedin.com/in/yourname" />
              </div>
            ) : null}

            {r.phone ? (
              <div className="flex items-baseline gap-1">
                <span className="font-bold">Phone:</span>
                <Editable value={r.phone} onChange={update && (v => on({ phone: v }))} />
              </div>
            ) : update ? (
              <div className="flex items-baseline gap-1 text-slate-500">
                <span className="font-bold text-black">Phone:</span>
                <Editable value={r.phone} onChange={v => on({ phone: v })} placeholder="+91 9876543210" />
              </div>
            ) : null}

            {r.location ? (
              <div className="flex items-baseline gap-1">
                <span className="font-bold">Location:</span>
                <Editable value={r.location} onChange={update && (v => on({ location: v }))} />
              </div>
            ) : null}
          </div>
        </div>

        {/* Right Column: In-flow Logo & Photo when not moved to custom coordinates */}
        <div className="flex flex-col items-end shrink-0 gap-1.5">
          {/* In-flow Logo */}
          {hasLogo && logoAlign !== "left" && !isLogoMoved ? (
            <div
              className="relative group/logo transition-transform"
              style={{
                maxWidth: `${logoWidth}px`,
                position: "relative",
                zIndex: 10,
              }}
            >
              <img
                src={r.logoUrl}
                alt="Logo"
                className="object-contain"
                style={{ width: `${logoWidth}px`, maxHeight: `${logoMaxHeight}px` }}
              />
              {update && renderLogoToolbar()}
            </div>
          ) : (!hasLogo && update && !isLogoMoved) ? (
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="preview-only-badge text-[9px] text-slate-500 hover:text-black border border-dashed border-slate-300 hover:border-slate-500 px-2 py-0.5 rounded font-sans transition-colors"
              title="Attach university or company logo"
            >
              + Attach Logo (Optional)
            </button>
          ) : null}

          {/* In-flow Photo Box */}
          {hasPhoto && photoAlign !== "left" && !isPhotoMoved ? (
            <div
              className="relative group/photo border border-black bg-slate-100 overflow-visible shadow-xs shrink-0 transition-transform"
              style={{
                width: `${photoWidth}px`,
                height: `${photoHeight}px`,
                position: "relative",
                zIndex: 10,
              }}
            >
              <img src={r.photoUrl} alt={r.name || "Photo"} className="w-full h-full object-cover" />
              {update && renderPhotoToolbar()}
            </div>
          ) : (!hasPhoto && update && !isPhotoMoved) ? (
            <div
              role="button"
              tabIndex={0}
              onClick={() => photoInputRef.current?.click()}
              style={{ width: `${photoWidth}px`, height: `${photoHeight}px` }}
              className="preview-only-badge border border-dashed border-slate-400 hover:border-black bg-slate-50 hover:bg-slate-100 flex flex-col items-center justify-center cursor-pointer transition-colors p-2 text-center shrink-0"
              title="Click to attach your photo"
            >
              <div className="text-[16px] mb-0.5">📷</div>
              <div className="text-[9.5px] font-sans font-bold text-slate-700">Attach Photo</div>
              <div className="text-[8px] font-sans text-slate-500">(Optional)</div>
            </div>
          ) : null}
        </div>
      </div>

      {/* BODY SECTIONS */}
      <div className="space-y-1">
        {sectionOrder.map(key => renderSection(key))}
      </div>
    </div>
  );
}

/** Scaled mini preview component for template pickers and cards (memoized with CSS content-visibility for ultra-fast rendering) */
export const TemplateMiniPreview = React.memo(function TemplateMiniPreview({
  template,
  data,
  className = "",
  scale = 0.25,
}: {
  template: TemplateId;
  data?: ResumeData;
  className?: string;
  scale?: number;
}) {
  const resume = data || SAMPLE_RESUME_DATA;
  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-white select-none pointer-events-none rounded flex items-start justify-center ${className}`}
    >
      <div
        className="shrink-0"
        style={{
          width: "794px",
          minHeight: "1123px",
          transform: `scale(${scale})`,
          transformOrigin: "top center",
        }}
      >
        <ResumePreview template={template} data={resume} isMini={true} />
      </div>
    </div>
  );
});

/* ---------- Per-section styling (works across every template) ---------- */
const SECTION_MATCHERS: { key: ResumeSectionKey; re: RegExp }[] = [
  { key: "summary", re: /^(summary|profile|about|professional summary)$/i },
  { key: "experience", re: /^(experience|work experience|professional experience|employment)$/i },
  { key: "leadership", re: /^(leadership experience|leadership|volunteer experience|community leadership|extracurricular activities|activities|leadership & activities|significant contributions|key contributions|contributions|positions of responsibility|positions held|student leadership)$/i },
  { key: "education", re: /^(education|academics|education and training)$/i },
  { key: "skills", re: /^(skills|key skills.*|core skills|technical skills|skills & optimization)$/i },
  { key: "projects", re: /^(projects|selected projects|key projects)$/i },
  { key: "certifications", re: /^(certifications|licenses|courses|certificates)$/i },
];

export function tagSections(root: HTMLElement | null, customTitles?: Partial<Record<string, string>>) {
  if (!root) return;
  const headings = Array.from(root.querySelectorAll<HTMLElement>("h1, h2, h3, [data-rs-head], section > div:first-child"));
  for (const el of headings) {
    const txt = (el.textContent || "").trim();
    if (!txt || txt.length > 50) continue;

    // Check user custom titles first
    let matchKey: ResumeSectionKey | null = null;
    if (customTitles) {
      for (const [key, title] of Object.entries(customTitles)) {
        if (title && txt.toLowerCase() === title.trim().toLowerCase()) {
          matchKey = key as ResumeSectionKey;
          break;
        }
      }
    }
    if (!matchKey) {
      const match = SECTION_MATCHERS.find(m => m.re.test(txt));
      if (match) matchKey = match.key;
    }
    if (!matchKey) continue;

    el.setAttribute("data-rs-head", "1");
    const container = el.closest("section");
    if (container && container !== root) {
      container.setAttribute("data-rs-sec", matchKey);
    }
  }
}

/** Templates whose sections are written in a fixed arrangement; a chosen order is applied with CSS inside each column. */
const FIXED_LAYOUT_TEMPLATES = new Set<TemplateId>([
  "monogram-blue-frame", "emerald-timeline", "hexagon-editorial", "slate-node-timeline", "centered-dual-column",
  "teal-duo-banner", "taupe-header-split", "amber-ribbon", "slate-frame-sidebar", "burgundy-boxed-monogram",
]);

function sectionOrderCss(scope: string, r: ResumeData) {
  const order = getChosenSectionOrder(r);
  if (!order) return "";
  const rules = [`${scope} :has(> [data-rs-sec]) { display: flex !important; flex-direction: column !important; }`];
  order.forEach((key, i) => {
    rules.push(`${scope} [data-rs-sec="${key}"], ${scope} [data-rs-key="${key}"] { order: ${i + 1} !important; }`);
  });
  return rules.join("\n");
}

const LARGE_TEXT_SIZES: [string, number][] = [
  ["text-lg", 18], ["text-xl", 20], ["text-2xl", 24], ["text-3xl", 30],
  ...[16, 20, 22, 24, 26, 28, 36].map((px): [string, number] => [`text-\\[${px}px\\]`, px]),
];

function sectionCss(scope: string, settings?: ResumeSettings, template?: TemplateId, r?: ResumeData) {
  const baseRules: string[] = [
    `${scope}.resume-root-container, ${scope}.resume-page-sheet, ${scope} .resume-root-container, ${scope} .resume-page-sheet { display: flex !important; flex-direction: column !important; min-height: var(--page-h, 1123px) !important; border-radius: 0 !important; }`,
    `${scope} [data-rs-export], ${scope} > div > div:first-child, ${scope} .rounded-lg, ${scope} .rounded-xl, ${scope} .rounded-2xl { border-radius: 0 !important; }`,
    `${scope} [data-color-target="sidebar"] { min-height: 100% !important; }`,
    `${scope} ul.list-disc { list-style-type: none !important; list-style: none !important; padding-left: 0 !important; }`,
    `${scope} ul.list-disc > li { position: relative !important; list-style-type: none !important; list-style: none !important; padding-left: 0.95rem !important; line-height: inherit !important; }`,
    `${scope} ul.list-disc > li::before { content: "•" !important; position: absolute !important; left: 0.1rem !important; top: 0 !important; line-height: inherit !important; font-size: 1.1em !important; color: inherit !important; display: inline-block !important; vertical-align: baseline !important; pointer-events: none !important; }`,
    `${scope} ul.list-disc > li.no-bullet::before, ${scope} ul.list-disc > li.list-none::before { display: none !important; content: "" !important; }`,
    `${scope} ul.list-disc > li.no-bullet, ${scope} ul.list-disc > li.list-none { padding-left: 0 !important; }`,
    `${scope} [data-rs-head], ${scope} h2, ${scope} h3 { display: block !important; line-height: 1.35 !important; }`,
    `${scope} ::selection, ${scope} *::selection { background: rgba(59, 130, 246, 0.22) !important; color: inherit !important; }`,
    `${scope} span[style*="background-color"], ${scope} font[style*="background-color"], ${scope} mark { display: inline-block !important; vertical-align: baseline !important; line-height: 1.15 !important; border-radius: 2px !important; padding: 0 1.5px !important; }`,
  ];
  if (r && template && FIXED_LAYOUT_TEMPLATES.has(template)) baseRules.push(sectionOrderCss(scope, r));
  if (!settings) return baseRules.join("\n");
  const sections = settings.sections;

  if (settings.fontFamily) {
    baseRules.push(`${scope}, ${scope} * { font-family: ${settings.fontFamily} !important; }`);
  }
  if (settings.primaryColor) {
    baseRules.push(`${scope} [data-rs-head] { color: ${settings.primaryColor} !important; border-color: ${settings.primaryColor} !important; }`);
    baseRules.push(`${scope} .text-primary, ${scope} .text-emerald-800, ${scope} .text-sky-700, ${scope} .text-indigo-700, ${scope} .text-teal-700, ${scope} .text-amber-800 { color: ${settings.primaryColor} !important; }`);
    baseRules.push(`${scope} .border-primary, ${scope} .border-emerald-800, ${scope} .border-sky-200, ${scope} .border-sky-300, ${scope} .border-indigo-600, ${scope} .border-teal-600, ${scope} .border-amber-600 { border-color: ${settings.primaryColor} !important; }`);
  }
  if (settings.headerBg) {
    baseRules.push(`${scope} [data-color-target="header"], ${scope} .bg-slate-800, ${scope} .bg-slate-900, ${scope} .bg-indigo-900, ${scope} .bg-emerald-900, ${scope} .bg-teal-900 { background-color: ${settings.headerBg} !important; }`);
  }
  if (settings.sidebarBg) {
    baseRules.push(`${scope} [data-color-target="sidebar"], ${scope} .bg-emerald-800, ${scope} .bg-teal-800 { background-color: ${settings.sidebarBg} !important; }`);
  }
  if (settings.fontSize) {
    baseRules.push(`${scope} p, ${scope} li, ${scope} div:not([data-rs-head]):not(h1):not(h2):not(h3), ${scope} span:not([data-rs-head]) { font-size: ${settings.fontSize}px; }`);
  }
  if (settings.fontSize) {
    // The name and other large text keep their designed size and grow with the text-size setting.
    for (const [cls, px] of LARGE_TEXT_SIZES) {
      const c = `.${cls}`.repeat(3);
      baseRules.push(`${scope} ${c} { font-size: ${+(px * settings.fontSize / 11).toFixed(2)}px; }`);
      baseRules.push(`${scope} ${c} span, ${scope} ${c} div { font-size: inherit; }`);
    }
  }
  if (settings.lineSpacing) {
    baseRules.push(`${scope} p, ${scope} li, ${scope} .resume-root-container { line-height: ${settings.lineSpacing} !important; }`);
  }
  if (settings.headingSize) {
    baseRules.push(`${scope} h2, ${scope} h3, ${scope} [data-rs-head] { font-size: ${settings.headingSize}px !important; line-height: 1.3 !important; }`);
  }
  const sSpacing = settings.sectionSpacing ?? 16;
  const sTop = Math.max(0, Math.round(sSpacing * 0.75));
  const sBottom = Math.max(0, Math.round(sSpacing * 0.55));
  const headTop = Math.max(2, Math.round(sSpacing * 0.35));
  const headBottom = Math.max(2, Math.round(sSpacing * 0.45));
  baseRules.push(`${scope} section, ${scope} [data-rs-sec], ${scope} [data-sortable-section] { margin-top: ${sTop}px !important; margin-bottom: ${sBottom}px !important; }`);
  baseRules.push(`${scope} section:first-of-type, ${scope} [data-rs-sec]:first-of-type, ${scope} [data-sortable-section]:first-child { margin-top: 0 !important; }`);
  baseRules.push(`${scope} [data-rs-head], ${scope} section > h2, ${scope} section > h3 { padding-top: ${headTop}px !important; margin-top: ${headTop}px !important; margin-bottom: ${headBottom}px !important; }`);
  if (settings.paragraphSpacing != null) {
    baseRules.push(`${scope} p, ${scope} [data-rs-sec] > p, ${scope} ul.space-y-1 > *, ${scope} ul.space-y-2 > * { margin-bottom: ${settings.paragraphSpacing}px !important; }`);
  }
  if (settings.paragraphIndent != null && settings.paragraphIndent > 0) {
    baseRules.push(`${scope} p, ${scope} li { text-indent: ${settings.paragraphIndent}px; }`);
  }
  if (settings.marginTopBottom != null || settings.marginSide != null) {
    const tb = settings.marginTopBottom ?? 0;
    const lr = settings.marginSide ?? 0;
    if (tb > 0 || lr > 0) {
      baseRules.push(`${scope} .resume-page-sheet, ${scope} > div > div:first-child { padding-top: ${tb}px !important; padding-bottom: ${tb}px !important; padding-left: ${lr}px !important; padding-right: ${lr}px !important; }`);
    }
  }

  const rule = (sel: string, s?: SectionStyle) => {
    if (!s) return "";
    const decls = [
      s.fontSize ? `font-size:${s.fontSize}px !important` : "",
      s.fontFamily ? `font-family:${s.fontFamily} !important` : "",
      s.bold === true ? "font-weight:700 !important" : s.bold === false ? "font-weight:400 !important" : "",
      s.italic ? "font-style:italic !important" : "",
      s.letterSpacing != null ? `letter-spacing:${s.letterSpacing}px !important` : "",
    ].filter(Boolean).join(";");
    return decls ? `${sel},${sel} * {${decls}}` : "";
  };
  const body = (["summary", "experience", "leadership", "education", "skills", "projects", "certifications", "custom"] as ResumeSectionKey[])
    .map(k => rule(`${scope} [data-rs-sec="${k}"]`, sections?.[k]))
    .join("\n");
  // headings last so they win over section body rules
  const headingRule = rule(`${scope} [data-rs-head]`, sections?.headings);

  return `${baseRules.join("\n")}\n${body}\n${headingRule}`;
}

export function ResumePreview({
  template, data, onChange, isMini = false, isExport = false,
  onUndo, onRedo, canUndo, canRedo,
}: {
  template: TemplateId;
  data: ResumeData;
  onChange?: (data: ResumeData) => void;
  isMini?: boolean;
  isExport?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
}) {
  const update: UpdateFn = (!isMini && !isExport && onChange) ? (patch) => {
    const hidden = data.settings?.hiddenSections || [];
    const hiddenCustom = patch.customSections ? (data.customSections || []).filter(cs => isCustomSectionHidden(cs, hidden)) : [];
    onChange({
      ...data,
      ...patch,
      ...(hiddenCustom.length ? { customSections: [...patch.customSections!, ...hiddenCustom] } : {}),
    });
  } : undefined;
  const shown = React.useMemo(() => withoutHiddenSections(data), [data]);
  const rootRef = useRef<HTMLDivElement>(null);
  const scopeId = React.useId().replace(/[:]/g, "");
  const [contextMenu, setContextMenu] = useState<ContextMenuPosition | null>(null);
  const [copiedFormat, setCopiedFormat] = useState<TextFormat | null>(null);
  const [colorPrompt, setColorPrompt] = useState<{
    isOpen: boolean;
    targetKey: "headerBg" | "sidebarBg" | "primaryColor" | "accentColor";
    label: string;
    currentColor: string;
  } | null>(null);
  const [totalPageHeight, setTotalPageHeight] = useState(A4_HEIGHT_PX);

  React.useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el || isMini) return;

    const measure = () => {
      el.style.minHeight = `${A4_HEIGHT_PX}px`;
      el.style.setProperty("--page-h", `${A4_HEIGHT_PX}px`);
      const trueBottom = getTrueContentBottom(el);
      const pages = trueBottom <= A4_HEIGHT_PX + 25 ? 1 : Math.max(1, Math.ceil((trueBottom - 25) / A4_HEIGHT_PX));
      const targetH = pages * A4_HEIGHT_PX;
      setTotalPageHeight((prev) => (prev === targetH ? prev : targetH));
      el.style.setProperty("--page-h", `${targetH}px`);
      el.style.setProperty("min-height", `${targetH}px`);
    };

    measure();
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [template, data, isMini, isExport]);

  const inner =
    template === "modern" ? <ModernPreview r={shown} update={update} /> :
      template === "compact" ? <CompactPreview r={shown} update={update} /> :
        template === "executive" ? <ExecutivePreview r={shown} update={update} /> :
          template === "creative" ? <CreativePreview r={shown} update={update} /> :
            template === "minimal" ? <MinimalPreview r={shown} update={update} /> :
              template === "timeline" ? <TimelinePreview r={shown} update={update} /> :
                template === "elegant" ? <ElegantPreview r={shown} update={update} /> :
                  template === "sidebar-dark" ? <SidebarDarkPreview r={shown} update={update} /> :
                    template === "photo-header" ? <PhotoHeaderPreview r={shown} update={update} /> :
                      template === "centered-serif" ? <CenteredSerifPreview r={shown} update={update} /> :
                        template === "banner-photo" ? <BannerPhotoPreview r={shown} update={update} /> :
                          template === "teal-left" ? <TealLeftPreview r={shown} update={update} /> :
                            template === "photo-grid" ? <PhotoGridPreview r={shown} update={update} /> :
                              template === "logo-boxed" ? <LogoBoxedPreview r={shown} update={update} /> :
                                template === "nordic" ? <NordicPreview r={shown} update={update} /> :
                                  template === "ivy-league" ? <IvyLeaguePreview r={shown} update={update} /> :
                                    template === "tech-dark" ? <TechDarkPreview r={shown} update={update} /> :
                                      template === "monogram-blue-frame" ? <MonogramBlueFramePreview r={shown} update={update} /> :
                                        template === "emerald-timeline" ? <EmeraldTimelinePreview r={shown} update={update} /> :
                                          template === "hexagon-editorial" ? <HexagonEditorialPreview r={shown} update={update} /> :
                                            template === "slate-node-timeline" ? <SlateNodeTimelinePreview r={shown} update={update} /> :
                                              template === "centered-dual-column" ? <CenteredDualColumnPreview r={shown} update={update} /> :
                                                template === "teal-duo-banner" ? <TealDuoBannerPreview r={shown} update={update} /> :
                                                  template === "taupe-header-split" ? <TaupeHeaderSplitPreview r={shown} update={update} /> :
                                                    template === "amber-ribbon" ? <AmberRibbonPreview r={shown} update={update} /> :
                                                      template === "slate-frame-sidebar" ? <SlateFrameSidebarPreview r={shown} update={update} /> :
                                                        template === "burgundy-boxed-monogram" ? <BurgundyBoxedMonogramPreview r={shown} update={update} /> :
                                                          template === "christ-template" ? <ChristTemplatePreview r={shown} update={update} /> :
                                                            template === "harvard-classic" ? <HarvardClassicPreview r={shown} update={update} /> :
                                                              template === "indian-mba-placement" ? <IndianMbaPlacementPreview r={shown} update={update} /> :
                                                                template === "indian-fresher" ? <IndianFresherPreview r={shown} update={update} /> :
                                                                  template === "ib-consulting" ? <IbConsultingPreview r={shown} update={update} /> :
                                                                    template === "tech-specialist" ? <TechSpecialistPreview r={shown} update={update} /> :
                                                                      template === "academic-cv" ? <AcademicCvPreview r={shown} update={update} /> :
                                                                        <ClassicPreview r={shown} update={update} />;

  useEffect(() => {
    if (isMini) return;
    const timer = setTimeout(() => tagSections(rootRef.current, data.settings?.customSectionTitles), 30);
    return () => clearTimeout(timer);
  }, [isMini, template, data.settings?.sectionOrder, data.settings?.customSectionTitles, data.experience?.length, data.education?.length, data.projects?.length, data.skills?.length]);

  // Handle mouseup selection inside resume preview
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !onChange || isMini || isExport) return;

    const handleMouseUp = (e: MouseEvent) => {
      // Ignore if clicking inside the context menu itself or right-click
      const target = e.target as HTMLElement;
      if (e.button !== 0 || target.closest('[role="menu"]')) return;

      setTimeout(() => {
        const selection = window.getSelection();
        if (
          selection &&
          !selection.isCollapsed &&
          selection.toString().trim().length > 0 &&
          selection.rangeCount > 0
        ) {
          const range = selection.getRangeAt(0);
          if (root.contains(range.commonAncestorContainer)) {
            const rect = range.getBoundingClientRect();
            const targetElem = (
              range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
                ? range.commonAncestorContainer
                : range.commonAncestorContainer.parentElement
            ) as HTMLElement;

            const li = targetElem?.closest("li");
            let lineIdx: number | undefined = undefined;
            if (li && li.parentElement) {
              const lis = Array.from(li.parentElement.querySelectorAll("li"));
              lineIdx = lis.indexOf(li);
            }

            setContextMenu({
              x: rect.left,
              y: rect.bottom,
              targetElement: targetElem,
              targetLineIndex: lineIdx,
              selectedText: selection.toString(),
              savedRange: range.cloneRange(),
            });
          }
        }
      }, 30);
    };

    root.addEventListener("mouseup", handleMouseUp);
    return () => {
      root.removeEventListener("mouseup", handleMouseUp);
    };
  }, [onChange, isMini, isExport]);

  const handleContextMenu = (e: React.MouseEvent) => {
    if (!onChange || isMini || isExport) return;
    e.preventDefault();

    const target = e.target as HTMLElement;
    const li = target.closest("li");
    let lineIdx: number | undefined = undefined;
    if (li && li.parentElement) {
      const lis = Array.from(li.parentElement.querySelectorAll("li"));
      lineIdx = lis.indexOf(li);
    }

    const selection = window.getSelection();
    let savedRange: Range | null = null;
    if (selection && selection.rangeCount > 0) {
      savedRange = selection.getRangeAt(0).cloneRange();
    }
    const selText = selection ? selection.toString() : "";

    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      targetElement: target,
      targetLineIndex: lineIdx,
      selectedText: selText,
      savedRange,
    });
  };

  const handleCopyFormat = () => {
    const fmt = copyFormatFromSelection();
    if (!fmt) return toast.error("Select some formatted text first");
    setCopiedFormat(fmt);
    toast.success(`Format copied — ${describeFormat(fmt)}`);
  };

  const handlePasteFormat = () => {
    if (!copiedFormat) return;
    pasteFormatToSelection(copiedFormat);
    toast.success("Format applied");
  };

  const handleMoveLineUp = () => {
    if (!contextMenu?.targetElement || !onChange) return;
    const li = contextMenu.targetElement.closest("li");
    const ul = (li?.parentElement || contextMenu.targetElement.closest("ul")) as HTMLUListElement | null;
    if (ul) {
      const lis = Array.from(ul.querySelectorAll("li"));
      const idx = li ? lis.indexOf(li) : (contextMenu.targetLineIndex ?? -1);
      if (idx > 0 && idx < lis.length) {
        const textArr = lis.map(l => readEditableValue(l));
        const temp = textArr[idx];
        textArr[idx] = textArr[idx - 1];
        textArr[idx - 1] = temp;
        ul.dispatchEvent(new CustomEvent("bullets-update", { detail: textArr, bubbles: true }));
      }
    }
  };

  const handleMoveLineDown = () => {
    if (!contextMenu?.targetElement || !onChange) return;
    const li = contextMenu.targetElement.closest("li");
    const ul = (li?.parentElement || contextMenu.targetElement.closest("ul")) as HTMLUListElement | null;
    if (ul) {
      const lis = Array.from(ul.querySelectorAll("li"));
      const idx = li ? lis.indexOf(li) : (contextMenu.targetLineIndex ?? -1);
      if (idx !== -1 && idx < lis.length - 1) {
        const textArr = lis.map(l => readEditableValue(l));
        const temp = textArr[idx];
        textArr[idx] = textArr[idx + 1];
        textArr[idx + 1] = temp;
        ul.dispatchEvent(new CustomEvent("bullets-update", { detail: textArr, bubbles: true }));
      }
    }
  };

  const handleDuplicateLine = () => {
    if (!contextMenu?.targetElement || !onChange) return;
    const li = contextMenu.targetElement.closest("li");
    const ul = (li?.parentElement || contextMenu.targetElement.closest("ul")) as HTMLUListElement | null;
    if (ul) {
      const lis = Array.from(ul.querySelectorAll("li"));
      const idx = li ? lis.indexOf(li) : (contextMenu.targetLineIndex ?? -1);
      if (idx !== -1 && idx < lis.length) {
        const textArr = lis.map(l => readEditableValue(l));
        textArr.splice(idx + 1, 0, textArr[idx]);
        ul.dispatchEvent(new CustomEvent("bullets-update", { detail: textArr, bubbles: true }));
      }
    }
  };

  const handleAddLineBelow = () => {
    if (!contextMenu?.targetElement || !onChange) return;
    const li = contextMenu.targetElement.closest("li");
    const ul = (li?.parentElement || contextMenu.targetElement.closest("ul")) as HTMLUListElement | null;
    if (ul) {
      const lis = Array.from(ul.querySelectorAll("li"));
      const idx = li ? lis.indexOf(li) : (contextMenu.targetLineIndex ?? -1);
      const textArr = lis.map(l => readEditableValue(l));
      textArr.splice(idx !== -1 ? idx + 1 : textArr.length, 0, "New bullet point...");
      ul.dispatchEvent(new CustomEvent("bullets-update", { detail: textArr, bubbles: true }));
    }
  };

  const handleDeleteLine = () => {
    if (!contextMenu?.targetElement || !onChange) return;
    const target = contextMenu.targetElement;

    // 1. If inside an <li> or bullet item:
    const li = target.closest("li");
    const ul = (li?.parentElement || target.closest("ul, ol")) as HTMLElement | null;
    if (ul && li) {
      const lis = Array.from(ul.querySelectorAll("li"));
      const idx = li ? lis.indexOf(li) : (contextMenu.targetLineIndex ?? -1);
      if (idx !== -1 && idx < lis.length) {
        const textArr = lis.map(l => readEditableValue(l));
        textArr.splice(idx, 1);
        ul.dispatchEvent(new CustomEvent("bullets-update", { detail: textArr, bubbles: true }));
        li.remove();
        toast.success("Row deleted");
        return;
      }
    }

    // 2. If target is an editable element or optional field (location, details, etc.):
    const editableEl = (target.closest('[contenteditable="true"]') || target) as HTMLElement;
    if (editableEl && editableEl.isContentEditable) {
      editableEl.innerHTML = "";
      editableEl.dispatchEvent(new Event("input", { bubbles: true }));
      editableEl.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
      editableEl.style.display = "none";
      toast.success("Row deleted");
      return;
    }

    // 3. If target is an empty row or gap or block element:
    const closestRow = target.closest(".mb-1, .mb-2, .mb-3, [data-rs-sec] > div, div") as HTMLElement;
    if (closestRow && closestRow !== rootRef.current) {
      closestRow.remove();
      toast.success("Row deleted");
    }
  };

  const handleFormatText = (command: string, value: string = "") => {
    try {
      applyFormatToSelection(command, value);
    } catch (e) {
      console.warn("Formatting failed:", e);
    }
    if (contextMenu?.targetElement) {
      const el = contextMenu.targetElement.closest('[contenteditable="true"]') as HTMLElement | null;
      if (el) {
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
      }
    }
  };

  const handleContainerClick = (e: React.MouseEvent) => {
    if (isMini || isExport || !onChange) return;
    const target = e.target as HTMLElement;
    if (
      target.isContentEditable ||
      target.closest('[contenteditable="true"]') ||
      target.closest('input') ||
      target.closest('textarea') ||
      target.closest('[role="menu"]') ||
      target.closest('.preview-only-badge')
    ) {
      return;
    }

    const colorTarget = target.closest("[data-color-target]") as HTMLElement | null;
    const headTarget = target.closest("[data-rs-head], h1, h2, h3") as HTMLElement | null;
    const bannerTarget = target.closest("header, .bg-slate-800, .bg-slate-900, .bg-slate-950, .bg-emerald-800, .bg-emerald-900, .bg-indigo-900, .bg-teal-700, .bg-teal-800, .bg-teal-900") as HTMLElement | null;

    if (colorTarget) {
      const targetType = (colorTarget.getAttribute("data-color-target") || "header") as "header" | "sidebar" | "primary" | "accent";
      const label = colorTarget.getAttribute("data-color-label") || "Design Element";
      const key = targetType === "header" ? "headerBg" : targetType === "sidebar" ? "sidebarBg" : targetType === "accent" ? "accentColor" : "primaryColor";
      const currentColor = (data.settings as any)?.[key] || data.settings?.primaryColor || colorTarget.getAttribute("data-current-color") || "#1e293b";

      setColorPrompt({
        isOpen: true,
        targetKey: key,
        label,
        currentColor,
      });
    } else if (headTarget) {
      setColorPrompt({
        isOpen: true,
        targetKey: "primaryColor",
        label: "Section Heading & Accent Color",
        currentColor: data.settings?.primaryColor || "#0f172a",
      });
    } else if (bannerTarget) {
      setColorPrompt({
        isOpen: true,
        targetKey: "headerBg",
        label: "Header / Banner Color",
        currentColor: data.settings?.headerBg || data.settings?.primaryColor || "#1e293b",
      });
    }
  };

  return (
    <div
      ref={rootRef}
      data-rs-root={isMini ? undefined : scopeId}
      data-rs-mini={isMini ? "true" : undefined}
      data-rs-export={isExport ? "true" : undefined}
      data-main-resume-preview={!isMini && !isExport ? "true" : undefined}
      data-rs-template={template}
      className={`resume-root-container resume-page-sheet relative flex flex-col flex-1 bg-white ${isMini ? "pointer-events-none" : ""}`}
      style={{
        width: `${A4_WIDTH_PX}px`,
        minWidth: `${A4_WIDTH_PX}px`,
        maxWidth: `${A4_WIDTH_PX}px`,
        minHeight: `${totalPageHeight}px`,
        height: `${totalPageHeight}px`,
        backgroundColor: "#ffffff",
        background: "#ffffff",
        boxSizing: "border-box",
        "--page-h": `${totalPageHeight}px`,
      } as React.CSSProperties}
      onContextMenu={handleContextMenu}
      onClick={handleContainerClick}
    >
      <style dangerouslySetInnerHTML={{ __html: sectionCss(isMini ? `[data-rs-mini="true"]` : `[data-rs-root="${scopeId}"]`, data.settings, template, data) }} />
      <PagedSheet isMini={isMini} isExport={isExport}>
        {inner}
      </PagedSheet>

      {/* Unified context & text formatting menu */}
      {!isMini && !isExport && contextMenu && (
        <ResumeContextMenu
          position={contextMenu}
          onClose={() => setContextMenu(null)}
          onMoveLineUp={contextMenu.targetLineIndex != null ? handleMoveLineUp : undefined}
          onMoveLineDown={contextMenu.targetLineIndex != null ? handleMoveLineDown : undefined}
          onDuplicateLine={handleDuplicateLine}
          onAddLineBelow={handleAddLineBelow}
          onDeleteLine={handleDeleteLine}
          onFormatText={handleFormatText}
          onCopyFormat={handleCopyFormat}
          onPasteFormat={handlePasteFormat}
          copiedFormatLabel={copiedFormat ? describeFormat(copiedFormat) : null}
          onUndo={onUndo}
          onRedo={onRedo}
          canUndo={canUndo}
          canRedo={canRedo}
        />
      )}

      {/* Interactive Color Change Prompt Modal */}
      {!isMini && !isExport && colorPrompt?.isOpen && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150"
          onClick={() => setColorPrompt(null)}
        >
          <div
            className="bg-[#1c243c] border border-white/20 text-white rounded-2xl p-5 w-full max-w-sm shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
                  <Palette className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white">Change Color?</h3>
                  <p className="text-[11px] text-white/60">Customize color for {colorPrompt.label}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setColorPrompt(null)}
                className="text-white/60 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-white/90 block mb-2">Preset Color Palette</label>
                <div className="grid grid-cols-6 gap-2">
                  {[
                    { label: "Slate Gray", color: "#1e293b" },
                    { label: "Midnight Navy", color: "#0f172a" },
                    { label: "Royal Blue", color: "#1e3a8a" },
                    { label: "Deep Emerald", color: "#064e3b" },
                    { label: "Modern Teal", color: "#0f766e" },
                    { label: "Royal Indigo", color: "#4338ca" },
                    { label: "Ruby Burgundy", color: "#881337" },
                    { label: "Crimson Red", color: "#b91c1c" },
                    { label: "Warm Amber", color: "#b45309" },
                    { label: "Jet Black", color: "#18181b" },
                    { label: "Cool Steel", color: "#334155" },
                    { label: "Sky Cyan", color: "#0284c7" },
                  ].map((p) => (
                    <button
                      key={p.color}
                      type="button"
                      onClick={() => {
                        onChange?.({
                          ...data,
                          settings: {
                            ...data.settings,
                            [colorPrompt.targetKey]: p.color,
                            primaryColor: p.color,
                          },
                        });
                        setColorPrompt(null);
                        toast.success(`${colorPrompt.label} color updated!`);
                      }}
                      title={p.label}
                      className={`w-9 h-9 rounded-xl border-2 transition-all transform hover:scale-110 flex items-center justify-center ${colorPrompt.currentColor.toLowerCase() === p.color.toLowerCase()
                          ? "border-emerald-400 ring-2 ring-emerald-400/50 shadow-lg scale-105"
                          : "border-white/20 hover:border-white/60"
                        }`}
                      style={{ backgroundColor: p.color }}
                    >
                      {colorPrompt.currentColor.toLowerCase() === p.color.toLowerCase() && (
                        <Check className="w-4 h-4 text-white stroke-[3] drop-shadow" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 space-y-2">
                <label className="text-xs font-semibold text-white/90 block">Or Choose Custom Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={colorPrompt.currentColor.startsWith("#") && colorPrompt.currentColor.length === 7 ? colorPrompt.currentColor : "#1e293b"}
                    onChange={(e) => {
                      setColorPrompt(prev => prev ? { ...prev, currentColor: e.target.value } : null);
                    }}
                    className="w-10 h-9 p-0.5 bg-[#28334f] border border-white/20 rounded-xl cursor-pointer"
                  />
                  <input
                    type="text"
                    value={colorPrompt.currentColor}
                    onChange={(e) => {
                      setColorPrompt(prev => prev ? { ...prev, currentColor: e.target.value } : null);
                    }}
                    className="flex-1 h-9 px-3 bg-[#28334f] border border-white/20 rounded-xl font-mono text-xs text-white uppercase focus:outline-none focus:ring-1 focus:ring-emerald-400"
                    placeholder="#1E293B"
                  />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/10 flex items-center gap-2 justify-end">
              <button
                type="button"
                onClick={() => {
                  const newSettings = { ...data.settings };
                  delete (newSettings as any)[colorPrompt.targetKey];
                  delete newSettings.primaryColor;
                  onChange?.({ ...data, settings: newSettings });
                  setColorPrompt(null);
                  toast.success(`${colorPrompt.label} color reset to template default!`);
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-medium text-white/70 hover:text-white hover:bg-white/10 transition-colors"
              >
                Reset Default
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange?.({
                    ...data,
                    settings: {
                      ...data.settings,
                      [colorPrompt.targetKey]: colorPrompt.currentColor,
                      primaryColor: colorPrompt.currentColor,
                    },
                  });
                  setColorPrompt(null);
                  toast.success(`${colorPrompt.label} color applied!`);
                }}
                className="px-4 py-1.5 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors shadow-md"
              >
                Apply Color
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}


/* ---------- PDF export ---------- */
/** Downloads a PDF of the chosen design. Returns "print" when it opened the print window instead. */
export async function downloadResumePdfFromData(rawData: ResumeData, template: TemplateId): Promise<"downloaded" | "print"> {
  // Commit any in-progress edits by blurring active element
  if (typeof document !== "undefined" && (document.activeElement as HTMLElement)?.blur) {
    (document.activeElement as HTMLElement).blur();
  }
  await new Promise(r => setTimeout(r, 80));

  const data = normalizeResumeSkills(rawData);
  const safe = safeName(data.name);

  const letter = data.settings?.paperSize === "LETTER";
  const [paperWidth, paperHeight] = letter ? ["8.5in", "11in"] : ["210mm", "297mm"];

  // Use the resume on screen; pages without one (Results) render it off screen first.
  let livePreview = document.querySelector(
    '[data-main-resume-preview="true"], .resume-root-container:not([data-rs-mini="true"])'
  ) as HTMLElement | null;
  let removeOffscreen = () => {};
  if (!livePreview) {
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;";
    document.body.appendChild(host);
    const { createRoot } = await import("react-dom/client");
    const root = createRoot(host);
    root.render(<ResumePreview template={template} data={data} isExport={true} />);
    removeOffscreen = () => { root.unmount(); host.remove(); };
    await new Promise(r => setTimeout(r, 150));
    livePreview = host.querySelector(".resume-root-container");
  }

  // 1. The server prints the page with Chrome, so the PDF looks like the template and stays searchable.
  try {
    if (livePreview) {
      const clone = livePreview.cloneNode(true) as HTMLElement;
      clone.style.transform = "none";
      clone.style.margin = "0 auto";
      clone.style.boxShadow = "none";

      clone.querySelectorAll(
        '.preview-only-badge, [data-page-badge], [data-page-indicator], [data-rs-toolbar], .selection-toolbar, [role="menu"], [role="tooltip"], input[type="file"], button, [role="button"]'
      ).forEach(el => el.remove());

      const styles: string[] = [];
      const links: string[] = [];

      document.querySelectorAll('link[rel="stylesheet"]').forEach((link) => {
        const href = (link as HTMLLinkElement).href;
        if (href) links.push(`<link rel="stylesheet" href="${href}">`);
      });

      document.querySelectorAll("style").forEach((style) => {
        if (style.innerHTML) styles.push(style.innerHTML);
      });

      const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${data.name || "Resume"}</title>
  ${links.join("\n")}
  <style>
    @page { margin: 0; size: ${paperWidth} ${paperHeight}; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff !important;
      color: #000000;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .resume-root-container, .resume-page-sheet {
      width: ${paperWidth} !important;
      min-width: ${paperWidth} !important;
      max-width: ${paperWidth} !important;
      min-height: ${paperHeight} !important;
      margin: 0 auto !important;
      box-shadow: none !important;
      border-radius: 0 !important;
      transform: none !important;
      overflow: visible !important;
    }
    section {
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .preview-only-badge, [data-page-badge], [data-page-indicator], [data-rs-toolbar], .selection-toolbar, [role="menu"], [role="tooltip"], input[type="file"], button {
      display: none !important;
    }
    ${styles.join("\n")}
  </style>
</head>
<body>
  ${clone.outerHTML}
</body>
</html>`;

      const { supabase } = await import("@/integrations/supabase/client");
      const { data: auth } = await supabase.auth.getSession();
      // The server renderer needs a signed-in user. One retry covers a slow first start.
      for (let attempt = 0; auth.session && attempt < 2; attempt++) {
        const response = await fetch("/api/export-pdf", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${auth.session.access_token}`,
          },
          body: JSON.stringify({
            html: fullHtml,
            title: `${data.name || "Resume"} - Resume`,
          }),
        }).catch(() => null);
        if (response?.ok && (response.headers.get("content-type") || "").includes("application/pdf")) {
          saveBlob(await response.blob(), `${safe}-${template}.pdf`);
          return "downloaded";
        }
        if (response && response.status < 500) break;
      }
    }
  } catch (backendError) {
    console.warn("Server PDF unavailable, opening the print window instead:", backendError);
  } finally {
    removeOffscreen();
  }

  // 2. Guests, or the server is busy: the browser's own "Save as PDF" keeps the same design.
  await printResumeVectorPdf(rawData, template);
  return "print";
}

/**
 * High-quality Vector PDF export via native browser print engine.
 * Renders pure vector text, crisp curves, and selectable text with zero quality loss.
 */
export async function printResumeVectorPdf(rawData: ResumeData, template: TemplateId) {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  // 1. Commit any in-progress edits
  if ((document.activeElement as HTMLElement)?.blur) {
    (document.activeElement as HTMLElement).blur();
  }
  await new Promise(r => setTimeout(r, 60));

  const data = normalizeResumeSkills(rawData);
  const candidateName = (data.name || "Resume").trim();
  const originalTitle = document.title;

  // 2. Prepare or retrieve clean isolated print container
  let printContainer = document.getElementById("rs-print-container");
  if (!printContainer) {
    printContainer = document.createElement("div");
    printContainer.id = "rs-print-container";
    document.body.appendChild(printContainer);
  }
  printContainer.innerHTML = "";

  const livePreview = document.querySelector(
    '[data-main-resume-preview="true"], .resume-root-container:not([data-rs-mini="true"])'
  ) as HTMLElement | null;

  let unmountFn: (() => void) | null = null;

  if (livePreview) {
    const clone = livePreview.cloneNode(true) as HTMLElement;
    clone.style.transform = "none";
    clone.style.margin = "0 auto";
    clone.style.boxShadow = "none";
    clone.style.backgroundColor = "#ffffff";
    clone.style.background = "#ffffff";

    const trueBottom = getTrueContentBottom(livePreview);
    const totalPages = trueBottom <= A4_HEIGHT_PX + 25 ? 1 : Math.max(1, Math.ceil((trueBottom - 25) / A4_HEIGHT_PX));
    clone.style.minHeight = `${totalPages * 297}mm`;
    clone.style.height = "auto";

    // Clean up interactive controls, badges, toolbars
    clone.querySelectorAll(
      '.preview-only-badge, [data-page-badge], [data-page-indicator], [data-rs-toolbar], .selection-toolbar, [role="menu"], [role="tooltip"], input[type="file"], button, [role="button"]'
    ).forEach(el => el.remove());

    printContainer.appendChild(clone);
  } else {
    const { createRoot } = await import("react-dom/client");
    const root = createRoot(printContainer);
    root.render(
      <React.StrictMode>
        <ResumePreview template={template} data={data} isExport={true} />
      </React.StrictMode>
    );
    unmountFn = () => {
      try { root.unmount(); } catch (_) {}
    };
  }

  // 3. Ensure fonts are loaded
  if (document.fonts) {
    try {
      await document.fonts.ready;
    } catch (_) {}
  }
  await new Promise(r => setTimeout(r, 120));

  // 4. Set document title so browser print-to-PDF automatically suggests candidate name
  document.title = `${candidateName} - Resume`;
  document.body.classList.add("is-printing-resume");

  // 5. Open print dialog
  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    document.body.classList.remove("is-printing-resume");
    document.title = originalTitle;
    if (unmountFn) unmountFn();
    if (printContainer && printContainer.parentNode) {
      printContainer.remove();
    }
    window.removeEventListener("afterprint", cleanup);
  };

  window.addEventListener("afterprint", cleanup);

  try {
    window.print();
  } finally {
    // Fallback timer for browsers that don't reliably trigger afterprint
    setTimeout(cleanup, 2500);
  }
}



/* ---------- DOCX export (dynamically imported on demand for optimal loading performance) ---------- */

export {
  TEMPLATE_DOCX_CONFIGS,
  MULTI_COLUMN_TEMPLATES,
  isMultiColumnTemplate,
  resolveDocxFont,
} from "./docxConfig";
export type { TemplateDocxConfig, TemplateLayoutType } from "./docxConfig";

export async function downloadResumeDocxFromData(rawData: ResumeData, template: TemplateId) {
  const { downloadResumeDocxFromData: exportDocx } = await import("./docxExport");
  return exportDocx(rawData, template);
}

export async function buildResumeDocument(rawData: ResumeData, template: TemplateId) {
  const { buildResumeDocument: buildDoc } = await import("./docxExport");
  return buildDoc(rawData, template);
}

export async function buildResumeDocxBody(rawData: ResumeData, template: TemplateId) {
  const { buildResumeDocxBody: buildBody } = await import("./docxExport");
  return buildBody(rawData, template);
}

/* ---------- Structured plain-text / markdown exports ---------- */
function stripRich(text: string) {
  return parseRichSegments(text || "").map(s => s.text).join("");
}

export function buildResumeText(rawData: ResumeData): string {
  const data = normalizeResumeSkills(rawData);
  const L: string[] = [];
  L.push((data.name || "Resume").toUpperCase());
  if (data.title) L.push(stripRich(data.title));
  const contact = [data.email, data.phone, data.location, ...(data.links?.map(l => `${l.label}: ${l.url}`) ?? [])].filter(Boolean);
  if (contact.length) L.push(contact.join(" | "));
  L.push("");
  const head = (t: string) => { L.push(t.toUpperCase()); L.push("-".repeat(60)); };
  let order = getNormalizedSectionOrder(data.settings?.sectionOrder, data);
  order.forEach(key => {
    switch (key) {
      case "summary":
        if (data.summary) { head(getSectionTitle(data, "summary", "Professional Summary")); L.push(stripRich(data.summary)); L.push(""); }
        break;
      case "experience":
        if (data.experience?.length) {
          head(getSectionTitle(data, "experience", "Experience"));
          data.experience.forEach(e => {
            L.push(`${stripRich(e.role)} — ${stripRich(e.company)}${e.location ? `, ${e.location}` : ""} (${e.start} – ${e.end})`);
            e.bullets?.forEach(b => L.push(`* ${stripRich(b)}`));
            L.push("");
          });
        }
        break;
      case "leadership":
        if (data.leadership?.length) {
          head(getSectionTitle(data, "leadership", "Leadership Experience"));
          data.leadership.forEach(l => {
            L.push(`${stripRich(l.role)} — ${stripRich(l.organization)}${l.location ? `, ${l.location}` : ""} (${l.start || ""} – ${l.end || ""})`);
            l.bullets?.forEach(b => L.push(`* ${stripRich(b)}`));
            L.push("");
          });
        }
        break;
      case "education":
        if (data.education?.length) {
          head(getSectionTitle(data, "education", "Education"));
          data.education.forEach(e => {
            L.push(`${stripRich(e.degree)} — ${stripRich(e.school)}${e.location ? `, ${e.location}` : ""} (${e.start} – ${e.end})`);
            if (e.details) L.push(stripRich(e.details));
          });
          L.push("");
        }
        break;
      case "projects":
        if (data.projects?.length) {
          head(getSectionTitle(data, "projects", "Projects"));
          data.projects.forEach(p => {
            L.push(`${stripRich(p.name)}${p.tech ? ` — ${stripRich(p.tech)}` : ""}`);
            p.bullets?.forEach(b => L.push(`* ${stripRich(b)}`));
          });
          L.push("");
        }
        break;
      case "skills":
        if (data.skills?.length) {
          head(getSectionTitle(data, "skills", "Skills"));
          data.skills.forEach(s => L.push(`${isGenericSkillCategory(s.category) ? "" : `${s.category}: `}${s.items.join(", ")}`));
          L.push("");
        }
        break;
      case "certifications":
        if (data.certifications?.length) {
          head(getSectionTitle(data, "certifications", "Certifications"));
          data.certifications.forEach(c => L.push(`* ${stripRich(c)}`));
          L.push("");
        }
        break;
      default:
        if (key.startsWith("custom_")) {
          const custom = getCustomSectionFromKey(data, key);
          if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
            head(custom.sec.title || "Custom Section");
            if (custom.sec.content) L.push(stripRich(custom.sec.content));
            custom.sec.bullets?.forEach(b => L.push(`* ${stripRich(b)}`));
            L.push("");
          }
        }
        break;
    }
  });
  return L.join("\n");
}

export function buildResumeMarkdown(rawData: ResumeData): string {
  const data = normalizeResumeSkills(rawData);
  const M: string[] = [];
  M.push(`# ${data.name || "Resume"}`);
  if (data.title) M.push(`**${stripRich(data.title)}**`);
  const contact = [data.email, data.phone, data.location, ...(data.links?.map(l => `[${l.label}](${l.url})`) ?? [])].filter(Boolean);
  if (contact.length) M.push(contact.join(" · "));
  M.push("");
  let order = getNormalizedSectionOrder(data.settings?.sectionOrder, data);
  order.forEach(key => {
    switch (key) {
      case "summary":
        if (data.summary) { M.push(`## ${getSectionTitle(data, "summary", "Professional Summary")}`); M.push(stripRich(data.summary)); M.push(""); }
        break;
      case "experience":
        if (data.experience?.length) {
          M.push(`## ${getSectionTitle(data, "experience", "Experience")}`);
          data.experience.forEach(e => {
            M.push(`### ${stripRich(e.role)} — ${stripRich(e.company)}`);
            M.push(`*${[e.location, `${e.start} – ${e.end}`].filter(Boolean).join(" · ")}*`);
            e.bullets?.forEach(b => M.push(`- ${stripRich(b)}`));
            M.push("");
          });
        }
        break;
      case "leadership":
        if (data.leadership?.length) {
          M.push(`## ${getSectionTitle(data, "leadership", "Leadership Experience")}`);
          data.leadership.forEach(l => {
            M.push(`### ${stripRich(l.role)} — ${stripRich(l.organization)}`);
            M.push(`*${[l.location, `${l.start || ""} – ${l.end || ""}`].filter(Boolean).join(" · ")}*`);
            l.bullets?.forEach(b => M.push(`- ${stripRich(b)}`));
            M.push("");
          });
        }
        break;
      case "education":
        if (data.education?.length) {
          M.push(`## ${getSectionTitle(data, "education", "Education")}`);
          data.education.forEach(e => {
            M.push(`**${stripRich(e.degree)}** — ${stripRich(e.school)}${e.location ? `, ${e.location}` : ""} *(${e.start} – ${e.end})*`);
            if (e.details) M.push(stripRich(e.details));
          });
          M.push("");
        }
        break;
      case "projects":
        if (data.projects?.length) {
          M.push(`## ${getSectionTitle(data, "projects", "Projects")}`);
          data.projects.forEach(p => {
            M.push(`### ${stripRich(p.name)}${p.tech ? ` — ${stripRich(p.tech)}` : ""}`);
            p.bullets?.forEach(b => M.push(`- ${stripRich(b)}`));
            M.push("");
          });
        }
        break;
      case "skills":
        if (data.skills?.length) {
          M.push(`## ${getSectionTitle(data, "skills", "Skills")}`);
          data.skills.forEach(s => M.push(`- ${isGenericSkillCategory(s.category) ? "" : `**${s.category}:** `}${s.items.join(", ")}`));
          M.push("");
        }
        break;
      case "certifications":
        if (data.certifications?.length) {
          M.push(`## ${getSectionTitle(data, "certifications", "Certifications")}`);
          data.certifications.forEach(c => M.push(`- ${stripRich(c)}`));
          M.push("");
        }
        break;
      default:
        if (key.startsWith("custom_")) {
          const custom = getCustomSectionFromKey(data, key);
          if (custom && (custom.sec.title || custom.sec.content || custom.sec.bullets?.length)) {
            M.push(`## ${custom.sec.title || "Custom Section"}`);
            if (custom.sec.content) { M.push(stripRich(custom.sec.content)); M.push(""); }
            custom.sec.bullets?.forEach(b => M.push(`- ${stripRich(b)}`));
            M.push("");
          }
        }
        break;
    }
  });
  return M.join("\n");
}

export function downloadResumeTxtFromData(rawData: ResumeData) {
  const blob = new Blob([buildResumeText(rawData)], { type: "text/plain;charset=utf-8" });
  saveBlob(blob, `${safeName(rawData.name)}.txt`);
}

export function downloadResumeMarkdownFromData(rawData: ResumeData) {
  const blob = new Blob([buildResumeMarkdown(rawData)], { type: "text/markdown;charset=utf-8" });
  saveBlob(blob, `${safeName(rawData.name)}.md`);
}

export function safeName(name: string) {
  const safe = (name || "resume").replace(/[^a-z0-9-_ ]/gi, "").replace(/\s+/g, "-").toLowerCase();
  return safe || "resume";
}

/* ---------- Build ResumeData verbatim from raw user input (no AI) ---------- */
export interface RawProfileInput {
  name: string; title: string; email: string; phone: string; location: string;
  linkedin?: string; github?: string; portfolio?: string;
  summary: string;
  experience: { company: string; role: string; location: string; start: string; end: string; description: string }[];
  leadership?: { role: string; organization: string; location?: string; start?: string; end?: string; description?: string; bullets?: string[] }[];
  education: { school: string; degree: string; location: string; start: string; end: string; details: string }[];
  projects: { name: string; tech: string; description: string }[];
  skills: string;         // raw textarea
  certifications: string; // raw textarea
  settings?: ResumeData["settings"];

}

export function buildResumeDataVerbatim(input: RawProfileInput): ResumeData {
  const toBullets = (text: string) => {
    if (!text) return [];
    return text
      .split(/\r?\n/)
      .map(l => l.replace(/^\s*[-*•]\s?/, "").trim())
      .filter(Boolean);
  };

  const parseSkills = (raw: string): ResumeData["skills"] => {
    if (!raw) return [];
    const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const grouped: ResumeData["skills"] = [];
    const flat: string[] = [];
    for (const l of lines) {
      const m = l.match(/^([^:]+):\s*(.+)$/);
      if (m) {
        grouped.push({ category: m[1].trim(), items: m[2].split(",").map(s => s.trim()).filter(Boolean) });
      } else {
        flat.push(l);
      }
    }
    if (flat.length) {
      grouped.push({ category: "Skills", items: flat });
    }
    return grouped;
  };

  return {
    name: input.name || "",
    title: input.title || "",
    email: input.email || "",
    phone: input.phone || "",
    location: input.location || "",
    links: (input as any).links || [
      input.linkedin && { label: "LinkedIn", url: input.linkedin },
      input.github && { label: "GitHub", url: input.github },
      input.portfolio && { label: "Portfolio", url: input.portfolio },
    ].filter(Boolean),
    summary: input.summary || "",
    experience: (input.experience || []).map(e => ({
      company: e.company || "",
      role: e.role || "",
      location: e.location || "",
      start: e.start || "",
      end: e.end || "",
      bullets: toBullets(e.description),
    })),
    leadership: input.leadership?.map(l => ({
      role: l.role || "",
      organization: l.organization || "",
      location: l.location || "",
      start: l.start || "",
      end: l.end || "",
      bullets: l.bullets || toBullets(l.description || ""),
    })),
    education: (input.education || []).map(e => ({
      school: e.school || "",
      degree: e.degree || "",
      location: e.location || "",
      start: e.start || "",
      end: e.end || "",
      details: e.details || "",
    })),
    projects: (input.projects || []).map(p => ({
      name: p.name || "",
      tech: p.tech || "",
      bullets: toBullets(p.description),
    })),
    skills: parseSkills(input.skills),
    certifications: input.certifications ? input.certifications.split(/\r?\n/).map(s => s.trim()).filter(Boolean) : [],
    settings: input.settings,
  };
}

