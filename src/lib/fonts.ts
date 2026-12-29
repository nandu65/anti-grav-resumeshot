export interface FontOption {
  label: string;
  value: string;
  category: "sans-serif" | "serif" | "monospace";
  docxFont: string;
  googleFamily?: string;
}

export const RESUME_FONTS: FontOption[] = [
  // Modern Sans-Serif
  { label: "Arial", value: "Arial, Helvetica, sans-serif", category: "sans-serif", docxFont: "Arial" },
  { label: "Inter", value: "'Inter', sans-serif", category: "sans-serif", docxFont: "Calibri" },
  { label: "Poppins", value: "'Poppins', sans-serif", category: "sans-serif", docxFont: "Calibri", googleFamily: "Poppins:ital,wght@0,400;0,500;0,600;0,700;1,400" },
  { label: "Quicksand", value: "'Quicksand', sans-serif", category: "sans-serif", docxFont: "Century Gothic", googleFamily: "Quicksand:wght@400;500;600;700" },
  { label: "Public Sans", value: "'Public Sans', sans-serif", category: "sans-serif", docxFont: "Arial", googleFamily: "Public+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400" },
  { label: "Karla", value: "'Karla', sans-serif", category: "sans-serif", docxFont: "Calibri", googleFamily: "Karla:ital,wght@0,400;0,500;0,600;0,700;1,400" },
  { label: "Rubik", value: "'Rubik', sans-serif", category: "sans-serif", docxFont: "Calibri", googleFamily: "Rubik:ital,wght@0,400;0,500;0,600;0,700;1,400" },
  { label: "Century Gothic", value: "'Century Gothic', CenturyGothic, AppleGothic, sans-serif", category: "sans-serif", docxFont: "Century Gothic" },
  { label: "Tahoma", value: "Tahoma, Geneva, sans-serif", category: "sans-serif", docxFont: "Tahoma" },
  { label: "Trebuchet MS", value: "'Trebuchet MS', 'Lucida Sans Unicode', sans-serif", category: "sans-serif", docxFont: "Trebuchet MS" },
  { label: "Verdana", value: "Verdana, Geneva, sans-serif", category: "sans-serif", docxFont: "Verdana" },

  // Elegant Serif
  { label: "Times New Roman", value: "'Times New Roman', Times, serif", category: "serif", docxFont: "Times New Roman" },
  { label: "Georgia", value: "Georgia, 'Times New Roman', serif", category: "serif", docxFont: "Georgia" },
  { label: "Bodoni MT", value: "'Bodoni MT', 'Bodoni Moda', Didot, Georgia, serif", category: "serif", docxFont: "Bodoni MT", googleFamily: "Bodoni+Moda:ital,opsz,wght@0,6..96,400;0,6..96,600;0,6..96,700;1,6..96,400" },
  { label: "Palatino Linotype", value: "'Palatino Linotype', 'Book Antiqua', Palatino, serif", category: "serif", docxFont: "Palatino Linotype" },
  { label: "Playfair Display", value: "'Playfair Display', Georgia, serif", category: "serif", docxFont: "Georgia", googleFamily: "Playfair+Display:ital,wght@0,400;0,600;0,700;1,400" },
  { label: "Forum", value: "'Forum', Georgia, serif", category: "serif", docxFont: "Georgia", googleFamily: "Forum" },
  { label: "Noto Serif", value: "'Noto Serif', Georgia, serif", category: "serif", docxFont: "Georgia", googleFamily: "Noto+Serif:ital,wght@0,400;0,600;0,700;1,400" },
  { label: "Fraunces", value: "'Fraunces', Georgia, serif", category: "serif", docxFont: "Georgia", googleFamily: "Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,700;1,9..144,400" },

  // Monospace
  { label: "Courier New", value: "'Courier New', Courier, monospace", category: "monospace", docxFont: "Courier New" },
];

const EXTRA_TEMPLATE_FAMILIES = [
  "Libre+Baskerville:ital,wght@0,400;0,700;1,400",
  "Merriweather:ital,wght@0,400;0,700;1,400",
];

const loadedFonts = new Set<string>();

/**
 * Dynamically loads a resume-template Google Font on demand so the landing page
 * and non-builder routes only transfer the 3 core application UI font families.
 */
export function ensureResumeFontLoaded(fontLabelOrValue?: string): void {
  if (typeof document === "undefined" || !fontLabelOrValue) return;
  const match = RESUME_FONTS.find(
    (f) => f.label === fontLabelOrValue || f.value === fontLabelOrValue || fontLabelOrValue.includes(f.label)
  );
  if (!match?.googleFamily || loadedFonts.has(match.googleFamily)) return;
  if (document.querySelector(`link[data-resume-font="${match.label}"]`)) {
    loadedFonts.add(match.googleFamily);
    return;
  }
  loadedFonts.add(match.googleFamily);

  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${match.googleFamily}&display=swap`;
  link.setAttribute("data-resume-font", match.label);
  document.head.appendChild(link);
}

/**
 * Loads the full resume template font pack once when entering ResumeBuilder or
 * template preview surfaces.
 */
export function ensureAllResumeFontsLoaded(): void {
  if (typeof document === "undefined") return;
  const families = [
    ...RESUME_FONTS.map((f) => f.googleFamily).filter((g): g is string => Boolean(g)),
    ...EXTRA_TEMPLATE_FAMILIES,
  ].filter((g) => !loadedFonts.has(g));

  if (families.length === 0) return;
  families.forEach((g) => loadedFonts.add(g));

  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?${families.map((f) => `family=${f}`).join("&")}&display=swap`;
  link.setAttribute("data-resume-font-pack", "templates");
  document.head.appendChild(link);
}
