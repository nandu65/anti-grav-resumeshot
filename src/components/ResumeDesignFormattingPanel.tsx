import React, { useState } from "react";
import { Palette, Type, Check, RotateCcw, LayoutList, GripVertical, ArrowUp, ArrowDown, Wand2, Eye, EyeOff } from "lucide-react";
import { Droppable, Draggable } from "react-beautiful-dnd";
import { ResumeSettings, TemplateId, TEMPLATES, getNormalizedSectionOrder, TemplateMiniPreview } from "@/lib/resumeTemplates";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { RESUME_FONTS } from "@/lib/fonts";

interface ResumeDesignFormattingPanelProps {
  settings: ResumeSettings;
  onChangeSettings: (settings: ResumeSettings) => void;
  template: TemplateId;
  onChangeTemplate: (template: TemplateId) => void;
  onAutoFitToOnePage?: () => void;
  isOverflowing?: boolean;
  className?: string;
}

const SECTION_LABELS: Record<string, string> = {
  summary: "Summary",
  experience: "Work Experience",
  leadership: "Leadership",
  education: "Education",
  projects: "Projects",
  skills: "Skills",
  certifications: "Certifications",
};

export const DEFAULT_FORMATTING_SETTINGS: Required<Omit<ResumeSettings, "sections" | "sectionOrder" | "customSectionTitles" | "headerBg" | "sidebarBg" | "primaryColor" | "accentColor" | "skillsLayout" | "photoSize" | "logoSize" | "photoAlign" | "photoOffsetX" | "photoOffsetY" | "logoAlign" | "logoOffsetX" | "logoOffsetY">> = {
  fontFamily: "Arial, sans-serif",
  fontSize: 11,
  headingSize: 14,
  textOpacity: 1,
  sectionSpacing: 16,
  paragraphSpacing: 6,
  lineSpacing: 1.35,
  marginTopBottom: 0,
  marginSide: 0,
  paragraphIndent: 0,
};

