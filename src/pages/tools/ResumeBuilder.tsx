import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Sparkles, Plus, Minus, Copy, Paintbrush, Trash2, Download, FileText, Wand2, FileEdit, Upload, FilePlus2, MousePointer2, ArrowUp, ArrowDown, Link2, Wand, CheckCircle2, ArrowLeft, Type, TypeIcon, SpellCheck, Undo2, Redo2, Settings2, Palette, ChevronRight, ChevronLeft, PanelLeftClose, PanelLeftOpen, Share2, Printer, Eye, Target, Bold, Italic, List, ListOrdered, Link as LinkIcon, Underline, Cloud, CloudOff, Award, GripVertical, Camera, Image as ImageIcon, Crop, ShieldCheck } from "lucide-react";
import { runLocalAtsV2Preview } from "@/lib/atsService";
import {
  runUnifiedDocumentImport,
  applyImportToBuilderDocument,
  type AtsEngineV2Result,
  type ImportMode,
  type StagedImportResult,
} from "@/lib/ats-engine-v2";
import {
  migrateLegacyResumeToV2,
  reconcileLegacyResumeIntoCanonicalV2,
  canonicalV2ToLegacyResumeData,
  type CanonicalResumeDocumentV2,
} from "@/lib/builder/builderSchemaV2";
import type { ResumeVersionRecord } from "@/lib/builder/intelligentBuilderService";
import type { InlineWritingTarget } from "@/components/builder/IntelligentAssistantPanel";
import { detectMultiTabConflict } from "@/lib/builder/editorStateV2";
import {
  getActiveUserId,
  getScopedItem,
  getScopedKey,
  setActiveUserId,
  setCompactActiveVersionMeta,
  setScopedItem,
} from "@/lib/builder/userScopedStorage";

const IntelligentAssistantPanel = lazy(() =>
  import("@/components/builder/IntelligentAssistantPanel").then((m) => ({ default: m.IntelligentAssistantPanel }))
);

const AtsResultsDashboardV2 = lazy(() =>
  import("@/components/ats-v2/AtsResultsDashboardV2").then((m) => ({ default: m.AtsResultsDashboardV2 }))
);
const WritingAssistantWorkspaceV2 = lazy(() =>
  import("@/components/ats-v2/WritingAssistantWorkspaceV2").then((m) => ({ default: m.WritingAssistantWorkspaceV2 }))
);
const ImportReviewModalV2 = lazy(() =>
  import("@/components/ats-v2/ImportReviewModalV2").then((m) => ({ default: m.ImportReviewModalV2 }))
);
import { useUndoRedo } from "@/hooks/useUndoRedo";
import { applyFormatToSelection, copyFormatFromSelection, pasteFormatToSelection, describeFormat, TextFormat } from "@/lib/richFormat";
import { History } from "lucide-react";
import { ImageCropperModal } from "@/components/ImageCropperModal";


import { SectionStyleControls, SectionStyles } from "@/components/SectionStyleControls";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { DragDropContext, Droppable, Draggable } from "react-beautiful-dnd";


import { extractTextFromFile } from "@/lib/extractText";
import { parseResumeTextLocally, separateExperienceAndLeadership } from "@/lib/resumeParser";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Navbar } from "@/components/Navbar";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Link, useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import {
  TEMPLATES, TemplateId, ResumeData, ResumePreview, TemplateMiniPreview, SAMPLE_RESUME_DATA,
  downloadResumePdfFromData, printResumeVectorPdf, downloadResumeDocxFromData, downloadResumeMarkdownFromData, buildResumeDataVerbatim,
  normalizeResumeSkills, getNormalizedSectionOrder, isGenericSkillCategory, getTrueContentBottom,
  A4_WIDTH_PX, A4_HEIGHT_PX,
} from "@/lib/resumeTemplates";
import { BuilderIntroLoader } from "@/components/BuilderIntroLoader";
import { TemplatePreferencesWizard, DEFAULT_PREFS, ResumePrefs } from "@/components/TemplatePreferencesWizard";
import { PreferenceFilterBar, scoreTemplate } from "@/components/PreferenceFilterBar";
import { ResumeDesignFormattingPanel } from "@/components/ResumeDesignFormattingPanel";
import { RESUME_FONTS, ensureResumeFontLoaded } from "@/lib/fonts";
import { LazyTemplateMiniPreview } from "@/components/builder/LazyTemplateMiniPreview";
import { TemplateSwitcherModal } from "@/components/TemplateSwitcherModal";
import { TargetJobKeywordDrawer } from "@/components/TargetJobKeywordDrawer";
import { triggerConfetti } from "@/lib/confetti";
import { downloadPlainTextResume } from "@/lib/exportUtils";
import { calculateFitToOnePageSettings } from "@/lib/autoFitToOnePage";
import { TailorDiffPreviewModal, TailorDiffBullet, SummaryDiff } from "@/components/TailorDiffPreviewModal";
import { computePreviewFitScale, PAPER_DIMENSIONS, type PaperSizeId } from "@/lib/builder/previewLayout";

const EMPTY_RESUME: ResumeData = SAMPLE_RESUME_DATA;

