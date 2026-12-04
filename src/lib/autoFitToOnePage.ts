import { ResumeSettings, A4_HEIGHT_PX } from "./resumeTemplates";
import { PHYSICAL_PAPER_SPECS } from "./export/documentLayoutModel";
import type { PaperSizeId } from "./builder/previewLayout";

export interface AutoFitResult {
  settings: ResumeSettings;
  description: string;
  isAlreadySinglePage: boolean;
  recommendMultiPage: boolean;
  savedPxEstimate: number;
}

/**
 * Calculates safe typography and spacing parameters to fit a slightly
 * overflowing resume onto 1 page without deleting content or shrinking
 * below readable limits (min 9.5pt body font, min 1.15 line spacing).
 */
export function calculateFitToOnePageSettings(
  currentSettings: ResumeSettings = {},
  contentHeightPx: number,
  paperSize?: PaperSizeId
): AutoFitResult {
  const targetPaper = PHYSICAL_PAPER_SPECS[paperSize || currentSettings.paperSize || "A4"] || PHYSICAL_PAPER_SPECS.A4;
  const pageHeight = targetPaper.pxHeight || A4_HEIGHT_PX;
  const currentHeight = Math.max(contentHeightPx, pageHeight);
  const overflowPx = currentHeight - (pageHeight + 20);

  if (overflowPx <= 0) {
    return {
      settings: currentSettings,
      description: "Fits on 1 page",
      isAlreadySinglePage: true,
      recommendMultiPage: false,
      savedPxEstimate: 0,
    };
  }

  // Baseline from current or defaults
  const newSkillsLayout: "horizontal" | "columns" | "vertical" = "horizontal";
  let newSectionSpacing = currentSettings.sectionSpacing ?? 16;
  let newParagraphSpacing = currentSettings.paragraphSpacing ?? 6;
  let newLineSpacing = currentSettings.lineSpacing ?? 1.35;
  let newFontSize = currentSettings.fontSize ?? 11;
  let newHeadingSize = currentSettings.headingSize ?? 14;
  let newMarginTB = currentSettings.marginTopBottom ?? 0;

  if (overflowPx <= 70) {
    newSectionSpacing = Math.max(12, newSectionSpacing - 3);
    newParagraphSpacing = Math.max(4, newParagraphSpacing - 2);
    newLineSpacing = Math.max(1.28, newLineSpacing - 0.05);
  } else if (overflowPx <= 170) {
    newSectionSpacing = Math.max(10, newSectionSpacing - 5);
    newParagraphSpacing = Math.max(3, newParagraphSpacing - 3);
    newLineSpacing = Math.max(1.22, newLineSpacing - 0.1);
    newFontSize = Math.max(10.5, newFontSize - 0.5);
    newHeadingSize = Math.max(13, newHeadingSize - 1);
  } else if (overflowPx <= 320) {
    newSectionSpacing = Math.max(9, newSectionSpacing - 6);
    newParagraphSpacing = Math.max(2, newParagraphSpacing - 3);
    newLineSpacing = Math.max(1.18, newLineSpacing - 0.15);
    newFontSize = Math.max(10, newFontSize - 1);
    newHeadingSize = Math.max(12.5, newHeadingSize - 1.5);
    newMarginTB = Math.min(newMarginTB, -4);
  } else {
    newSectionSpacing = 8;
    newParagraphSpacing = 2;
    newLineSpacing = 1.15;
    newFontSize = 9.5;
    newHeadingSize = 12;
    newMarginTB = -8;
  }

  const updatedSettings: ResumeSettings = {
    ...currentSettings,
    skillsLayout: newSkillsLayout,
    sectionSpacing: newSectionSpacing,
    paragraphSpacing: newParagraphSpacing,
    lineSpacing: Number(newLineSpacing.toFixed(2)),
    fontSize: Number(newFontSize.toFixed(2)),
    headingSize: Number(newHeadingSize.toFixed(2)),
    marginTopBottom: newMarginTB,
  };

  const recommendMultiPage = overflowPx > 320;
  const description = recommendMultiPage
    ? `Applied readable floor (Font: ${newFontSize}pt, Line: ${newLineSpacing}). Multi-page layout is recommended for this content length.`
    : `Section: ${newSectionSpacing}px, Font: ${newFontSize}pt, Line: ${newLineSpacing}`;

  return {
    settings: updatedSettings,
    description,
    isAlreadySinglePage: false,
    recommendMultiPage,
    savedPxEstimate: overflowPx + 40,
  };
}