export function ResumeDesignFormattingPanel({
  settings,
  onChangeSettings,
  template,
  onChangeTemplate,
  onAutoFitToOnePage,
  isOverflowing = false,
  className = "",
}: ResumeDesignFormattingPanelProps) {
  const [activeTab, setActiveTab] = useState<"formatting" | "sections" | "design">("formatting");

  const updateSetting = <K extends keyof ResumeSettings>(key: K, value: ResumeSettings[K]) => {
    onChangeSettings({
      ...settings,
      [key]: value,
    });
  };

  const sectionOrder = getNormalizedSectionOrder(settings.sectionOrder);

  const moveSection = (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sectionOrder.length) return;
    const newOrder = [...sectionOrder];
    const temp = newOrder[index];
    newOrder[index] = newOrder[targetIndex];
    newOrder[targetIndex] = temp;
    updateSetting("sectionOrder", newOrder);
  };

  const currentFontFamily = settings.fontFamily || DEFAULT_FORMATTING_SETTINGS.fontFamily;
  const currentFontSize = settings.fontSize ?? DEFAULT_FORMATTING_SETTINGS.fontSize;
  const currentHeadingSize = settings.headingSize ?? DEFAULT_FORMATTING_SETTINGS.headingSize;
  const currentTextOpacity = settings.textOpacity ?? DEFAULT_FORMATTING_SETTINGS.textOpacity;
  const currentSectionSpacing = settings.sectionSpacing ?? DEFAULT_FORMATTING_SETTINGS.sectionSpacing;
  const currentParagraphSpacing = settings.paragraphSpacing ?? DEFAULT_FORMATTING_SETTINGS.paragraphSpacing;
  const currentLineSpacing = settings.lineSpacing ?? DEFAULT_FORMATTING_SETTINGS.lineSpacing;
  const currentMarginTB = settings.marginTopBottom ?? DEFAULT_FORMATTING_SETTINGS.marginTopBottom;
  const currentMarginSide = settings.marginSide ?? DEFAULT_FORMATTING_SETTINGS.marginSide;
  const currentIndent = settings.paragraphIndent ?? DEFAULT_FORMATTING_SETTINGS.paragraphIndent;

  const handleResetDefaults = () => {
    onChangeSettings({
      ...settings,
      ...DEFAULT_FORMATTING_SETTINGS,
    });
  };

  return (
    <aside
      aria-label="Resume Design & Formatting"
      className={`w-72 xl:w-80 shrink-0 h-full max-h-full bg-[#11141b]/95 backdrop-blur-xl text-zinc-100 rounded-2xl shadow-2xl p-4 flex flex-col gap-4 border border-white/[0.08] select-none custom-scrollbar overflow-y-auto ${className}`}
    >
      {/* Top Tabs */}
      <div className="flex bg-[#161922] p-1 rounded-xl gap-1 border border-white/[0.06]">
        <button
          type="button"
          onClick={() => setActiveTab("formatting")}
          className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-bold rounded-lg transition-all ${
            activeTab === "formatting"
              ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shadow-sm"
              : "text-zinc-400 hover:text-zinc-200 hover:bg-white/5"
          }`}
        >
          <Type className="h-3.5 w-3.5" />
          Format
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("sections")}
          className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-bold rounded-lg transition-all ${
            activeTab === "sections"
              ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shadow-sm"
              : "text-zinc-400 hover:text-zinc-200 hover:bg-white/5"
          }`}
        >
          <LayoutList className="h-3.5 w-3.5" />
          Sections
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("design")}
          className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-bold rounded-lg transition-all ${
            activeTab === "design"
              ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shadow-sm"
              : "text-zinc-400 hover:text-zinc-200 hover:bg-white/5"
          }`}
        >
          <Palette className="h-3.5 w-3.5" />
          Themes
        </button>
      </div>

      {activeTab === "formatting" && (
        <div className="space-y-4">
          {/* ⚡ 1-Click Auto-Fit to 1 Page */}
          {onAutoFitToOnePage && (
            <div
              className={`p-3 rounded-xl border transition-all ${
                isOverflowing
                  ? "bg-amber-500/10 border-amber-500/30 shadow-md shadow-amber-500/5"
                  : "bg-emerald-500/10 border-emerald-500/25"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${
                      isOverflowing
                        ? "bg-amber-500/20 text-amber-400"
                        : "bg-emerald-500/20 text-emerald-400"
                    }`}
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-zinc-100 flex items-center gap-1.5">
                      <span>Fit to 1 Page</span>
                      {isOverflowing && (
                        <span className="text-[9px] bg-amber-500/20 text-amber-300 px-1.5 py-0.2 rounded-full font-semibold">
                          Overflow
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-zinc-400 truncate">
                      {isOverflowing
                        ? "Auto-tune spacing & font to fit 1 page"
                        : "Optimal 1-page layout"}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={onAutoFitToOnePage}
                  className="h-7 px-3 text-xs font-bold bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 shadow-sm rounded-lg shrink-0 cursor-pointer"
                >
                  Auto-Fit
                </Button>
              </div>
            </div>
          )}

          {/* PAPER SIZE */}
          <div className="space-y-1.5">
            <h4 className="font-bold text-xs uppercase tracking-wider text-zinc-400">Paper Size</h4>
            <div className="grid grid-cols-2 gap-1.5">
              {(["A4", "LETTER"] as const).map((sz) => {
                const active = (settings.paperSize || "A4") === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    data-testid={`paper-size-${sz.toLowerCase()}`}
                    onClick={() => updateSetting("paperSize", sz)}
                    className={`h-8 rounded-lg border text-xs font-semibold transition-colors ${
                      active
                        ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300"
                        : "bg-[#161922] border-white/10 text-zinc-300 hover:border-white/25"
                    }`}
                  >
                    {sz === "A4" ? "A4 (210×297mm)" : "US Letter (8.5×11in)"}
                  </button>
                );
              })}
            </div>
          </div>

          {/* FONT FORMATTING */}
          <div className="space-y-3">
            <h4 className="font-bold text-xs uppercase tracking-wider text-zinc-400">Font Formatting</h4>

            {/* Font Style */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-zinc-200">Font Style</Label>
              <div className="relative">
                <select
                  value={currentFontFamily}
                  onChange={(e) => updateSetting("fontFamily", e.target.value)}
                  className="w-full h-9 px-3 bg-[#161922] border border-white/10 rounded-xl text-xs font-medium text-zinc-100 appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/50"
                >
                  {RESUME_FONTS.map((f) => (
                    <option key={f.value} value={f.value} style={{ fontFamily: f.value }} className="bg-[#161922] text-zinc-100 py-1">
                      {f.label}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-zinc-400">
                  <svg className="h-4 w-4 fill-current" viewBox="0 0 20 20">
                    <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Font Size */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-zinc-200">Font Size</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateSetting("fontSize", Math.max(4, currentFontSize - 1))}
                    className="w-5 h-5 flex items-center justify-center rounded bg-white/10 hover:bg-white/20 text-zinc-100 text-xs font-bold transition-colors"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min={4}
                    max={100}
                    value={currentFontSize}
                    onChange={(e) => updateSetting("fontSize", Math.max(4, Number(e.target.value) || 4))}
                    className="w-12 h-6 px-1 text-center bg-[#161922] border border-white/10 rounded font-mono text-zinc-100 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  <span className="text-[10px] text-zinc-400">pt</span>
                  <button
                    type="button"
                    onClick={() => updateSetting("fontSize", Math.min(100, currentFontSize + 1))}
                    className="w-5 h-5 flex items-center justify-center rounded bg-white/10 hover:bg-white/20 text-zinc-100 text-xs font-bold transition-colors"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSetting("fontSize", DEFAULT_FORMATTING_SETTINGS.fontSize)}
                    title={`Reset to default (${DEFAULT_FORMATTING_SETTINGS.fontSize} pt)`}
                    aria-label="Reset font size to default"
                    className="w-5 h-5 flex items-center justify-center rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors ml-0.5"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={4}
                max={72}
                step={1}
                value={currentFontSize}
                onChange={(e) => updateSetting("fontSize", Number(e.target.value))}
                className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-emerald-400"
              />
            </div>

            {/* Heading Size */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-zinc-200">Heading Size</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateSetting("headingSize", Math.max(6, currentHeadingSize - 1))}
                    className="w-5 h-5 flex items-center justify-center rounded bg-white/10 hover:bg-white/20 text-zinc-100 text-xs font-bold transition-colors"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min={6}
                    max={120}
                    value={currentHeadingSize}
                    onChange={(e) => updateSetting("headingSize", Math.max(6, Number(e.target.value) || 6))}
                    className="w-12 h-6 px-1 text-center bg-[#161922] border border-white/10 rounded font-mono text-zinc-100 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  <span className="text-[10px] text-zinc-400">pt</span>
                  <button
                    type="button"
                    onClick={() => updateSetting("headingSize", Math.min(120, currentHeadingSize + 1))}
                    className="w-5 h-5 flex items-center justify-center rounded bg-white/10 hover:bg-white/20 text-zinc-100 text-xs font-bold transition-colors"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSetting("headingSize", DEFAULT_FORMATTING_SETTINGS.headingSize)}
                    title={`Reset to default (${DEFAULT_FORMATTING_SETTINGS.headingSize} pt)`}
                    aria-label="Reset heading size to default"
                    className="w-5 h-5 flex items-center justify-center rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors ml-0.5"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={6}
                max={96}
                step={1}
                value={currentHeadingSize}
                onChange={(e) => updateSetting("headingSize", Number(e.target.value))}
                className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-emerald-400"
              />
            </div>
          </div>

          {/* Dotted separator */}
          <div className="border-t border-dashed border-white/10 my-3" />

          {/* DOCUMENT FORMATTING */}
          <div className="space-y-3.5">
            <h4 className="font-bold text-xs uppercase tracking-wider text-zinc-400">Document Formatting</h4>

            {/* Skills Layout Switcher */}
            <div className="space-y-2 p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-zinc-200">Skills Layout</span>
                <span className="text-[10px] text-emerald-400 font-mono uppercase tracking-wider">
                  {(settings.skillsLayout || "horizontal") === "horizontal" ? "Row format" : settings.skillsLayout === "columns" ? "2 Columns" : "Vertical"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1 bg-[#161922] p-1 rounded-xl border border-white/10">
                <button
                  type="button"
                  onClick={() => updateSetting("skillsLayout", "horizontal")}
                  className={`py-1.5 px-2 text-[10.5px] font-bold rounded-lg transition-all ${
                    (settings.skillsLayout || "horizontal") === "horizontal"
                      ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-xs"
                      : "text-zinc-400 hover:text-zinc-200 hover:bg-white/5"
                  }`}
                  title="Horizontal row format (saves space, keeps 1 page)"
                >
                  Row Format
                </button>
                <button
                  type="button"
                  onClick={() => updateSetting("skillsLayout", "columns")}
                  className={`py-1.5 px-2 text-[10.5px] font-bold rounded-lg transition-all ${
                    settings.skillsLayout === "columns"
                      ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-xs"
                      : "text-zinc-400 hover:text-zinc-200 hover:bg-white/5"
                  }`}
                  title="2-Column grid layout"
                >
                  2 Columns
                </button>
                <button
                  type="button"
                  onClick={() => updateSetting("skillsLayout", "vertical")}
                  className={`py-1.5 px-2 text-[10.5px] font-bold rounded-lg transition-all ${
                    settings.skillsLayout === "vertical"
                      ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-xs"
                      : "text-zinc-400 hover:text-zinc-200 hover:bg-white/5"
                  }`}
                  title="Vertical list format"
                >
                  Vertical
                </button>
              </div>
            </div>

            {/* Section Spacing */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-zinc-200">Section Spacing</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={currentSectionSpacing}
                    onChange={(e) => updateSetting("sectionSpacing", Math.max(0, Number(e.target.value) || 0))}
                    className="w-12 h-6 px-1 text-center bg-[#161922] border border-white/10 rounded font-mono text-zinc-100 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  <span className="text-[10px] text-zinc-400">px</span>
                  <button
                    type="button"
                    onClick={() => updateSetting("sectionSpacing", DEFAULT_FORMATTING_SETTINGS.sectionSpacing)}
                    title={`Reset to default (${DEFAULT_FORMATTING_SETTINGS.sectionSpacing} px)`}
                    aria-label="Reset section spacing to default"
                    className="w-5 h-5 flex items-center justify-center rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors ml-0.5"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={64}
                step={1}
                value={currentSectionSpacing}
                onChange={(e) => updateSetting("sectionSpacing", Number(e.target.value))}
                className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-emerald-400"
              />
            </div>

            {/* Paragraph Spacing */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-zinc-200">Paragraph Spacing</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={currentParagraphSpacing}
                    onChange={(e) => updateSetting("paragraphSpacing", Math.max(0, Number(e.target.value) || 0))}
                    className="w-12 h-6 px-1 text-center bg-[#161922] border border-white/10 rounded font-mono text-zinc-100 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  <span className="text-[10px] text-zinc-400">px</span>
                  <button
                    type="button"
                    onClick={() => updateSetting("paragraphSpacing", DEFAULT_FORMATTING_SETTINGS.paragraphSpacing)}
                    title={`Reset to default (${DEFAULT_FORMATTING_SETTINGS.paragraphSpacing} px)`}
                    aria-label="Reset paragraph spacing to default"
                    className="w-5 h-5 flex items-center justify-center rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors ml-0.5"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={40}
                step={1}
                value={currentParagraphSpacing}
                onChange={(e) => updateSetting("paragraphSpacing", Number(e.target.value))}
                className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-emerald-400"
              />
            </div>

            {/* Line Spacing */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-zinc-200">Line Spacing</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-zinc-300 text-[11px]">{Number(currentLineSpacing).toFixed(2)}</span>
                  <button
                    type="button"
                    onClick={() => updateSetting("lineSpacing", DEFAULT_FORMATTING_SETTINGS.lineSpacing)}
                    title={`Reset to default (${DEFAULT_FORMATTING_SETTINGS.lineSpacing})`}
                    aria-label="Reset line spacing to default"
                    className="w-5 h-5 flex items-center justify-center rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors ml-0.5"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={0.8}
                max={3.0}
                step={0.05}
                value={currentLineSpacing}
                onChange={(e) => updateSetting("lineSpacing", Number(e.target.value))}
                className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-emerald-400"
              />
            </div>

            {/* Top & Bottom Margin */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-zinc-200">Top & Bottom Margin</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={currentMarginTB}
                    onChange={(e) => updateSetting("marginTopBottom", Math.max(0, Number(e.target.value) || 0))}
                    className="w-12 h-6 px-1 text-center bg-[#161922] border border-white/10 rounded font-mono text-zinc-100 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  <span className="text-[10px] text-zinc-400">px</span>
                  <button
                    type="button"
                    onClick={() => updateSetting("marginTopBottom", DEFAULT_FORMATTING_SETTINGS.marginTopBottom)}
                    title={`Reset to default (${DEFAULT_FORMATTING_SETTINGS.marginTopBottom} px)`}
                    aria-label="Reset top and bottom margin to default"
                    className="w-5 h-5 flex items-center justify-center rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors ml-0.5"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={2}
                value={currentMarginTB}
                onChange={(e) => updateSetting("marginTopBottom", Number(e.target.value))}
                className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-emerald-400"
              />
            </div>

            {/* Side Margins */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-zinc-200">Side Margins</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={currentMarginSide}
                    onChange={(e) => updateSetting("marginSide", Math.max(0, Number(e.target.value) || 0))}
                    className="w-12 h-6 px-1 text-center bg-[#161922] border border-white/10 rounded font-mono text-zinc-100 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  <span className="text-[10px] text-zinc-400">px</span>
                  <button
                    type="button"
                    onClick={() => updateSetting("marginSide", DEFAULT_FORMATTING_SETTINGS.marginSide)}
                    title={`Reset to default (${DEFAULT_FORMATTING_SETTINGS.marginSide} px)`}
                    aria-label="Reset side margins to default"
                    className="w-5 h-5 flex items-center justify-center rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors ml-0.5"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={2}
                value={currentMarginSide}
                onChange={(e) => updateSetting("marginSide", Number(e.target.value))}
                className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-emerald-400"
              />
            </div>

            {/* Paragraph Indent */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-zinc-200">Paragraph Indent</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={currentIndent}
                    onChange={(e) => updateSetting("paragraphIndent", Math.max(0, Number(e.target.value) || 0))}
                    className="w-12 h-6 px-1 text-center bg-[#161922] border border-white/10 rounded font-mono text-zinc-100 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  <span className="text-[10px] text-zinc-400">px</span>
                  <button
                    type="button"
                    onClick={() => updateSetting("paragraphIndent", DEFAULT_FORMATTING_SETTINGS.paragraphIndent)}
                    title={`Reset to default (${DEFAULT_FORMATTING_SETTINGS.paragraphIndent} px)`}
                    aria-label="Reset paragraph indent to default"
                    className="w-5 h-5 flex items-center justify-center rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors ml-0.5"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                step={2}
                value={currentIndent}
                onChange={(e) => updateSetting("paragraphIndent", Number(e.target.value))}
                className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-emerald-400"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-white/10">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleResetDefaults}
              className="w-full text-xs text-zinc-400 hover:text-white hover:bg-white/10 gap-1.5 h-8 rounded-xl"
            >
              <RotateCcw className="h-3 w-3" />
              Reset to Defaults
            </Button>
          </div>
        </div>
      )}

      {/* SECTIONS TAB: DRAG & DROP REORDER */}
      {activeTab === "sections" && (
        <div className="space-y-3">
          <div>
            <h4 className="font-bold text-xs uppercase tracking-wider text-zinc-400">Section Order</h4>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Drag to reorder sections or use arrows. Changes sync live with the preview.
            </p>
          </div>

          <Droppable droppableId="section-order-list">
            {(provided) => (
              <div
                {...provided.droppableProps}
                ref={provided.innerRef}
                className="space-y-1.5 max-h-[460px] overflow-y-auto pr-1 custom-scrollbar"
              >
                {sectionOrder.map((sec, idx) => (
                  <Draggable key={sec} draggableId={sec} index={idx}>
                    {(prov, snap) => (
                      <div
                        ref={prov.innerRef}
                        {...prov.draggableProps}
                        className={`flex items-center justify-between p-2 rounded-xl border transition-all ${
                          snap.isDragging
                            ? "bg-[#1a1e29] border-emerald-400 text-white shadow-2xl scale-[1.03] z-50 ring-2 ring-emerald-400"
                            : "bg-[#161922] border-white/10 text-zinc-200 hover:border-white/20"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            {...prov.dragHandleProps}
                            className="text-zinc-500 hover:text-zinc-300 cursor-grab active:cursor-grabbing p-0.5"
                            title="Drag to reorder"
                          >
                            <GripVertical className="h-4 w-4" />
                          </div>
                          <span className="text-xs font-semibold truncate">
                            {SECTION_LABELS[sec] || sec.toUpperCase()}
                          </span>
                        </div>

                        <div className="flex items-center gap-0.5">
                          {(() => {
                            const hidden: string[] = settings.hiddenSections || [];
                            const isHidden = hidden.includes(sec);
                            return (
                              <button
                                type="button"
                                aria-label={isHidden ? `Show ${sec} section` : `Hide ${sec} section`}
                                onClick={() => {
                                  const nextHidden = isHidden
                                    ? hidden.filter((s) => s !== sec)
                                    : [...hidden, sec];
                                  updateSetting("hiddenSections", nextHidden);
                                }}
                                className={`p-1 rounded hover:bg-white/10 ${isHidden ? "text-amber-400" : "text-zinc-400 hover:text-white"}`}
                                title={isHidden ? "Show section" : "Hide section"}
                              >
                                {isHidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                              </button>
                            );
                          })()}
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveSection(idx, "up")}
                            className="p-1 rounded hover:bg-white/10 text-zinc-400 hover:text-white disabled:opacity-20 disabled:hover:bg-transparent"
                            title="Move Up"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sectionOrder.length - 1}
                            onClick={() => moveSection(idx, "down")}
                            className="p-1 rounded hover:bg-white/10 text-zinc-400 hover:text-white disabled:opacity-20 disabled:hover:bg-transparent"
                            title="Move Down"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </div>
            )}
          </Droppable>
        </div>
      )}

      {/* DESIGN TAB: COLORS & TEMPLATES */}
      {activeTab === "design" && (
        <div className="space-y-4">
          {/* Theme & Design Colors */}
          <div className="space-y-2.5 bg-[#161922] p-3 rounded-xl border border-white/10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-emerald-400" />
                <h4 className="font-bold text-xs text-zinc-200">Theme & Header Colors</h4>
              </div>
              {(settings.headerBg || settings.primaryColor || settings.sidebarBg) && (
                <button
                  type="button"
                  onClick={() => {
                    const next = { ...settings };
                    delete next.headerBg;
                    delete next.primaryColor;
                    delete next.sidebarBg;
                    delete next.accentColor;
                    onChangeSettings(next);
                  }}
                  className="text-[10px] text-zinc-400 hover:text-white flex items-center gap-1 hover:underline"
                  title="Reset to template default colors"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  Reset
                </button>
              )}
            </div>

            {/* Quick Palettes */}
            <div className="grid grid-cols-6 gap-1.5 pt-1">
              {[
                { label: "Slate", color: "#1e293b" },
                { label: "Navy", color: "#0f172a" },
                { label: "Royal Blue", color: "#1e3a8a" },
                { label: "Emerald", color: "#064e3b" },
                { label: "Teal", color: "#0f766e" },
                { label: "Indigo", color: "#4338ca" },
                { label: "Burgundy", color: "#881337" },
                { label: "Crimson", color: "#b91c1c" },
                { label: "Amber", color: "#b45309" },
                { label: "Charcoal", color: "#18181b" },
                { label: "Steel", color: "#334155" },
                { label: "Sky", color: "#0284c7" },
              ].map((p) => {
                const isSelected = (settings.headerBg || settings.primaryColor || "").toLowerCase() === p.color.toLowerCase();
                return (
                  <button
                    key={p.color}
                    type="button"
                    onClick={() => {
                      onChangeSettings({
                        ...settings,
                        headerBg: p.color,
                        primaryColor: p.color,
                        sidebarBg: p.color,
                      });
                    }}
                    title={p.label}
                    className={`h-7 rounded-lg border transition-all flex items-center justify-center transform hover:scale-105 ${
                      isSelected
                        ? "border-emerald-400 ring-2 ring-emerald-400/50 scale-105 shadow-md"
                        : "border-white/10 hover:border-white/40"
                    }`}
                    style={{ backgroundColor: p.color }}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5 text-white stroke-[3] drop-shadow" />}
                  </button>
                );
              })}
            </div>

            {/* Custom Hex Picker */}
            <div className="flex items-center gap-2 pt-1 border-t border-white/10">
              <input
                type="color"
                value={settings.headerBg || settings.primaryColor || "#1e293b"}
                onChange={(e) => {
                  onChangeSettings({
                    ...settings,
                    headerBg: e.target.value,
                    primaryColor: e.target.value,
                    sidebarBg: e.target.value,
                  });
                }}
                className="w-8 h-7 p-0.5 bg-[#161922] border border-white/10 rounded-lg cursor-pointer shrink-0"
              />
              <input
                type="text"
                value={settings.headerBg || settings.primaryColor || "#1E293B"}
                onChange={(e) => {
                  onChangeSettings({
                    ...settings,
                    headerBg: e.target.value,
                    primaryColor: e.target.value,
                    sidebarBg: e.target.value,
                  });
                }}
                placeholder="#1E293B"
                className="flex-1 h-7 px-2 bg-[#161922] border border-white/10 rounded-lg font-mono text-[11px] text-zinc-100 uppercase focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <h4 className="font-bold text-xs uppercase tracking-wider text-zinc-400">Resume Templates</h4>
            <span className="text-[11px] text-emerald-400 font-semibold">{TEMPLATES.length} Styles</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 max-h-[520px] overflow-y-auto pr-1 custom-scrollbar">
            {TEMPLATES.map((t) => {
              const active = template === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onChangeTemplate(t.id)}
                  className={`group relative flex flex-col rounded-xl border text-left transition-all overflow-hidden ${
                    active
                      ? "bg-[#1a1e29] border-emerald-400 text-white shadow-lg ring-2 ring-emerald-400/50"
                      : "bg-[#161922] border-white/10 text-zinc-300 hover:border-white/30"
                  }`}
                >
                  <div className="aspect-[1/1.3] w-full bg-white relative overflow-hidden flex items-start justify-center p-1 border-b border-white/10">
                    <TemplateMiniPreview template={t.id} scale={0.16} className="pointer-events-none" />
                    {t.tag && (
                      <div className="absolute top-1.5 left-1.5 z-10 px-1.5 py-0.5 rounded-md bg-slate-900/90 text-emerald-400 text-[8px] font-bold tracking-wider uppercase border border-white/10 shadow">
                        {t.tag}
                      </div>
                    )}
                    {active && (
                      <div className="absolute top-1.5 right-1.5 z-10 bg-emerald-500 text-slate-950 rounded-full p-0.5 shadow-md">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </div>
                    )}
                  </div>
                  <div className="p-2">
                    <p className="text-[11px] font-bold truncate group-hover:text-emerald-300 transition-colors">{t.name}</p>
                    <p className="text-[9px] text-zinc-400 line-clamp-1 mt-0.5">{t.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
}