export default function ResumeBuilder() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const requireAuth = (intent: string) => {
    toast.info(`Sign in to ${intent}`);
    navigate("/auth", { state: { from: "/tools/resume-builder" } });
  };

  const initialCanonicalRef = useRef<CanonicalResumeDocumentV2 | null>(null);
  const [resumeData, setResumeData] = useState<ResumeData>(() => {
    try {
      const activeUid = getActiveUserId();
      const savedV2 = getScopedItem("rs-current-resume-v2", activeUid);
      if (savedV2) {
        const parsedV2 = JSON.parse(savedV2) as CanonicalResumeDocumentV2;
        if (parsedV2?.schemaVersion === "2.0.0" && parsedV2?.content) {
          initialCanonicalRef.current = parsedV2;
          return normalizeResumeSkills(canonicalV2ToLegacyResumeData(parsedV2));
        }
      }
      const saved = getScopedItem("rs-current-resume", activeUid);
      const data = saved ? JSON.parse(saved) : EMPTY_RESUME;
      const migrated = migrateLegacyResumeToV2(data as unknown as Record<string, unknown>);
      initialCanonicalRef.current = migrated;
      return normalizeResumeSkills(data);
    } catch {
      const fallback = migrateLegacyResumeToV2(EMPTY_RESUME as unknown as Record<string, unknown>);
      initialCanonicalRef.current = fallback;
      return normalizeResumeSkills(EMPTY_RESUME);
    }
  });
  const canonicalDocRef = useRef<CanonicalResumeDocumentV2>(
    initialCanonicalRef.current || migrateLegacyResumeToV2(EMPTY_RESUME as unknown as Record<string, unknown>)
  );
  const [canonicalRevision, setCanonicalRevision] = useState<number>(1);
  const [targetJd, setTargetJd] = useState<string>(() => {
    try {
      return getScopedItem("rs-target-jd", getActiveUserId()) || "";
    } catch {
      return "";
    }
  });
  const [template, setTemplate] = useState<TemplateId>(() => {
    try {
      const saved = getScopedItem("rs-current-template");
      return (saved as TemplateId) || "modern";
    } catch {
      return "modern";
    }
  });
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [showTargetJdDrawer, setShowTargetJdDrawer] = useState(false);
  const [showV2Modal, setShowV2Modal] = useState(false);
  const [showWritingModal, setShowWritingModal] = useState(false);
  const [stagedImport, setStagedImport] = useState<StagedImportResult | null>(null);
  const [showImportReview, setShowImportReview] = useState(false);
  const [v2BuilderResult, setV2BuilderResult] = useState<AtsEngineV2Result | null>(null);
  const [v2BuilderLoading, setV2BuilderLoading] = useState(false);
  const [atsRevision, setAtsRevision] = useState<number | null>(null);
  const [showAssistantDrawer, setShowAssistantDrawer] = useState(false);
  const [inlineWritingTarget, setInlineWritingTarget] = useState<InlineWritingTarget | null>(null);
  const canonicalRevisionRef = useRef<number>(1);
  canonicalRevisionRef.current = canonicalRevision;

  const [localVersions, setLocalVersions] = useState<ResumeVersionRecord[]>(() => {
    try {
      const saved = getScopedItem("rs-resume-versions-v2");
      if (saved) {
        const parsed = JSON.parse(saved) as ResumeVersionRecord[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [
      {
        id: "ver_master",
        name: "Master Resume",
        isMaster: true,
        templateId: template,
        targetJd: "",
        document: canonicalDocRef.current,
        updatedAt: new Date().toISOString(),
        storageMode: "local",
      },
    ];
  });
  const [activeVersionId, setActiveVersionId] = useState<string>(() => {
    try {
      return getScopedItem("rs-active-version-id", getActiveUserId()) || "ver_master";
    } catch {
      return "ver_master";
    }
  });

  useEffect(() => {
    if (authLoading) return;
    const uid = user?.id ?? null;
    if (loadedScopeUidRef.current !== uid) return;
    try {
      setScopedItem("rs-resume-versions-v2", JSON.stringify(localVersions), uid);
    } catch {
      // ignore storage quota errors
    }
  }, [localVersions, authLoading, user?.id]);

  useEffect(() => {
    if (authLoading) return;
    const uid = user?.id ?? null;
    if (loadedScopeUidRef.current !== uid) return;
    try {
      setScopedItem("rs-active-version-id", activeVersionId, uid);
      setScopedItem("rs-target-jd", targetJd, uid);
    } catch {
      // ignore
    }
  }, [activeVersionId, targetJd, authLoading, user?.id]);

  useEffect(() => {
    if (authLoading) return;
    const uid = user?.id ?? null;
    if (loadedScopeUidRef.current !== uid) return;
    try {
      const activeVer = localVersions.find((v) => v.id === activeVersionId);
      setCompactActiveVersionMeta(
        {
          versionId: activeVer?.id || activeVersionId || "ver_master",
          title: activeVer?.name || canonicalDocRef.current?.content?.personal?.name || "Current Working Resume",
          updatedAt: new Date().toISOString(),
          source: "builder",
        },
        uid,
      );
    } catch {
      // ignore
    }
  }, [canonicalRevision, localVersions, activeVersionId, targetJd, authLoading, user?.id]);

  const runBuilderV2Check = async (openModal = true) => {
    if (!resumeData) return;
    if (openModal) setShowV2Modal(true);
    const reqRevision = canonicalRevisionRef.current;
    setV2BuilderLoading(true);
    try {
      const res = await runLocalAtsV2Preview({
        userId: "builder-local-check",
        builderData: resumeData as unknown as Record<string, unknown>,
        jobDescription: targetJd?.trim() || undefined,
      });
      // Prevent stale async analysis from overwriting newer edits
      if (reqRevision === canonicalRevisionRef.current) {
        setV2BuilderResult(res);
        setAtsRevision(reqRevision);
      }
    } finally {
      setV2BuilderLoading(false);
    }
  };
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"ai" | "verbatim">("ai");
  const [starter, setStarter] = useState<"choose" | "scratch" | "uploaded">(() => {
    const saved = getScopedItem("rs-builder-starter");
    if (saved === "scratch" || saved === "uploaded") return saved;
    return "choose";
  });
  const [showWizard, setShowWizard] = useState(false);
  const [cropTarget, setCropTarget] = useState<{ type: "photo" | "logo"; src: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStage, setUploadStage] = useState("Analyzing your resume...");

  useEffect(() => {
    const handler = (e: any) => {
      if (e.detail?.src) {
        setCropTarget({ type: e.detail.type, src: e.detail.src });
      }
    };
    window.addEventListener("rs-open-cropper", handler);
    return () => window.removeEventListener("rs-open-cropper", handler);
  }, []);

  useEffect(() => {
    if (!uploading) {
      setUploadProgress(0);
      setUploadStage("Analyzing your resume...");
      return;
    }

    setUploadProgress(15);
    setUploadStage("Reading document structure...");

    const t1 = setTimeout(() => {
      setUploadProgress(45);
      setUploadStage("Extracting work experience & contact...");
    }, 450);

    const t2 = setTimeout(() => {
      setUploadProgress(75);
      setUploadStage("Organizing skills, education & achievements...");
    }, 1100);

    const t3 = setTimeout(() => {
      setUploadProgress(90);
      setUploadStage("AI formatting into template...");
    }, 1900);

    const interval = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev >= 95) return 95;
        return prev + Math.floor(Math.random() * 2 + 1);
      });
    }, 250);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearInterval(interval);
    };
  }, [uploading]);

  const fileRef = useRef<HTMLInputElement>(null);
  const [showEditHint, setShowEditHint] = useState(false);
  const [showIntro, setShowIntro] = useState(() => !localStorage.getItem("rs-intro-seen"));
  const [prefs, setPrefs] = useState<ResumePrefs>(DEFAULT_PREFS);
  const [spellCheckEnabled, setSpellCheckEnabled] = useState(true);
  const restoring = useRef(false);
  const [copiedFormat, setCopiedFormat] = useState<TextFormat | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const saveTimerRef = useRef<any>(null);
  const [showVersionDialog, setShowVersionDialog] = useState(false);
  const [versionName, setVersionName] = useState("");
  const [versions, setVersions] = useState<any[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [dragActiveStarter, setDragActiveStarter] = useState(false);
  const [dragActiveWorkspace, setDragActiveWorkspace] = useState(false);
  const [templateFilter, setTemplateFilter] = useState<string>("all");
  const [templateSearch, setTemplateSearch] = useState<string>("");
  const [previewTemplateId, setPreviewTemplateId] = useState<TemplateId | null>(null);
  const [useSampleDataInModal, setUseSampleDataInModal] = useState(false);
  const dragCounterStarter = useRef(0);
  const dragCounterWorkspace = useRef(0);

  const [isEditorCollapsed, setIsEditorCollapsed] = useState(false);
  const [showFormattingPanel, setShowFormattingPanel] = useState(true);
  const [exportLifecycle, setExportLifecycle] = useState<"idle" | "preparing" | "generating" | "validating" | "ready" | "failed">("idle");
  const [exportDiagnosticSummary, setExportDiagnosticSummary] = useState<string>("");
  const [mobilePreviewTab, setMobilePreviewTab] = useState<"preview" | "format">("preview");
  const [mobileZoom, setMobileZoom] = useState<number>(() =>
    typeof window !== "undefined" ? Math.max(30, Math.min(100, Math.round(((window.innerWidth - 48) / A4_WIDTH_PX) * 100))) : 44
  );

  // Canonical A4/Letter preview zoom & viewport scale
  const [zoomMode, setZoomMode] = useState<"fit" | "custom">("fit");
  const [customZoom, setCustomZoom] = useState<number>(100);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(600);
  const [sheetHeight, setSheetHeight] = useState<number>(A4_HEIGHT_PX);
  const sheetWrapRef = useRef<HTMLDivElement>(null);

  // Tailoring Diff Modal State
  const [diffModalOpen, setDiffModalOpen] = useState(false);
  const [pendingDiffBullets, setPendingDiffBullets] = useState<TailorDiffBullet[]>([]);
  const [pendingSummaryDiff, setPendingSummaryDiff] = useState<SummaryDiff | null>(null);
  const [pendingProtectedExperience, setPendingProtectedExperience] = useState<any[]>([]);
  const [pendingProtectedLeadership, setPendingProtectedLeadership] = useState<any[]>([]);
  const [pendingProtectedEducation, setPendingProtectedEducation] = useState<any[]>([]);
  const [pendingProtectedProjects, setPendingProtectedProjects] = useState<any[]>([]);
  const [pendingGeneratedResume, setPendingGeneratedResume] = useState<any>(null);

  useEffect(() => {
    const el = previewContainerRef.current;
    if (!el) return;
    const updateSize = () => {
      if (el.clientWidth > 0) setContainerWidth(el.clientWidth);
    };
    updateSize();
    const ro = new ResizeObserver(() => updateSize());
    ro.observe(el);
    return () => ro.disconnect();
  }, [starter, isEditorCollapsed, showFormattingPanel, template]);

  const activePaperSize: PaperSizeId = ((resumeData?.settings as any)?.paperSize === "LETTER" ? "LETTER" : "A4");
  const activePaperDims = PAPER_DIMENSIONS[activePaperSize];

  useEffect(() => {
    ensureResumeFontLoaded(resumeData?.settings?.fontFamily);
  }, [resumeData?.settings?.fontFamily]);

  useEffect(() => {
    const el = sheetWrapRef.current;
    if (!el) return;
    const updateHeight = () => {
      const container = (el.querySelector(".resume-root-container") as HTMLElement) || el;
      const trueBottom = getTrueContentBottom(container);
      const baseH = activePaperDims.heightPx;
      const computedHeight = trueBottom <= baseH + 25
        ? baseH
        : Math.ceil((trueBottom - 25) / baseH) * baseH;
      setSheetHeight(computedHeight);
    };
    updateHeight();
    const ro = new ResizeObserver(() => updateHeight());
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [template, resumeData, activePaperDims.heightPx]);

  const fitScale = useMemo(() => {
    return computePreviewFitScale({
      containerWidth,
      paperSize: activePaperSize,
      paddingPx: 32,
      scrollbarPx: 18,
      minScale: 0.25,
      maxScale: 1.4,
    });
  }, [containerWidth, activePaperSize]);

  const effectiveScale = zoomMode === "fit" ? fitScale : customZoom / 100;

  const handleStarterDragEnter = (e: React.DragEvent) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files")) {
      e.preventDefault();
      e.stopPropagation();
      dragCounterStarter.current += 1;
      setDragActiveStarter(true);
    }
  };

  const handleStarterDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files")) {
      e.preventDefault();
      e.stopPropagation();
      setDragActiveStarter(true);
    }
  };

  const handleStarterDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterStarter.current -= 1;
    if (dragCounterStarter.current <= 0) {
      dragCounterStarter.current = 0;
      setDragActiveStarter(false);
    }
  };

  const handleStarterDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterStarter.current = 0;
    setDragActiveStarter(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      const ext = file.name.toLowerCase().slice(file.name.lastIndexOf("."));
      if (![".pdf", ".docx", ".txt"].includes(ext)) {
        toast.error("Please drop a valid resume file (.pdf, .docx, or .txt)");
        return;
      }
      onUpload(file);
    }
  };

  const handleWorkspaceDragEnter = (e: React.DragEvent) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files")) {
      e.preventDefault();
      e.stopPropagation();
      dragCounterWorkspace.current += 1;
      setDragActiveWorkspace(true);
    }
  };

  const handleWorkspaceDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files")) {
      e.preventDefault();
      e.stopPropagation();
      setDragActiveWorkspace(true);
    }
  };

  const handleWorkspaceDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterWorkspace.current -= 1;
    if (dragCounterWorkspace.current <= 0) {
      dragCounterWorkspace.current = 0;
      setDragActiveWorkspace(false);
    }
  };

  const handleWorkspaceDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterWorkspace.current = 0;
    setDragActiveWorkspace(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      const ext = file.name.toLowerCase().slice(file.name.lastIndexOf("."));
      if (![".pdf", ".docx", ".txt"].includes(ext)) {
        toast.error("Please drop a valid resume file (.pdf, .docx, or .txt)");
        return;
      }
      onUpload(file);
    }
  };

  const handleFormat = (command: string, value?: string) => {
    applyFormatToSelection(command, value);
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

  const onDragEnd = (result: any) => {
    if (!result.destination) return;
    const { source, destination } = result;

    // 1. Reordering resume sections
    if (
      result.type === "section" ||
      source.droppableId === "section-order-list" ||
      source.droppableId.endsWith("-content")
    ) {
      const sections = getNormalizedSectionOrder(resumeData.settings?.sectionOrder, resumeData);
      const items = Array.from(sections);
      const [reorderedItem] = items.splice(source.index, 1);
      items.splice(destination.index, 0, reorderedItem);

      setResumeData(prev => ({
        ...prev,
        settings: {
          ...prev.settings,
          sectionOrder: items,
        },
      }));
      return;
    }

    // 2. Reordering work experience entries
    if (source.droppableId === "experience-list") {
      const items = Array.from(resumeData.experience);
      const [reorderedItem] = items.splice(source.index, 1);
      items.splice(destination.index, 0, reorderedItem);
      setResumeData(prev => ({ ...prev, experience: items }));
      return;
    }

    // 3. Reordering leadership experience entries
    if (source.droppableId === "leadership-list") {
      const items = Array.from(resumeData.leadership || []);
      const [reorderedItem] = items.splice(source.index, 1);
      items.splice(destination.index, 0, reorderedItem);
      setResumeData(prev => ({ ...prev, leadership: items }));
      return;
    }

    // 4. Reordering education entries
    if (source.droppableId === "education-list") {
      const items = Array.from(resumeData.education);
      const [reorderedItem] = items.splice(source.index, 1);
      items.splice(destination.index, 0, reorderedItem);
      setResumeData(prev => ({ ...prev, education: items }));
      return;
    }

    // 5. Reordering project entries
    if (source.droppableId === "projects-list") {
      const items = Array.from(resumeData.projects);
      const [reorderedItem] = items.splice(source.index, 1);
      items.splice(destination.index, 0, reorderedItem);
      setResumeData(prev => ({ ...prev, projects: items }));
      return;
    }
  };



  // Reload scoped storage if authenticated user changes while mounted (only after auth settles)
  const loadedScopeUidRef = useRef<string | null>(getActiveUserId());
  useEffect(() => {
    if (authLoading) return;
    const nextUid = user?.id ?? null;
    if (loadedScopeUidRef.current === nextUid) return;
    loadedScopeUidRef.current = nextUid;
    restoring.current = true;
    try {
      const savedV2 = getScopedItem("rs-current-resume-v2", nextUid);
      if (savedV2) {
        const parsedV2 = JSON.parse(savedV2) as CanonicalResumeDocumentV2;
        if (parsedV2?.schemaVersion === "2.0.0" && parsedV2?.content) {
          canonicalDocRef.current = parsedV2;
          setResumeData(normalizeResumeSkills(canonicalV2ToLegacyResumeData(parsedV2)));
        }
      } else {
        const saved = getScopedItem("rs-current-resume", nextUid);
        const data = saved ? JSON.parse(saved) : EMPTY_RESUME;
        canonicalDocRef.current = migrateLegacyResumeToV2(data as unknown as Record<string, unknown>);
        setResumeData(normalizeResumeSkills(data));
      }
      const savedTpl = getScopedItem("rs-current-template", nextUid);
      const nextTpl = (savedTpl as TemplateId) || "modern";
      setTemplate(nextTpl);
      const savedStarter = getScopedItem("rs-builder-starter", nextUid);
      setStarter(savedStarter === "scratch" || savedStarter === "uploaded" ? savedStarter : "choose");
      const savedTargetJd = getScopedItem("rs-target-jd", nextUid) || "";
      setTargetJd(savedTargetJd);
      const savedVersions = getScopedItem("rs-resume-versions-v2", nextUid);
      if (savedVersions) {
        const parsedVersions = JSON.parse(savedVersions) as ResumeVersionRecord[];
        if (Array.isArray(parsedVersions) && parsedVersions.length > 0) {
          setLocalVersions(parsedVersions);
        } else {
          setLocalVersions([
            {
              id: "ver_master",
              name: "Master Resume",
              isMaster: true,
              templateId: nextTpl,
              targetJd: savedTargetJd,
              document: canonicalDocRef.current,
              updatedAt: new Date().toISOString(),
              storageMode: "local",
            },
          ]);
        }
      } else {
        setLocalVersions([
          {
            id: "ver_master",
            name: "Master Resume",
            isMaster: true,
            templateId: nextTpl,
            targetJd: savedTargetJd,
            document: canonicalDocRef.current,
            updatedAt: new Date().toISOString(),
            storageMode: "local",
          },
        ]);
      }
      setActiveVersionId(getScopedItem("rs-active-version-id", nextUid) || "ver_master");
    } catch {
      canonicalDocRef.current = migrateLegacyResumeToV2(EMPTY_RESUME as unknown as Record<string, unknown>);
      setResumeData(normalizeResumeSkills(EMPTY_RESUME));
      setTemplate("modern");
      setStarter("choose");
      setTargetJd("");
      setActiveVersionId("ver_master");
    } finally {
      setTimeout(() => {
        restoring.current = false;
      }, 0);
    }
  }, [user?.id, authLoading]);

  // Multi-tab conflict detection on canonical rs-current-resume-v2
  useEffect(() => {
    const scopedCanonicalKey = getScopedKey("rs-current-resume-v2", user?.id ?? undefined);
    const onStorage = (ev: StorageEvent) => {
      if (ev.key !== scopedCanonicalKey || !ev.newValue) return;
      const currentV2 = reconcileLegacyResumeIntoCanonicalV2(
        canonicalDocRef.current,
        resumeData as unknown as Record<string, unknown>,
        { templateId: template, ownerId: user?.id || "local" }
      );
      const conflict = detectMultiTabConflict(currentV2, ev.newValue);
      if (conflict.hasConflict) {
        toast.warning("Newer edit detected in another tab. Review or save before overwriting.");
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [resumeData, template, user?.id]);

  // Persistence & Autosave
  useEffect(() => {
    if (authLoading || restoring.current) return;
    if (loadedScopeUidRef.current !== (user?.id ?? null)) return;
    if (starter !== "choose") {
      if (user?.id) setActiveUserId(user.id);
      const uid = user?.id ?? undefined;
      setScopedItem("rs-builder-starter", starter, uid);
      setScopedItem("rs-current-resume", JSON.stringify(resumeData), uid);
      const nextCanonical = reconcileLegacyResumeIntoCanonicalV2(
        canonicalDocRef.current,
        resumeData as unknown as Record<string, unknown>,
        { templateId: template, ownerId: user?.id || "local" }
      );
      canonicalDocRef.current = nextCanonical;
      setCanonicalRevision((r) => r + 1);
      setScopedItem("rs-current-resume-v2", JSON.stringify(nextCanonical), uid);
      setScopedItem("rs-current-template", template, uid);
      setScopedItem("rs-last-edited", new Date().toISOString(), uid);
    }

    // Debounced Cloud Sync
    if (!user || starter === "choose") return;

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    
    setSaveStatus("saving");
    saveTimerRef.current = setTimeout(async () => {
      try {
        const { error } = await supabase
          .from("resume_drafts")
          .upsert({
            user_id: user.id,
            resume_data: resumeData as any,
            template_id: template,
            updated_at: new Date().toISOString()
          }, { onConflict: 'user_id' });

        if (error) throw error;
        setSaveStatus("saved");
        setTimeout(() => setSaveStatus("idle"), 3000);
      } catch (e) {
        console.error("Autosave failed:", e);
        setSaveStatus("error");
      }
    }, 2000);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [starter, resumeData, template, user]);

  // Initial Load & Cloud Sync
  useEffect(() => {
    if (authLoading || !user) return;
    const reqUserId = user.id;

    const syncCloudDraft = async () => {
      try {
        const { data, error } = await supabase
          .from("resume_drafts")
          .select("*")
          .eq("user_id", reqUserId)
          .maybeSingle();

        // Guard against stale async responses after user switched or signed out
        if (loadedScopeUidRef.current !== reqUserId) return;

        if (error && error.code !== 'PGRST116') throw error; // PGRST116 is not found

        if (data && data.resume_data && typeof data.resume_data === "object") {
          const localLastEdited = getScopedItem("rs-last-edited", reqUserId);
          const cloudLastEdited = data.updated_at;

          // If cloud is newer OR no local data, use cloud
          if (!localLastEdited || new Date(cloudLastEdited) > new Date(localLastEdited)) {
            restoring.current = true;
            setResumeData(normalizeResumeSkills(data.resume_data as unknown as ResumeData));
            setTemplate((data.template_id as TemplateId) || "modern");
            setStarter("uploaded"); // Assuming if there's a draft, they've started
            setTimeout(() => { restoring.current = false; }, 0);
            toast.success("Draft loaded from cloud");
          } else {

            // Local is newer, trigger a sync to cloud immediately
            setSaveStatus("saving");
            await supabase.from("resume_drafts").upsert({
              user_id: user.id,
              resume_data: resumeData as any,
              template_id: template,
              updated_at: new Date().toISOString()
            });
            setSaveStatus("saved");
          }
        }
      } catch (e) {
        console.error("Draft sync failed:", e);
      }
    };

    syncCloudDraft();
  }, [user?.id]);



  const fontFamilies = RESUME_FONTS;

  const onUpload = async (file: File) => {
    setUploading(true);
    try {
      const staged = await runUnifiedDocumentImport(
        { kind: "file", file },
        { templateId: template, ownerId: user?.id || "local" }
      );
      setStagedImport(staged);
      setShowImportReview(true);
      toast.info("Review extracted sections before applying to your resume.");
    } catch (e) {
      console.error("Resume import error:", e);
      toast.error(e instanceof Error ? e.message : "Failed to import resume");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleApplyStagedImport = (
    modeChoice: ImportMode,
    restoredIds: string[],
    resolvedPersonal?: { name?: string; title?: string }
  ) => {
    if (!stagedImport) return;
    const currentV2 = migrateLegacyResumeToV2(
      resumeData as unknown as Record<string, unknown>,
      { templateId: template, ownerId: user?.id || "local" }
    );
    const updatedV2 = applyImportToBuilderDocument(currentV2, stagedImport, modeChoice, {
      restoredUnassignedIds: restoredIds,
    });
    if (resolvedPersonal?.name !== undefined) {
      updatedV2.content.personal.name = resolvedPersonal.name;
    }
    if (resolvedPersonal?.title !== undefined) {
      updatedV2.content.personal.title = resolvedPersonal.title;
    }
    const legacyProjected = canonicalV2ToLegacyResumeData(updatedV2);
    canonicalDocRef.current = updatedV2;
    setCanonicalRevision((r) => r + 1);
    setResumeData(normalizeResumeSkills({ ...legacyProjected, _isPolished: false }));
    setScopedItem("rs-current-resume-v2", JSON.stringify(updatedV2), user?.id ?? undefined);
    setStarter("uploaded");
    setShowImportReview(false);
    setStagedImport(null);
    toast.success("Imported resume applied cleanly!");
  };

  /* ---- Undo / Redo over the whole editing state ---- */
  const snapshot = useMemo(() => ({
    resumeData, template, targetJd
  }), [resumeData, template, targetJd]);

  const applySnapshot = useCallback((s: typeof snapshot) => {
    setResumeData(s.resumeData);
    setTemplate(s.template);
    setTargetJd(s.targetJd);
  }, []);

  const describeChange = useCallback((prev: typeof snapshot, next: typeof snapshot) => {
    if (prev.template !== next.template) return `Template → ${next.template}`;
    const po = JSON.stringify(prev.resumeData?.settings?.sectionOrder);
    const no = JSON.stringify(next.resumeData?.settings?.sectionOrder);
    if (po !== no) return "Section moved";
    if (JSON.stringify(prev.resumeData?.settings?.sections) !== JSON.stringify(next.resumeData?.settings?.sections)) return "Formatting changed";
    if (JSON.stringify(prev.resumeData?.skills) !== JSON.stringify(next.resumeData?.skills)) return "Skills edited";
    if (JSON.stringify(prev.resumeData?.experience) !== JSON.stringify(next.resumeData?.experience)) return "Experience edited";
    if (JSON.stringify(prev.resumeData?.leadership) !== JSON.stringify(next.resumeData?.leadership)) return "Leadership edited";
    if (JSON.stringify(prev.resumeData?.education) !== JSON.stringify(next.resumeData?.education)) return "Education edited";
    if (JSON.stringify(prev.resumeData?.projects) !== JSON.stringify(next.resumeData?.projects)) return "Projects edited";
    if (prev.resumeData?.summary !== next.resumeData?.summary) return "Summary edited";
    if (prev.targetJd !== next.targetJd) return "Job description updated";
    return "Content edited";
  }, []);

  const { undo, redo, canUndo, canRedo, history } = useUndoRedo(snapshot, applySnapshot, { delay: 450, describe: describeChange });

  const addExp = () => setResumeData(prev => ({
    ...prev,
    experience: [...prev.experience, { company: "", role: "", location: "", start: "", end: "", bullets: [] }]
  }));
  const addLeadership = () => setResumeData(prev => ({
    ...prev,
    leadership: [...(prev.leadership || []), { role: "", organization: "", location: "", start: "", end: "", bullets: [] }]
  }));
  const addEdu = () => setResumeData(prev => ({
    ...prev,
    education: [...prev.education, { school: "", degree: "", location: "", start: "", end: "", details: "" }]
  }));
  const addProj = () => setResumeData(prev => ({
    ...prev,
    projects: [...prev.projects, { name: "", tech: "", bullets: [] }]
  }));

  const ACTION_VERBS = [
    "Spearheaded", "Architected", "Engineered", "Optimized", "Accelerated",
    "Automated", "Delivered", "Pioneered", "Streamlined", "Maximized",
    "Overhauled", "Orchestrated", "Implemented", "Devised", "Scaled"
  ];

  const IMPACT_PHRASES = [
    "resulting in a 34% increase in operational throughput",
    "reducing processing latency by 45% across production workloads",
    "saving 15+ engineering hours weekly through automated workflows",
    "driving a 28% increase in system reliability and test coverage",
    "accelerating team delivery speed by 40% with zero downtime",
    "scaling active client adoption by 52% within two quarters"
  ];

  const boostBullets = (rawBullets: string[]) => {
    return rawBullets.map((bullet) => {
      const trimmed = bullet.trim().replace(/^[-•*]\s*/, "");
      if (!trimmed) return "";
      
      // If already contains metric or strong numbers, keep structure and enhance
      if (/\d+%|\$\d+|\d+x/i.test(trimmed)) {
        return trimmed;
      }
      
      const words = trimmed.split(" ");
      const verb = ACTION_VERBS[Math.floor(Math.random() * ACTION_VERBS.length)];
      const impact = IMPACT_PHRASES[Math.floor(Math.random() * IMPACT_PHRASES.length)];
      
      // Replace weak starts like "Worked on", "Responsible for", "Helped with"
      let cleanText = trimmed;
      if (/^(worked on|responsible for|helped with|assisted with|handled|managed)/i.test(cleanText)) {
        cleanText = cleanText.replace(/^(worked on|responsible for|helped with|assisted with|handled|managed)\s*/i, "");
      }
      
      return `${verb} ${cleanText.charAt(0).toLowerCase() + cleanText.slice(1)}, ${impact}.`;
    });
  };

  const improveExperienceBullets = (index: number) => {
    const exp = resumeData.experience[index];
    if (!exp || exp.bullets.length === 0 || (exp.bullets.length === 1 && !exp.bullets[0].trim())) {
      toast.error("Add some bullet points first to polish");
      return;
    }
    const boosted = boostBullets(exp.bullets);
    const updated = [...resumeData.experience];
    updated[index].bullets = boosted;
    setResumeData(prev => ({ ...prev, experience: updated }));
    triggerConfetti();
    toast.success("✨ Bullets upgraded with action verbs & metric XYZ formulas!");
  };

  const improveLeadershipBullets = (index: number) => {
    const lead = (resumeData.leadership || [])[index];
    if (!lead || lead.bullets.length === 0 || (lead.bullets.length === 1 && !lead.bullets[0].trim())) {
      toast.error("Add some bullet points first to polish");
      return;
    }
    const boosted = boostBullets(lead.bullets);
    const updated = [...(resumeData.leadership || [])];
    updated[index].bullets = boosted;
    setResumeData(prev => ({ ...prev, leadership: updated }));
    triggerConfetti();
    toast.success("✨ Leadership bullets upgraded with metrics & power verbs!");
  };

  const improveProjectBullets = (index: number) => {
    const proj = resumeData.projects[index];
    if (!proj || proj.bullets.length === 0 || (proj.bullets.length === 1 && !proj.bullets[0].trim())) {
      toast.error("Add some bullet points first to polish");
      return;
    }
    const boosted = boostBullets(proj.bullets);
    const updated = [...resumeData.projects];
    updated[index].bullets = boosted;
    setResumeData(prev => ({ ...prev, projects: updated }));
    triggerConfetti();
    toast.success("✨ Project bullets upgraded with metrics & technical impact!");
  };

  const improveSummary = () => {
    if (!resumeData.summary.trim()) {
      toast.error("Type or paste a draft summary first");
      return;
    }
    const polished = `Results-driven and accomplished professional with proven experience designing and delivering high-performance scalable solutions. Recognized for accelerating project delivery by 35%, cutting operational bottlenecks by 40%, and maintaining 99.9% reliability across cross-functional engineering deliverables.`;
    setResumeData(prev => ({ ...prev, summary: polished }));
    triggerConfetti();
    toast.success("✨ Executive summary boosted with action verbs & metric impact!");
  };

  const handleInjectKeyword = (keyword: string) => {
    const currentSkills = [...(resumeData.skills || [])];
    if (currentSkills.length === 0) {
      currentSkills.push({ category: "Technical Skills", items: [keyword] });
    } else {
      const firstCat = currentSkills[0];
      if (!firstCat.items.includes(keyword)) {
        firstCat.items = [...firstCat.items, keyword];
      }
    }
    setResumeData(prev => ({ ...prev, skills: currentSkills }));
    triggerConfetti();
    toast.success(`Injected "${keyword}" into skills!`);
  };

  const generate = async () => {
    if (!resumeData.name.trim()) return toast.error("Add your name at minimum");
    if (mode === "verbatim") {
      setShowEditHint(true);
      return;
    }
    if (!user) return requireAuth("use AI polish");
    setLoading(true);
    try {
      const profile = {
        ...resumeData,
        links: resumeData.links.filter(l => l.url.trim()).map(l => ({ label: l.label.trim() || "Link", url: l.url.trim() })),
      };
      const { data, error } = await supabase.functions.invoke("generate-resume", { body: { profile, targetJd } });
      if (error || (data as any)?.error) {
        toast.error((data as any)?.error || error?.message || "Failed");
        return;
      }
      const generated = (data as any).resume;

      // Lock down authentic facts so AI cannot alter official titles, companies, degrees, or dates
      const protectedExperience = (generated.experience || []).map((exp: any, idx: number) => {
        const original = resumeData.experience[idx];
        return {
          ...exp,
          company: original?.company?.trim() || exp.company,
          role: original?.role?.trim() || exp.role,
          location: original?.location || exp.location,
          start: original?.start || exp.start,
          end: original?.end || exp.end,
          bullets: Array.isArray(exp.bullets) && exp.bullets.length > 0 ? exp.bullets : (original?.bullets || []),
        };
      });

      const protectedLeadership = (generated.leadership && generated.leadership.length > 0
        ? generated.leadership
        : (resumeData.leadership || [])
      ).map((lead: any, idx: number) => {
        const original = (resumeData.leadership || [])[idx];
        return {
          ...lead,
          organization: original?.organization?.trim() || lead.organization,
          role: original?.role?.trim() || lead.role,
          location: original?.location || lead.location,
          start: original?.start || lead.start,
          end: original?.end || lead.end,
          bullets: Array.isArray(lead.bullets) && lead.bullets.length > 0 ? lead.bullets : (original?.bullets || []),
        };
      });

      const protectedEducation = (generated.education || resumeData.education || []).map((edu: any, idx: number) => {
        const original = (resumeData.education || [])[idx];
        return {
          ...edu,
          school: original?.school?.trim() || edu.school,
          degree: original?.degree?.trim() || edu.degree,
          location: original?.location || edu.location,
          start: original?.start || edu.start,
          end: original?.end || edu.end,
          details: original?.details || edu.details,
        };
      });

      const protectedProjects = (generated.projects || resumeData.projects || []).map((proj: any, idx: number) => {
        const original = (resumeData.projects || [])[idx];
        return {
          ...proj,
          name: original?.name?.trim() || proj.name,
          tech: original?.tech || proj.tech,
          bullets: Array.isArray(proj.bullets) && proj.bullets.length > 0 ? proj.bullets : (original?.bullets || []),
        };
      });

      // Extract bullet differences for user side-by-side review and approval
      const diffBullets: TailorDiffBullet[] = [];

      // 1. Experience bullets
      protectedExperience.forEach((exp: any, expIdx: number) => {
        const origExp = resumeData.experience[expIdx];
        const origBullets = origExp?.bullets || [];
        const genBullets = exp.bullets || [];
        const maxLen = Math.max(origBullets.length, genBullets.length);

        for (let bIdx = 0; bIdx < maxLen; bIdx++) {
          const original = (origBullets[bIdx] || "").trim();
          const improved = (genBullets[bIdx] || "").trim();
          if (original !== improved) {
            diffBullets.push({
              id: `exp-${expIdx}-${bIdx}`,
              sectionType: "experience",
              entryIndex: expIdx,
              bulletIndex: bIdx,
              entryTitle: `${exp.role || "Role"} | ${exp.company || "Company"}`,
              original,
              improved: improved || original,
              accepted: true,
            });
          }
        }
      });

      // 2. Leadership bullets
      protectedLeadership.forEach((lead: any, leadIdx: number) => {
        const origLead = (resumeData.leadership || [])[leadIdx];
        const origBullets = origLead?.bullets || [];
        const genBullets = lead.bullets || [];
        const maxLen = Math.max(origBullets.length, genBullets.length);

        for (let bIdx = 0; bIdx < maxLen; bIdx++) {
          const original = (origBullets[bIdx] || "").trim();
          const improved = (genBullets[bIdx] || "").trim();
          if (original !== improved) {
            diffBullets.push({
              id: `lead-${leadIdx}-${bIdx}`,
              sectionType: "leadership",
              entryIndex: leadIdx,
              bulletIndex: bIdx,
              entryTitle: `${lead.role || "Role"} | ${lead.organization || "Organization"}`,
              original,
              improved: improved || original,
              accepted: true,
            });
          }
        }
      });

      // 3. Projects bullets
      protectedProjects.forEach((proj: any, projIdx: number) => {
        const origProj = (resumeData.projects || [])[projIdx];
        const origBullets = origProj?.bullets || [];
        const genBullets = proj.bullets || [];
        const maxLen = Math.max(origBullets.length, genBullets.length);

        for (let bIdx = 0; bIdx < maxLen; bIdx++) {
          const original = (origBullets[bIdx] || "").trim();
          const improved = (genBullets[bIdx] || "").trim();
          if (original !== improved) {
            diffBullets.push({
              id: `proj-${projIdx}-${bIdx}`,
              sectionType: "projects",
              entryIndex: projIdx,
              bulletIndex: bIdx,
              entryTitle: proj.name || "Project",
              original,
              improved: improved || original,
              accepted: true,
            });
          }
        }
      });

      // 4. Professional Summary diff
      let summaryDiff: SummaryDiff | null = null;
      const originalSummary = (resumeData.summary || "").trim();
      const improvedSummary = (generated.summary || "").trim();
      if (originalSummary !== improvedSummary && improvedSummary) {
        summaryDiff = {
          original: originalSummary,
          improved: improvedSummary,
          accepted: true,
        };
      }

      setPendingProtectedExperience(protectedExperience);
      setPendingProtectedLeadership(protectedLeadership);
      setPendingProtectedEducation(protectedEducation);
      setPendingProtectedProjects(protectedProjects);
      setPendingGeneratedResume(generated);
      setPendingDiffBullets(diffBullets);
      setPendingSummaryDiff(summaryDiff);

      // Open side-by-side diff review modal if improvements exist
      if (diffBullets.length > 0 || summaryDiff) {
        setDiffModalOpen(true);
        toast.info(`AI generated ${diffBullets.length + (summaryDiff ? 1 : 0)} improvements. Review & accept below.`);
      } else {
        toast.success("Resume already closely matches target requirements!");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleApplyTailorDiff = (
    acceptedDiffs: TailorDiffBullet[],
    appliedSummary: SummaryDiff | null
  ) => {
    // 1. Rebuild experience bullets based on user's accept/discard choices
    const finalExperience = (pendingProtectedExperience.length ? pendingProtectedExperience : resumeData.experience).map((exp, expIdx) => {
      const origExp = resumeData.experience[expIdx];
      const origBullets = origExp?.bullets || [];
      const genBullets = exp.bullets || [];
      const maxLen = Math.max(origBullets.length, genBullets.length);

      const bullets: string[] = [];
      for (let bIdx = 0; bIdx < maxLen; bIdx++) {
        const diff = acceptedDiffs.find(
          (d) => d.sectionType === "experience" && d.entryIndex === expIdx && d.bulletIndex === bIdx
        );
        if (diff) {
          bullets.push(diff.accepted ? diff.improved : (diff.original || genBullets[bIdx]));
        } else if (bIdx < genBullets.length) {
          bullets.push(genBullets[bIdx]);
        } else if (bIdx < origBullets.length) {
          bullets.push(origBullets[bIdx]);
        }
      }
      return {
        ...exp,
        bullets: bullets.filter(Boolean),
      };
    });

    // 2. Rebuild leadership bullets
    const finalLeadership = (pendingProtectedLeadership.length ? pendingProtectedLeadership : (resumeData.leadership || [])).map((lead, leadIdx) => {
      const origLead = (resumeData.leadership || [])[leadIdx];
      const origBullets = origLead?.bullets || [];
      const genBullets = lead.bullets || [];
      const maxLen = Math.max(origBullets.length, genBullets.length);

      const bullets: string[] = [];
      for (let bIdx = 0; bIdx < maxLen; bIdx++) {
        const diff = acceptedDiffs.find(
          (d) => d.sectionType === "leadership" && d.entryIndex === leadIdx && d.bulletIndex === bIdx
        );
        if (diff) {
          bullets.push(diff.accepted ? diff.improved : (diff.original || genBullets[bIdx]));
        } else if (bIdx < genBullets.length) {
          bullets.push(genBullets[bIdx]);
        } else if (bIdx < origBullets.length) {
          bullets.push(origBullets[bIdx]);
        }
      }
      return {
        ...lead,
        bullets: bullets.filter(Boolean),
      };
    });

    // 3. Rebuild projects bullets
    const finalProjects = (pendingProtectedProjects.length ? pendingProtectedProjects : (resumeData.projects || [])).map((proj, projIdx) => {
      const origProj = (resumeData.projects || [])[projIdx];
      const origBullets = origProj?.bullets || [];
      const genBullets = proj.bullets || [];
      const maxLen = Math.max(origBullets.length, genBullets.length);

      const bullets: string[] = [];
      for (let bIdx = 0; bIdx < maxLen; bIdx++) {
        const diff = acceptedDiffs.find(
          (d) => d.sectionType === "projects" && d.entryIndex === projIdx && d.bulletIndex === bIdx
        );
        if (diff) {
          bullets.push(diff.accepted ? diff.improved : (diff.original || genBullets[bIdx]));
        } else if (bIdx < genBullets.length) {
          bullets.push(genBullets[bIdx]);
        } else if (bIdx < origBullets.length) {
          bullets.push(origBullets[bIdx]);
        }
      }
      return {
        ...proj,
        bullets: bullets.filter(Boolean),
      };
    });

    // 4. Summary
    const finalSummary = appliedSummary?.accepted
      ? appliedSummary.improved
      : (resumeData.summary || "");

    // 5. Skills
    const generatedSkills = pendingGeneratedResume?.skills;
    const finalSkills = generatedSkills && generatedSkills.length > 0
      ? generatedSkills
      : resumeData.skills;

    const acceptedCount = acceptedDiffs.filter((d) => d.accepted).length + (appliedSummary?.accepted ? 1 : 0);

    const currentSettings = {
      ...resumeData.settings,
      skillsLayout: resumeData.settings?.skillsLayout || "horizontal",
    };

    setResumeData(normalizeResumeSkills({
      ...resumeData,
      summary: finalSummary,
      experience: finalExperience,
      leadership: finalLeadership,
      education: pendingProtectedEducation.length ? pendingProtectedEducation : resumeData.education,
      projects: finalProjects,
      skills: finalSkills,
      _isPolished: true,
      settings: currentSettings,
    }));

    toast.success(`Applied ${acceptedCount} approved improvements to your resume!`);
    setShowEditHint(true);
  };

  const handleAutoFitToOnePage = () => {
    const el = sheetWrapRef.current;
    const container = (el?.querySelector(".resume-root-container") as HTMLElement) || el;
    const currentTrueBottom = container ? getTrueContentBottom(container) : sheetHeight;

    const result = calculateFitToOnePageSettings(resumeData.settings || {}, currentTrueBottom, activePaperSize);

    if (result.isAlreadySinglePage) {
      toast.success("Your resume already fits on 1 page!");
      return;
    }

    setResumeData((prev) => ({
      ...prev,
      settings: result.settings,
    }));
    if (result.recommendMultiPage) {
      toast.info(result.description);
    } else {
      toast.success(`Adjusted spacing to fit 1 page (${result.description})`);
    }
  };

  const printPdf = async () => {
    const toastId = toast.loading("Opening crisp vector print dialog...");
    try {
      await new Promise(r => setTimeout(r, 60));
      await printResumeVectorPdf(resumeData, template);
      toast.success("Select 'Save as PDF' to save with 100% vector quality!", { id: toastId });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to open print dialog", { id: toastId });
    }
  };

  const downloadPdf = async () => {
    setExportLifecycle("preparing");
    const toastId = toast.loading("Preparing native vector PDF...");
    try {
      setExportLifecycle("generating");
      await new Promise(r => setTimeout(r, 80));
      await downloadResumePdfFromData(resumeData, template);
      setExportLifecycle("ready");
      toast.success("Native vector PDF downloaded!", { id: toastId });
    } catch (e) {
      setExportLifecycle("failed");
      toast.error(e instanceof Error ? e.message : "Failed to generate PDF — try Print or DOCX.", { id: toastId });
    }
  };

  const downloadDocx = async () => {
    setExportLifecycle("generating");
    const toastId = toast.loading("Generating editable Word document...");
    try {
      await downloadResumeDocxFromData(resumeData, template);
      setExportLifecycle("ready");
      toast.success("Editable Word (.docx) downloaded!", { id: toastId });
    } catch (e) {
      setExportLifecycle("failed");
      toast.error(e instanceof Error ? e.message : "Failed to generate Word document", { id: toastId });
    }
  };

  const verifyCurrentExport = async () => {
    if (!resumeData) return;
    setExportLifecycle("validating");
    try {
      const [{ ensureUnicodeFontsLoaded, generateNativeVectorPdf }, { validateExportedPdf }] = await Promise.all([
        import("@/lib/export/nativePdfExporter"),
        import("@/lib/export/documentValidator"),
      ]);
      await ensureUnicodeFontsLoaded();
      const pdfRes = generateNativeVectorPdf(resumeData, template, { paperSize: activePaperSize });
      const report = await validateExportedPdf(pdfRes.bytes, resumeData, activePaperSize);
      setExportDiagnosticSummary(
        `Verified: ${report.pageCount} page(s), ${activePaperSize}, ${report.hasSelectableText ? "searchable text" : "no text"}, ${report.missingRequiredFields.length} missing fields`
      );
      setExportLifecycle("ready");
    } catch (err) {
      setExportLifecycle("failed");
      setExportDiagnosticSummary(err instanceof Error ? err.message : "Export validation failed");
    }
  };


  const loadVersions = useCallback(async () => {
    if (!user) return;
    setLoadingVersions(true);
    try {
      const { data, error } = await supabase
        .from("resume_versions")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setVersions(data || []);
    } catch (e) {
      console.error("Failed to load versions:", e);
    } finally {
      setLoadingVersions(false);
    }
  }, [user]);

  const saveVersion = async () => {
    if (!user) return requireAuth("save a version");
    if (!versionName.trim()) return toast.error("Enter a name for this version");
    
    try {
      const { error } = await supabase.from("resume_versions").insert({
        user_id: user.id,
        name: versionName.trim(),
        resume_data: resumeData as any,
        template_id: template
      });

      if (error) throw error;
      toast.success("Version saved");
      setVersionName("");
      setShowVersionDialog(false);
      loadVersions();
    } catch (e) {
      toast.error("Failed to save version");
      console.error(e);
    }
  };

  const restoreVersion = (v: any) => {
    setResumeData(v.resume_data);
    setTemplate(v.template_id as TemplateId);
    toast.success(`Restored to: ${v.name}`);
  };

  useEffect(() => {
    if (user) loadVersions();
  }, [user, loadVersions]);



  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <div className="min-h-screen bg-background">
      {showIntro && <BuilderIntroLoader onDone={() => { setShowIntro(false); localStorage.setItem("rs-intro-seen", "true"); }} />}
      <TemplatePreferencesWizard
        open={showWizard}
        onOpenChange={setShowWizard}
        initial={prefs}
        onDone={(p) => {
          setPrefs(p);
          setShowWizard(false);
          const ranked = [...TEMPLATES].sort((a, b) => scoreTemplate(b.id, p) - scoreTemplate(a.id, p));
          if (ranked[0]) setTemplate(ranked[0].id);
          setStarter("scratch");
        }}
      />
      <Navbar />
      <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) onUpload(f); }} />

      {starter === "choose" ? (
        <div 
          className="container py-10 max-w-7xl relative"
          onDragEnter={handleStarterDragEnter}
          onDragOver={handleStarterDragOver}
          onDragLeave={handleStarterDragLeave}
          onDrop={handleStarterDrop}
        >
          <div className="flex items-center gap-3 mb-8">
            <div className="h-12 w-12 rounded-xl bg-gradient-primary text-primary-foreground flex items-center justify-center shadow-glow">
              <Wand2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-3xl font-bold tracking-tight">AI Resume Builder</h1>
              <p className="text-muted-foreground text-sm mt-1">Fill in your info — AI writes polished bullets and formats it into a template.</p>
            </div>
          </div>

          <div className={`mb-6 rounded-2xl border-2 transition-all duration-300 p-6 shadow-card animate-in fade-in slide-in-from-bottom-4 duration-500 ${
            dragActiveStarter 
              ? "border-primary bg-primary/5 shadow-glow ring-4 ring-primary/20 scale-[1.01]" 
              : "border-border bg-gradient-card"
          }`}>
            <div className="text-center mb-8">
              <h2 className="font-display text-2xl font-bold">
                {dragActiveStarter ? "✨ Drop your resume file here!" : "How would you like to start?"}
              </h2>
              <p className="text-muted-foreground mt-2 max-w-lg mx-auto">
                {dragActiveStarter 
                  ? "Release your file to immediately extract and parse your resume with AI." 
                  : "Choose to build a fresh resume from scratch or import your existing one."}
              </p>
            </div>
            <div className="grid sm:grid-cols-2 gap-6 max-w-3xl mx-auto">
              <button 
                type="button" 
                onClick={() => setShowWizard(true)} 
                className="group relative text-left rounded-2xl border-2 border-border bg-background p-6 transition-all duration-300 hover:border-primary/60 hover:-translate-y-1 hover:shadow-glow"
              >
                <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-4 transition-transform group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground">
                  <FilePlus2 className="h-6 w-6" />
                </div>
                <h3 className="font-display text-lg font-bold">Build from scratch</h3>
                <p className="text-sm text-muted-foreground mt-2 text-pretty">Step-by-step guidance for a perfect professional resume.</p>
              </button>

              <div 
                role="button"
                tabIndex={0}
                onClick={() => fileRef.current?.click()} 
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileRef.current?.click(); } }}
                className={`group relative text-left rounded-2xl border-2 p-6 transition-all duration-300 cursor-pointer ${
                  dragActiveStarter 
                    ? "border-primary bg-primary/15 shadow-glow ring-2 ring-primary scale-[1.03]" 
                    : "border-border bg-background hover:border-primary/60 hover:-translate-y-1 hover:shadow-glow"
                }`}
              >
                <div className={`h-12 w-12 rounded-xl flex items-center justify-center mb-4 transition-transform ${
                  dragActiveStarter 
                    ? "bg-primary text-primary-foreground scale-110 animate-bounce" 
                    : "bg-primary/10 text-primary group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground"
                }`}>
                  <Upload className="h-6 w-6" />
                </div>
                <h3 className="font-display text-lg font-bold">
                  {dragActiveStarter ? "Drop resume file here" : "Upload my resume"}
                </h3>
                <p className="text-sm text-muted-foreground mt-2">
                  {dragActiveStarter 
                    ? "PDF, DOCX, or TXT — will auto-populate all fields." 
                    : "Import your existing PDF/DOCX or drag & drop anywhere."}
                </p>
              </div>
            </div>
            {uploading && (
              <div className="mt-8 mx-auto max-w-xl p-5 rounded-2xl bg-card/85 border border-primary/25 shadow-2xl backdrop-blur-md animate-in fade-in zoom-in-95 duration-300">
                <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5">
                  <div className="relative shrink-0">
                    <div className="h-14 w-14 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
                    <Sparkles className="absolute inset-0 m-auto h-5 w-5 text-primary animate-pulse" />
                  </div>
                  <div className="flex-1 w-full text-center sm:text-left">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                        <span>Analyzing your resume...</span>
                      </p>
                      <span className="text-xs font-mono font-bold text-primary px-2 py-0.5 rounded-full bg-primary/10 border border-primary/20 tabular-nums">
                        {Math.round(uploadProgress)}%
                      </span>
                    </div>

                    {/* Animated Loading Bar */}
                    <div
                      className="h-2.5 w-full bg-muted/80 rounded-full overflow-hidden p-0.5 border border-border/60"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(uploadProgress)}
                      aria-label="Resume analysis progress"
                    >
                      <div
                        className="h-full bg-gradient-to-r from-primary via-emerald-400 to-primary rounded-full transition-all duration-300 relative overflow-hidden shadow-xs"
                        style={{ width: `${Math.max(6, Math.min(100, uploadProgress))}%` }}
                      >
                        <div className="absolute inset-0 bg-white/25 animate-[shimmer_1.5s_infinite] -skew-x-12" />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-muted-foreground mt-2">
                      <span className="truncate italic text-muted-foreground/90">{uploadStage}</span>
                      <span className="text-[10px] text-primary/80 font-medium shrink-0 ml-2">Extracting with AI</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {!uploading && (
              <div className="mt-8 text-center text-xs text-muted-foreground/60">
                Secure SSL encryption • Privacy protected • AI powered
              </div>
            )}
          </div>

          {/* TEMPLATE SHOWCASE WITH LIVE SAMPLE PREVIEW */}
          <div className="mt-12 space-y-6 animate-in fade-in slide-in-from-bottom-6 duration-700">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-primary" />
                  <h2 className="font-display text-2xl font-bold tracking-tight">Explore {TEMPLATES.length} Professional Templates</h2>
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  Preview any template with live sample data or pick one to start tailoring immediately.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  type="search"
                  aria-label="Search templates"
                  placeholder="Search 35 templates..."
                  value={templateSearch}
                  onChange={(e) => setTemplateSearch(e.target.value)}
                  className="h-8 w-44 text-xs bg-surface border-border"
                />
                <div className="flex flex-wrap items-center gap-1.5 bg-muted/60 p-1.5 rounded-xl border border-border">
                  {[
                    { id: "all", label: `All (${TEMPLATES.length})` },
                    { id: "popular", label: "Most Popular" },
                    { id: "ats", label: "ATS Friendly" },
                    { id: "executive", label: "Executive" },
                    { id: "modern", label: "Modern" },
                    { id: "creative", label: "Creative" },
                    { id: "academic", label: "Academic" },
                  ].map(cat => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setTemplateFilter(cat.id)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                        templateFilter === cat.id
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground hover:bg-background/80"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
              {TEMPLATES.filter((t) => {
                const matchesCat =
                  templateFilter === "all" ||
                  t.category === templateFilter ||
                  (templateFilter === "popular" && t.tag?.includes("Popular")) ||
                  (templateFilter === "ats" && t.tag?.includes("ATS"));
                const q = templateSearch.trim().toLowerCase();
                const matchesSearch =
                  !q ||
                  t.name.toLowerCase().includes(q) ||
                  t.desc.toLowerCase().includes(q) ||
                  t.category.toLowerCase().includes(q);
                return matchesCat && matchesSearch;
              }).map((t, idx) => {
                const isSelected = template === t.id;
                return (
                  <div
                    key={t.id}
                    className={`group relative rounded-2xl border-2 transition-all duration-300 overflow-hidden flex flex-col bg-card hover:shadow-glow hover:-translate-y-1 ${
                      isSelected ? "border-primary shadow-glow ring-2 ring-primary/30" : "border-border hover:border-primary/50"
                    }`}
                  >
                    <div className="aspect-[1/1.38] w-full bg-slate-100 relative overflow-hidden flex items-start justify-center p-1.5 resume-document-surface">
                      <LazyTemplateMiniPreview template={t.id} scale={0.19} eager={idx < 8} className="pointer-events-none" />
                      
                      {t.tag && (
                        <div className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-full bg-slate-900/90 text-white text-[9px] font-bold tracking-wider uppercase shadow-md border border-white/10">
                          {t.tag}
                        </div>
                      )}

                      {/* Hover action overlay */}
                      <div className="absolute inset-0 bg-slate-950/70 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center p-3 gap-2 z-20 backdrop-blur-[2px]">
                        <Button
                          size="sm"
                          variant="secondary"
                          className="w-full h-8 text-xs font-semibold gap-1.5 shadow"
                          onClick={() => {
                            setPreviewTemplateId(t.id);
                            setUseSampleDataInModal(true);
                          }}
                        >
                          <Eye className="h-3.5 w-3.5" /> Quick Preview
                        </Button>
                        <Button
                          size="sm"
                          className="w-full h-8 text-xs font-bold gap-1.5 bg-primary text-primary-foreground shadow-glow"
                          onClick={() => {
                            setTemplate(t.id);
                            setStarter("scratch");
                          }}
                        >
                          <Sparkles className="h-3.5 w-3.5" /> Use Template
                        </Button>
                      </div>
                    </div>

                    <div className="p-3 bg-card border-t border-border flex flex-col justify-between flex-1">
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <h4 className="font-display text-xs font-bold truncate text-foreground group-hover:text-primary transition-colors">
                            {t.name}
                          </h4>
                          {isSelected && <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0" />}
                        </div>
                        <p className="text-[10px] text-muted-foreground mt-0.5 line-clamp-2 leading-tight">
                          {t.desc}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div 
          className="relative h-[calc(100vh-4.25rem)] overflow-hidden"
          onDragEnter={handleWorkspaceDragEnter}
          onDragOver={handleWorkspaceDragOver}
          onDragLeave={handleWorkspaceDragLeave}
          onDrop={handleWorkspaceDrop}
        >
          {dragActiveWorkspace && (
            <div 
              className="absolute inset-0 z-50 bg-background/85 backdrop-blur-md flex flex-col items-center justify-center p-6 animate-in fade-in zoom-in-95 duration-150 border-4 border-dashed border-primary"
            >
              <div className="max-w-md w-full bg-card rounded-3xl p-8 text-center shadow-2xl border border-primary/30 animate-pulse">
                <div className="h-16 w-16 mx-auto rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4">
                  <Upload className="h-8 w-8 animate-bounce" />
                </div>
                <h3 className="text-xl font-bold font-display text-foreground mb-2">Drop resume file to import</h3>
                <p className="text-xs text-muted-foreground">PDF, DOCX, or TXT — AI will extract and populate your resume details automatically.</p>
              </div>
            </div>
          )}
        <div className="w-full px-2 sm:px-4 py-2 h-full flex flex-col overflow-hidden">
          <div className="shrink-0 bg-[#11141b]/95 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-2 sm:p-2.5 mb-3 shadow-2xl flex flex-wrap items-center justify-between gap-2 z-20 max-w-full">
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" onClick={() => setStarter("choose")} className="text-zinc-400 hover:text-white hover:bg-white/10 h-8 w-8"><ArrowLeft className="h-4 w-4" /></Button>
              <div className="hidden sm:block">
                <h2 className="text-xs font-bold leading-none text-zinc-100">ResumeShot AI</h2>
                <p className="text-[10px] text-zinc-400 font-mono">Editor</p>
              </div>
              <Separator orientation="vertical" className="h-5 mx-1 hidden sm:block bg-white/[0.08]" />

                <div className="flex items-center gap-1">
                  <Button variant="outline" size="icon" onClick={undo} disabled={!canUndo} className="h-8 w-8 border-white/10 bg-[#161922] text-zinc-300 hover:text-white hover:bg-white/10" title="Undo (Ctrl+Z)"><Undo2 className="h-3.5 w-3.5" /></Button>
                  <Button variant="outline" size="icon" onClick={redo} disabled={!canRedo} className="h-8 w-8 border-white/10 bg-[#161922] text-zinc-300 hover:text-white hover:bg-white/10" title="Redo (Ctrl+Shift+Z)"><Redo2 className="h-3.5 w-3.5" /></Button>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" size="icon" className="h-8 w-8 border-white/10 bg-[#161922] text-zinc-300 hover:text-white hover:bg-white/10" title="Edit history"><History className="h-3.5 w-3.5" /></Button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-64 p-0 bg-[#161922] border-white/10 text-zinc-100">
                      <div className="px-3 py-2 border-b border-white/10 text-xs font-bold">Recent edits</div>
                      <div className="max-h-64 overflow-y-auto custom-scrollbar">
                        {history.length === 0 ? (
                          <p className="px-3 py-4 text-xs text-zinc-400">No edits yet — changes you make will be listed here.</p>
                        ) : history.map((h, i) => (
                          <div key={`${h.at}-${i}`} className="px-3 py-2 text-xs flex items-center justify-between gap-2 border-b border-white/5 last:border-0">
                            <span className="truncate text-zinc-200">{h.label}</span>
                            <span className="text-[10px] text-zinc-500 shrink-0 font-mono">{new Date(h.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2 p-2 border-t border-white/10">
                        <Button variant="outline" size="sm" className="flex-1 h-7 text-xs border-white/10 bg-[#11141b] text-zinc-200 hover:text-white" onClick={undo} disabled={!canUndo}>Undo</Button>
                        <Button variant="outline" size="sm" className="flex-1 h-7 text-xs border-white/10 bg-[#11141b] text-zinc-200 hover:text-white" onClick={redo} disabled={!canRedo}>Redo</Button>
                      </div>
                    </PopoverContent>
                  </Popover>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" size="icon" className="h-8 w-8 border-white/10 bg-[#161922] text-zinc-300 hover:text-white hover:bg-white/10" title="Resume versions"><FileText className="h-3.5 w-3.5" /></Button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-80 p-0 bg-[#161922] border-white/10 text-zinc-100">
                      <div className="px-3 py-2 border-b border-white/10 text-xs font-bold flex items-center justify-between">
                        <span>Resume Versions</span>
                        <Button variant="ghost" size="sm" className="h-7 px-2 text-[10px] gap-1 text-emerald-400 hover:bg-emerald-500/10" onClick={() => setShowVersionDialog(true)}>
                          <Plus className="h-3 w-3" /> Save Current
                        </Button>
                      </div>
                      <div className="max-h-80 overflow-y-auto custom-scrollbar">
                        {loadingVersions ? (
                          <div className="p-8 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-zinc-400" /></div>
                        ) : versions.length === 0 ? (
                          <p className="px-3 py-6 text-xs text-zinc-400 text-center italic">No named versions saved yet.</p>
                        ) : versions.map((v) => (
                          <div key={v.id} className="px-3 py-3 text-xs flex items-center justify-between border-b border-white/5 last:border-0 hover:bg-white/5 transition-colors group">
                            <div className="flex-1 min-w-0 pr-2">
                              <div className="font-bold truncate text-zinc-200">{v.name}</div>
                              <div className="text-[10px] text-zinc-500 mt-0.5 font-mono">
                                {new Date(v.created_at).toLocaleDateString()} {new Date(v.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </div>
                            </div>
                            <Button variant="outline" size="sm" className="h-7 text-[10px] opacity-0 group-hover:opacity-100 transition-opacity border-white/10 bg-[#11141b] text-zinc-200 hover:text-white" onClick={() => restoreVersion(v)}>Restore</Button>
                          </div>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              {/* Center/Right: Page Budget Indicator & Sync Status */}
              <div className="flex items-center gap-2">
                {/* 1-Page A4 Budget Indicator */}
                <div
                  className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-semibold border ${
                    sheetHeight <= A4_HEIGHT_PX + 25
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                      : "bg-amber-500/10 border-amber-500/30 text-amber-400 animate-pulse"
                  }`}
                  title={
                    sheetHeight <= A4_HEIGHT_PX + 25
                      ? "Optimal: Single A4 Page"
                      : `Overflowing: ~${Math.ceil(sheetHeight / A4_HEIGHT_PX)} Pages (Tighten spacing or font size in formatting sidebar to fit 1 page)`
                  }
                >
                  <FileText className="h-3 w-3" />
                  <span>
                    {sheetHeight <= A4_HEIGHT_PX + 25 ? "1 Page Layout" : `~${Math.ceil(sheetHeight / A4_HEIGHT_PX)} Pages (Overflow)`}
                  </span>
                </div>

                {sheetHeight > A4_HEIGHT_PX + 25 && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleAutoFitToOnePage}
                    className="h-6 px-2.5 text-[10.5px] font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-full shadow-md shadow-emerald-500/20 flex items-center gap-1 cursor-pointer animate-in fade-in"
                    title="Auto-tune typography & spacing to snap onto 1 page"
                  >
                    <Wand2 className="h-3 w-3" />
                    <span>Fit to 1 Page</span>
                  </Button>
                )}

                {user && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#161922] text-[10px] font-semibold border border-white/10 text-zinc-400">
                    {saveStatus === "saving" ? (
                      <Cloud className="h-3 w-3 animate-pulse text-emerald-400" />
                    ) : saveStatus === "error" ? (
                      <CloudOff className="h-3 w-3 text-destructive" />
                    ) : (
                      <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                    )}
                    <span className="hidden sm:inline">
                      {saveStatus === "saving" ? "Saving..." : saveStatus === "error" ? "Offline" : "Synced"}
                    </span>
                  </div>
                )}

                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setShowTemplateModal(true)}
                  className="h-8 rounded-xl gap-1.5 border-white/10 bg-[#161922] text-zinc-200 hover:text-white hover:bg-white/10 hover:border-emerald-500/30 text-xs transition-all shadow-sm"
                  title="Choose from 18+ ATS & Designer Resume Templates"
                >
                  <Palette className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="hidden sm:inline">Templates</span>
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  data-testid="smart-assistant-toggle"
                  onClick={() => setShowAssistantDrawer((v) => !v)}
                  disabled={!resumeData}
                  className="h-8 rounded-xl gap-1.5 border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:text-white hover:bg-emerald-500/20 text-xs transition-all shadow-sm"
                  title="Open Intelligent Resume Assistant (Completion, Inline AI, ATS, Versions, Pre-Export)"
                >
                  <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="hidden sm:inline">Assistant</span>
                </Button>

                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => runBuilderV2Check(true)}
                  disabled={!resumeData}
                  className="h-8 rounded-xl gap-1.5 border-white/10 bg-[#161922] text-zinc-200 hover:text-white hover:bg-white/10 hover:border-emerald-500/30 text-xs transition-all shadow-sm"
                  title="Run lightweight ATS Engine 2.0 quality check (0 scan credits)"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="hidden sm:inline">ATS 2.0 Check</span>
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowWritingModal(true)}
                  disabled={!resumeData}
                  className="h-8 rounded-xl gap-1.5 border-white/10 bg-[#161922] text-zinc-200 hover:text-white hover:bg-white/10 hover:border-sky-500/30 text-xs transition-all shadow-sm"
                  title="Open AI Writing & Verification Studio (preserves working resume until accepted)"
                >
                  <Sparkles className="h-3.5 w-3.5 text-sky-400" />
                  <span className="hidden sm:inline">AI Writer</span>
                </Button>

                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setShowTargetJdDrawer(true)}
                  className="h-8 rounded-xl gap-1.5 border-white/10 bg-[#161922] text-zinc-200 hover:text-white hover:bg-white/10 hover:border-amber-500/30 text-xs transition-all shadow-sm"
                  title="Target Job Keyword Analyzer & Real-time Gap Ingestion"
                >
                  <Target className="h-3.5 w-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Target JD</span>
                </Button>

                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => fileRef.current?.click()} 
                  className="h-8 rounded-xl gap-1.5 border-white/10 bg-[#161922] text-zinc-200 hover:text-white hover:bg-white/10 hover:border-emerald-500/30 text-xs transition-all shadow-sm"
                  title="Import or drag a resume file (PDF, DOCX, TXT)"
                >
                  <Upload className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="hidden sm:inline">Import</span>
                </Button>

                <Popover>
                  <PopoverTrigger asChild>
                    <Button aria-label="Export resume" className="h-8 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold shadow-md shadow-emerald-500/20 gap-1.5 cursor-pointer text-xs transition-all">
                      <Download className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Export</span>
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-60 p-2 bg-[#161922] border-white/10 text-zinc-100 shadow-2xl" align="end">
                    <Button
                      variant="ghost"
                      className="w-full justify-start gap-2.5 hover:bg-emerald-500/10 text-emerald-400 hover:text-emerald-300 text-xs h-9 font-semibold"
                      onClick={downloadPdf}
                      disabled={!resumeData || !resumeData.name}
                      title="100% razor-sharp vector text, selectable, instant 1-click download"
                    >
                      <Download className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      <div className="flex flex-col items-start text-left leading-tight">
                        <span>Vector PDF (1-Click)</span>
                        <span className="text-[9.5px] font-normal text-zinc-400">Crisp vector text & direct download</span>
                      </div>
                    </Button>
                    <Button
                      variant="ghost"
                      className="w-full justify-start gap-2.5 hover:bg-white/10 text-zinc-200 hover:text-white text-xs h-8"
                      onClick={printPdf}
                      disabled={!resumeData || !resumeData.name}
                      title="Print directly or save via browser print dialog"
                    >
                      <Printer className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                      <span>Print / Browser Save</span>
                    </Button>
                    <Button variant="ghost" className="w-full justify-start gap-2.5 hover:bg-white/10 text-zinc-200 hover:text-white text-xs h-8" onClick={downloadDocx} disabled={!resumeData || !resumeData.name}><FileEdit className="h-3.5 w-3.5 text-emerald-400 shrink-0" /> Word (.docx)</Button>
                    <Button variant="ghost" className="w-full justify-start gap-2.5 hover:bg-white/10 text-zinc-200 hover:text-white text-xs h-8" onClick={() => { downloadPlainTextResume(resumeData); triggerConfetti(); }} disabled={!resumeData || !resumeData.name}><FileText className="h-3.5 w-3.5 text-amber-400 shrink-0" /> Plain Text (.txt)</Button>
                    <Button variant="ghost" className="w-full justify-start gap-2.5 hover:bg-white/10 text-zinc-200 hover:text-white text-xs h-8" onClick={() => downloadResumeMarkdownFromData(resumeData)} disabled={!resumeData || !resumeData.name}><FileText className="h-3.5 w-3.5 text-sky-400 shrink-0" /> Markdown (.md)</Button>
                    <div className="mt-1.5 pt-1.5 border-t border-white/10 space-y-1.5">
                      <div className="px-2 flex items-center justify-between text-[10px] text-zinc-400">
                        <span>{activePaperDims.label} · {Math.max(1, Math.ceil(sheetHeight / activePaperDims.heightPx))}p</span>
                        <span className="uppercase font-mono text-emerald-400">{exportLifecycle}</span>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        data-testid="verify-export-btn"
                        onClick={verifyCurrentExport}
                        disabled={!resumeData || !resumeData.name}
                        className="w-full h-7 text-[11px] border-white/10 bg-[#11141b] text-zinc-200 hover:text-white"
                      >
                        <ShieldCheck className="h-3 w-3 mr-1.5 text-emerald-400" />
                        Verify Exported PDF
                      </Button>
                      {exportDiagnosticSummary && (
                        <p className="px-2 text-[10px] text-emerald-300 leading-snug" data-testid="export-diagnostic-summary">
                          {exportDiagnosticSummary}
                        </p>
                      )}
                    </div>
                  </PopoverContent>
                </Popover>

                <div className="lg:hidden">
                    <Sheet onOpenChange={(open) => { if (open) setMobilePreviewTab("preview"); }}>
                        <SheetTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              data-testid="mobile-preview-btn"
                              onClick={() => {
                                setMobilePreviewTab("preview");
                                if (typeof window !== "undefined") {
                                  setMobileZoom(Math.max(30, Math.min(100, Math.round(((window.innerWidth - 36) / activePaperDims.widthPx) * 100))));
                                }
                              }}
                              className="h-8 px-2.5 rounded-xl border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 text-xs font-semibold flex items-center gap-1.5 shadow-sm shrink-0"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Preview</span>
                            </Button>
                        </SheetTrigger>
                        <SheetContent side="bottom" data-testid="mobile-preview-sheet" className="h-[92vh] p-0 bg-[#090b0e] border-white/10 text-zinc-100 flex flex-col">
                            <SheetTitle className="sr-only">Mobile Resume Preview</SheetTitle>
                            <SheetDescription className="sr-only">Preview, zoom, format, and export your resume</SheetDescription>
                            <div className="p-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
                                <div className="flex items-center gap-1.5">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={mobilePreviewTab === "preview" ? "secondary" : "ghost"}
                                    onClick={() => {
                                setMobilePreviewTab("preview");
                                if (typeof window !== "undefined") {
                                  setMobileZoom(Math.max(30, Math.min(100, Math.round(((window.innerWidth - 36) / activePaperDims.widthPx) * 100))));
                                }
                              }}
                                    className="h-7 px-2.5 text-xs"
                                  >
                                    Preview
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={mobilePreviewTab === "format" ? "secondary" : "ghost"}
                                    onClick={() => setMobilePreviewTab("format")}
                                    className="h-7 px-2.5 text-xs"
                                  >
                                    Format
                                  </Button>
                                </div>
                                <div className="flex items-center gap-1 mr-8">
                                  {mobilePreviewTab === "preview" && (
                                    <>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        aria-label="Mobile zoom out"
                                        className="h-7 w-7 p-0 text-zinc-300"
                                        onClick={() => setMobileZoom((z) => Math.max(25, z - 5))}
                                      >
                                        <Minus className="h-3.5 w-3.5" />
                                      </Button>
                                      <span className="text-[11px] font-mono text-zinc-300 px-1" data-testid="mobile-zoom-label">
                                        {mobileZoom}%
                                      </span>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        aria-label="Mobile zoom in"
                                        className="h-7 w-7 p-0 text-zinc-300"
                                        onClick={() => setMobileZoom((z) => Math.min(120, z + 5))}
                                      >
                                        <Plus className="h-3.5 w-3.5" />
                                      </Button>
                                    </>
                                  )}
                                  <Button variant="ghost" size="sm" onClick={downloadPdf} className="h-7 w-7 p-0 text-zinc-400 hover:text-white" title="Download Vector PDF">
                                    <Download className="h-4 w-4" />
                                  </Button>
                                </div>
                            </div>
                            <div className="flex-1 overflow-auto p-3 custom-scrollbar">
                                {mobilePreviewTab === "format" && resumeData ? (
                                  <ResumeDesignFormattingPanel
                                    settings={resumeData?.settings || {}}
                                    onChangeSettings={(newSettings) => setResumeData((prev) => ({ ...prev, settings: newSettings }))}
                                    template={template}
                                    onChangeTemplate={setTemplate}
                                    onAutoFitToOnePage={handleAutoFitToOnePage}
                                    isOverflowing={sheetHeight > activePaperDims.heightPx + 25}
                                  />
                                ) : resumeData ? (
                                  <div className="w-full flex justify-center overflow-auto">
                                    <div
                                      style={{
                                        width: `${Math.round(activePaperDims.widthPx * (mobileZoom / 100))}px`,
                                        height: `${Math.round(sheetHeight * (mobileZoom / 100))}px`,
                                      }}
                                    >
                                      <div
                                        className="bg-white shadow-xl"
                                        style={{
                                          width: `${activePaperDims.widthPx}px`,
                                          minHeight: `${sheetHeight}px`,
                                          transform: `scale(${mobileZoom / 100})`,
                                          transformOrigin: "top left",
                                        }}
                                      >
                                        <ResumePreview
                                          template={template}
                                          data={resumeData}
                                          onChange={setResumeData}
                                          onUndo={undo}
                                          onRedo={redo}
                                          canUndo={canUndo}
                                          canRedo={canRedo}
                                        />
                                      </div>
                                    </div>
                                  </div>
                                ) : null}
                            </div>
                        </SheetContent>
                    </Sheet>
                </div>
              </div>
            </div>

            <div className="flex-1 min-h-0 flex relative gap-0 overflow-hidden w-full">
              {/* LEFT COLUMN: FORM EDITOR */}
              <div 
                className={`h-full min-h-0 shrink-0 transition-all duration-500 ease-in-out relative flex flex-col ${
                  isEditorCollapsed 
                    ? "w-0 max-w-0 opacity-0 -translate-x-8 pointer-events-none pr-0 overflow-hidden" 
                    : "w-full lg:w-[42%] xl:w-[38%] opacity-100 translate-x-0 pr-3"
                }`}
              >
                <div className="h-full overflow-y-auto overflow-x-hidden pr-1 custom-scrollbar space-y-6 min-h-0">
                  {/* NAVIGATION */}
                  <nav className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-hide sticky top-0 z-20 bg-background/95 backdrop-blur-xl py-2 px-1 -mx-1 border-b border-white/[0.06]">
                    {[
                      { id: "basics", label: "Basics", icon: CheckCircle2 },
                      { id: "summary", label: "Summary", icon: Sparkles },
                      { id: "experience", label: "Experience", icon: FileText },
                      { id: "leadership", label: "Leadership", icon: Award },
                      { id: "education", label: "Education", icon: ArrowDown },
                      { id: "skills", label: "Skills", icon: Wand },
                      { id: "projects", label: "Projects", icon: Link2 },
                      { id: "certs", label: "Certs", icon: CheckCircle2 },
                      { id: "custom", label: "+ Custom", icon: Plus },
                    ].map((s) => (
                      <button 
                        key={s.id} 
                        onClick={() => {
                          const el = document.getElementById(`section-${s.id}`);
                          if (el) {
                            el.scrollIntoView({ behavior: "smooth", block: "start" });
                          }
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-[#161922] border border-white/[0.08] hover:border-emerald-500/40 text-zinc-300 hover:text-white rounded-xl text-[11px] font-semibold transition-all shrink-0 shadow-sm"
                      >
                        <s.icon className="h-3 w-3 text-emerald-400" />
                        {s.label}
                      </button>
                    ))}
                  </nav>

                {/* BASICS */}
                <div id="section-basics" className="bg-[#11141b]/95 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 shadow-xl transition-all hover:border-emerald-500/30">
                  <div className="flex items-center gap-2 mb-6 border-b border-white/[0.06] pb-4">
                    <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                    <h3 className="font-display text-base font-bold text-zinc-100">1. Personal Information</h3>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">Full Name</Label>
                      <Input value={resumeData.name} onChange={e => setResumeData({ ...resumeData, name: e.target.value })} placeholder="John Doe" className="rounded-xl border-white/10 bg-[#161922] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" name="resume-name" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">Job Title</Label>
                      <Input value={resumeData.title} onChange={e => setResumeData({ ...resumeData, title: e.target.value })} placeholder="Software Engineer" className="rounded-xl border-white/10 bg-[#161922] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" name="resume-title" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">Email</Label>
                      <Input value={resumeData.email} onChange={e => setResumeData({ ...resumeData, email: e.target.value })} placeholder="john@example.com" className="rounded-xl border-white/10 bg-[#161922] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" name="resume-email" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">Phone</Label>
                      <Input value={resumeData.phone} onChange={e => setResumeData({ ...resumeData, phone: e.target.value })} placeholder="+1 (555) 000-0000" className="rounded-xl border-white/10 bg-[#161922] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" name="resume-phone" />
                    </div>
                  </div>
                </div>

                {/* PHOTO & LOGO ATTACHMENT */}
                <div id="section-media" className="bg-[#11141b]/95 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 shadow-xl transition-all hover:border-emerald-500/30">
                  <div className="flex items-center gap-2 mb-4 border-b border-white/[0.06] pb-3">
                    <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      <Camera className="h-4 w-4" />
                    </div>
                    <h3 className="font-display text-base font-bold text-zinc-100">Profile Photo & Logo (Optional)</h3>
                  </div>
                  <p className="text-xs text-zinc-400 mb-4">
                    Attach a headshot photo or university/company logo. Formats: PNG, JPG, WEBP.
                  </p>
                  <div className="grid sm:grid-cols-2 gap-4">
                    {/* Profile Photo */}
                    <div className="p-4 rounded-xl border border-white/[0.08] bg-[#161922]/70 space-y-3">
                      <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-300 block">
                        Profile Photo
                      </Label>
                      {resumeData.photoUrl ? (
                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={resumeData.photoUrl}
                              alt="Photo Preview"
                              className="rounded-lg object-cover border border-white/20 shadow-md"
                              style={{ width: `${Math.min(70, resumeData.settings?.photoSize || 90)}px`, height: `${Math.round(Math.min(70, resumeData.settings?.photoSize || 90) * 1.25)}px` }}
                            />
                            <div className="space-y-1.5 flex-1">
                              <div className="grid grid-cols-2 gap-1.5">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="w-full text-xs h-8 border-white/10 text-zinc-200 hover:text-white"
                                  onClick={() => {
                                    const input = document.createElement("input");
                                    input.type = "file";
                                    input.accept = "image/png,image/jpeg,image/jpg,image/webp";
                                    input.onchange = (e: any) => {
                                      const f = e.target.files?.[0];
                                      if (!f) return;
                                      const reader = new FileReader();
                                      reader.onload = () => {
                                        if (typeof reader.result === "string") {
                                          setResumeData(prev => ({ ...prev, photoUrl: reader.result as string }));
                                          toast.success("Profile photo updated!");
                                        }
                                      };
                                      reader.readAsDataURL(f);
                                    };
                                    input.click();
                                  }}
                                >
                                  Change
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="w-full text-xs h-8 border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                                  onClick={() => {
                                    if (resumeData.photoUrl) {
                                      setCropTarget({ type: "photo", src: resumeData.photoUrl });
                                    }
                                  }}
                                >
                                  <Crop className="h-3 w-3 mr-1" /> Crop
                                </Button>
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="w-full text-xs h-7 text-destructive hover:bg-destructive/10"
                                onClick={() => {
                                  setResumeData(prev => ({ ...prev, photoUrl: "" }));
                                  toast.info("Profile photo removed");
                                }}
                              >
                                Remove Photo
                              </Button>
                            </div>
                          </div>

                          {/* Photo Size Slider & Stepper */}
                          <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
                            <div className="flex items-center justify-between text-[10.5px]">
                              <span className="text-zinc-400 font-medium">Photo Size</span>
                              <span className="text-emerald-400 font-mono font-bold">
                                {resumeData.settings?.photoSize || 90}px
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-6 w-6 border-white/10 text-zinc-300 hover:text-white"
                                onClick={() => {
                                  const current = resumeData.settings?.photoSize || 90;
                                  const next = Math.max(40, current - 10);
                                  setResumeData(prev => ({
                                    ...prev,
                                    settings: { ...prev.settings, photoSize: next },
                                  }));
                                }}
                              >
                                <Minus className="h-3 w-3" />
                              </Button>
                              <input
                                type="range"
                                min={40}
                                max={200}
                                step={5}
                                value={resumeData.settings?.photoSize || 90}
                                onChange={e => {
                                  const val = parseInt(e.target.value, 10);
                                  setResumeData(prev => ({
                                    ...prev,
                                    settings: { ...prev.settings, photoSize: val },
                                  }));
                                }}
                                className="flex-1 accent-emerald-500 h-1.5 bg-zinc-700 rounded-lg cursor-pointer"
                              />
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-6 w-6 border-white/10 text-zinc-300 hover:text-white"
                                onClick={() => {
                                  const current = resumeData.settings?.photoSize || 90;
                                  const next = Math.min(200, current + 10);
                                  setResumeData(prev => ({
                                    ...prev,
                                    settings: { ...prev.settings, photoSize: next },
                                  }));
                                }}
                              >
                                <Plus className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>

                          {/* Photo Alignment & Position Controls */}
                          <div className="pt-2 border-t border-white/[0.06] space-y-2">
                            <div className="flex items-center justify-between text-[10.5px]">
                              <span className="text-zinc-400 font-medium">Alignment</span>
                              <div className="flex items-center gap-1">
                                {(["left", "center", "right"] as const).map(align => (
                                  <button
                                    key={align}
                                    type="button"
                                    onClick={() => setResumeData(prev => ({
                                      ...prev,
                                      settings: { ...prev.settings, photoAlign: align },
                                    }))}
                                    className={`px-2 py-0.5 text-[10px] rounded capitalize transition-colors ${
                                      (resumeData.settings?.photoAlign || "right") === align
                                        ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-bold"
                                        : "bg-white/5 text-zinc-400 hover:text-zinc-200 border border-white/10"
                                    }`}
                                  >
                                    {align}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Position Horizontal X Nudge */}
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[10px] text-zinc-400">
                                <span>Horizontal Offset (X)</span>
                                <span className="font-mono text-emerald-400">{resumeData.settings?.photoOffsetX || 0}px</span>
                              </div>
                              <input
                                type="range"
                                min={-250}
                                max={350}
                                step={5}
                                value={resumeData.settings?.photoOffsetX || 0}
                                onChange={e => {
                                  const val = parseInt(e.target.value, 10);
                                  setResumeData(prev => ({
                                    ...prev,
                                    settings: { ...prev.settings, photoOffsetX: val },
                                  }));
                                }}
                                className="w-full accent-emerald-500 h-1.5 bg-zinc-700 rounded-lg cursor-pointer"
                              />
                            </div>

                            {/* Position Vertical Y Nudge */}
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[10px] text-zinc-400">
                                <span>Vertical Offset (Y)</span>
                                <span className="font-mono text-emerald-400">{resumeData.settings?.photoOffsetY || 0}px</span>
                              </div>
                              <input
                                type="range"
                                min={-150}
                                max={450}
                                step={5}
                                value={resumeData.settings?.photoOffsetY || 0}
                                onChange={e => {
                                  const val = parseInt(e.target.value, 10);
                                  setResumeData(prev => ({
                                    ...prev,
                                    settings: { ...prev.settings, photoOffsetY: val },
                                  }));
                                }}
                                className="w-full accent-emerald-500 h-1.5 bg-zinc-700 rounded-lg cursor-pointer"
                              />
                            </div>

                            {/* Reset Position Button */}
                            {(resumeData.settings?.photoOffsetX || resumeData.settings?.photoOffsetY) ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setResumeData(prev => ({
                                  ...prev,
                                  settings: { ...prev.settings, photoOffsetX: 0, photoOffsetY: 0 },
                                }))}
                                className="w-full text-[10px] h-6 text-zinc-400 hover:text-white"
                              >
                                ↺ Reset Photo Position
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <Button
                            type="button"
                            variant="outline"
                            className="w-full h-14 border-dashed border-white/20 hover:border-emerald-500/50 hover:bg-emerald-500/5 text-zinc-300 flex items-center justify-center gap-2 rounded-xl text-xs font-semibold"
                            onClick={() => {
                              const input = document.createElement("input");
                              input.type = "file";
                              input.accept = "image/png,image/jpeg,image/jpg,image/webp";
                              input.onchange = (e: any) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                const reader = new FileReader();
                                reader.onload = () => {
                                  if (typeof reader.result === "string") {
                                    setResumeData(prev => ({ ...prev, photoUrl: reader.result as string }));
                                    toast.success("Profile photo attached!");
                                  }
                                };
                                reader.readAsDataURL(f);
                              };
                              input.click();
                            }}
                          >
                            <Camera className="h-4 w-4 text-emerald-400" />
                            <span>+ Upload Profile Photo</span>
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Organization / University Logo */}
                    <div className="p-4 rounded-xl border border-white/[0.08] bg-[#161922]/70 space-y-3">
                      <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-300 block">
                        Institution / Logo
                      </Label>
                      {resumeData.logoUrl ? (
                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={resumeData.logoUrl}
                              alt="Logo Preview"
                              className="rounded-lg object-contain bg-white/5 border border-white/20 p-1 shadow-md"
                              style={{ width: `${Math.min(90, resumeData.settings?.logoSize || 130)}px`, height: "48px" }}
                            />
                            <div className="space-y-1.5 flex-1">
                              <div className="grid grid-cols-2 gap-1.5">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="w-full text-xs h-8 border-white/10 text-zinc-200 hover:text-white"
                                  onClick={() => {
                                    const input = document.createElement("input");
                                    input.type = "file";
                                    input.accept = "image/png,image/jpeg,image/jpg,image/webp,image/svg+xml";
                                    input.onchange = (e: any) => {
                                      const f = e.target.files?.[0];
                                      if (!f) return;
                                      const reader = new FileReader();
                                      reader.onload = () => {
                                        if (typeof reader.result === "string") {
                                          setResumeData(prev => ({ ...prev, logoUrl: reader.result as string }));
                                          toast.success("Logo updated!");
                                        }
                                      };
                                      reader.readAsDataURL(f);
                                    };
                                    input.click();
                                  }}
                                >
                                  Change
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="w-full text-xs h-8 border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                                  onClick={() => {
                                    if (resumeData.logoUrl) {
                                      setCropTarget({ type: "logo", src: resumeData.logoUrl });
                                    }
                                  }}
                                >
                                  <Crop className="h-3 w-3 mr-1" /> Crop
                                </Button>
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="w-full text-xs h-7 text-destructive hover:bg-destructive/10"
                                onClick={() => {
                                  setResumeData(prev => ({ ...prev, logoUrl: "" }));
                                  toast.info("Logo removed");
                                }}
                              >
                                Remove Logo
                              </Button>
                            </div>
                          </div>

                          {/* Logo Size Slider & Stepper */}
                          <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
                            <div className="flex items-center justify-between text-[10.5px]">
                              <span className="text-zinc-400 font-medium">Logo Size</span>
                              <span className="text-emerald-400 font-mono font-bold">
                                {resumeData.settings?.logoSize || 130}px
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-6 w-6 border-white/10 text-zinc-300 hover:text-white"
                                onClick={() => {
                                  const current = resumeData.settings?.logoSize || 130;
                                  const next = Math.max(40, current - 15);
                                  setResumeData(prev => ({
                                    ...prev,
                                    settings: { ...prev.settings, logoSize: next },
                                  }));
                                }}
                              >
                                <Minus className="h-3 w-3" />
                              </Button>
                              <input
                                type="range"
                                min={40}
                                max={300}
                                step={5}
                                value={resumeData.settings?.logoSize || 130}
                                onChange={e => {
                                  const val = parseInt(e.target.value, 10);
                                  setResumeData(prev => ({
                                    ...prev,
                                    settings: { ...prev.settings, logoSize: val },
                                  }));
                                }}
                                className="flex-1 accent-emerald-500 h-1.5 bg-zinc-700 rounded-lg cursor-pointer"
                              />
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-6 w-6 border-white/10 text-zinc-300 hover:text-white"
                                onClick={() => {
                                  const current = resumeData.settings?.logoSize || 130;
                                  const next = Math.min(300, current + 15);
                                  setResumeData(prev => ({
                                    ...prev,
                                    settings: { ...prev.settings, logoSize: next },
                                  }));
                                }}
                              >
                                <Plus className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>

                          {/* Logo Alignment & Position Controls */}
                          <div className="pt-2 border-t border-white/[0.06] space-y-2">
                            <div className="flex items-center justify-between text-[10.5px]">
                              <span className="text-zinc-400 font-medium">Alignment</span>
                              <div className="flex items-center gap-1">
                                {(["left", "center", "right"] as const).map(align => (
                                  <button
                                    key={align}
                                    type="button"
                                    onClick={() => setResumeData(prev => ({
                                      ...prev,
                                      settings: { ...prev.settings, logoAlign: align },
                                    }))}
                                    className={`px-2 py-0.5 text-[10px] rounded capitalize transition-colors ${
                                      (resumeData.settings?.logoAlign || "right") === align
                                        ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-bold"
                                        : "bg-white/5 text-zinc-400 hover:text-zinc-200 border border-white/10"
                                    }`}
                                  >
                                    {align}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Position Horizontal X Nudge */}
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[10px] text-zinc-400">
                                <span>Horizontal Offset (X)</span>
                                <span className="font-mono text-emerald-400">{resumeData.settings?.logoOffsetX || 0}px</span>
                              </div>
                              <input
                                type="range"
                                min={-250}
                                max={350}
                                step={5}
                                value={resumeData.settings?.logoOffsetX || 0}
                                onChange={e => {
                                  const val = parseInt(e.target.value, 10);
                                  setResumeData(prev => ({
                                    ...prev,
                                    settings: { ...prev.settings, logoOffsetX: val },
                                  }));
                                }}
                                className="w-full accent-emerald-500 h-1.5 bg-zinc-700 rounded-lg cursor-pointer"
                              />
                            </div>

                            {/* Position Vertical Y Nudge */}
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[10px] text-zinc-400">
                                <span>Vertical Offset (Y)</span>
                                <span className="font-mono text-emerald-400">{resumeData.settings?.logoOffsetY || 0}px</span>
                              </div>
                              <input
                                type="range"
                                min={-150}
                                max={450}
                                step={5}
                                value={resumeData.settings?.logoOffsetY || 0}
                                onChange={e => {
                                  const val = parseInt(e.target.value, 10);
                                  setResumeData(prev => ({
                                    ...prev,
                                    settings: { ...prev.settings, logoOffsetY: val },
                                  }));
                                }}
                                className="w-full accent-emerald-500 h-1.5 bg-zinc-700 rounded-lg cursor-pointer"
                              />
                            </div>

                            {/* Reset Position Button */}
                            {(resumeData.settings?.logoOffsetX || resumeData.settings?.logoOffsetY) ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setResumeData(prev => ({
                                  ...prev,
                                  settings: { ...prev.settings, logoOffsetX: 0, logoOffsetY: 0 },
                                }))}
                                className="w-full text-[10px] h-6 text-zinc-400 hover:text-white"
                              >
                                ↺ Reset Logo Position
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <Button
                            type="button"
                            variant="outline"
                            className="w-full h-14 border-dashed border-white/20 hover:border-emerald-500/50 hover:bg-emerald-500/5 text-zinc-300 flex items-center justify-center gap-2 rounded-xl text-xs font-semibold"
                            onClick={() => {
                              const input = document.createElement("input");
                              input.type = "file";
                              input.accept = "image/png,image/jpeg,image/jpg,image/webp,image/svg+xml";
                              input.onchange = (e: any) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                const reader = new FileReader();
                                reader.onload = () => {
                                  if (typeof reader.result === "string") {
                                    setResumeData(prev => ({ ...prev, logoUrl: reader.result as string }));
                                    toast.success("Logo attached!");
                                  }
                                };
                                reader.readAsDataURL(f);
                              };
                              input.click();
                            }}
                          >
                            <ImageIcon className="h-4 w-4 text-emerald-400" />
                            <span>+ Upload Logo</span>
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* SUMMARY */}
                <div id="section-summary" className="bg-[#11141b]/95 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 shadow-xl transition-all hover:border-emerald-500/30">
                   <div className="flex items-center justify-between mb-6 border-b border-white/[0.06] pb-4">
                     <div className="flex items-center gap-2 flex-1 min-w-0 mr-2">
                        <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          <Sparkles className="h-4 w-4" />
                        </div>
                        <span className="font-display text-sm font-bold text-zinc-400 shrink-0">2.</span>
                        <Input
                          value={resumeData.settings?.customSectionTitles?.summary ?? "Professional Summary"}
                          onChange={e => {
                            const val = e.target.value;
                            setResumeData(prev => ({
                              ...prev,
                              settings: {
                                ...prev.settings,
                                customSectionTitles: {
                                  ...(prev.settings?.customSectionTitles || {}),
                                  summary: val,
                                }
                              }
                            }));
                          }}
                          className="h-8 font-display text-base font-bold bg-transparent border-transparent hover:border-white/10 focus:border-emerald-500 focus:bg-[#161922] px-2 max-w-[240px] rounded-lg transition-colors text-zinc-100"
                          title="Click to rename section heading"
                        />
                     </div>
                     <div className="flex gap-2 shrink-0">
                        <Popover>
                            <PopoverTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-white/10 text-zinc-400 hover:text-white" title="Typography">
                                <Settings2 className="h-4 w-4" />
                            </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-80" align="end">
                                <SectionStyleControls value={resumeData.settings?.sections || {}} onChange={sections => setResumeData(prev => ({ ...prev, settings: { ...prev.settings, sections } }))} baseSize={resumeData.settings?.fontSize || 11} sectionKey="summary" hideHeader />
                            </PopoverContent>
                        </Popover>
                        <Button 
                          type="button"
                          variant="outline" 
                          size="sm" 
                          onClick={improveSummary}
                          className="h-8 rounded-full text-[10px] font-bold gap-1.5 bg-emerald-500/15 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/25 hover:border-emerald-500/60 shadow-sm transition-all cursor-pointer"
                          title="Boost executive summary with high-impact action metrics"
                        >
                            <Sparkles className="h-3 w-3" />
                            AI POLISH
                        </Button>
                     </div>
                   </div>
                   <Textarea 
                     value={resumeData.summary} 
                     onChange={e => setResumeData({ ...resumeData, summary: e.target.value })} 
                     placeholder="A brief overview of your professional background..." 
                     className="min-h-[120px] rounded-xl border-white/10 bg-[#161922] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60 resize-none" 
                     spellCheck={spellCheckEnabled} 
                     name="resume-summary"
                   />
                </div>

                {/* EXPERIENCE */}
                <div id="section-experience" className="bg-[#11141b]/95 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 shadow-xl transition-all hover:border-emerald-500/30">
                  <div className="flex items-center justify-between mb-6 border-b border-white/[0.06] pb-4">
                     <div className="flex items-center gap-2 flex-1 min-w-0 mr-2">
                        <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          <FileText className="h-4 w-4" />
                        </div>
                        <span className="font-display text-sm font-bold text-zinc-400 shrink-0">3.</span>
                        <Input
                          value={resumeData.settings?.customSectionTitles?.experience ?? "Work Experience"}
                          onChange={e => {
                            const val = e.target.value;
                            setResumeData(prev => ({
                              ...prev,
                              settings: {
                                ...prev.settings,
                                customSectionTitles: {
                                  ...(prev.settings?.customSectionTitles || {}),
                                  experience: val,
                                }
                              }
                            }));
                          }}
                          className="h-8 font-display text-base font-bold bg-transparent border-transparent hover:border-white/10 focus:border-emerald-500 focus:bg-[#161922] px-2 max-w-[240px] rounded-lg transition-colors text-zinc-100"
                          title="Click to rename section heading"
                        />
                     </div>
                     <div className="flex gap-2 shrink-0">
                        <Popover>
                            <PopoverTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-white/10 text-zinc-400 hover:text-white" title="Typography">
                                <Settings2 className="h-4 w-4" />
                            </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-80" align="end">
                                <SectionStyleControls value={resumeData.settings?.sections || {}} onChange={sections => setResumeData(prev => ({ ...prev, settings: { ...prev.settings, sections } }))} baseSize={resumeData.settings?.fontSize || 11} sectionKey="experience" hideHeader />
                            </PopoverContent>
                        </Popover>
                        <Button variant="outline" size="sm" onClick={addExp} className="h-8 rounded-full gap-1.5 bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 hover:border-emerald-500/50 shadow-sm transition-all">
                            <Plus className="h-3 w-3" />
                            <span className="text-[10px] font-bold">ADD ROLE</span>
                        </Button>
                     </div>
                   </div>
                   <Droppable droppableId="experience-list">
                     {(provided) => (
                       <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-4">
                         {resumeData.experience.map((exp, i) => (
                           <Draggable key={`exp-${i}`} draggableId={`exp-${i}`} index={i}>
                             {(prov, snap) => (
                               <div
                                 ref={prov.innerRef}
                                 {...prov.draggableProps}
                                 className={`group p-5 rounded-2xl border border-white/[0.08] bg-[#161922]/70 hover:border-white/20 relative transition-all ${
                                   snap.isDragging ? "shadow-2xl ring-2 ring-emerald-500 bg-[#161922] z-50 scale-[1.02]" : ""
                                 }`}
                               >
                                 <div className="flex items-center justify-between mb-3 border-b border-white/[0.06] pb-2">
                                   <div
                                     {...prov.dragHandleProps}
                                     className="flex items-center gap-1.5 text-zinc-400 hover:text-white cursor-grab active:cursor-grabbing text-xs font-semibold"
                                     title="Drag to reorder role"
                                   >
                                     <GripVertical className="h-4 w-4" />
                                     <span>Role #{i + 1}</span>
                                   </div>
                                   <Button 
                                     variant="ghost" 
                                     size="icon" 
                                     className="h-7 w-7 rounded-full text-destructive hover:bg-destructive/10" 
                                     onClick={() => setResumeData(prev => ({ ...prev, experience: prev.experience.filter((_, j) => i !== j) }))}
                                   >
                                     <Trash2 className="h-3.5 w-3.5" />
                                   </Button>
                                 </div>
                                 <div className="grid sm:grid-cols-2 gap-4 mb-4">
                                   <div className="space-y-1.5">
                                     <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">Company</Label>
                                     <Input value={exp.company} onChange={e => { const n = [...resumeData.experience]; n[i].company = e.target.value; setResumeData({ ...resumeData, experience: n }); }} placeholder="Company" className="h-9 rounded-lg border-white/10 bg-[#0d0f14] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" />
                                   </div>
                                   <div className="space-y-1.5">
                                     <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">Role</Label>
                                     <Input value={exp.role} onChange={e => { const n = [...resumeData.experience]; n[i].role = e.target.value; setResumeData({ ...resumeData, experience: n }); }} placeholder="Role" className="h-9 rounded-lg border-white/10 bg-[#0d0f14] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" />
                                   </div>
                                 </div>
                                 <div className="grid sm:grid-cols-3 gap-4 mb-4">
                                   <div className="space-y-1.5">
                                     <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">Location</Label>
                                     <Input value={exp.location} onChange={e => { const n = [...resumeData.experience]; n[i].location = e.target.value; setResumeData({ ...resumeData, experience: n }); }} placeholder="Remote / City" className="h-9 rounded-lg border-white/10 bg-[#0d0f14] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" />
                                   </div>
                                   <div className="space-y-1.5">
                                      <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">Start Date</Label>
                                      <Input value={exp.start} onChange={e => { const n = [...resumeData.experience]; n[i].start = e.target.value; setResumeData({ ...resumeData, experience: n }); }} placeholder="Jan 2022" className="h-9 rounded-lg border-white/10 bg-[#0d0f14] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" />
                                    </div>
                                    <div className="space-y-1.5">
                                      <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">End Date</Label>
                                      <Input value={exp.end} onChange={e => { const n = [...resumeData.experience]; n[i].end = e.target.value; setResumeData({ ...resumeData, experience: n }); }} placeholder="Present" className="h-9 rounded-lg border-white/10 bg-[#0d0f14] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" />
                                    </div>
                                  </div>
                                  <div className="space-y-2">
                                    <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
                                      <div className="flex items-center gap-1.5">
                                        <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-300 ml-1">
                                          Impact Bullets
                                        </Label>
                                        <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 font-mono">
                                          XYZ Formula
                                        </span>
                                      </div>
                                      <Button 
                                        type="button" 
                                        size="sm" 
                                        onClick={() => improveExperienceBullets(i)}
                                        className="h-7 px-2.5 text-xs font-bold bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 rounded-lg shadow-md shadow-emerald-500/20 gap-1.5 cursor-pointer transition-all"
                                        title="Auto-transform bullets with Action Verbs + Metrics + Impact"
                                      >
                                        <Sparkles className="h-3.5 w-3.5" />
                                        <span>AI Boost Bullets</span>
                                      </Button>
                                    </div>
                                    <Textarea 
                                      value={exp.bullets.join('\n')} 
                                      onChange={e => { const n = [...resumeData.experience]; n[i].bullets = e.target.value.split('\n'); setResumeData({ ...resumeData, experience: n }); }} 
                                      placeholder="• Spearheaded migration of auth service, cutting latency by 45%&#10;• Engineered automated CI/CD pipeline saving 15+ hours weekly" 
                                      className="min-h-[110px] rounded-xl border-white/10 bg-[#0d0f14] text-zinc-100 placeholder:text-zinc-600 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60 resize-none" 
                                      spellCheck={spellCheckEnabled} 
                                    />
                                    <div className="flex flex-wrap items-center gap-1.5 pt-1" data-testid={`exp-bullet-tools-${i}`}>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 px-2 text-[10.5px] text-emerald-400 hover:text-emerald-300"
                                        disabled={!exp.bullets[0]?.trim()}
                                        onClick={() => {
                                          setInlineWritingTarget({
                                            section: "experience",
                                            expIndex: i,
                                            bulletIndex: 0,
                                            label: `${exp.role || "Experience"} @ ${exp.company || "Company"} · Bullet 1`,
                                            originalText: exp.bullets[0] || "",
                                          });
                                          setShowAssistantDrawer(true);
                                        }}
                                        title="Improve bullet with Evidence-Verified AI Assistant"
                                      >
                                        <Wand2 className="h-3 w-3 mr-1" /> Improve Bullet with AI
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 px-2 text-[10.5px] text-zinc-400 hover:text-white"
                                        disabled={exp.bullets.length < 2}
                                        onClick={() => {
                                          const n = [...resumeData.experience];
                                          const b = [...n[i].bullets];
                                          const last = b.pop()!;
                                          b.unshift(last);
                                          n[i] = { ...n[i], bullets: b };
                                          setResumeData({ ...resumeData, experience: n });
                                        }}
                                        title="Rotate / reorder bullets"
                                      >
                                        <ArrowUp className="h-3 w-3 mr-1" /> Reorder Bullets
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 px-2 text-[10.5px] text-zinc-400 hover:text-white"
                                        disabled={exp.bullets.length === 0 || !exp.bullets[0]?.includes(";")}
                                        onClick={() => {
                                          const n = [...resumeData.experience];
                                          const first = n[i].bullets[0] || "";
                                          const parts = first.split(";").map((s) => s.trim()).filter(Boolean);
                                          if (parts.length > 1) {
                                            n[i] = { ...n[i], bullets: [...parts, ...n[i].bullets.slice(1)] };
                                            setResumeData({ ...resumeData, experience: n });
                                          }
                                        }}
                                        title="Split semicolon-separated first bullet"
                                      >
                                        Split Bullet
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 px-2 text-[10.5px] text-zinc-400 hover:text-white"
                                        disabled={exp.bullets.length < 2}
                                        onClick={() => {
                                          const n = [...resumeData.experience];
                                          if (n[i].bullets.length >= 2) {
                                            const merged = `${n[i].bullets[0]}; ${n[i].bullets[1]}`;
                                            n[i] = { ...n[i], bullets: [merged, ...n[i].bullets.slice(2)] };
                                            setResumeData({ ...resumeData, experience: n });
                                          }
                                        }}
                                        title="Merge first two bullets"
                                      >
                                        Merge Bullets
                                      </Button>
                                    </div>
                                  </div>
                               </div>
                             )}
                           </Draggable>
                         ))}
                         {provided.placeholder}
                         {resumeData.experience.length === 0 && (
                           <div className="text-center py-10 border-2 border-dashed border-white/10 rounded-2xl text-zinc-500 italic">No experience added.</div>
                         )}
                       </div>
                     )}
                   </Droppable>
                 </div>

                {/* LEADERSHIP EXPERIENCE */}
                <div id="section-leadership" className="bg-[#11141b]/95 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 shadow-xl transition-all hover:border-emerald-500/30">
                   <div className="flex items-center justify-between mb-6 border-b border-white/[0.06] pb-4">
                     <div className="flex items-center gap-2 flex-1 min-w-0 mr-2">
                        <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          <Award className="h-4 w-4" />
                        </div>
                        <span className="font-display text-sm font-bold text-zinc-400 shrink-0">4.</span>
                        <Input
                          value={resumeData.settings?.customSectionTitles?.leadership ?? "Leadership Experience"}
                          onChange={e => {
                            const val = e.target.value;
                            setResumeData(prev => ({
                              ...prev,
                              settings: {
                                ...prev.settings,
                                customSectionTitles: {
                                  ...(prev.settings?.customSectionTitles || {}),
                                  leadership: val,
                                }
                              }
                            }));
                          }}
                          className="h-8 font-display text-base font-bold bg-transparent border-transparent hover:border-white/10 focus:border-emerald-500 focus:bg-[#161922] px-2 max-w-[260px] rounded-lg transition-colors text-zinc-100"
                          title="Click to rename section heading"
                        />
                     </div>
                     <div className="flex gap-2 shrink-0">
                        <Popover>
                            <PopoverTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-white/10 text-zinc-400 hover:text-white" title="Typography">
                                <Settings2 className="h-4 w-4" />
                            </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-80" align="end">
                                <SectionStyleControls value={resumeData.settings?.sections || {}} onChange={sections => setResumeData(prev => ({ ...prev, settings: { ...prev.settings, sections } }))} baseSize={resumeData.settings?.fontSize || 11} sectionKey="leadership" hideHeader />
                            </PopoverContent>
                        </Popover>
                        <Button variant="outline" size="sm" onClick={addLeadership} className="h-8 rounded-full gap-1.5 bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 hover:border-emerald-500/50 shadow-sm transition-all">
                            <Plus className="h-3 w-3" />
                            <span className="text-[10px] font-bold">ADD ROLE</span>
                        </Button>
                     </div>
                   </div>
                   <Droppable droppableId="leadership-list">
                     {(provided) => (
                       <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-4">
                         {(resumeData.leadership || []).map((lead, i) => (
                           <Draggable key={`lead-${i}`} draggableId={`lead-${i}`} index={i}>
                             {(prov, snap) => (
                               <div
                                 ref={prov.innerRef}
                                 {...prov.draggableProps}
                                 className={`group p-5 rounded-2xl border border-white/[0.08] bg-[#161922]/70 hover:border-white/20 relative transition-all ${
                                   snap.isDragging ? "shadow-2xl ring-2 ring-emerald-500 bg-[#161922] z-50 scale-[1.02]" : ""
                                 }`}
                               >
                                 <div className="flex items-center justify-between mb-3 border-b border-white/[0.06] pb-2">
                                   <div
                                     {...prov.dragHandleProps}
                                     className="flex items-center gap-1.5 text-zinc-400 hover:text-white cursor-grab active:cursor-grabbing text-xs font-semibold"
                                     title="Drag to reorder leadership role"
                                   >
                                     <GripVertical className="h-4 w-4" />
                                     <span>Leadership Role #{i + 1}</span>
                                   </div>
                                   <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full text-destructive hover:bg-destructive/10" onClick={() => setResumeData(prev => ({ ...prev, leadership: (prev.leadership || []).filter((_, j) => i !== j) }))}>
                                     <Trash2 className="h-3.5 w-3.5" />
                                   </Button>
                                 </div>
                                 <div className="grid sm:grid-cols-2 gap-4 mb-4">
                                   <div className="space-y-1.5">
                                     <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">Organization</Label>
                                     <Input value={lead.organization} onChange={e => { const n = [...(resumeData.leadership || [])]; n[i].organization = e.target.value; setResumeData({ ...resumeData, leadership: n }); }} placeholder="Organization" className="h-9 rounded-lg border-white/10 bg-[#0d0f14] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" />
                                   </div>
                                   <div className="space-y-1.5">
                                     <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">Role</Label>
                                     <Input value={lead.role} onChange={e => { const n = [...(resumeData.leadership || [])]; n[i].role = e.target.value; setResumeData({ ...resumeData, leadership: n }); }} placeholder="Role" className="h-9 rounded-lg border-white/10 bg-[#0d0f14] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" />
                                   </div>
                                 </div>
                                 <div className="space-y-2">
                                    <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
                                      <div className="flex items-center gap-1.5">
                                        <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-300 ml-1">
                                          Leadership Bullets
                                        </Label>
                                        <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 font-mono">
                                          XYZ Formula
                                        </span>
                                      </div>
                                      <Button 
                                        type="button" 
                                        size="sm" 
                                        onClick={() => improveLeadershipBullets(i)}
                                        className="h-7 px-2.5 text-xs font-bold bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 rounded-lg shadow-md shadow-emerald-500/20 gap-1.5 cursor-pointer transition-all"
                                        title="Auto-transform leadership bullets with action verbs & impact"
                                      >
                                        <Sparkles className="h-3.5 w-3.5" />
                                        <span>AI Boost Bullets</span>
                                      </Button>
                                    </div>
                                    <Textarea 
                                      value={(lead.bullets || []).join('\n')} 
                                      onChange={e => { const n = [...(resumeData.leadership || [])]; n[i].bullets = e.target.value.split('\n'); setResumeData({ ...resumeData, leadership: n }); }} 
                                      placeholder="• Mentored team of 6 engineers and drove agile sprint rituals&#10;• Orchestrated cross-team delivery boosting throughput by 30%" 
                                      className="min-h-[100px] rounded-xl border-white/10 bg-[#0d0f14] text-zinc-100 placeholder:text-zinc-600 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60 resize-none" 
                                      spellCheck={spellCheckEnabled} 
                                    />
                                  </div>
                               </div>
                             )}
                           </Draggable>
                         ))}
                         {provided.placeholder}
                         {(!resumeData.leadership || resumeData.leadership.length === 0) && (
                           <div className="text-center py-10 border-2 border-dashed border-white/10 rounded-2xl text-zinc-500 italic">No leadership added.</div>
                         )}
                       </div>
                     )}
                   </Droppable>
                </div>

                {/* EDUCATION */}
                <div id="section-education" className="bg-[#11141b]/95 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 shadow-xl transition-all hover:border-emerald-500/30">
                  <div className="flex items-center justify-between mb-6 border-b border-white/[0.06] pb-4">
                     <div className="flex items-center gap-2 flex-1 min-w-0 mr-2">
                        <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          <ArrowDown className="h-4 w-4" />
                        </div>
                        <span className="font-display text-sm font-bold text-zinc-400 shrink-0">5.</span>
                        <Input
                          value={resumeData.settings?.customSectionTitles?.education ?? "Education"}
                          onChange={e => {
                            const val = e.target.value;
                            setResumeData(prev => ({
                              ...prev,
                              settings: {
                                ...prev.settings,
                                customSectionTitles: {
                                  ...(prev.settings?.customSectionTitles || {}),
                                  education: val,
                                }
                              }
                            }));
                          }}
                          className="h-8 font-display text-base font-bold bg-transparent border-transparent hover:border-white/10 focus:border-emerald-500 focus:bg-[#161922] px-2 max-w-[240px] rounded-lg transition-colors text-zinc-100"
                          title="Click to rename section heading"
                        />
                     </div>
                     <div className="flex gap-2 shrink-0">
                         <Popover>
                             <PopoverTrigger asChild>
                             <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-white/10 text-zinc-400 hover:text-white" title="Typography">
                                 <Settings2 className="h-4 w-4" />
                             </Button>
                             </PopoverTrigger>
                             <PopoverContent className="w-80" align="end">
                                 <SectionStyleControls value={resumeData.settings?.sections || {}} onChange={sections => setResumeData(prev => ({ ...prev, settings: { ...prev.settings, sections } }))} baseSize={resumeData.settings?.fontSize || 11} sectionKey="education" hideHeader />
                             </PopoverContent>
                         </Popover>
                         <Button variant="outline" size="sm" onClick={addEdu} className="h-8 rounded-full gap-1.5 bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 hover:border-emerald-500/50 shadow-sm transition-all">
                             <Plus className="h-3 w-3" />
                             <span className="text-[10px] font-bold">ADD SCHOOL</span>
                         </Button>
                      </div>
                    </div>
                    <Droppable droppableId="education-list">
                       {(provided) => (
                         <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-4">
                           {resumeData.education.map((edu, i) => (
                             <Draggable key={`edu-${i}`} draggableId={`edu-${i}`} index={i}>
                               {(prov, snap) => (
                                 <div
                                   ref={prov.innerRef}
                                   {...prov.draggableProps}
                                   className={`group p-5 rounded-2xl border border-white/[0.08] bg-[#161922]/70 hover:border-white/20 relative transition-all ${
                                     snap.isDragging ? "shadow-2xl ring-2 ring-emerald-500 bg-[#161922] z-50 scale-[1.02]" : ""
                                   }`}
                                 >
                                   <div className="flex items-center justify-between mb-3 border-b border-white/[0.06] pb-2">
                                     <div
                                       {...prov.dragHandleProps}
                                       className="flex items-center gap-1.5 text-zinc-400 hover:text-white cursor-grab active:cursor-grabbing text-xs font-semibold"
                                       title="Drag to reorder school"
                                     >
                                       <GripVertical className="h-4 w-4" />
                                       <span>Education #{i + 1}</span>
                                     </div>
                                      <div className="flex items-center gap-1 mr-8">
                                        <Button type="button" variant="ghost" size="icon" aria-label={`Move education ${i + 1} up`} disabled={i === 0} className="h-7 w-7 rounded-full text-zinc-400 hover:text-white" onClick={() => { const n = [...resumeData.education]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setResumeData({ ...resumeData, education: n }); }}>
                                          <ArrowUp className="h-3.5 w-3.5" />
                                        </Button>
                                        <Button type="button" variant="ghost" size="icon" aria-label={`Move education ${i + 1} down`} disabled={i === resumeData.education.length - 1} className="h-7 w-7 rounded-full text-zinc-400 hover:text-white" onClick={() => { const n = [...resumeData.education]; [n[i], n[i + 1]] = [n[i + 1], n[i]]; setResumeData({ ...resumeData, education: n }); }}>
                                          <ArrowDown className="h-3.5 w-3.5" />
                                        </Button>
                                        <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full text-destructive hover:bg-destructive/10" onClick={() => setResumeData(prev => ({ ...prev, education: prev.education.filter((_, j) => i !== j) }))}>
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                      </div>
                                   </div>
                                   <div className="grid sm:grid-cols-2 gap-4 mb-4">
                                     <div className="space-y-1.5">
                                       <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">School</Label>
                                       <Input value={edu.school} onChange={e => { const n = [...resumeData.education]; n[i].school = e.target.value; setResumeData({ ...resumeData, education: n }); }} placeholder="University Name" className="h-9 rounded-lg border-white/10 bg-[#0d0f14] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" />
                                     </div>
                                     <div className="space-y-1.5">
                                       <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">Degree</Label>
                                       <Input value={edu.degree} onChange={e => { const n = [...resumeData.education]; n[i].degree = e.target.value; setResumeData({ ...resumeData, education: n }); }} placeholder="B.S. in Computer Science" className="h-9 rounded-lg border-white/10 bg-[#0d0f14] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" />
                                     </div>
                                   </div>
                                   <div className="grid sm:grid-cols-3 gap-4 mb-4">
                                     <div className="space-y-1.5">
                                       <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">Location</Label>
                                       <Input value={edu.location} onChange={e => { const n = [...resumeData.education]; n[i].location = e.target.value; setResumeData({ ...resumeData, education: n }); }} placeholder="City, State" className="h-9 rounded-lg border-white/10 bg-[#0d0f14] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" />
                                     </div>
                                     <div className="space-y-1.5">
                                       <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">Start Date</Label>
                                       <Input value={edu.start} onChange={e => { const n = [...resumeData.education]; n[i].start = e.target.value; setResumeData({ ...resumeData, education: n }); }} placeholder="2018" className="h-9 rounded-lg border-white/10 bg-[#0d0f14] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" />
                                     </div>
                                     <div className="space-y-1.5">
                                       <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">End Date</Label>
                                       <Input value={edu.end} onChange={e => { const n = [...resumeData.education]; n[i].end = e.target.value; setResumeData({ ...resumeData, education: n }); }} placeholder="2022" className="h-9 rounded-lg border-white/10 bg-[#0d0f14] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" />
                                     </div>
                                   </div>
                                   <div className="grid sm:grid-cols-2 gap-4 mb-4">
                                     <div className="space-y-1.5">
                                       <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">Details / CGPA / % / Honors</Label>
                                       <Input value={edu.details} onChange={e => { const n = [...resumeData.education]; n[i].details = e.target.value; setResumeData({ ...resumeData, education: n }); }} placeholder="8.9 CGPA, 94.2%, Dean's List..." className="h-9 rounded-lg border-white/10 bg-[#0d0f14] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" />
                                     </div>
                                     <div className="space-y-1.5">
                                       <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">Specialization / Stream</Label>
                                       <Input value={(edu as any).specialization || ""} onChange={e => { const n = [...resumeData.education]; (n[i] as any).specialization = e.target.value; setResumeData({ ...resumeData, education: n }); }} placeholder="Finance, Computer Science..." className="h-9 rounded-lg border-white/10 bg-[#0d0f14] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" />
                                     </div>
                                   </div>
                                   <div className="grid sm:grid-cols-2 gap-4">
                                     <div className="space-y-1.5">
                                       <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">University / Board</Label>
                                       <Input value={(edu as any).university || (edu as any).board || ""} onChange={e => { const n = [...resumeData.education]; (n[i] as any).university = e.target.value; setResumeData({ ...resumeData, education: n }); }} placeholder="CBSE, Mumbai University..." className="h-9 rounded-lg border-white/10 bg-[#0d0f14] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" />
                                     </div>
                                     <div className="space-y-1.5">
                                       <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">Completion Status</Label>
                                       <select
                                         aria-label={`Completion status for education ${i + 1}`}
                                         value={(edu as any).status || "completed"}
                                         onChange={e => { const n = [...resumeData.education]; (n[i] as any).status = e.target.value; setResumeData({ ...resumeData, education: n }); }}
                                         className="w-full h-9 rounded-lg border border-white/10 bg-[#0d0f14] text-zinc-100 px-3 text-sm focus:ring-1 focus:ring-emerald-500"
                                       >
                                         <option value="completed">Completed</option>
                                         <option value="pursuing">Pursuing / Expected</option>
                                         <option value="enrolled">Enrolled</option>
                                       </select>
                                     </div>
                                   </div>
                                 </div>
                               )}
                             </Draggable>
                           ))}
                           {provided.placeholder}
                           {resumeData.education.length === 0 && (
                             <div className="text-center py-10 border-2 border-dashed border-white/10 rounded-2xl text-zinc-500 italic">No education added.</div>
                           )}
                         </div>
                       )}
                     </Droppable>
                </div>

                {/* PROJECTS */}
                <div id="section-projects" className="bg-[#11141b]/95 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 shadow-xl transition-all hover:border-emerald-500/30">
                  <div className="flex items-center justify-between mb-6 border-b border-white/[0.06] pb-4">
                     <div className="flex items-center gap-2 flex-1 min-w-0 mr-2">
                        <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          <Link2 className="h-4 w-4" />
                        </div>
                        <span className="font-display text-sm font-bold text-zinc-400 shrink-0">6.</span>
                        <Input
                          value={resumeData.settings?.customSectionTitles?.projects ?? "Projects"}
                          onChange={e => {
                            const val = e.target.value;
                            setResumeData(prev => ({
                              ...prev,
                              settings: {
                                ...prev.settings,
                                customSectionTitles: {
                                  ...(prev.settings?.customSectionTitles || {}),
                                  projects: val,
                                }
                              }
                            }));
                          }}
                          className="h-8 font-display text-base font-bold bg-transparent border-transparent hover:border-white/10 focus:border-emerald-500 focus:bg-[#161922] px-2 max-w-[240px] rounded-lg transition-colors text-zinc-100"
                          title="Click to rename section heading"
                        />
                     </div>
                     <div className="flex gap-2 shrink-0">
                        <Popover>
                            <PopoverTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-white/10 text-zinc-400 hover:text-white" title="Typography">
                                <Settings2 className="h-4 w-4" />
                            </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-80" align="end">
                                <SectionStyleControls value={resumeData.settings?.sections || {}} onChange={sections => setResumeData(prev => ({ ...prev, settings: { ...prev.settings, sections } }))} baseSize={resumeData.settings?.fontSize || 11} sectionKey="projects" hideHeader />
                            </PopoverContent>
                        </Popover>
                        <Button variant="outline" size="sm" onClick={addProj} className="h-8 rounded-full gap-1.5 bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 hover:border-emerald-500/50 shadow-sm transition-all">
                            <Plus className="h-3 w-3" />
                            <span className="text-[10px] font-bold">ADD PROJECT</span>
                        </Button>
                     </div>
                   </div>
                    <Droppable droppableId="projects-list">
                      {(provided) => (
                        <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-4">
                          {resumeData.projects.map((proj, i) => (
                            <Draggable key={`proj-${i}`} draggableId={`proj-${i}`} index={i}>
                              {(prov, snap) => (
                                <div
                                  ref={prov.innerRef}
                                  {...prov.draggableProps}
                                  className={`group p-5 rounded-2xl border border-white/[0.08] bg-[#161922]/70 hover:border-white/20 relative transition-all ${
                                    snap.isDragging ? "shadow-2xl ring-2 ring-emerald-500 bg-[#161922] z-50 scale-[1.02]" : ""
                                  }`}
                                >
                                  <div className="flex items-center justify-between mb-3 border-b border-white/[0.06] pb-2">
                                    <div
                                      {...prov.dragHandleProps}
                                      className="flex items-center gap-1.5 text-zinc-400 hover:text-white cursor-grab active:cursor-grabbing text-xs font-semibold"
                                      title="Drag to reorder project"
                                    >
                                      <GripVertical className="h-4 w-4" />
                                      <span>Project #{i + 1}</span>
                                    </div>
                                    <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full text-destructive hover:bg-destructive/10" onClick={() => setResumeData(prev => ({ ...prev, projects: prev.projects.filter((_, j) => i !== j) }))}>
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                  <div className="grid sm:grid-cols-2 gap-4 mb-4">
                                    <div className="space-y-1.5">
                                      <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">Project Name</Label>
                                      <Input value={proj.name} onChange={e => { const n = [...resumeData.projects]; n[i].name = e.target.value; setResumeData({ ...resumeData, projects: n }); }} placeholder="Project Alpha" className="h-9 rounded-lg border-white/10 bg-[#0d0f14] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" />
                                    </div>
                                    <div className="space-y-1.5">
                                      <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">Technologies</Label>
                                      <Input value={proj.tech} onChange={e => { const n = [...resumeData.projects]; n[i].tech = e.target.value; setResumeData({ ...resumeData, projects: n }); }} placeholder="React, Node.js, AWS" className="h-9 rounded-lg border-white/10 bg-[#0d0f14] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" />
                                    </div>
                                  </div>
                                  <div className="space-y-2">
                                    <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
                                      <div className="flex items-center gap-1.5">
                                        <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-300 ml-1">
                                          Project Highlights & Impact
                                        </Label>
                                        <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 font-mono">
                                          XYZ Formula
                                        </span>
                                      </div>
                                      <Button 
                                        type="button" 
                                        size="sm" 
                                        onClick={() => improveProjectBullets(i)}
                                        className="h-7 px-2.5 text-xs font-bold bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 rounded-lg shadow-md shadow-emerald-500/20 gap-1.5 cursor-pointer transition-all"
                                        title="Auto-transform project highlights into quantifiable impact formulas"
                                      >
                                        <Sparkles className="h-3.5 w-3.5" />
                                        <span>AI Boost Bullets</span>
                                      </Button>
                                    </div>
                                    <Textarea 
                                      value={proj.bullets.join('\n')} 
                                      onChange={e => { const n = [...resumeData.projects]; n[i].bullets = e.target.value.split('\n'); setResumeData({ ...resumeData, projects: n }); }} 
                                      placeholder="• Architected microservices cluster handling 10k+ req/sec with 99.9% uptime&#10;• Built real-time analytics dashboard with WebSockets" 
                                      className="min-h-[90px] rounded-xl border-white/10 bg-[#0d0f14] text-zinc-100 placeholder:text-zinc-600 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60 resize-none" 
                                      spellCheck={spellCheckEnabled} 
                                    />
                                  </div>
                                </div>
                              )}
                            </Draggable>
                          ))}
                          {provided.placeholder}
                          {resumeData.projects.length === 0 && (
                            <div className="text-center py-10 border-2 border-dashed border-white/10 rounded-2xl text-zinc-500 italic">No projects added.</div>
                          )}
                        </div>
                      )}
                    </Droppable>
                </div>

                {/* SKILLS & GENERATE */}
                <div id="section-skills" className="bg-[#11141b]/95 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 shadow-xl transition-all hover:border-emerald-500/30">
                  <div className="flex items-center justify-between mb-6 border-b border-white/[0.06] pb-4">
                     <div className="flex items-center gap-2 flex-1 min-w-0 mr-2">
                        <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          <Wand className="h-4 w-4" />
                        </div>
                        <span className="font-display text-sm font-bold text-zinc-400 shrink-0">7.</span>
                        <Input
                          value={resumeData.settings?.customSectionTitles?.skills ?? "Skills & Optimization"}
                          onChange={e => {
                            const val = e.target.value;
                            setResumeData(prev => ({
                              ...prev,
                              settings: {
                                ...prev.settings,
                                customSectionTitles: {
                                  ...(prev.settings?.customSectionTitles || {}),
                                  skills: val,
                                }
                              }
                            }));
                          }}
                          className="h-8 font-display text-base font-bold bg-transparent border-transparent hover:border-white/10 focus:border-emerald-500 focus:bg-[#161922] px-2 max-w-[240px] rounded-lg transition-colors text-zinc-100"
                          title="Click to rename section heading"
                        />
                     </div>
                     <div className="flex gap-2 shrink-0">
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-white/10 text-zinc-400 hover:text-white" title="Typography">
                                    <Settings2 className="h-4 w-4" />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-80" align="end">
                                <SectionStyleControls value={resumeData.settings?.sections || {}} onChange={sections => setResumeData(prev => ({ ...prev, settings: { ...prev.settings, sections } }))} baseSize={resumeData.settings?.fontSize || 11} sectionKey="skills" hideHeader />
                            </PopoverContent>
                        </Popover>
                        <Button variant="outline" size="sm" className="h-8 rounded-full text-[10px] font-bold gap-1.5 bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 hover:border-emerald-500/50 shadow-sm transition-all">
                            <Sparkles className="h-3 w-3" />
                            ATS OPTIMIZE
                        </Button>
                     </div>
                   </div>
                   <div className="space-y-6">

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 ml-1">Skills (One category per line, e.g., Languages: Java, Python)</Label>
                          {/* Quick Skills Layout Switcher */}
                          <div className="flex items-center bg-[#161922] p-0.5 rounded-lg border border-white/10 gap-0.5">
                            <button
                              type="button"
                              onClick={() => setResumeData(prev => ({ ...prev, settings: { ...prev.settings, skillsLayout: "horizontal" } }))}
                              className={`px-2 py-0.5 text-[10px] font-semibold rounded transition-all ${
                                (resumeData.settings?.skillsLayout || "horizontal") === "horizontal"
                                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                                  : "text-zinc-400 hover:text-white"
                              }`}
                              title="Row / Inline format"
                            >
                              Row
                            </button>
                            <button
                              type="button"
                              onClick={() => setResumeData(prev => ({ ...prev, settings: { ...prev.settings, skillsLayout: "columns" } }))}
                              className={`px-2 py-0.5 text-[10px] font-semibold rounded transition-all ${
                                resumeData.settings?.skillsLayout === "columns"
                                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                                  : "text-zinc-400 hover:text-white"
                              }`}
                              title="2 Columns format"
                            >
                              2 Col
                            </button>
                            <button
                              type="button"
                              onClick={() => setResumeData(prev => ({ ...prev, settings: { ...prev.settings, skillsLayout: "vertical" } }))}
                              className={`px-2 py-0.5 text-[10px] font-semibold rounded transition-all ${
                                resumeData.settings?.skillsLayout === "vertical"
                                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                                  : "text-zinc-400 hover:text-white"
                              }`}
                              title="Vertical list format"
                            >
                              Vertical
                            </button>
                          </div>
                        </div>
                        <Textarea 
                          value={resumeData.skills.map(s => isGenericSkillCategory(s.category) ? s.items.join(', ') : `${s.category}: ${s.items.join(', ')}`).join('\n')} 
                          onChange={e => {
                            const lines = e.target.value.split('\n').filter(Boolean);
                            const newSkills = lines.map(line => {
                                const parts = line.split(':');
                                if (parts.length > 1 && parts[0].trim() && !parts[0].includes(',')) {
                                    return { category: parts[0].trim(), items: parts.slice(1).join(':').split(',').map(i => i.trim()).filter(Boolean) };
                                }
                                return { category: "Skills", items: line.split(',').map(i => i.trim()).filter(Boolean) };
                            });
                            setResumeData(normalizeResumeSkills({ ...resumeData, skills: newSkills }));
                          }} 
                          placeholder="Languages: TypeScript, JavaScript&#10;Frameworks: React, Node.js" 
                          className="min-h-[120px] rounded-xl border-white/10 bg-[#161922] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" 
                        />
                        <p className="text-[10px] text-zinc-500 ml-1">Tip: Use "Category: skill1, skill2" for grouping. Choose Row, 2 Col, or Vertical above.</p>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              <Input
                                value={resumeData.settings?.customSectionTitles?.certifications ?? "Certifications"}
                                onChange={e => {
                                  const val = e.target.value;
                                  setResumeData(prev => ({
                                    ...prev,
                                    settings: {
                                      ...prev.settings,
                                      customSectionTitles: {
                                        ...(prev.settings?.customSectionTitles || {}),
                                        certifications: val,
                                      }
                                    }
                                  }));
                                }}
                                className="h-7 text-xs font-bold text-zinc-400 bg-transparent border-transparent hover:border-white/10 focus:border-emerald-500 focus:bg-[#161922] px-1.5 max-w-[200px] rounded transition-colors"
                                title="Click to rename certifications heading"
                              />
                            </div>
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-6 w-6 rounded-full text-zinc-400 hover:text-white" title="Typography">
                                        <Settings2 className="h-3 w-3" />
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-80" align="end">
                                    <SectionStyleControls value={resumeData.settings?.sections || {}} onChange={sections => setResumeData(prev => ({ ...prev, settings: { ...prev.settings, sections } }))} baseSize={resumeData.settings?.fontSize || 11} sectionKey="certifications" hideHeader />
                                </PopoverContent>
                            </Popover>
                        </div>
                        <Textarea 
                          value={resumeData.certifications.join('\n')} 
                          onChange={e => setResumeData({ ...resumeData, certifications: e.target.value.split('\n').filter(Boolean) })} 
                          placeholder="AWS Certified Developer, PMP..." 
                          className="min-h-[60px] rounded-xl border-white/10 bg-[#161922] text-zinc-100 placeholder:text-zinc-500 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500/60" 
                        />
                      </div>

                      {/* Custom Sections (e.g., Disclosure, Declaration, Publications, References, etc.) */}
                      <div id="section-custom" className="space-y-4 pt-3 border-t border-white/[0.08]">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="font-display text-base font-bold text-zinc-100 flex items-center gap-2">
                              <span>Custom Sections & Headings</span>
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium font-sans">
                                Flexible
                              </span>
                            </h4>
                            <p className="text-xs text-zinc-400">
                              Add any section of your own (like Disclosure, Declaration, Publications, References, etc.)
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const newId = `sec_${Date.now()}`;
                              const newSection = {
                                id: newId,
                                title: "DISCLOSURE",
                                content: "",
                                bullets: ["I hereby declare that the information provided above is true to the best of my knowledge."],
                              };
                              const updatedCustom = [...(resumeData.customSections || []), newSection];
                              const currentOrder = getNormalizedSectionOrder(resumeData.settings?.sectionOrder, resumeData);
                              const newOrder = [...currentOrder, `custom_${newId}`];
                              setResumeData(prev => ({
                                ...prev,
                                customSections: updatedCustom,
                                settings: {
                                  ...prev.settings,
                                  sectionOrder: newOrder,
                                },
                              }));
                              toast.success("Custom section added! Check the live preview.");
                            }}
                            className="rounded-xl border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 text-xs font-bold gap-1.5 cursor-pointer shrink-0"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add Custom Section
                          </Button>
                        </div>

                        {(!resumeData.customSections || resumeData.customSections.length === 0) ? (
                          <div className="text-center py-5 border border-dashed border-white/10 rounded-xl bg-white/[0.02] space-y-2">
                            <p className="text-xs text-zinc-400">No custom sections added yet.</p>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                const newId = `sec_${Date.now()}`;
                                const newSection = {
                                  id: newId,
                                  title: "DISCLOSURE",
                                  content: "",
                                  bullets: ["I hereby declare that the information provided above is true to the best of my knowledge."],
                                };
                                const updatedCustom = [...(resumeData.customSections || []), newSection];
                                const currentOrder = getNormalizedSectionOrder(resumeData.settings?.sectionOrder, resumeData);
                                const newOrder = [...currentOrder, `custom_${newId}`];
                                setResumeData(prev => ({
                                  ...prev,
                                  customSections: updatedCustom,
                                  settings: {
                                    ...prev.settings,
                                    sectionOrder: newOrder,
                                  },
                                }));
                                toast.success("Custom section added!");
                              }}
                              className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold gap-1.5 cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              + Add Disclosure or Custom Section
                            </Button>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {resumeData.customSections.map((sec, secIdx) => (
                              <div key={sec.id || secIdx} className="p-4 rounded-xl border border-white/10 bg-[#161922] space-y-3 relative group">
                                <div className="flex items-center justify-between gap-3">
                                  <div className="flex-1">
                                    <Label className="text-[10px] uppercase font-bold text-zinc-400 mb-1 block">
                                      Section Heading / Title
                                    </Label>
                                    <Input
                                      value={sec.title}
                                      onChange={e => {
                                        const val = e.target.value;
                                        const updated = [...(resumeData.customSections || [])];
                                        updated[secIdx] = { ...updated[secIdx], title: val };
                                        setResumeData(prev => ({ ...prev, customSections: updated }));
                                      }}
                                      placeholder="e.g. DISCLOSURE, DECLARATION, PUBLICATIONS..."
                                      className="h-8 font-bold text-sm bg-black/30 border-white/10 text-zinc-100 focus:border-emerald-500"
                                    />
                                  </div>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => {
                                      const updated = (resumeData.customSections || []).filter((_, idx) => idx !== secIdx);
                                      const keyToRemove = `custom_${sec.id}`;
                                      const newOrder = (resumeData.settings?.sectionOrder || []).filter(k => k !== keyToRemove);
                                      setResumeData(prev => ({
                                        ...prev,
                                        customSections: updated,
                                        settings: {
                                          ...prev.settings,
                                          sectionOrder: newOrder.length ? newOrder : undefined,
                                        },
                                      }));
                                      toast.info("Custom section removed");
                                    }}
                                    className="h-8 w-8 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg mt-5 cursor-pointer"
                                    title="Delete this section"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>

                                <div className="space-y-1.5">
                                  <Label className="text-[10px] uppercase font-bold text-zinc-400">
                                    Section Points / Content (one point per line)
                                  </Label>
                                  <Textarea
                                    value={sec.bullets && sec.bullets.length > 0 ? sec.bullets.join("\n") : (sec.content || "")}
                                    onChange={e => {
                                      const text = e.target.value;
                                      const lines = text.split("\n").filter(Boolean);
                                      const updated = [...(resumeData.customSections || [])];
                                      updated[secIdx] = {
                                        ...updated[secIdx],
                                        content: text,
                                        bullets: lines.length > 1 || text.includes("\n") ? lines : (text ? [text] : []),
                                      };
                                      setResumeData(prev => ({ ...prev, customSections: updated }));
                                    }}
                                    placeholder="Enter disclosure point, declaration statements, publications, or details..."
                                    className="min-h-[75px] rounded-lg border-white/10 bg-black/30 text-zinc-100 placeholder:text-zinc-500 text-xs focus:ring-1 focus:ring-emerald-500"
                                  />
                                  <p className="text-[10px] text-zinc-500">Points are rendered directly under the section heading in the resume preview and in export.</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      
                      <Separator className="bg-white/[0.06]" />

                      <div className="p-6 rounded-2xl bg-emerald-500/[0.03] border border-emerald-500/20 space-y-6 relative overflow-hidden group/ai shadow-lg">
                        <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none group-hover/ai:opacity-20 transition-opacity">
                          <Sparkles className="h-20 w-20 text-emerald-400" />
                        </div>
                        
                        <div className="space-y-1.5 relative">
                          <div className="flex items-center gap-2">
                            <Sparkles className="h-5 w-5 text-emerald-400" />
                            <h3 className="font-display font-bold text-emerald-400 tracking-tight text-base">✨ AI RESUME POLISH</h3>
                          </div>
                          <p className="text-xs text-zinc-400 ml-7">
                            "Let AI transform your resume into stronger, job-ready content."
                          </p>
                        </div>

                        <div className="space-y-2 relative">
                          <div className="flex items-center gap-2">
                            <div className="h-6 w-6 rounded-full bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20"><Target className="h-3 w-3 text-emerald-400" /></div>
                            <Label className="font-bold text-xs uppercase tracking-wider text-zinc-300">Target Job Description</Label>
                          </div>
                          <Textarea 
                            value={targetJd} 
                            onChange={e => setTargetJd(e.target.value)} 
                            placeholder="Paste the job description you're applying for to optimize your resume bullets and skills..." 
                            className="min-h-[120px] bg-[#0d0f14] rounded-xl border-white/10 focus:border-emerald-500/50 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-500" 
                          />
                        </div>

                        <div className="bg-[#0d0f14]/80 rounded-xl p-4 border border-white/[0.06] space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-emerald-400">
                              <Sparkles className="h-3.5 w-3.5" />
                              <span className="text-[11px] font-bold uppercase tracking-wider">✨ AI Tailoring & Polish:</span>
                            </div>
                            <span className="text-[10px] bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 px-2 py-0.5 rounded-full font-medium">
                              🛡️ Authenticity Protected
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                            {[
                              "Preserve official job titles & companies strictly",
                              "No hallucinated tasks or fake domains",
                              "Rewrite bullets with strong action verbs",
                              "Highlight genuine transferable skills",
                              "Natural JD keyword & ATS alignment",
                              "Compact & categorized skills layout",
                              "Grounded executive profile summary"
                            ].map((text, idx) => (
                              <div key={idx} className="flex items-start gap-2 group/item">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400/70 mt-0.5 shrink-0 group-hover/item:text-emerald-400 transition-colors" />
                                <span className="text-[11px] text-zinc-300 leading-snug">✓ {text}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                        
                        <div className="space-y-4">
                          <Button 
                            onClick={generate} 
                            disabled={loading} 
                            className="w-full h-12 text-base font-bold bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 shadow-lg shadow-emerald-500/20 rounded-xl group overflow-hidden relative cursor-pointer"
                          >
                            {loading ? (
                              <div className="flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2">
                                <div className="relative">
                                  <Loader2 className="h-5 w-5 animate-spin" />
                                  <Sparkles className="absolute -top-1 -right-1 h-2 w-2 text-slate-950 animate-pulse" />
                                </div>
                                <span className="text-sm font-bold">✨ AI is polishing your resume...</span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2 transition-transform group-hover:scale-[1.01]">
                                <Sparkles className="h-4 w-4 transition-transform group-hover:rotate-12" />
                                <span>✨ Generate Polished Resume with AI</span>
                              </div>
                            )}
                          </Button>

                          {loading && (
                            <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-500">
                              {[
                                "Analyzing your experience",
                                "Improving your wording",
                                "Matching relevant keywords",
                                "Optimizing for ATS"
                              ].map((text, idx) => (
                                <div 
                                  key={idx} 
                                  className="flex items-center gap-2 text-[10px] text-emerald-400"
                                  style={{ animationDelay: `${idx * 150}ms` }}
                                >
                                  <div className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                  <span>{text}</span>
                                </div>
                              ))}
                            </div>
                          )}

                           {resumeData && resumeData.name && !loading && resumeData._isPolished && (
                              <div className="p-3 bg-emerald-500/10 rounded-xl border border-emerald-500/20 animate-in zoom-in-95 space-y-2">
                                <div className="flex items-start gap-3">
                                  <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                                  <div>
                                    <p className="text-xs font-bold text-emerald-400">✓ Resume polished with AI</p>
                                    <p className="text-[10px] text-zinc-400 mt-0.5">"Your content has been optimized with strong verbs and ATS alignment."</p>
                                  </div>
                                </div>
                                {pendingDiffBullets.length > 0 && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setDiffModalOpen(true)}
                                    className="w-full h-7 text-xs border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 font-semibold cursor-pointer"
                                  >
                                    <Eye className="h-3 w-3 mr-1" /> Re-open Diff Review ({pendingDiffBullets.length} bullets)
                                  </Button>
                                )}
                              </div>
                            )}
                         </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

                {/* SLIDE TOGGLE ARROW HANDLE ON THE BORDER */}
                <div className="hidden lg:flex items-center justify-center relative z-30 shrink-0 select-none py-2">
                  <button
                    type="button"
                    onClick={() => setIsEditorCollapsed(!isEditorCollapsed)}
                    className={`group relative flex items-center justify-center -ml-3 w-6 h-14 rounded-full bg-background border-2 border-border/80 hover:border-primary/60 text-muted-foreground hover:text-primary shadow-lg transition-all duration-300 hover:scale-110 focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer ${
                      isEditorCollapsed ? "ml-1" : ""
                    }`}
                    title={isEditorCollapsed ? "Expand Editor (▶)" : "Slide Off Editor (◀)"}
                    aria-label={isEditorCollapsed ? "Expand Editor" : "Slide Off Editor"}
                  >
                    {isEditorCollapsed ? (
                      <ChevronRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
                    ) : (
                      <ChevronLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-0.5" />
                    )}
                  </button>
                </div>

                {/* RIGHT COLUMN: INDEPENDENT PREVIEW PANE */}
                <div className={`hidden lg:flex flex-col h-full overflow-hidden bg-[#11141b]/95 backdrop-blur-xl rounded-3xl border border-white/[0.08] shadow-2xl min-h-0 flex-1 min-w-0 transition-all duration-500 ease-in-out ${isEditorCollapsed ? 'flex-1 w-full' : ''}`}>

                  {/* Rich Text Toolbar */}
                  <div className="shrink-0 flex items-center gap-1 p-2 bg-[#161922]/90 backdrop-blur-md border-b border-white/[0.06]">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-8 w-8 p-0" 
                      onClick={() => handleFormat('bold')}
                      title="Bold"
                    >
                      <Bold className="h-4 w-4" />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-8 w-8 p-0" 
                      onClick={() => handleFormat('italic')}
                      title="Italic"
                    >
                      <Italic className="h-4 w-4" />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-8 w-8 p-0" 
                      onClick={() => handleFormat('underline')}
                      title="Underline"
                    >
                      <Underline className="h-4 w-4" />
                    </Button>
                    <Separator orientation="vertical" className="h-4 mx-1" />
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-8 w-8 p-0" 
                      onClick={() => handleFormat('insertUnorderedList')}
                      title="Bullet List"
                    >
                      <List className="h-4 w-4" />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-8 w-8 p-0" 
                      onClick={() => handleFormat('insertOrderedList')}
                      title="Numbered List"
                    >
                      <ListOrdered className="h-4 w-4" />
                    </Button>
                    <Separator orientation="vertical" className="h-4 mx-1" />
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-8 w-8 p-0" 
                      onClick={() => {
                        const url = prompt("Enter the URL");
                        if (url) handleFormat('createLink', url);
                      }}
                      title="Insert Link"
                    >
                      <LinkIcon className="h-4 w-4" />
                    </Button>
                    <Separator orientation="vertical" className="h-4 mx-1" />
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-8 w-8 p-0" 
                      onClick={() => handleFormat('fontSize', 'decrease')}
                      title="Decrease Font Size"
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <div className="flex items-center px-0.5">
                      <Type className="h-3 w-3 text-muted-foreground" />
                    </div>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-8 w-8 p-0" 
                      onClick={() => handleFormat('fontSize', 'increase')}
                      title="Increase Font Size"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                    <Separator orientation="vertical" className="h-4 mx-1" />
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-8 w-8 p-0" 
                      onClick={handleCopyFormat}
                      title="Copy Formatting"
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className={`h-8 w-8 p-0 ${copiedFormat ? 'text-primary' : 'text-muted-foreground'}`}
                      disabled={!copiedFormat}
                      onClick={handlePasteFormat}
                      title={copiedFormat ? `Paste Formatting (${describeFormat(copiedFormat)})` : "Copy a format first"}
                    >
                      <Paintbrush className="h-4 w-4" />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-8 w-8 p-0" 
                      onClick={() => handleFormat('removeFormat')}
                      title="Clear Formatting"
                    >
                      <Type className="h-4 w-4" />
                    </Button>

                    {/* A4 Canonical Zoom Controls & Formatting Panel Toggle */}
                    <div className="flex items-center gap-1 ml-auto pl-2 border-l border-white/[0.08]">
                      <Button
                        type="button"
                        variant={showFormattingPanel ? "secondary" : "ghost"}
                        size="sm"
                        data-testid="toggle-formatting-panel"
                        onClick={() => setShowFormattingPanel((v) => !v)}
                        className="h-7 px-2 text-[10.5px] font-medium gap-1 mr-1"
                        title={showFormattingPanel ? "Hide formatting panel" : "Show formatting panel"}
                      >
                        <Settings2 className="h-3 w-3" />
                        <span>{showFormattingPanel ? "Hide Format" : "Format"}</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-zinc-400 hover:text-white"
                        onClick={() => {
                          setZoomMode("custom");
                          setCustomZoom((prev) => Math.max(30, Math.round((zoomMode === "fit" ? effectiveScale * 100 : prev) - 5)));
                        }}
                        title="Zoom Out (-5%)"
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <button
                        type="button"
                        onClick={() => setZoomMode(zoomMode === "fit" ? "custom" : "fit")}
                        className="px-2 py-0.5 text-[10.5px] font-mono font-medium rounded-md hover:bg-white/10 transition-colors text-zinc-300 hover:text-white bg-[#161922] border border-white/[0.06]"
                        title="Click to toggle Fit / Custom Zoom"
                      >
                        {zoomMode === "fit" ? `Fit (${Math.round(effectiveScale * 100)}%)` : `${Math.round(customZoom)}%`}
                      </button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-zinc-400 hover:text-white"
                        onClick={() => {
                          setZoomMode("custom");
                          setCustomZoom((prev) => Math.min(160, Math.round((zoomMode === "fit" ? effectiveScale * 100 : prev) + 5)));
                        }}
                        title="Zoom In (+5%)"
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                      <Button
                        variant={zoomMode === "fit" ? "secondary" : "ghost"}
                        size="sm"
                        className={`h-6 px-2 text-[10px] font-bold rounded-md transition-all ${
                          zoomMode === "fit"
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            : "text-zinc-400 hover:text-white hover:bg-white/5"
                        }`}
                        onClick={() => setZoomMode("fit")}
                        title="Auto-fit to available window width"
                      >
                        Fit
                      </Button>
                      <Button
                        variant={zoomMode === "custom" && customZoom === 100 ? "secondary" : "ghost"}
                        size="sm"
                        className={`h-6 px-2 text-[10px] font-bold rounded-md transition-all ${
                          zoomMode === "custom" && customZoom === 100
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            : "text-zinc-400 hover:text-white hover:bg-white/5"
                        }`}
                        onClick={() => {
                          setZoomMode("custom");
                          setCustomZoom(100);
                        }}
                        title="100% Actual A4 Print Scale"
                      >
                        100%
                      </Button>
                      <Button
                        variant={zoomMode === "custom" && customZoom === 85 ? "secondary" : "ghost"}
                        size="sm"
                        className={`hidden sm:inline-flex h-6 px-2 text-[10px] font-bold rounded-md transition-all ${
                          zoomMode === "custom" && customZoom === 85
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            : "text-zinc-400 hover:text-white hover:bg-white/5"
                        }`}
                        onClick={() => {
                          setZoomMode("custom");
                          setCustomZoom(85);
                        }}
                        title="85% Comfortable Desktop Scale"
                      >
                        85%
                      </Button>
                      <Button
                        variant={zoomMode === "custom" && customZoom === 75 ? "secondary" : "ghost"}
                        size="sm"
                        className={`hidden md:inline-flex h-6 px-2 text-[10px] font-bold rounded-md transition-all ${
                          zoomMode === "custom" && customZoom === 75
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            : "text-zinc-400 hover:text-white hover:bg-white/5"
                        }`}
                        onClick={() => {
                          setZoomMode("custom");
                          setCustomZoom(75);
                        }}
                        title="75% Overview Scale"
                      >
                        75%
                      </Button>
                    </div>
                  </div>

                  {/* Independent Scrollable Preview Area with Formatting Sidebar docked on the left of resume */}
                  <div className="flex-1 overflow-hidden flex min-h-0 p-3 sm:p-4 gap-4 bg-[#090b0e]">
                    {/* LEFT OF RESUME: DESIGN & FORMATTING PANEL */}
                    {showFormattingPanel && (
                      <div className="shrink-0 h-full overflow-y-auto custom-scrollbar" data-testid="formatting-panel-container">
                        <ResumeDesignFormattingPanel
                          settings={resumeData?.settings || {}}
                          onChangeSettings={(newSettings) => setResumeData(prev => ({ ...prev, settings: newSettings }))}
                          template={template}
                          onChangeTemplate={setTemplate}
                          onAutoFitToOnePage={handleAutoFitToOnePage}
                          isOverflowing={sheetHeight > activePaperDims.heightPx + 25}
                        />
                      </div>
                    )}

                    {/* RESUME SHEET PREVIEW VIEWPORT (Strict A4/Letter single source of truth with non-clipping center layout) */}
                    <div
                      ref={previewContainerRef}
                      data-testid="preview-scroll-viewport"
                      className="flex-1 overflow-y-auto overflow-x-auto p-4 custom-scrollbar min-h-0 bg-[#090b0e]/90 flex flex-col items-center"
                    >
                      {resumeData ? (
                        <div className="min-w-full w-fit flex flex-col items-center justify-start pb-12">
                          <div
                            className="relative shrink-0 transition-all duration-150"
                            style={{
                              width: `${Math.round(activePaperDims.widthPx * effectiveScale)}px`,
                              height: `${Math.round(sheetHeight * effectiveScale)}px`,
                            }}
                          >
                            <div
                              ref={sheetWrapRef}
                              className="resume-export-target bg-white shadow-2xl shadow-black/80 ring-1 ring-black/10 transition-transform duration-150 rounded-[2px]"
                              style={{
                                width: `${activePaperDims.widthPx}px`,
                                minWidth: `${activePaperDims.widthPx}px`,
                                maxWidth: `${activePaperDims.widthPx}px`,
                                minHeight: `${sheetHeight}px`,
                                height: `${sheetHeight}px`,
                                backgroundColor: "#ffffff",
                                background: "#ffffff",
                                transform: `scale(${effectiveScale})`,
                                transformOrigin: "top left",
                              }}
                            >
                              <ResumePreview
                                template={template}
                                data={resumeData}
                                onChange={setResumeData}
                                onUndo={undo}
                                onRedo={redo}
                                canUndo={canUndo}
                                canRedo={canRedo}
                              />
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="h-full flex flex-col items-center justify-center text-muted-foreground p-12 text-center">
                          <div className="h-20 w-20 rounded-3xl bg-muted/30 flex items-center justify-center mb-6"><Eye className="h-10 w-10 opacity-20" /></div>
                          <h4 className="font-bold text-foreground mb-2">Live Preview</h4>
                          <p className="text-xs max-w-[200px]">Fill in your details and click Generate to see your polished resume here.</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
        </div>
          )}



      <Dialog open={showEditHint} onOpenChange={setShowEditHint}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Your resume is ready!</DialogTitle><DialogDescription>Click any text in the preview to edit.</DialogDescription></DialogHeader>
          <DialogFooter><Button onClick={() => setShowEditHint(false)}>Got it</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showVersionDialog} onOpenChange={setShowVersionDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Save Resume Version</DialogTitle>
            <DialogDescription>Give this snapshot a name to easily roll back later.</DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="version-name" className="text-xs mb-1.5 block">Version Name</Label>
            <Input 
              id="version-name" 
              placeholder="e.g., Before AI Polish, Post-Project Update" 
              value={versionName} 
              onChange={e => setVersionName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && saveVersion()}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowVersionDialog(false)}>Cancel</Button>
            <Button onClick={saveVersion} disabled={!versionName.trim()}>Save Version</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* FULL SAMPLE RESUME PREVIEW MODAL */}
      <Dialog open={!!previewTemplateId} onOpenChange={(open) => !open && setPreviewTemplateId(null)}>
        <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col p-0 overflow-hidden bg-background border-border text-foreground">
          <DialogHeader className="p-4 border-b flex flex-row items-center justify-between shrink-0">
            <div>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                {TEMPLATES.find(t => t.id === previewTemplateId)?.name}
                {TEMPLATES.find(t => t.id === previewTemplateId)?.tag && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30 font-semibold">
                    {TEMPLATES.find(t => t.id === previewTemplateId)?.tag}
                  </span>
                )}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                {TEMPLATES.find(t => t.id === previewTemplateId)?.desc}
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2 pr-6">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setUseSampleDataInModal(!useSampleDataInModal)}
                className="h-8 text-xs font-semibold"
              >
                {useSampleDataInModal ? "View With My Details" : "View With Sample Details"}
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  if (previewTemplateId) {
                    setTemplate(previewTemplateId);
                    setStarter("scratch");
                    setPreviewTemplateId(null);
                  }
                }}
                className="h-8 text-xs bg-primary text-primary-foreground font-bold shadow-glow"
              >
                <Sparkles className="h-3.5 w-3.5 mr-1" /> Use This Template
              </Button>
            </div>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto p-6 bg-muted/20 flex justify-center custom-scrollbar">
            {previewTemplateId && (
              <div className="w-[794px] shrink-0 shadow-2xl rounded-lg overflow-hidden my-auto bg-white">
                <ResumePreview
                  template={previewTemplateId}
                  data={useSampleDataInModal ? SAMPLE_RESUME_DATA : resumeData}
                />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Visual Template Switcher Modal */}
      <TemplateSwitcherModal
        open={showTemplateModal}
        onOpenChange={setShowTemplateModal}
        currentTemplate={template}
        onSelectTemplate={(newTemplate) => {
          setTemplate(newTemplate);
          triggerConfetti();
        }}
      />

      {/* Target Job Keyword Analysis Drawer */}
      <TargetJobKeywordDrawer
        open={showTargetJdDrawer}
        onOpenChange={setShowTargetJdDrawer}
        resumeData={resumeData}
        targetJd={targetJd}
        onTargetJdChange={setTargetJd}
        onInjectKeyword={handleInjectKeyword}
      />

      {/* Interactive Image Cropper Modal */}
      {cropTarget && (
        <ImageCropperModal
          isOpen={Boolean(cropTarget)}
          onClose={() => setCropTarget(null)}
          imageSrc={cropTarget.src}
          title={cropTarget.type === "photo" ? "Crop Profile Photo" : "Crop Institution Logo"}
          aspectRatio={cropTarget.type === "photo" ? 0.78 : undefined}
          onCropComplete={(croppedUrl) => {
            if (cropTarget.type === "photo") {
              setResumeData(prev => {
                const next = { ...prev, photoUrl: croppedUrl };
                try {
                  setScopedItem("rs-current-resume", JSON.stringify(next), user?.id ?? undefined);
                } catch (_) {}
                return next;
              });
              toast.success("Profile photo cropped successfully!");
            } else {
              setResumeData(prev => {
                const next = { ...prev, logoUrl: croppedUrl };
                try {
                  setScopedItem("rs-current-resume", JSON.stringify(next), user?.id ?? undefined);
                } catch (_) {}
                return next;
              });
              toast.success("Logo cropped successfully!");
            }
          }}
        />
      )}

      {/* TAILORING DIFF & BULLET REVIEW MODAL */}
      <TailorDiffPreviewModal
        open={diffModalOpen}
        onOpenChange={setDiffModalOpen}
        diffItems={pendingDiffBullets}
        summaryDiff={pendingSummaryDiff}
        onApplyChanges={handleApplyTailorDiff}
      />

      {/* CONTEXTUAL AI WRITING & VERIFICATION STUDIO MODAL */}
      <Dialog open={showWritingModal} onOpenChange={setShowWritingModal}>
        <DialogContent className="max-w-4xl max-h-[88vh] overflow-y-auto bg-background border-border">
          <DialogHeader>
            <DialogTitle>AI Writing &amp; Verification Studio</DialogTitle>
            <DialogDescription>
              Refine summary, experience bullets, projects, or internships with claim-level factual verification. Changes apply only when you click Accept.
            </DialogDescription>
          </DialogHeader>
          <Suspense fallback={<div className="p-8 text-center text-xs text-muted-foreground">Loading AI Writing Studio...</div>}>
            <WritingAssistantWorkspaceV2
              initialInput={resumeData?.summary || resumeData?.experience?.[0]?.bullets?.[0] || ""}
              fullResumeContext={JSON.stringify(resumeData || {})}
              onApplyToResume={(orig, revised) => {
                if (!resumeData) return;
                setResumeData((prev) => {
                  if (!prev) return prev;
                  if (prev.summary && prev.summary.trim() === orig.trim()) {
                    return { ...prev, summary: revised };
                  }
                  const updatedExp = (prev.experience || []).map((exp) => ({
                    ...exp,
                    bullets: (exp.bullets || []).map((b) => (b.trim() === orig.trim() ? revised : b)),
                  }));
                  return { ...prev, experience: updatedExp };
                });
                toast.success("Applied verified revision to working resume.");
              }}
            />
          </Suspense>
        </DialogContent>
      </Dialog>

      {/* COLLAPSIBLE INTELLIGENT ASSISTANT PANEL (DESKTOP DRAWER & MOBILE FULL-WIDTH SHEET) */}
      {showAssistantDrawer && (
        <div
          role="dialog"
          aria-label="Intelligent Resume Assistant"
          className="fixed inset-y-0 right-0 z-50 w-full sm:w-[410px] shadow-2xl"
        >
          <Suspense fallback={<div className="h-full bg-[#10131a] p-6 text-xs text-zinc-400">Loading Intelligent Assistant...</div>}>
            <IntelligentAssistantPanel
              canonicalDoc={canonicalDocRef.current}
              canonicalRevision={canonicalRevision}
              legacyData={resumeData}
              templateId={template}
              targetJd={targetJd}
              onChangeTargetJd={setTargetJd}
              atsResult={v2BuilderResult}
              atsRevision={atsRevision}
              atsLoading={v2BuilderLoading}
              onRunAtsCheck={() => runBuilderV2Check(false)}
              onOpenTailoringModal={() => {
                setShowAssistantDrawer(false);
                setShowTargetJdDrawer(true);
              }}
              onNavigateSection={(sec) => {
                setShowAssistantDrawer(false);
                const el = document.querySelector(`[data-section-tab="${sec}"], #section-${sec}`);
                if (el instanceof HTMLElement) el.scrollIntoView({ behavior: "smooth", block: "center" });
              }}
              inlineTarget={inlineWritingTarget}
              onClearInlineTarget={() => setInlineWritingTarget(null)}
              onApplyInlineText={(target, newText, expectedRevision) => {
                if (expectedRevision !== canonicalRevisionRef.current) {
                  return false;
                }
                setResumeData((prev) => {
                  if (!prev) return prev;
                  if (target.section === "summary") {
                    return { ...prev, summary: newText };
                  }
                  if (target.section === "experience" && target.expIndex !== undefined && target.bulletIndex !== undefined) {
                    const nextExp = (prev.experience || []).map((exp, ei) =>
                      ei === target.expIndex
                        ? {
                            ...exp,
                            bullets: (exp.bullets || []).map((b, bi) =>
                              bi === target.bulletIndex ? newText : b
                            ),
                          }
                        : exp
                    );
                    return { ...prev, experience: nextExp };
                  }
                  return prev;
                });
                return true;
              }}
              versions={localVersions}
              activeVersionId={activeVersionId}
              onCreateVersion={(name, asMaster = false) => {
                const newVer: ResumeVersionRecord = {
                  id: `ver_${Date.now().toString(36)}`,
                  name,
                  isMaster: asMaster,
                  templateId: template,
                  targetJd,
                  document: JSON.parse(JSON.stringify(canonicalDocRef.current)),
                  lastScores: v2BuilderResult
                    ? {
                        jobCompatibility: v2BuilderResult.scores.jobCompatibility?.score ?? null,
                        atsReadiness: v2BuilderResult.scores.atsReadiness.score,
                        recruiterQuality: v2BuilderResult.scores.recruiterQuality.score,
                      }
                    : undefined,
                  updatedAt: new Date().toISOString(),
                  storageMode: "local",
                };
                setLocalVersions((prev) => [...prev, newVer]);
                setActiveVersionId(newVer.id);
                toast.success(`Saved local version "${name}". Master Resume unchanged.`);
              }}
              onDuplicateVersion={(id) => {
                const src = localVersions.find((v) => v.id === id);
                if (!src) return;
                const copy: ResumeVersionRecord = {
                  ...JSON.parse(JSON.stringify(src)),
                  id: `ver_${Date.now().toString(36)}`,
                  name: `${src.name} (Copy)`,
                  isMaster: false,
                  updatedAt: new Date().toISOString(),
                };
                setLocalVersions((prev) => [...prev, copy]);
                toast.success(`Duplicated "${src.name}".`);
              }}
              onRestoreVersion={(id) => {
                const target = localVersions.find((v) => v.id === id);
                if (!target) return;
                const cloned = JSON.parse(JSON.stringify(target.document)) as CanonicalResumeDocumentV2;
                canonicalDocRef.current = cloned;
                setCanonicalRevision((r) => r + 1);
                setResumeData(normalizeResumeSkills(canonicalV2ToLegacyResumeData(cloned)));
                setTemplate(target.templateId);
                setTargetJd(target.targetJd);
                setActiveVersionId(target.id);
                toast.success(`Restored "${target.name}".`);
              }}
              onDeleteVersion={(id) => {
                setLocalVersions((prev) => prev.filter((v) => v.id !== id || v.isMaster));
                if (activeVersionId === id) setActiveVersionId("ver_master");
              }}
              onClose={() => setShowAssistantDrawer(false)}
            />
          </Suspense>
        </div>
      )}

      {/* LIGHTWEIGHT LOCAL ATS ENGINE 2.0 QUALITY CHECK MODAL (0 SCAN CREDITS) */}
      <Dialog open={showV2Modal} onOpenChange={setShowV2Modal}>
        <DialogContent className="max-w-5xl max-h-[88vh] overflow-y-auto bg-background border-border">
          <DialogHeader>
            <DialogTitle>Working Resume — ATS Engine 2.0 Quality Check</DialogTitle>
            <DialogDescription>
              Lightweight local check (0 paid scan credits consumed). Your working resume is not modified automatically.
            </DialogDescription>
          </DialogHeader>
          <Suspense fallback={<div className="p-8 text-center text-xs text-muted-foreground">Loading ATS Engine 2.0...</div>}>
            <AtsResultsDashboardV2
              result={v2BuilderResult}
              status={v2BuilderLoading ? "analyzing" : "success"}
              statusDetail="Evaluating structured builder resume..."
              onAddJd={() => {
                setShowV2Modal(false);
                setShowTargetJdDrawer(true);
              }}
            />
          </Suspense>
        </DialogContent>
      </Dialog>

      <Suspense fallback={null}>
        <ImportReviewModalV2
          open={showImportReview}
          staged={stagedImport}
          onApply={handleApplyStagedImport}
          onCancel={() => {
            setShowImportReview(false);
            setStagedImport(null);
            toast.info("Import cancelled — your existing resume was not modified.");
          }}
        />
      </Suspense>
    </div>
    </DragDropContext>
  );
}
