import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Sparkles, Plus, Minus, Copy, Paintbrush, Trash2, Download, FileText, Wand2, FileEdit, Upload, FilePlus2, ArrowUp, ArrowDown, CheckCircle2, ArrowLeft, Type, Undo2, Redo2, Settings2, PanelLeftClose, PanelLeftOpen, Printer, Eye, Target, Bold, Italic, List, ListOrdered, Link as LinkIcon, Underline, Cloud, GripVertical, Camera, Image as ImageIcon, Crop, ShieldCheck, Check, ChevronDown } from "lucide-react";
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
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { DragDropContext, Droppable, Draggable } from "react-beautiful-dnd";


import { extractTextFromFile } from "@/lib/extractText";
import { parseResumeTextLocally, separateExperienceAndLeadership } from "@/lib/resumeParser";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Navbar } from "@/components/Navbar";
import { getFunctionErrorBody, getFunctionErrorMessage } from "@/lib/functionError";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Link, useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import {
  TEMPLATES, TemplateId, ResumeData, ResumePreview, TemplateMiniPreview, SAMPLE_RESUME_DATA,
  downloadResumePdfFromData, printResumeVectorPdf, downloadResumeDocxFromData, downloadResumeMarkdownFromData, downloadResumeTxtFromData, buildResumeDataVerbatim,
  normalizeResumeSkills, getNormalizedSectionOrder, isGenericSkillCategory, getTrueContentBottom,
  A4_WIDTH_PX, A4_HEIGHT_PX,
} from "@/lib/resumeTemplates";
import { BuilderIntroLoader } from "@/components/BuilderIntroLoader";
import { TemplatePreferencesWizard, DEFAULT_PREFS, ResumePrefs } from "@/components/TemplatePreferencesWizard";
import { PreferenceFilterBar, scoreTemplate } from "@/components/PreferenceFilterBar";
import { ResumeDesignFormattingPanel, type FormatTab } from "@/components/ResumeDesignFormattingPanel";
import { RESUME_FONTS, ensureResumeFontLoaded } from "@/lib/fonts";
import { LazyTemplateMiniPreview } from "@/components/builder/LazyTemplateMiniPreview";
import { TemplateSwitcherModal } from "@/components/TemplateSwitcherModal";
import { BulletLines } from "@/components/builder/BulletLines";
import { DownloadMenu, type DownloadChoice } from "@/components/builder/DownloadMenu";
import { useResumeDownload } from "@/hooks/useResumeDownload";
import { freeResumes, useFreeResumeLimit } from "@/lib/resumeAccess";
import { getDevice } from "@/lib/device";
import { carryGuestWork, cloudDraftBackedUp, cloudDraftNeedsBackup } from "@/lib/builder/guestWork";
import { Logo } from "@/components/Logo";
import { NotificationBell } from "@/components/NotificationBell";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { TargetJobKeywordDrawer } from "@/components/TargetJobKeywordDrawer";
import { triggerConfetti } from "@/lib/confetti";
import { tidyBullet, tidyParagraph } from "@/lib/tidyText";
import { DraftTextarea } from "@/components/builder/DraftTextarea";
import { calculateFitToOnePageSettings } from "@/lib/autoFitToOnePage";
import { TailorDiffPreviewModal, TailorDiffBullet, SummaryDiff } from "@/components/TailorDiffPreviewModal";
import { computePreviewFitScale, PAPER_DIMENSIONS, type PaperSizeId } from "@/lib/builder/previewLayout";

const EMPTY_RESUME: ResumeData = {
  name: "", title: "", email: "", phone: "", location: "", links: [], summary: "",
  experience: [], leadership: [], education: [], projects: [], skills: [], certifications: [],
};

type ProfileLink = "LinkedIn" | "GitHub" | "Portfolio";
/** The builder's steps, in the order they are filled in. */
const STEPS = [
  { id: "basics", label: "Basics" },
  { id: "summary", label: "Summary" },
  { id: "experience", label: "Experience" },
  { id: "projects", label: "Projects" },
  { id: "skills", label: "Skills" },
  { id: "education", label: "Education" },
  { id: "certs", label: "Certifications" },
  { id: "leadership", label: "Leadership" },
  { id: "custom", label: "Your own section" },
  { id: "polish", label: "Polish with AI" },
] as const;
type StepId = (typeof STEPS)[number]["id"];

const profileLinkOf = (link: { label: string; url: string }): ProfileLink => {
  const named = ["", "link", "url"].includes(link.label.trim().toLowerCase()) ? link.url : link.label;
  return /linkedin/i.test(named) ? "LinkedIn" : /github/i.test(named) ? "GitHub" : "Portfolio";
};

