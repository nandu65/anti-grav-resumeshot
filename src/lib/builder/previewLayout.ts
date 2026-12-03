/**
 * Canonical Preview Layout & Paper Dimension Calculations (P4C)
 *
 * Separates preview scaling from document formatting. Accounts for
 * actual available container width, padding, scrollbars, and paper size.
 */

export type PaperSizeId = "A4" | "LETTER";

export const PAPER_DIMENSIONS: Record<PaperSizeId, { widthPx: number; heightPx: number; label: string; mmLabel: string }> = {
  A4: { widthPx: 794, heightPx: 1123, label: "A4", mmLabel: "210 × 297 mm" },
  LETTER: { widthPx: 816, heightPx: 1056, label: "US Letter", mmLabel: "8.5 × 11 in" },
};

export interface PreviewFitInput {
  containerWidth: number;
  containerHeight?: number;
  paperSize?: PaperSizeId;
  paddingPx?: number;
  scrollbarPx?: number;
  minScale?: number;
  maxScale?: number;
}

export function computePreviewFitScale(input: PreviewFitInput): number {
  const dims = PAPER_DIMENSIONS[input.paperSize || "A4"] || PAPER_DIMENSIONS.A4;
  const padding = input.paddingPx ?? 32;
  const scrollbar = input.scrollbarPx ?? 16;
  const minScale = input.minScale ?? 0.25;
  const maxScale = input.maxScale ?? 1.4;
  const availableWidth = Math.max(180, input.containerWidth - padding - scrollbar);
  const rawScale = availableWidth / dims.widthPx;
  return Number(Math.min(maxScale, Math.max(minScale, rawScale)).toFixed(4));
}