export default function ResumeBuilder() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const requireAuth = (intent: string) => {
    toast.info(`Sign in to ${intent}`);
    carryGuestWork();
    navigate("/auth", { state: { from: "/tools/resume-builder" } });
  };

  const gate = useResumeDownload("/tools/resume-builder");
  const freeLimit = useFreeResumeLimit();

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
  // "Use this one" on the home page opens the builder with ?template=. It is used once, after the saved resume has loaded.
  const askedTemplate = useRef<TemplateId | null>(null);
  const applyAskedTemplate = useCallback(() => {
    if (!askedTemplate.current) return;
    setTemplate(askedTemplate.current);
    setStarter((s) => (s === "choose" ? "scratch" : s));
  }, []);
  useEffect(() => {
    const url = new URL(window.location.href);
    const asked = url.searchParams.get("template");
    if (!asked) return;
    url.searchParams.delete("template");
    window.history.replaceState(window.history.state, "", url);
    if (!TEMPLATES.some((t) => t.id === asked)) return;
    askedTemplate.current = asked as TemplateId;
    applyAskedTemplate();
  }, [applyAskedTemplate]);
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
      setUploadStage("Placing it into the template...");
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
  const [showFormattingPanel, setShowFormattingPanel] = useState(false);
  const [formatTab, setFormatTab] = useState<FormatTab>("formatting");
  const [step, setStep] = useState<StepId>("basics");
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const formScrollRef = useRef<HTMLDivElement>(null);
  const goToStep = (id: StepId) => {
    setShowFormattingPanel(false);
    setStep(id);
    formScrollRef.current?.scrollTo({ top: 0 });
  };
  const only = (...ids: StepId[]) => (ids.includes(step) ? "" : "hidden");
  const openFormat = (tab: FormatTab, heading?: string) => {
    setIsEditorCollapsed(false);
    setFormatTab(tab);
    setShowFormattingPanel(true);
    if (heading) setTimeout(() => document.getElementById(heading)?.scrollIntoView({ block: "start", behavior: "smooth" }), 80);
  };
  const openMobileSheet = (tab: "preview" | "format") => {
    setMobilePreviewTab(tab);
    setMobileZoom(Math.max(30, Math.min(100, Math.round(((window.innerWidth - 36) / activePaperDims.widthPx) * 100))));
    setMobileSheetOpen(true);
  };
  const stepDone: Record<StepId, boolean> = {
    basics: Boolean(resumeData.name && resumeData.email),
    summary: Boolean(resumeData.summary?.trim()),
    experience: resumeData.experience.length > 0,
    projects: resumeData.projects.length > 0,
    skills: resumeData.skills.some((g) => g.items.length > 0),
    education: resumeData.education.length > 0,
    certs: resumeData.certifications.length > 0,
    leadership: Boolean(resumeData.leadership?.length),
    custom: Boolean(resumeData.customSections?.length),
    polish: Boolean(resumeData._isPolished),
  };
  const nextStep = STEPS[STEPS.findIndex((x) => x.id === step) + 1];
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
        applyAskedTemplate();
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
      if (cloudDraftNeedsBackup(user.id)) return;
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

        // A resume made before signing in replaces the account's draft, so that one is kept as a version.
        if (cloudDraftNeedsBackup(reqUserId)) {
          const old = data?.resume_data as { name?: string } | null | undefined;
          if (old?.name) {
            const { error: backupError } = await supabase.from("resume_versions").insert({
              user_id: reqUserId,
              name: `Before signing in, ${new Date().toLocaleDateString()}`,
              resume_data: data!.resume_data,
              template_id: data!.template_id,
            });
            if (backupError) throw backupError;
            void loadVersions();
          }
          cloudDraftBackedUp(reqUserId);
        }

        if (data && data.resume_data && typeof data.resume_data === "object") {
          const localLastEdited = getScopedItem("rs-last-edited", reqUserId);
          const cloudLastEdited = data.updated_at;

          // If cloud is newer OR no local data, use cloud
          if (!localLastEdited || new Date(cloudLastEdited) > new Date(localLastEdited)) {
            restoring.current = true;
            setResumeData(normalizeResumeSkills(data.resume_data as unknown as ResumeData));
            setTemplate((data.template_id as TemplateId) || "modern");
            setStarter("uploaded"); // Assuming if there's a draft, they've started
            setTimeout(() => { restoring.current = false; applyAskedTemplate(); askedTemplate.current = null; }, 0);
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
    toast.success("Your resume is in. Check each section.");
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

  const tidyEntry = (section: "experience" | "leadership" | "projects", index: number) => {
    const before = resumeData[section]?.[index]?.bullets ?? [];
    if (!before.some((bullet) => bullet.trim())) {
      toast.error("Add some bullet points first");
      return;
    }
    const after = before.map(tidyBullet).filter(Boolean);
    if (after.join("\n") === before.join("\n")) {
      toast.info("These already read cleanly. Next, add a real number: how many, how often or how much faster.");
      return;
    }
    setResumeData(prev => ({
      ...prev,
      [section]: (prev[section] ?? []).map((entry, i) => (i === index ? { ...entry, bullets: after } : entry)),
    }));
    toast.success("Wording tidied. Nothing was added to what you wrote.");
  };

  const tidySummary = () => {
    if (!resumeData.summary.trim()) {
      toast.error("Type or paste a draft summary first");
      return;
    }
    const after = tidyParagraph(resumeData.summary);
    if (after === resumeData.summary) {
      toast.info("Your summary already reads cleanly.");
      return;
    }
    setResumeData(prev => ({ ...prev, summary: after }));
    toast.success("Summary tidied. Nothing was added to what you wrote.");
  };

  const profileLink = (kind: ProfileLink) => resumeData.links.find(l => profileLinkOf(l) === kind)?.url ?? "";
  const setProfileLink = (kind: ProfileLink, url: string) => setResumeData(prev => {
    const index = prev.links.findIndex(l => profileLinkOf(l) === kind);
    if (index < 0) return url ? { ...prev, links: [...prev.links, { label: kind, url }] } : prev;
    if (!url) return { ...prev, links: prev.links.filter((_, i) => i !== index) };
    const label = profileLinkOf({ label: prev.links[index].label, url }) === kind ? prev.links[index].label : kind;
    return { ...prev, links: prev.links.map((l, i) => (i === index ? { label, url } : l)) };
  });

  const handleInjectKeyword = (keyword: string) => {
    if (resumeData.skills.some(group => group.items.some(item => item.toLowerCase() === keyword.toLowerCase()))) {
      toast.info(`"${keyword}" is already in your skills.`);
      return;
    }
    setResumeData(prev => ({
      ...prev,
      skills: prev.skills.length === 0
        ? [{ category: "Skills", items: [keyword] }]
        : prev.skills.map((group, i) => (i === 0 ? { ...group, items: [...group.items, keyword] } : group)),
    }));
    toast.success(`Added "${keyword}" to your skills. Keep it only if you can talk about it in an interview.`);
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
      const { photoUrl: _photo, logoUrl: _logo, settings: _settings, ...content } = resumeData;
      const profile = {
        ...content,
        links: resumeData.links.filter(l => l.url.trim()).map(l => ({ label: l.label.trim() || "Link", url: l.url.trim() })),
      };
      const { data, error } = await supabase.functions.invoke("generate-resume", { body: { profile, targetJd, device: await getDevice() } });
      if (error && (await getFunctionErrorBody(error)).code === "polish_limit") {
        gate.askToPayForPolish();
        return;
      }
      if (error || (data as any)?.error) {
        toast.error((data as any)?.error || await getFunctionErrorMessage(error));
        return;
      }
      const generated = (data as any).resume;

      // Only rewordings of lines the person already has are offered; everything else stays theirs.
      const diffBullets: TailorDiffBullet[] = [];
      const compare = <T extends { bullets: string[] }>(
        sectionType: TailorDiffBullet["sectionType"], prefix: string, mine: T[] | undefined, titleOf: (entry: T) => string
      ) => (mine ?? []).forEach((entry, entryIndex) => entry.bullets.forEach((bullet, bulletIndex) => {
        const original = bullet.trim();
        const improved = String(generated?.[sectionType]?.[entryIndex]?.bullets?.[bulletIndex] ?? "").trim();
        if (!original || !improved || original === improved) return;
        diffBullets.push({
          id: `${prefix}-${entryIndex}-${bulletIndex}`,
          sectionType, entryIndex, bulletIndex, entryTitle: titleOf(entry), original, improved, accepted: true,
        });
      }));
      compare("experience", "exp", resumeData.experience, e => [e.role, e.company].filter(Boolean).join(" | ") || "Role");
      compare("leadership", "lead", resumeData.leadership, l => [l.role, l.organization].filter(Boolean).join(" | ") || "Role");
      compare("projects", "proj", resumeData.projects, p => p.name || "Project");

      const originalSummary = (resumeData.summary || "").trim();
      const improvedSummary = String(generated?.summary ?? "").trim();
      const summaryDiff: SummaryDiff | null = improvedSummary && improvedSummary !== originalSummary
        ? { original: originalSummary, improved: improvedSummary, accepted: true }
        : null;

      setPendingDiffBullets(diffBullets);
      setPendingSummaryDiff(summaryDiff);

      if (diffBullets.length > 0 || summaryDiff) {
        const count = diffBullets.length + (summaryDiff ? 1 : 0);
        setDiffModalOpen(true);
        toast.info(`${count} suggested ${count === 1 ? "change" : "changes"}. Pick the ones you want.`);
      } else {
        toast.success("Your wording is already clear, so there is nothing to change.");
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
    // Change only the accepted lines, and only where the line is still the one that was reviewed.
    const apply = <T extends { bullets: string[] }>(sectionType: TailorDiffBullet["sectionType"], entries: T[]): T[] =>
      entries.map((entry, entryIndex) => ({
        ...entry,
        bullets: entry.bullets.map((bullet, bulletIndex) => {
          const diff = acceptedDiffs.find(d =>
            d.accepted && d.sectionType === sectionType && d.entryIndex === entryIndex && d.bulletIndex === bulletIndex);
          return diff && diff.original === bullet.trim() ? diff.improved : bullet;
        }),
      }));
    const acceptedCount = acceptedDiffs.filter((d) => d.accepted).length + (appliedSummary?.accepted ? 1 : 0);
    if (acceptedCount === 0) {
      toast.info("No changes applied. Your resume is as you wrote it.");
      return;
    }

    setResumeData(prev => ({
      ...prev,
      summary: appliedSummary?.accepted ? appliedSummary.improved : prev.summary,
      experience: apply("experience", prev.experience),
      leadership: apply("leadership", prev.leadership || []),
      projects: apply("projects", prev.projects),
      _isPolished: true,
    }));
    setPendingDiffBullets([]);
    setPendingSummaryDiff(null);
    toast.success(`Applied ${acceptedCount} ${acceptedCount === 1 ? "change" : "changes"} to your resume.`);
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
    const toastId = toast.loading("Opening the print window...");
    try {
      await new Promise(r => setTimeout(r, 60));
      await printResumeVectorPdf(resumeData, template);
      toast.success("The print window is open.", { id: toastId });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to open print dialog", { id: toastId });
    }
  };

  const downloadPdf = async () => {
    const toastId = toast.loading("Preparing your PDF...");
    try {
      await new Promise(r => setTimeout(r, 80));
      const result = await downloadResumePdfFromData(resumeData, template);
      toast.success(result === "print" ? 'Choose "Save as PDF" in the print window.' : "PDF downloaded.", { id: toastId });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to generate PDF — try Print or DOCX.", { id: toastId });
    }
  };

  const downloadDocx = async () => {
    const toastId = toast.loading("Generating editable Word document...");
    try {
      await downloadResumeDocxFromData(resumeData, template);
      toast.success("Editable Word (.docx) downloaded!", { id: toastId });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to generate Word document", { id: toastId });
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



  const pickDownload = (choice: DownloadChoice) => {
    const make = {
      pdf: downloadPdf,
      print: printPdf,
      docx: downloadDocx,
      txt: () => { downloadResumeTxtFromData(resumeData); triggerConfetti(); },
      md: () => downloadResumeMarkdownFromData(resumeData),
    }[choice];
    void gate.download(resumeData.name, choice === "print" ? "pdf" : choice, make);
  };

  const exportMenu = (
    <DownloadMenu
      name={resumeData.name}
      paper={`${activePaperDims.label} · ${Math.max(1, Math.ceil(sheetHeight / activePaperDims.heightPx))}p`}
      busy={gate.busy}
      onPick={pickDownload}
    />
  );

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
      {starter === "choose" && <Navbar />}
      <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) onUpload(f); }} />

      {starter === "choose" ? (
        <div 
          className="container py-10 max-w-7xl relative"
          onDragEnter={handleStarterDragEnter}
          onDragOver={handleStarterDragOver}
          onDragLeave={handleStarterDragLeave}
          onDrop={handleStarterDrop}
        >
          <h1 className="font-display text-[clamp(1.8rem,3.4vw,2.5rem)] font-bold leading-tight">Start your resume</h1>
          <p className="mb-8 mt-2 max-w-[40em] text-[1.05rem] text-muted-foreground">Start blank, bring in a resume you already have, or pick a template first. {freeLimit > 0 ? `Your first ${freeLimit === 1 ? "PDF is" : `${freeLimit} PDFs are`} free.` : "Building it is free."}</p>

          <div className="mb-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <button type="button" onClick={() => setShowWizard(true)} className="flex min-h-[132px] items-center gap-5 rounded-lg bg-primary p-6 text-left text-primary-foreground transition-colors hover:bg-primary/90">
                <FilePlus2 className="h-8 w-8 shrink-0" aria-hidden="true" />
                <span><span className="block font-display text-xl font-bold">Build from scratch</span><span className="mt-1 block opacity-80">Fill in one section at a time</span></span>
              </button>
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileRef.current?.click()}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileRef.current?.click(); } }}
                className={`flex min-h-[132px] cursor-pointer items-center gap-5 rounded-lg border border-dashed p-6 transition-colors ${dragActiveStarter ? "border-primary bg-mark-soft" : "border-input bg-card hover:border-primary"}`}
              >
                <Upload className="h-8 w-8 shrink-0" aria-hidden="true" />
                <span><span className="block font-display text-xl font-bold">{dragActiveStarter ? "Drop it here" : "Upload my resume"}</span><span className="mt-1 block text-muted-foreground">PDF, Word or text. We fill in the sections for you.</span></span>
              </div>
            </div>
            {uploading && (
              <div className="mt-8 mx-auto max-w-xl p-5 rounded-xl bg-card/85 border border-primary/25 animate-in fade-in zoom-in-95 duration-300">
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
                      <span className="text-xs tabular-nums font-bold text-primary px-2 py-0.5 rounded-full bg-primary/10 border border-primary/20">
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
                        className="h-full bg-gradient-to-r from-primary via-primary to-primary rounded-full transition-all duration-300 relative overflow-hidden shadow-xs"
                        style={{ width: `${Math.max(6, Math.min(100, uploadProgress))}%` }}
                      >
                        <div className="absolute inset-0 bg-foreground/10 animate-[shimmer_1.5s_infinite] -skew-x-12" />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-muted-foreground mt-2">
                      <span className="truncate italic text-muted-foreground/90">{uploadStage}</span>
                      <span className="text-xs text-primary/80 font-medium shrink-0 ml-2">Reading your resume</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* TEMPLATE SHOWCASE WITH LIVE SAMPLE PREVIEW */}
          <div className="mt-12 space-y-6 animate-in fade-in slide-in-from-bottom-6 duration-700">
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-2xl font-bold tracking-tight">Or start from a template</h2>
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  {TEMPLATES.length} to choose from. You can switch later without losing anything.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  type="search"
                  aria-label="Search templates"
                  placeholder="Search 35 templates"
                  value={templateSearch}
                  onChange={(e) => setTemplateSearch(e.target.value)}
                  className="h-10 w-52 rounded-[8px] border-input bg-card"
                />
                <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
                  {[
                    { id: "all", label: `All (${TEMPLATES.length})` },
                    { id: "popular", label: "Popular" },
                    { id: "ats", label: "Simple layout" },
                    { id: "executive", label: "Executive" },
                    { id: "modern", label: "Modern" },
                    { id: "creative", label: "Creative" },
                    { id: "academic", label: "Academic" },
                  ].map(cat => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setTemplateFilter(cat.id)}
                      className={`min-h-9 rounded-[8px] px-3 text-sm font-medium transition-colors ${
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

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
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
                    className={`group relative flex flex-col overflow-hidden rounded-lg border bg-card transition-colors ${
                      isSelected ? "border-primary" : "border-border hover:border-primary/50"
                    }`}
                  >
                    <div className="aspect-[1/1.38] w-full bg-surface-inset relative overflow-hidden flex items-start justify-center p-1.5 resume-document-surface">
                      <LazyTemplateMiniPreview template={t.id} scale={0.19} eager={idx < 8} className="pointer-events-none" />
                      
                      {t.tag && (
                        <div className="absolute left-2 top-2 z-10 bg-mark px-1.5 py-0.5 text-xs font-semibold text-mark-foreground">
                          {t.tag}
                        </div>
                      )}

                      <button type="button" aria-label={`Quick Preview: ${t.name}`} onClick={() => { setPreviewTemplateId(t.id); setUseSampleDataInModal(true); }} className="absolute inset-0 z-20" />
                    </div>

                    <div className="p-3 bg-card border-t border-border flex flex-col justify-between flex-1">
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <h4 className="truncate font-display text-[15px] font-bold">
                            {t.name}
                          </h4>
                          {isSelected && <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0" />}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-sm leading-snug text-muted-foreground">
                          {t.desc}
                        </p>
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <Button size="sm" variant="outline" className="px-2" onClick={() => { setPreviewTemplateId(t.id); setUseSampleDataInModal(true); }}>Preview</Button>
                        <Button size="sm" className="px-2" onClick={() => { setTemplate(t.id); setStarter("scratch"); }}>Use this</Button>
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
          className="relative h-[100dvh] overflow-hidden"
          onDragEnter={handleWorkspaceDragEnter}
          onDragOver={handleWorkspaceDragOver}
          onDragLeave={handleWorkspaceDragLeave}
          onDrop={handleWorkspaceDrop}
        >
          {dragActiveWorkspace && (
            <div 
              className="absolute inset-0 z-50 bg-background/85 backdrop-blur-md flex flex-col items-center justify-center p-6 animate-in fade-in zoom-in-95 duration-150 border-4 border-dashed border-primary"
            >
              <div className="max-w-md w-full bg-card rounded-xl p-8 text-center border border-primary/30 animate-pulse">
                <div className="h-16 w-16 mx-auto rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-4">
                  <Upload className="h-8 w-8 animate-bounce" />
                </div>
                <h3 className="text-xl font-bold font-display text-foreground mb-2">Drop resume file to import</h3>
                <p className="text-xs text-muted-foreground">PDF, DOCX, or TXT — we fill in the sections for you.</p>
              </div>
            </div>
          )}
        <div className="flex h-full w-full flex-col overflow-hidden">
          <header className="z-20 flex h-14 shrink-0 items-center gap-1 border-b border-border bg-card px-2 sm:h-16 sm:gap-2 sm:px-4">
            <Link to={user ? "/dashboard" : "/"} aria-label="ResumeShot home" className="hidden shrink-0 md:block"><Logo /></Link>
            <span className="mx-2 hidden h-7 w-px bg-border md:block" />
            <Button variant="ghost" size="icon" onClick={() => setStarter("choose")} title="Back to start" aria-label="Back to start"><ArrowLeft className="h-5 w-5" /></Button>
            <div className="mr-1 min-w-0 sm:flex sm:items-baseline sm:gap-3">
              <h1 className="max-w-[9rem] truncate font-sans text-base font-semibold tracking-normal sm:max-w-[15rem]">{resumeData.name || "New resume"}</h1>
              {user && (
                <span className={`block text-sm leading-tight ${saveStatus === "error" ? "text-destructive" : "text-muted-foreground"}`} role="status">
                  {saveStatus === "saving" ? "Saving" : saveStatus === "error" ? "Not saved, offline" : "Saved"}
                </span>
              )}
            </div>
            <Button variant="ghost" size="icon" onClick={undo} disabled={!canUndo} title="Undo (Ctrl+Z)" aria-label="Undo"><Undo2 className="h-5 w-5" /></Button>
            <Button variant="ghost" size="icon" onClick={redo} disabled={!canRedo} title="Redo (Ctrl+Shift+Z)" aria-label="Redo"><Redo2 className="h-5 w-5" /></Button>
            <div className="hidden items-center sm:flex">
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="ghost" size="icon" title="Edit history"><History className="h-3.5 w-3.5" /></Button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-64 p-0 bg-surface border-border text-foreground">
                      <div className="px-3 py-2 border-b border-border text-xs font-bold">Recent edits</div>
                      <div className="max-h-64 overflow-y-auto custom-scrollbar">
                        {history.length === 0 ? (
                          <p className="px-3 py-4 text-xs text-muted-foreground">Changes you make will be listed here.</p>
                        ) : history.map((h, i) => (
                          <div key={`${h.at}-${i}`} className="px-3 py-2 text-xs flex items-center justify-between gap-2 border-b border-border last:border-0">
                            <span className="truncate text-foreground">{h.label}</span>
                            <span className="text-xs text-muted-foreground shrink-0 tabular-nums">{new Date(h.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2 p-2 border-t border-border">
                        <Button variant="outline" size="sm" className="flex-1 h-7 text-xs border-border bg-card text-foreground hover:text-foreground" onClick={undo} disabled={!canUndo}>Undo</Button>
                        <Button variant="outline" size="sm" className="flex-1 h-7 text-xs border-border bg-card text-foreground hover:text-foreground" onClick={redo} disabled={!canRedo}>Redo</Button>
                      </div>
                    </PopoverContent>
                  </Popover>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="ghost" size="icon" title="Resume versions"><FileText className="h-3.5 w-3.5" /></Button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-80 p-0 bg-surface border-border text-foreground">
                      <div className="px-3 py-2 border-b border-border text-xs font-bold flex items-center justify-between">
                        <span>Resume Versions</span>
                        <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1 text-primary hover:bg-primary/10" onClick={() => setShowVersionDialog(true)}>
                          <Plus className="h-3 w-3" /> Save Current
                        </Button>
                      </div>
                      <div className="max-h-80 overflow-y-auto custom-scrollbar">
                        {loadingVersions ? (
                          <div className="p-8 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
                        ) : versions.length === 0 ? (
                          <p className="px-3 py-6 text-xs text-muted-foreground text-center italic">No named versions saved yet.</p>
                        ) : versions.map((v) => (
                          <div key={v.id} className="px-3 py-3 text-xs flex items-center justify-between border-b border-border last:border-0 hover:bg-surface-hover transition-colors group">
                            <div className="flex-1 min-w-0 pr-2">
                              <div className="font-bold truncate text-foreground">{v.name}</div>
                              <div className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                                {new Date(v.created_at).toLocaleDateString()} {new Date(v.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </div>
                            </div>
                            <Button variant="outline" size="sm" className="h-7 text-xs border-border bg-card text-foreground hover:text-foreground" onClick={() => restoreVersion(v)}>Restore</Button>
                          </div>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
            </div>

            <div className="ml-auto flex items-center gap-1 sm:gap-2">
              {v2BuilderResult?.scores.jobCompatibility?.score != null && (
                <button type="button" onClick={() => setShowV2Modal(true)} className="mr-1 hidden min-h-10 px-1 text-[15px] text-muted-foreground hover:underline lg:block">
                  <strong className="text-foreground">{v2BuilderResult.scores.jobCompatibility.score}</strong> match with the job
                </button>
              )}
              <NotificationBell />
              <Button variant="ghost" data-testid="smart-assistant-toggle" onClick={() => setShowAssistantDrawer((v) => !v)} disabled={!resumeData} title="Open the assistant" className="px-3">
                <Sparkles className="h-4 w-4 sm:mr-2" aria-hidden="true" /><span className="sr-only sm:not-sr-only">Assistant</span>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="ghost" className="px-3">More <ChevronDown className="ml-1 h-4 w-4" aria-hidden="true" /></Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60 [&>*]:cursor-pointer [&>*]:py-2.5">
                  <DropdownMenuItem onClick={() => setShowTargetJdDrawer(true)}><Target className="mr-3 h-4 w-4" /> Match to a job</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => runBuilderV2Check(true)} disabled={!resumeData}><ShieldCheck className="mr-3 h-4 w-4" /> Check this resume</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setShowWritingModal(true)} disabled={!resumeData}><Wand2 className="mr-3 h-4 w-4" /> Writing help</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => fileRef.current?.click()}><Upload className="mr-3 h-4 w-4" /> Bring in a resume</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Popover>
                <PopoverTrigger asChild><Button aria-label="Export resume" className="hidden h-10 lg:inline-flex"><Download className="mr-2 h-4 w-4" /> Download</Button></PopoverTrigger>
                {exportMenu}
              </Popover>
            </div>
          </header>

          <Sheet open={mobileSheetOpen} onOpenChange={setMobileSheetOpen}>
            <SheetContent side="bottom" data-testid="mobile-preview-sheet" className="h-[92vh] p-0 bg-background border-border text-foreground flex flex-col">
                            <SheetTitle className="sr-only">Mobile Resume Preview</SheetTitle>
                            <SheetDescription className="sr-only">Preview, zoom, format, and export your resume</SheetDescription>
                            <div className="p-3 border-b border-border flex flex-wrap items-center justify-between gap-2 shrink-0">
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
                                    className="h-10 px-4"
                                  >
                                    Preview
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={mobilePreviewTab === "format" ? "secondary" : "ghost"}
                                    onClick={() => setMobilePreviewTab("format")}
                                    className="h-10 px-4"
                                  >
                                    Design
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
                                        className="h-10 w-10 p-0 text-muted-foreground"
                                        onClick={() => setMobileZoom((z) => Math.max(25, z - 5))}
                                      >
                                        <Minus className="h-3.5 w-3.5" />
                                      </Button>
                                      <span className="text-xs tabular-nums text-muted-foreground px-1" data-testid="mobile-zoom-label">
                                        {mobileZoom}%
                                      </span>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        aria-label="Mobile zoom in"
                                        className="h-10 w-10 p-0 text-muted-foreground"
                                        onClick={() => setMobileZoom((z) => Math.min(120, z + 5))}
                                      >
                                        <Plus className="h-3.5 w-3.5" />
                                      </Button>
                                    </>
                                  )}
                                  <Button variant="ghost" size="sm" onClick={downloadPdf} className="h-10 w-10 p-0 text-muted-foreground hover:text-foreground" title="Download PDF">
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
                                  <div className="min-w-full w-fit flex justify-center">
                                    <div
                                      style={{
                                        width: `${Math.round(activePaperDims.widthPx * (mobileZoom / 100))}px`,
                                        height: `${Math.round(sheetHeight * (mobileZoom / 100))}px`,
                                      }}
                                    >
                                      <div
                                        className="resume-document-surface bg-white shadow-xl"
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

            <div className="flex-1 min-h-0 flex relative gap-0 overflow-hidden w-full">
              {/* LEFT COLUMN: FORM EDITOR */}
              <div 
                className={`h-full min-h-0 shrink-0 relative flex flex-col bg-card lg:flex-row ${
                  isEditorCollapsed 
                    ? "w-0 max-w-0 opacity-0 -translate-x-8 invisible pointer-events-none overflow-hidden" 
                    : "w-full lg:w-[56%] xl:w-[51%] opacity-100 translate-x-0"
                }`}
              >
                <nav aria-label="Resume sections" className="flex shrink-0 gap-1 overflow-x-auto border-b border-border px-2 py-2 scrollbar-hide lg:w-[176px] lg:flex-col lg:overflow-y-auto lg:border-b-0 lg:border-r lg:px-3 lg:py-6 xl:w-[204px]">
                  {STEPS.map((x) => {
                    const on = step === x.id && !showFormattingPanel;
                    return (
                      <button key={x.id} type="button" data-section-tab={x.id} aria-current={on ? "step" : undefined} onClick={() => goToStep(x.id)}
                        className={`flex min-h-11 shrink-0 items-center justify-between gap-2 rounded-[8px] px-3 text-left text-[15px] font-medium transition-colors ${on ? "bg-primary font-semibold text-primary-foreground" : "hover:bg-surface-hover"}`}>
                        {x.label}
                        {stepDone[x.id] && <Check className={`h-4 w-4 shrink-0 ${on ? "" : "text-leaf"}`} aria-label="filled in" />}
                      </button>
                    );
                  })}
                </nav>
                {showFormattingPanel && (
                  <div className="flex min-h-0 min-w-0 flex-1 flex-col" data-testid="formatting-panel-container">
                    <div className="flex items-center justify-between px-6 pb-1 pt-6">
                      <h2 className="font-display text-2xl font-bold">Design</h2>
                      <Button variant="outline" size="sm" onClick={() => setShowFormattingPanel(false)}>Back to writing</Button>
                    </div>
                    <ResumeDesignFormattingPanel
                      key={formatTab}
                      initialTab={formatTab}
                      className="px-6"
                      settings={resumeData?.settings || {}}
                      onChangeSettings={(newSettings) => setResumeData(prev => ({ ...prev, settings: newSettings }))}
                      template={template}
                      onChangeTemplate={setTemplate}
                      onAutoFitToOnePage={handleAutoFitToOnePage}
                      isOverflowing={sheetHeight > activePaperDims.heightPx + 25}
                    />
                  </div>
                )}
                <div ref={formScrollRef} className={`min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden px-4 pb-28 pt-6 custom-scrollbar sm:px-6 lg:pb-10 ${showFormattingPanel ? "hidden" : ""}`}>

                {/* BASICS */}
                <div id="section-basics" className={only("basics")}>
                  <div className="flex items-center gap-2 mb-6">
                    <h2 className="font-display text-2xl font-bold">Basics</h2>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-sm font-medium">Full Name</Label>
                      <Input aria-label="Full Name" value={resumeData.name} onChange={e => setResumeData({ ...resumeData, name: e.target.value })} placeholder="Ananya Varma" className="min-h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" name="resume-name" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-sm font-medium">Job Title</Label>
                      <Input aria-label="Job Title" value={resumeData.title} onChange={e => setResumeData({ ...resumeData, title: e.target.value })} placeholder="MBA Candidate, Marketing" className="min-h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" name="resume-title" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-sm font-medium">Email</Label>
                      <Input aria-label="Email" value={resumeData.email} onChange={e => setResumeData({ ...resumeData, email: e.target.value })} placeholder="priya@example.com" className="min-h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" name="resume-email" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-sm font-medium">Phone</Label>
                      <Input aria-label="Phone" value={resumeData.phone} onChange={e => setResumeData({ ...resumeData, phone: e.target.value })} placeholder="+91 98765 43210" className="min-h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" name="resume-phone" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-sm font-medium">Location</Label>
                      <Input aria-label="Location" value={resumeData.location} onChange={e => setResumeData({ ...resumeData, location: e.target.value })} placeholder="Pune, Maharashtra" className="min-h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" name="resume-location" />
                    </div>
                    {(["LinkedIn", "GitHub", "Portfolio"] as const).map(kind => (
                      <div key={kind} className="space-y-1.5">
                        <Label htmlFor={`resume-${kind.toLowerCase()}`} className="text-sm font-medium">{kind === "Portfolio" ? "Portfolio or website" : kind}</Label>
                        <Input id={`resume-${kind.toLowerCase()}`} value={profileLink(kind)} onChange={e => setProfileLink(kind, e.target.value.trim())} placeholder={{ LinkedIn: "linkedin.com/in/your-name", GitHub: "github.com/your-name", Portfolio: "your-site.com" }[kind]} className="min-h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                      </div>
                    ))}
                  </div>
                </div>

                {/* PHOTO & LOGO ATTACHMENT */}
                <div id="section-media" className={only("basics") + " mt-10"}>
                  <div className="mb-2">
                    <h3 className="font-display text-lg font-bold">Photo and logo (optional)</h3>
                  </div>
                  <p className="text-xs text-muted-foreground mb-4">
                    Attach a headshot photo or university/company logo. Formats: PNG, JPG, WEBP.
                  </p>
                  <div className="grid sm:grid-cols-2 gap-4">
                    {/* Profile Photo */}
                    <div className="p-4 rounded-xl border border-border bg-surface space-y-3">
                      <Label className="text-xs font-semibold text-muted-foreground block">
                        Profile Photo
                      </Label>
                      {resumeData.photoUrl ? (
                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={resumeData.photoUrl}
                              alt="Photo Preview"
                              className="rounded-lg object-cover border border-border-strong shadow-md"
                              style={{ width: `${Math.min(70, resumeData.settings?.photoSize || 90)}px`, height: `${Math.round(Math.min(70, resumeData.settings?.photoSize || 90) * 1.25)}px` }}
                            />
                            <div className="space-y-1.5 flex-1">
                              <div className="grid grid-cols-2 gap-1.5">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="w-full text-xs h-8 border-border text-foreground hover:text-foreground"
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
                                  className="w-full text-xs h-8 border-primary/30 bg-primary/10 text-primary hover:bg-primary/20"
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
                          <div className="pt-2 border-t border-border space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-muted-foreground font-medium">Photo Size</span>
                              <span className="text-primary tabular-nums font-bold">
                                {resumeData.settings?.photoSize || 90}px
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-6 w-6 border-border text-muted-foreground hover:text-foreground"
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
                                className="flex-1 accent-primary h-1.5 bg-muted rounded-lg cursor-pointer"
                              />
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-6 w-6 border-border text-muted-foreground hover:text-foreground"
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
                          <div className="pt-2 border-t border-border space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-muted-foreground font-medium">Alignment</span>
                              <div className="flex items-center gap-1">
                                {(["left", "center", "right"] as const).map(align => (
                                  <button
                                    key={align}
                                    type="button"
                                    onClick={() => setResumeData(prev => ({
                                      ...prev,
                                      settings: { ...prev.settings, photoAlign: align },
                                    }))}
                                    className={`px-2 py-0.5 text-xs rounded capitalize transition-colors ${
                                      (resumeData.settings?.photoAlign || "right") === align
                                        ? "bg-primary/20 text-primary border border-primary/40 font-bold"
                                        : "bg-foreground/5 text-muted-foreground hover:text-foreground border border-border"
                                    }`}
                                  >
                                    {align}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Position Horizontal X Nudge */}
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Horizontal Offset (X)</span>
                                <span className="tabular-nums text-primary">{resumeData.settings?.photoOffsetX || 0}px</span>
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
                                className="w-full accent-primary h-1.5 bg-muted rounded-lg cursor-pointer"
                              />
                            </div>

                            {/* Position Vertical Y Nudge */}
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Vertical Offset (Y)</span>
                                <span className="tabular-nums text-primary">{resumeData.settings?.photoOffsetY || 0}px</span>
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
                                className="w-full accent-primary h-1.5 bg-muted rounded-lg cursor-pointer"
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
                                className="w-full text-xs h-6 text-muted-foreground hover:text-foreground"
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
                            className="w-full h-14 border-dashed border-border-strong hover:border-primary/50 hover:bg-primary/5 text-muted-foreground flex items-center justify-center gap-2 rounded-xl text-xs font-semibold"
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
                            <Camera className="h-4 w-4 text-primary" />
                            <span>Add photo</span>
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Organization / University Logo */}
                    <div className="p-4 rounded-xl border border-border bg-surface space-y-3">
                      <Label className="text-xs font-semibold text-muted-foreground block">
                        Institution / Logo
                      </Label>
                      {resumeData.logoUrl ? (
                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={resumeData.logoUrl}
                              alt="Logo Preview"
                              className="rounded-lg object-contain bg-foreground/5 border border-border-strong p-1 shadow-md"
                              style={{ width: `${Math.min(90, resumeData.settings?.logoSize || 130)}px`, height: "48px" }}
                            />
                            <div className="space-y-1.5 flex-1">
                              <div className="grid grid-cols-2 gap-1.5">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="w-full text-xs h-8 border-border text-foreground hover:text-foreground"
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
                                  className="w-full text-xs h-8 border-primary/30 bg-primary/10 text-primary hover:bg-primary/20"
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
                          <div className="pt-2 border-t border-border space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-muted-foreground font-medium">Logo Size</span>
                              <span className="text-primary tabular-nums font-bold">
                                {resumeData.settings?.logoSize || 130}px
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-6 w-6 border-border text-muted-foreground hover:text-foreground"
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
                                className="flex-1 accent-primary h-1.5 bg-muted rounded-lg cursor-pointer"
                              />
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-6 w-6 border-border text-muted-foreground hover:text-foreground"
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
                          <div className="pt-2 border-t border-border space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-muted-foreground font-medium">Alignment</span>
                              <div className="flex items-center gap-1">
                                {(["left", "center", "right"] as const).map(align => (
                                  <button
                                    key={align}
                                    type="button"
                                    onClick={() => setResumeData(prev => ({
                                      ...prev,
                                      settings: { ...prev.settings, logoAlign: align },
                                    }))}
                                    className={`px-2 py-0.5 text-xs rounded capitalize transition-colors ${
                                      (resumeData.settings?.logoAlign || "right") === align
                                        ? "bg-primary/20 text-primary border border-primary/40 font-bold"
                                        : "bg-foreground/5 text-muted-foreground hover:text-foreground border border-border"
                                    }`}
                                  >
                                    {align}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Position Horizontal X Nudge */}
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Horizontal Offset (X)</span>
                                <span className="tabular-nums text-primary">{resumeData.settings?.logoOffsetX || 0}px</span>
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
                                className="w-full accent-primary h-1.5 bg-muted rounded-lg cursor-pointer"
                              />
                            </div>

                            {/* Position Vertical Y Nudge */}
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Vertical Offset (Y)</span>
                                <span className="tabular-nums text-primary">{resumeData.settings?.logoOffsetY || 0}px</span>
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
                                className="w-full accent-primary h-1.5 bg-muted rounded-lg cursor-pointer"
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
                                className="w-full text-xs h-6 text-muted-foreground hover:text-foreground"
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
                            className="w-full h-14 border-dashed border-border-strong hover:border-primary/50 hover:bg-primary/5 text-muted-foreground flex items-center justify-center gap-2 rounded-xl text-xs font-semibold"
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
                            <ImageIcon className="h-4 w-4 text-primary" />
                            <span>Add logo</span>
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* SUMMARY */}
                <div id="section-summary" className={only("summary")}>
                   <div className="flex items-center justify-between mb-6">
                     <div className="flex items-center gap-2 flex-1 min-w-0 mr-2">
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
                          className="-ml-2 h-11 max-w-[320px] rounded-[8px] border-transparent bg-transparent px-2 font-display text-2xl font-bold tracking-tight hover:border-input focus:border-leaf md:text-2xl"
                          title="Click to rename section heading"
                        />
                     </div>
                     <div className="flex gap-2 shrink-0">
                        <Popover>
                            <PopoverTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-surface-hover text-muted-foreground hover:text-foreground" title="Typography">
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
                          onClick={tidySummary}
                          className="gap-1.5"
                          title="Fix spacing, capitals and punctuation"
                        >
                            <Sparkles className="h-3 w-3" />
                            Tidy up
                        </Button>
                     </div>
                   </div>
                   <Textarea
                     aria-label="Professional summary"
                     value={resumeData.summary} 
                     onChange={e => setResumeData({ ...resumeData, summary: e.target.value })} 
                     placeholder="A brief overview of your professional background..." 
                     className="min-h-[120px] min-h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf resize-none" 
                     spellCheck={spellCheckEnabled} 
                     name="resume-summary"
                   />
                </div>

                {/* EXPERIENCE */}
                <div id="section-experience" className={only("experience")}>
                  <div className="flex items-center justify-between mb-6">
                     <div className="flex items-center gap-2 flex-1 min-w-0 mr-2">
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
                          className="-ml-2 h-11 max-w-[320px] rounded-[8px] border-transparent bg-transparent px-2 font-display text-2xl font-bold tracking-tight hover:border-input focus:border-leaf md:text-2xl"
                          title="Click to rename section heading"
                        />
                     </div>
                     <div className="flex gap-2 shrink-0">
                        <Popover>
                            <PopoverTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-surface-hover text-muted-foreground hover:text-foreground" title="Typography">
                                <Settings2 className="h-4 w-4" />
                            </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-80" align="end">
                                <SectionStyleControls value={resumeData.settings?.sections || {}} onChange={sections => setResumeData(prev => ({ ...prev, settings: { ...prev.settings, sections } }))} baseSize={resumeData.settings?.fontSize || 11} sectionKey="experience" hideHeader />
                            </PopoverContent>
                        </Popover>
                        <Button variant="outline" size="sm" onClick={addExp} className="gap-1.5">
                            <Plus className="h-3 w-3" />
                            Add role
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
                                 className={`group relative border-t border-border bg-card pt-5 ${
                                   snap.isDragging ? "shadow-2xl ring-2 ring-primary bg-surface z-50 scale-[1.02]" : ""
                                 }`}
                               >
                                 <div className="flex items-center justify-between mb-3">
                                   <div
                                     {...prov.dragHandleProps}
                                     className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing text-xs font-semibold"
                                     title="Drag to reorder role"
                                   >
                                     <GripVertical className="h-4 w-4" />
                                     <span>Role {i + 1}</span>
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
                                     <Label className="text-sm font-medium">Company</Label>
                                     <Input aria-label="Company" value={exp.company} onChange={e => { const n = [...resumeData.experience]; n[i] = { ...n[i], company: e.target.value }; setResumeData({ ...resumeData, experience: n }); }} placeholder="Company" className="h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                                   </div>
                                   <div className="space-y-1.5">
                                     <Label className="text-sm font-medium">Job title</Label>
                                     <Input aria-label="Role" value={exp.role} onChange={e => { const n = [...resumeData.experience]; n[i] = { ...n[i], role: e.target.value }; setResumeData({ ...resumeData, experience: n }); }} placeholder="Role" className="h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                                   </div>
                                 </div>
                                 <div className="grid sm:grid-cols-3 gap-4 mb-4">
                                   <div className="space-y-1.5">
                                     <Label className="text-sm font-medium">Location</Label>
                                     <Input aria-label="Location" value={exp.location} onChange={e => { const n = [...resumeData.experience]; n[i] = { ...n[i], location: e.target.value }; setResumeData({ ...resumeData, experience: n }); }} placeholder="Remote / City" className="h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                                   </div>
                                   <div className="space-y-1.5">
                                      <Label className="text-sm font-medium">From</Label>
                                      <Input aria-label="Start Date" value={exp.start} onChange={e => { const n = [...resumeData.experience]; n[i] = { ...n[i], start: e.target.value }; setResumeData({ ...resumeData, experience: n }); }} placeholder="Jan 2022" className="h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                                    </div>
                                    <div className="space-y-1.5">
                                      <Label className="text-sm font-medium">To</Label>
                                      <Input aria-label="End Date" value={exp.end} onChange={e => { const n = [...resumeData.experience]; n[i] = { ...n[i], end: e.target.value }; setResumeData({ ...resumeData, experience: n }); }} placeholder="Present" className="h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                                    </div>
                                  </div>
                                  <div className="space-y-2">
                                    <BulletLines
                                      label="Role"
                                      bullets={exp.bullets}
                                      onChange={(bullets) => setResumeData(prev => ({ ...prev, experience: (prev.experience ?? []).map((x, j) => (j === i ? { ...x, bullets } : x)) }))}
                                      placeholder="Built a stock tracker used by 40 store managers"
                                      spellCheck={spellCheckEnabled}
                                      testId={`exp-bullet-tools-${i}`}
                                      onImprove={(bulletIndex, text) => {
                                        setInlineWritingTarget({ section: "experience", expIndex: i, bulletIndex, label: `${exp.role || "Experience"}, ${exp.company || "Company"}, line ${bulletIndex + 1}`, originalText: text });
                                        setShowAssistantDrawer(true);
                                      }}
                                    />
                                  </div>
                               </div>
                             )}
                           </Draggable>
                         ))}
                         {provided.placeholder}
                         {resumeData.experience.length === 0 && (
                           <div className="text-center rounded-[8px] border border-dashed border-input py-10 text-muted-foreground">No experience added.</div>
                         )}
                       </div>
                     )}
                   </Droppable>
                 </div>

                {/* LEADERSHIP EXPERIENCE */}
                <div id="section-leadership" className={only("leadership")}>
                   <div className="flex items-center justify-between mb-6">
                     <div className="flex items-center gap-2 flex-1 min-w-0 mr-2">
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
                          className="h-8 font-display text-base font-bold bg-transparent border-transparent hover:border-border-strong focus:border-primary focus:bg-surface px-2 max-w-[260px] rounded-lg transition-colors text-foreground"
                          title="Click to rename section heading"
                        />
                     </div>
                     <div className="flex gap-2 shrink-0">
                        <Popover>
                            <PopoverTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-surface-hover text-muted-foreground hover:text-foreground" title="Typography">
                                <Settings2 className="h-4 w-4" />
                            </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-80" align="end">
                                <SectionStyleControls value={resumeData.settings?.sections || {}} onChange={sections => setResumeData(prev => ({ ...prev, settings: { ...prev.settings, sections } }))} baseSize={resumeData.settings?.fontSize || 11} sectionKey="leadership" hideHeader />
                            </PopoverContent>
                        </Popover>
                        <Button variant="outline" size="sm" onClick={addLeadership} className="gap-1.5">
                            <Plus className="h-3 w-3" />
                            Add role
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
                                 className={`group relative border-t border-border bg-card pt-5 ${
                                   snap.isDragging ? "shadow-2xl ring-2 ring-primary bg-surface z-50 scale-[1.02]" : ""
                                 }`}
                               >
                                 <div className="flex items-center justify-between mb-3">
                                   <div
                                     {...prov.dragHandleProps}
                                     className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing text-xs font-semibold"
                                     title="Drag to reorder leadership role"
                                   >
                                     <GripVertical className="h-4 w-4" />
                                     <span>Role {i + 1}</span>
                                   </div>
                                   <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full text-destructive hover:bg-destructive/10" onClick={() => setResumeData(prev => ({ ...prev, leadership: (prev.leadership || []).filter((_, j) => i !== j) }))}>
                                     <Trash2 className="h-3.5 w-3.5" />
                                   </Button>
                                 </div>
                                 <div className="grid sm:grid-cols-2 gap-4 mb-4">
                                   <div className="space-y-1.5">
                                     <Label className="text-sm font-medium">Organization</Label>
                                     <Input aria-label="Organization" value={lead.organization} onChange={e => { const n = [...(resumeData.leadership || [])]; n[i] = { ...n[i], organization: e.target.value }; setResumeData({ ...resumeData, leadership: n }); }} placeholder="Organization" className="h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                                   </div>
                                   <div className="space-y-1.5">
                                     <Label className="text-sm font-medium">Job title</Label>
                                     <Input aria-label="Role" value={lead.role} onChange={e => { const n = [...(resumeData.leadership || [])]; n[i] = { ...n[i], role: e.target.value }; setResumeData({ ...resumeData, leadership: n }); }} placeholder="Role" className="h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                                   </div>
                                 </div>
                                 <div className="grid sm:grid-cols-3 gap-4 mb-4">
                                   <div className="space-y-1.5">
                                     <Label className="text-sm font-medium">Location</Label>
                                     <Input aria-label="Location" value={lead.location || ""} onChange={e => { const n = [...(resumeData.leadership || [])]; n[i] = { ...n[i], location: e.target.value }; setResumeData({ ...resumeData, leadership: n }); }} placeholder="City" className="h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                                   </div>
                                   <div className="space-y-1.5">
                                     <Label className="text-sm font-medium">From</Label>
                                     <Input aria-label="Start Date" value={lead.start || ""} onChange={e => { const n = [...(resumeData.leadership || [])]; n[i] = { ...n[i], start: e.target.value }; setResumeData({ ...resumeData, leadership: n }); }} placeholder="2021" className="h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                                   </div>
                                   <div className="space-y-1.5">
                                     <Label className="text-sm font-medium">To</Label>
                                     <Input aria-label="End Date" value={lead.end || ""} onChange={e => { const n = [...(resumeData.leadership || [])]; n[i] = { ...n[i], end: e.target.value }; setResumeData({ ...resumeData, leadership: n }); }} placeholder="2022" className="h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                                   </div>
                                 </div>
                                 <div className="space-y-2">
                                    <BulletLines
                                      label="Leadership"
                                      bullets={lead.bullets || []}
                                      onChange={(bullets) => setResumeData(prev => ({ ...prev, leadership: (prev.leadership ?? []).map((x, j) => (j === i ? { ...x, bullets } : x)) }))}
                                      placeholder="Ran weekly meetings for a team of 12 volunteers"
                                      spellCheck={spellCheckEnabled}
                                    />
                                  </div>
                               </div>
                             )}
                           </Draggable>
                         ))}
                         {provided.placeholder}
                         {(!resumeData.leadership || resumeData.leadership.length === 0) && (
                           <div className="text-center rounded-[8px] border border-dashed border-input py-10 text-muted-foreground">No leadership added.</div>
                         )}
                       </div>
                     )}
                   </Droppable>
                </div>

                {/* EDUCATION */}
                <div id="section-education" className={only("education")}>
                  <div className="flex items-center justify-between mb-6">
                     <div className="flex items-center gap-2 flex-1 min-w-0 mr-2">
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
                          className="-ml-2 h-11 max-w-[320px] rounded-[8px] border-transparent bg-transparent px-2 font-display text-2xl font-bold tracking-tight hover:border-input focus:border-leaf md:text-2xl"
                          title="Click to rename section heading"
                        />
                     </div>
                     <div className="flex gap-2 shrink-0">
                         <Popover>
                             <PopoverTrigger asChild>
                             <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-surface-hover text-muted-foreground hover:text-foreground" title="Typography">
                                 <Settings2 className="h-4 w-4" />
                             </Button>
                             </PopoverTrigger>
                             <PopoverContent className="w-80" align="end">
                                 <SectionStyleControls value={resumeData.settings?.sections || {}} onChange={sections => setResumeData(prev => ({ ...prev, settings: { ...prev.settings, sections } }))} baseSize={resumeData.settings?.fontSize || 11} sectionKey="education" hideHeader />
                             </PopoverContent>
                         </Popover>
                         <Button variant="outline" size="sm" onClick={addEdu} className="gap-1.5">
                             <Plus className="h-3 w-3" />
                             Add school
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
                                   className={`group relative border-t border-border bg-card pt-5 ${
                                     snap.isDragging ? "shadow-2xl ring-2 ring-primary bg-surface z-50 scale-[1.02]" : ""
                                   }`}
                                 >
                                   <div className="flex items-center justify-between mb-3">
                                     <div
                                       {...prov.dragHandleProps}
                                       className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing text-xs font-semibold"
                                       title="Drag to reorder school"
                                     >
                                       <GripVertical className="h-4 w-4" />
                                       <span>Education #{i + 1}</span>
                                     </div>
                                      <div className="flex items-center gap-1 mr-8">
                                        <Button type="button" variant="ghost" size="icon" aria-label={`Move education ${i + 1} up`} disabled={i === 0} className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground" onClick={() => { const n = [...resumeData.education]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setResumeData({ ...resumeData, education: n }); }}>
                                          <ArrowUp className="h-3.5 w-3.5" />
                                        </Button>
                                        <Button type="button" variant="ghost" size="icon" aria-label={`Move education ${i + 1} down`} disabled={i === resumeData.education.length - 1} className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground" onClick={() => { const n = [...resumeData.education]; [n[i], n[i + 1]] = [n[i + 1], n[i]]; setResumeData({ ...resumeData, education: n }); }}>
                                          <ArrowDown className="h-3.5 w-3.5" />
                                        </Button>
                                        <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full text-destructive hover:bg-destructive/10" onClick={() => setResumeData(prev => ({ ...prev, education: prev.education.filter((_, j) => i !== j) }))}>
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                      </div>
                                   </div>
                                   <div className="grid sm:grid-cols-2 gap-4 mb-4">
                                     <div className="space-y-1.5">
                                       <Label className="text-sm font-medium">School</Label>
                                       <Input aria-label="School" value={edu.school} onChange={e => { const n = [...resumeData.education]; n[i] = { ...n[i], school: e.target.value }; setResumeData({ ...resumeData, education: n }); }} placeholder="University Name" className="h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                                     </div>
                                     <div className="space-y-1.5">
                                       <Label className="text-sm font-medium">Degree</Label>
                                       <Input aria-label="Degree" value={edu.degree} onChange={e => { const n = [...resumeData.education]; n[i] = { ...n[i], degree: e.target.value }; setResumeData({ ...resumeData, education: n }); }} placeholder="B.S. in Computer Science" className="h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                                     </div>
                                   </div>
                                   <div className="grid sm:grid-cols-3 gap-4 mb-4">
                                     <div className="space-y-1.5">
                                       <Label className="text-sm font-medium">Location</Label>
                                       <Input aria-label="Location" value={edu.location} onChange={e => { const n = [...resumeData.education]; n[i] = { ...n[i], location: e.target.value }; setResumeData({ ...resumeData, education: n }); }} placeholder="City, State" className="h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                                     </div>
                                     <div className="space-y-1.5">
                                       <Label className="text-sm font-medium">From</Label>
                                       <Input aria-label="Start Date" value={edu.start} onChange={e => { const n = [...resumeData.education]; n[i] = { ...n[i], start: e.target.value }; setResumeData({ ...resumeData, education: n }); }} placeholder="2018" className="h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                                     </div>
                                     <div className="space-y-1.5">
                                       <Label className="text-sm font-medium">To</Label>
                                       <Input aria-label="End Date" value={edu.end} onChange={e => { const n = [...resumeData.education]; n[i] = { ...n[i], end: e.target.value }; setResumeData({ ...resumeData, education: n }); }} placeholder="2022" className="h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                                     </div>
                                   </div>
                                   <div className="grid sm:grid-cols-2 gap-4 mb-4">
                                     <div className="space-y-1.5">
                                       <Label className="text-sm font-medium">Details / CGPA / % / Honors</Label>
                                       <Input aria-label="Details / CGPA / % / Honors" value={edu.details} onChange={e => { const n = [...resumeData.education]; n[i] = { ...n[i], details: e.target.value }; setResumeData({ ...resumeData, education: n }); }} placeholder="8.9 CGPA, 94.2%, Dean's List..." className="h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                                     </div>
                                     <div className="space-y-1.5">
                                       <Label className="text-sm font-medium">Specialization / Stream</Label>
                                       <Input aria-label="Specialization / Stream" value={(edu as any).specialization || ""} onChange={e => { const n = [...resumeData.education]; (n[i] as any).specialization = e.target.value; setResumeData({ ...resumeData, education: n }); }} placeholder="Finance, Computer Science..." className="h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                                     </div>
                                   </div>
                                   <div className="grid sm:grid-cols-2 gap-4">
                                     <div className="space-y-1.5">
                                       <Label className="text-sm font-medium">University / Board</Label>
                                       <Input aria-label="University / Board" value={(edu as any).university || (edu as any).board || ""} onChange={e => { const n = [...resumeData.education]; (n[i] as any).university = e.target.value; setResumeData({ ...resumeData, education: n }); }} placeholder="CBSE, Mumbai University..." className="h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                                     </div>
                                     <div className="space-y-1.5">
                                       <Label className="text-sm font-medium">Completion Status</Label>
                                       <select
                                         aria-label={`Completion status for education ${i + 1}`}
                                         value={(edu as any).status || "completed"}
                                         onChange={e => { const n = [...resumeData.education]; (n[i] as any).status = e.target.value; setResumeData({ ...resumeData, education: n }); }}
                                         className="w-full h-9 rounded-lg border border-border bg-card text-foreground px-3 text-sm focus:ring-1 focus:ring-primary"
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
                             <div className="text-center rounded-[8px] border border-dashed border-input py-10 text-muted-foreground">No education added.</div>
                           )}
                         </div>
                       )}
                     </Droppable>
                </div>

                {/* PROJECTS */}
                <div id="section-projects" className={only("projects")}>
                  <div className="flex items-center justify-between mb-6">
                     <div className="flex items-center gap-2 flex-1 min-w-0 mr-2">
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
                          className="-ml-2 h-11 max-w-[320px] rounded-[8px] border-transparent bg-transparent px-2 font-display text-2xl font-bold tracking-tight hover:border-input focus:border-leaf md:text-2xl"
                          title="Click to rename section heading"
                        />
                     </div>
                     <div className="flex gap-2 shrink-0">
                        <Popover>
                            <PopoverTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-surface-hover text-muted-foreground hover:text-foreground" title="Typography">
                                <Settings2 className="h-4 w-4" />
                            </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-80" align="end">
                                <SectionStyleControls value={resumeData.settings?.sections || {}} onChange={sections => setResumeData(prev => ({ ...prev, settings: { ...prev.settings, sections } }))} baseSize={resumeData.settings?.fontSize || 11} sectionKey="projects" hideHeader />
                            </PopoverContent>
                        </Popover>
                        <Button variant="outline" size="sm" onClick={addProj} className="gap-1.5">
                            <Plus className="h-3 w-3" />
                            Add project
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
                                  className={`group relative border-t border-border bg-card pt-5 ${
                                    snap.isDragging ? "shadow-2xl ring-2 ring-primary bg-surface z-50 scale-[1.02]" : ""
                                  }`}
                                >
                                  <div className="flex items-center justify-between mb-3">
                                    <div
                                      {...prov.dragHandleProps}
                                      className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing text-xs font-semibold"
                                      title="Drag to reorder project"
                                    >
                                      <GripVertical className="h-4 w-4" />
                                      <span>Project {i + 1}</span>
                                    </div>
                                    <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full text-destructive hover:bg-destructive/10" onClick={() => setResumeData(prev => ({ ...prev, projects: prev.projects.filter((_, j) => i !== j) }))}>
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                  <div className="grid sm:grid-cols-2 gap-4 mb-4">
                                    <div className="space-y-1.5">
                                      <Label className="text-sm font-medium">Project Name</Label>
                                      <Input aria-label="Project Name" value={proj.name} onChange={e => { const n = [...resumeData.projects]; n[i] = { ...n[i], name: e.target.value }; setResumeData({ ...resumeData, projects: n }); }} placeholder="Project Alpha" className="h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                                    </div>
                                    <div className="space-y-1.5">
                                      <Label className="text-sm font-medium">Technologies</Label>
                                      <Input aria-label="Technologies" value={proj.tech} onChange={e => { const n = [...resumeData.projects]; n[i] = { ...n[i], tech: e.target.value }; setResumeData({ ...resumeData, projects: n }); }} placeholder="Market sizing, Excel" className="h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" />
                                    </div>
                                  </div>
                                  <div className="space-y-2">
                                    <BulletLines
                                      label="Project"
                                      bullets={proj.bullets}
                                      onChange={(bullets) => setResumeData(prev => ({ ...prev, projects: (prev.projects ?? []).map((x, j) => (j === i ? { ...x, bullets } : x)) }))}
                                      placeholder="Built a model that sorts support tickets by topic"
                                      spellCheck={spellCheckEnabled}
                                    />
                                  </div>
                                </div>
                              )}
                            </Draggable>
                          ))}
                          {provided.placeholder}
                          {resumeData.projects.length === 0 && (
                            <div className="text-center rounded-[8px] border border-dashed border-input py-10 text-muted-foreground">No projects added.</div>
                          )}
                        </div>
                      )}
                    </Droppable>
                </div>

                {/* SKILLS & GENERATE */}
                <div id="section-skills" className={only("skills", "certs", "custom", "polish")}>
                  <div className={`mb-6 flex items-center justify-between ${only("skills")}`}>
                     <div className="flex items-center gap-2 flex-1 min-w-0 mr-2">
                        <Input
                          value={resumeData.settings?.customSectionTitles?.skills ?? "Skills"}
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
                          className="-ml-2 h-11 max-w-[320px] rounded-[8px] border-transparent bg-transparent px-2 font-display text-2xl font-bold tracking-tight hover:border-input focus:border-leaf md:text-2xl"
                          title="Click to rename section heading"
                        />
                     </div>
                     <div className="flex gap-2 shrink-0">
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-surface-hover text-muted-foreground hover:text-foreground" title="Typography">
                                    <Settings2 className="h-4 w-4" />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-80" align="end">
                                <SectionStyleControls value={resumeData.settings?.sections || {}} onChange={sections => setResumeData(prev => ({ ...prev, settings: { ...prev.settings, sections } }))} baseSize={resumeData.settings?.fontSize || 11} sectionKey="skills" hideHeader />
                            </PopoverContent>
                        </Popover>
                        <Button type="button" variant="outline" size="sm" onClick={() => setShowTargetJdDrawer(true)} title="Compare your skills with a job description" className="gap-1.5">
                            <Target className="h-3 w-3" />
                            Match to a job
                        </Button>
                     </div>
                   </div>
                   <div>

                      <div className={`space-y-2 ${only("skills")}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Label className="text-sm font-medium">Skills (One category per line, e.g., Languages: Java, Python)</Label>
                          {/* Quick Skills Layout Switcher */}
                          <div className="flex items-center bg-surface p-0.5 rounded-lg border border-border gap-0.5">
                            <button
                              type="button"
                              onClick={() => setResumeData(prev => ({ ...prev, settings: { ...prev.settings, skillsLayout: "horizontal" } }))}
                              className={`px-2 py-0.5 text-xs font-semibold rounded transition-all ${
                                (resumeData.settings?.skillsLayout || "horizontal") === "horizontal"
                                  ? "bg-primary/20 text-primary border border-primary/40"
                                  : "text-muted-foreground hover:text-foreground"
                              }`}
                              title="Row / Inline format"
                            >
                              Row
                            </button>
                            <button
                              type="button"
                              onClick={() => setResumeData(prev => ({ ...prev, settings: { ...prev.settings, skillsLayout: "columns" } }))}
                              className={`px-2 py-0.5 text-xs font-semibold rounded transition-all ${
                                resumeData.settings?.skillsLayout === "columns"
                                  ? "bg-primary/20 text-primary border border-primary/40"
                                  : "text-muted-foreground hover:text-foreground"
                              }`}
                              title="2 Columns format"
                            >
                              2 Col
                            </button>
                            <button
                              type="button"
                              onClick={() => setResumeData(prev => ({ ...prev, settings: { ...prev.settings, skillsLayout: "vertical" } }))}
                              className={`px-2 py-0.5 text-xs font-semibold rounded transition-all ${
                                resumeData.settings?.skillsLayout === "vertical"
                                  ? "bg-primary/20 text-primary border border-primary/40"
                                  : "text-muted-foreground hover:text-foreground"
                              }`}
                              title="Vertical list format"
                            >
                              Vertical
                            </button>
                          </div>
                        </div>
                        <DraftTextarea
                          aria-label="Skills"
                          value={resumeData.skills.map(s => isGenericSkillCategory(s.category) ? s.items.join(', ') : `${s.category}: ${s.items.join(', ')}`).join('\n')} 
                          onText={text => {
                            const lines = text.split('\n').filter(line => line.trim());
                            const newSkills = lines.map(line => {
                                const parts = line.split(':');
                                if (parts.length > 1 && parts[0].trim() && !parts[0].includes(',')) {
                                    return { category: parts[0].trim(), items: parts.slice(1).join(':').split(',').map(i => i.trim()).filter(Boolean) };
                                }
                                return { category: "Skills", items: line.split(',').map(i => i.trim()).filter(Boolean) };
                            });
                            setResumeData(normalizeResumeSkills({ ...resumeData, skills: newSkills }));
                          }} 
                          placeholder="Marketing: Market research, Pricing&#10;Analysis: Excel, Financial modelling" 
                          className="min-h-[120px] min-h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" 
                        />
                        <p className="text-xs text-muted-foreground ml-1">Tip: Use "Category: skill1, skill2" for grouping. Choose Row, 2 Col, or Vertical above.</p>
                      </div>

                      <div className={`space-y-4 ${only("certs")}`}>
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
                                className="-ml-2 h-11 max-w-[320px] rounded-[8px] border-transparent bg-transparent px-2 font-display text-2xl font-bold tracking-tight hover:border-input focus:border-leaf md:text-2xl"
                                title="Click to rename certifications heading"
                              />
                            </div>
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-6 w-6 rounded-full text-muted-foreground hover:text-foreground" title="Typography">
                                        <Settings2 className="h-3 w-3" />
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-80" align="end">
                                    <SectionStyleControls value={resumeData.settings?.sections || {}} onChange={sections => setResumeData(prev => ({ ...prev, settings: { ...prev.settings, sections } }))} baseSize={resumeData.settings?.fontSize || 11} sectionKey="certifications" hideHeader />
                                </PopoverContent>
                            </Popover>
                        </div>
                        <DraftTextarea
                          id="section-certs"
                          aria-label="Certifications, one per line"
                          value={resumeData.certifications.join('\n')}
                          onText={text => setResumeData(prev => ({ ...prev, certifications: text.split('\n').map(line => line.trim()).filter(Boolean) }))} 
                          placeholder="AWS Certified Developer, PMP..." 
                          className="min-h-[60px] min-h-11 rounded-[8px] border-input bg-card text-[15px] text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-leaf focus:border-leaf" 
                        />
                      </div>

                      {/* Custom Sections (e.g., Disclosure, Declaration, Publications, References, etc.) */}
                      <div id="section-custom" className={`space-y-4 ${only("custom")}`}>
                        <div className="flex items-center justify-between">
                          <div>
                            <h2 className="mb-1 font-display text-2xl font-bold">Your own section</h2>
                            <p className="text-xs text-muted-foreground">
                              Add anything else: publications, awards, languages, a declaration.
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
                                title: "DECLARATION",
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
                              toast.success("Section added");
                            }}
                            className="shrink-0 gap-1.5"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add section
                          </Button>
                        </div>

                        {(!resumeData.customSections || resumeData.customSections.length === 0) ? (
                          <p className="rounded-[8px] border border-dashed border-input py-10 text-center text-muted-foreground">Nothing here yet.</p>
                        ) : (
                          <div className="space-y-4">
                            {resumeData.customSections.map((sec, secIdx) => (
                              <div key={sec.id || secIdx} className="p-4 rounded-xl border border-border bg-surface space-y-3 relative group">
                                <div className="flex items-center justify-between gap-3">
                                  <div className="flex-1">
                                    <Label className="text-xs font-bold text-muted-foreground mb-1 block">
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
                                      placeholder="e.g. PUBLICATIONS"
                                      className="h-8 font-bold text-sm bg-surface-inset border-border text-foreground focus:border-primary"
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
                                    className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg mt-5 cursor-pointer"
                                    title="Delete this section"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>

                                <div className="space-y-1.5">
                                  <Label className="text-xs font-bold text-muted-foreground">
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
                                    placeholder="One point per line"
                                    className="min-h-[75px] rounded-lg border-border bg-surface-inset text-foreground placeholder:text-muted-foreground text-xs focus:ring-1 focus:ring-primary"
                                  />
                                  <p className="text-xs text-muted-foreground">Points are rendered directly under the section heading in the resume preview and in export.</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      

                      <div id="section-polish" className={`space-y-6 ${only("polish")}`}>
                        <div className="space-y-1.5 relative">
                          <h2 className="font-display text-2xl font-bold">Polish with AI</h2>
                          <p className="text-muted-foreground">
                            Clearer wording for the lines you already wrote. You choose which changes to keep.
                          </p>
                        </div>

                        <div className="space-y-2 relative">
                          <div className="flex items-center gap-2">
                            <Label htmlFor="polish-job" className="text-sm font-medium">The job (optional)</Label>
                          </div>
                          <Textarea 
                            id="polish-job"
                            value={targetJd} 
                            onChange={e => setTargetJd(e.target.value)} 
                            placeholder="Paste the job advert, so your summary puts the most relevant experience first" 
                            className="min-h-[120px] bg-card rounded-xl border-border focus:border-primary/50 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground" 
                          />
                        </div>

                        <div>
                          <div className="grid gap-y-2">
                            {[
                              "Keeps job titles, companies and dates exactly as they are",
                              "Never adds numbers, tools, skills or roles",
                              "Makes each line shorter and starts it with the verb",
                              "Shows every change before it touches your resume"
                            ].map((text, idx) => (
                              <div key={idx} className="flex items-start gap-2 group/item">
                                <Check className="mt-0.5 h-5 w-5 shrink-0 text-leaf" aria-hidden="true" />
                                <span className="leading-snug">{text}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                        
                        <div className="space-y-4">
                          <Button 
                            onClick={generate} 
                            disabled={loading} 
                            className="bg-primary hover:bg-primary/90 w-full h-12 text-base font-bold text-primary-foreground shadow-lg rounded-xl group overflow-hidden relative cursor-pointer"
                          >
                            {loading ? (
                              <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Working on your wording</>
                            ) : "Polish my resume"}
                          </Button>
                          <p className="text-sm text-muted-foreground">Your first polish is free. After that it comes with the one-time ₹49 resume and with Pro.</p>

                          {loading && (
                            <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-500">
                              {[
                                "Analyzing your experience",
                                "Improving your wording",
                                "Checking that nothing was invented"
                              ].map((text, idx) => (
                                <div 
                                  key={idx} 
                                  className="flex items-center gap-2 text-xs text-primary"
                                  style={{ animationDelay: `${idx * 150}ms` }}
                                >
                                  <div className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                                  <span>{text}</span>
                                </div>
                              ))}
                            </div>
                          )}

                           {resumeData && resumeData.name && !loading && resumeData._isPolished && (
                              <div className="p-3 bg-primary/10 rounded-xl border border-primary/20 animate-in zoom-in-95 space-y-2">
                                <div className="flex items-start gap-3">
                                  <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                                  <div>
                                    <p className="text-xs font-bold text-primary">✓ Wording improved with AI</p>
                                    <p className="text-xs text-muted-foreground mt-0.5">Your facts are unchanged. Give it a last read before you send it.</p>
                                  </div>
                                </div>
                                {pendingDiffBullets.length > 0 && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setDiffModalOpen(true)}
                                    className="w-full h-7 text-xs border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary font-semibold cursor-pointer"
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
                  {nextStep && <Button type="button" variant="outline" size="lg" onClick={() => goToStep(nextStep.id)} className="mt-8">Next: {nextStep.label}</Button>}
                </div>
              </div>

                {/* RIGHT COLUMN: INDEPENDENT PREVIEW PANE */}
                <div className="relative hidden h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden border-l border-border bg-background lg:flex">

                  {/* Rich Text Toolbar */}
                  <div className="flex shrink-0 flex-wrap items-center gap-0.5 border-b border-border bg-card px-3 py-1.5">
                    <Button type="button" variant="ghost" size="sm" className="mr-1 h-8 w-8 p-0" onClick={() => setIsEditorCollapsed(!isEditorCollapsed)} title={isEditorCollapsed ? "Show the form" : "Hide the form"} aria-label={isEditorCollapsed ? "Show the form" : "Hide the form"}>
                      {isEditorCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
                    </Button>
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
                    <div className="flex items-center gap-1 ml-auto pl-2 border-l border-border">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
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
                        className="px-2 py-0.5 text-xs tabular-nums font-medium rounded-md hover:bg-surface-hover transition-colors text-muted-foreground hover:text-foreground bg-surface border border-border"
                        title="Switch between fitting the page and your own zoom"
                      >
                        {zoomMode === "fit" ? `Fit, ${Math.round(effectiveScale * 100)}%` : `${Math.round(customZoom)}%`}
                      </button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                        onClick={() => {
                          setZoomMode("custom");
                          setCustomZoom((prev) => Math.min(160, Math.round((zoomMode === "fit" ? effectiveScale * 100 : prev) + 5)));
                        }}
                        title="Zoom In (+5%)"
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>

                  {/* Independent Scrollable Preview Area with Formatting Sidebar docked on the left of resume */}
                  <div className="flex min-h-0 flex-1 overflow-hidden">
                    {/* RESUME SHEET PREVIEW VIEWPORT (Strict A4/Letter single source of truth with non-clipping center layout) */}
                    <div
                      ref={previewContainerRef}
                      data-testid="preview-scroll-viewport"
                      className="min-h-0 flex-1 overflow-auto p-4 custom-scrollbar"
                    >
                      {resumeData ? (
                        <div className="min-w-full w-fit flex flex-col items-center justify-start pb-24 pt-2">
                          <div
                            className="relative shrink-0 transition-all duration-150"
                            style={{
                              width: `${Math.round(activePaperDims.widthPx * effectiveScale)}px`,
                              height: `${Math.round(sheetHeight * effectiveScale)}px`,
                            }}
                          >
                            <div
                              ref={sheetWrapRef}
                              className="resume-export-target bg-white shadow-elegant transition-transform duration-150 rounded-[2px]"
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
                          <div className="h-20 w-20 rounded-xl bg-muted/30 flex items-center justify-center mb-6"><Eye className="h-10 w-10 opacity-20" /></div>
                          <h4 className="font-bold text-foreground mb-2">Live Preview</h4>
                          <p className="text-xs max-w-[200px]">Fill in your details and click Generate to see your polished resume here.</p>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center px-1">
                    <div role="toolbar" aria-label="Design" className="pointer-events-auto flex items-center gap-0.5 rounded-[10px] bg-[#13211c] p-1.5 text-sm font-semibold text-white shadow-elegant [&>button]:min-h-10 [&>button]:whitespace-nowrap [&>button]:rounded-[6px] [&>button]:px-2 xl:text-[15px] xl:[&>button]:px-4">
                      <button type="button" onClick={() => setShowTemplateModal(true)} className="hover:bg-white/10">Template</button>
                      <button type="button" data-testid="toggle-formatting-panel" aria-pressed={showFormattingPanel} onClick={() => openFormat("formatting")} className="hover:bg-white/10">Font</button>
                      <button type="button" onClick={() => openFormat("formatting", "format-spacing")} className="hover:bg-white/10">Spacing</button>
                      <button type="button" onClick={() => openFormat("sections")} className="hover:bg-white/10">Order</button>
                      <button type="button" onClick={() => openFormat("design")} className="hover:bg-white/10">Colour</button>
                      {sheetHeight <= activePaperDims.heightPx + 25
                        ? <span className="flex min-h-10 items-center whitespace-nowrap rounded-[6px] bg-mark px-2 text-[#13211c] xl:px-3">Fits 1 page</span>
                        : <button type="button" onClick={handleAutoFitToOnePage} title="Adjust spacing and font size to fit one page" className="bg-[#ffe9dc] text-[#b23a0b]">{Math.ceil(sheetHeight / activePaperDims.heightPx)} pages, fit to 1</button>}
                    </div>
                  </div>
                </div>
              </div>
            <div className="z-20 grid shrink-0 grid-cols-[1fr_1fr_1fr_1.5fr] items-center gap-1 border-t border-border bg-card px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 lg:hidden">
              <Button variant="ghost" className="h-12 px-1 text-[15px] text-leaf" aria-current="page" onClick={() => { setShowFormattingPanel(false); setMobileSheetOpen(false); }}>Write</Button>
              <Button variant="ghost" className="h-12 px-1 text-[15px]" onClick={() => openMobileSheet("format")}>Design</Button>
              <Button variant="ghost" className="h-12 px-1 text-[15px]" data-testid="mobile-preview-btn" onClick={() => openMobileSheet("preview")}>Preview</Button>
              <Popover>
                <PopoverTrigger asChild><Button className="h-12 px-2 text-[15px]" aria-label="Export resume"><Download className="mr-1.5 h-4 w-4" /> Download</Button></PopoverTrigger>
                {exportMenu}
              </Popover>
            </div>
            </div>
        </div>
          )}



      {gate.dialog}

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
                  <span className="text-xs px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30 font-semibold">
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
          <Suspense fallback={<div className="h-full bg-card p-6 text-xs text-muted-foreground">Loading Intelligent Assistant...</div>}>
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
                const target = { certifications: "certs", personal: "basics", contact: "basics", header: "basics" }[sec as string] ?? sec;
                goToStep(STEPS.find((x) => x.id === target)?.id ?? "basics");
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
