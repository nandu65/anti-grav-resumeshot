import { useState } from "react";
import {
  CheckCircle2,
  Download,
  FileEdit,
  FileText,
  Monitor,
  Moon,
  Search,
  Sparkles,
  Sun,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useTheme } from "@/components/ThemeProvider";
import {
  ContentSection,
  EmptyStateLayout,
  InspectorPanel,
  PageContainer,
  PageHeader,
  ResponsiveGrid,
  SectionHeader,
  SidebarLayout,
  Toolbar,
  WorkspaceLayout,
} from "@/components/design-system/LayoutPrimitives";
import { ScoreCard } from "@/components/design-system/ScoreCard";
import {
  AiModeBadge,
  ErrorState,
  LoadingState,
  SaveStatusIndicator,
  ValidationBanner,
} from "@/components/design-system/StatusComponents";
import {
  MobileWorkspaceNavDrawer,
  WorkspaceSidebarNav,
} from "@/components/design-system/WorkspaceNavigation";

const TOKEN_SWATCHES = [
  { name: "background", cls: "bg-background" },
  { name: "surface", cls: "bg-surface" },
  { name: "surface-elevated", cls: "bg-surface-elevated" },
  { name: "surface-inset", cls: "bg-surface-inset" },
  { name: "surface-hover", cls: "bg-surface-hover" },
  { name: "surface-selected", cls: "bg-surface-selected" },
  { name: "primary", cls: "bg-primary" },
  { name: "secondary", cls: "bg-secondary" },
  { name: "muted", cls: "bg-muted" },
  { name: "accent", cls: "bg-accent" },
  { name: "success", cls: "bg-success" },
  { name: "warning", cls: "bg-warning" },
  { name: "destructive", cls: "bg-destructive" },
  { name: "information", cls: "bg-information" },
];

export default function DesignSystemShowcase() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [sectionTab, setSectionTab] = useState("tokens");
  const [conceptTab, setConceptTab] = useState("landing");
  const [dashboardReturning, setDashboardReturning] = useState(true);
  const [mobileProtoTab, setMobileProtoTab] = useState<"edit" | "preview" | "assistant" | "more">("edit");
  const [sampleBullet, setSampleBullet] = useState(
    "Helped prepare monthly FP&A variance reports in MS Excel and SQL, reducing close cycle time by 18%.",
  );
  const [writingAccepted, setWritingAccepted] = useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PageContainer className="space-y-6">
        <PageHeader
          breadcrumb="Development Only · /dev/design-system"
          title="ResumeShot Design System & Product Concepts"
          description="Semantic tokens, Light/Dark/System themes, accessible components, and 6 structurally distinct product design concepts (fictional sample data)."
          actions={
            <div className="flex items-center gap-1.5 rounded-lg border border-border bg-surface p-1" role="group" aria-label="Theme mode">
              <Button
                size="sm"
                variant={theme === "light" ? "default" : "ghost"}
                onClick={() => setTheme("light")}
              >
                <Sun className="h-3.5 w-3.5" aria-hidden="true" /> Light
              </Button>
              <Button
                size="sm"
                variant={theme === "dark" ? "default" : "ghost"}
                onClick={() => setTheme("dark")}
              >
                <Moon className="h-3.5 w-3.5" aria-hidden="true" /> Dark
              </Button>
              <Button
                size="sm"
                variant={theme === "system" ? "default" : "ghost"}
                onClick={() => setTheme("system")}
              >
                <Monitor className="h-3.5 w-3.5" aria-hidden="true" /> System ({resolvedTheme})
              </Button>
            </div>
          }
        />

        <Tabs value={sectionTab} onValueChange={setSectionTab}>
          <TabsList className="bg-surface border border-border">
            <TabsTrigger value="tokens">Tokens &amp; Typography</TabsTrigger>
            <TabsTrigger value="components">Buttons, Forms &amp; Status</TabsTrigger>
            <TabsTrigger value="scores">Scores, Dialogs &amp; Nav</TabsTrigger>
            <TabsTrigger value="concepts">6 Product Concepts</TabsTrigger>
          </TabsList>

          {/* 1. Tokens & Typography */}
          <TabsContent value="tokens" className="space-y-6 pt-4">
            <ContentSection>
              <SectionHeader
                title="Semantic Color Tokens"
                description="Centralized HSL CSS variables mapped for Light (#F8FAF9 / #087F68) and Dark (#0B1015 / #34D399)."
              />
              <ResponsiveGrid cols={4}>
                {TOKEN_SWATCHES.map((sw) => (
                  <Card key={sw.name} variant="compact" className="flex items-center gap-3">
                    <div className={`h-9 w-9 shrink-0 rounded-lg border border-border ${sw.cls}`} />
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-medium text-foreground truncate">--{sw.name}</div>
                      <div className="text-[11px] text-muted-foreground">{resolvedTheme}</div>
                    </div>
                  </Card>
                ))}
              </ResponsiveGrid>
            </ContentSection>

            <ContentSection>
              <SectionHeader
                title="Typography Hierarchy"
                description="Plus Jakarta Sans for display/headings, Inter for UI body, JetBrains Mono for technical metadata, tabular numerals for scores."
              />
              <Card>
                <CardContent className="p-5 space-y-3">
                  <div className="font-display text-3xl font-bold tracking-tight">Display Heading — Evidence-First Career Intelligence</div>
                  <div className="font-display text-2xl font-bold tracking-tight">Page Title — ResumeShot Workspace</div>
                  <div className="font-display text-lg font-semibold">Section Title — Requirement Coverage</div>
                  <div className="text-sm text-foreground">Body Text — Structured canonical documents preserve every entry across PDF and DOCX exports.</div>
                  <div className="text-xs text-muted-foreground">Caption / Helper — Scores reflect deterministic alignment and do not guarantee hiring outcomes.</div>
                  <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-border">
                    <span className="font-display text-2xl font-bold tabular-nums text-primary">84 / 100</span>
                    <code className="font-mono text-xs rounded bg-surface-inset px-2 py-1 border border-border">schemaVersion: "2.0.0"</code>
                  </div>
                </CardContent>
              </Card>
            </ContentSection>
          </TabsContent>

          {/* 2. Buttons, Forms & Status */}
          <TabsContent value="components" className="space-y-6 pt-4">
            <ContentSection>
              <SectionHeader title="Button Variants & States" />
              <Card>
                <CardContent className="p-5 flex flex-wrap items-center gap-2.5">
                  <Button>Primary</Button>
                  <Button variant="secondary">Secondary</Button>
                  <Button variant="outline">Outline</Button>
                  <Button variant="ghost">Ghost</Button>
                  <Button variant="destructive">Destructive</Button>
                  <Button variant="link">Link Action</Button>
                  <Button size="icon" variant="outline" aria-label="Search templates"><Search className="h-4 w-4" /></Button>
                  <Button loading>Saving</Button>
                  <Button disabled>Disabled</Button>
                </CardContent>
              </Card>
            </ContentSection>

            <ContentSection>
              <SectionHeader title="Form Controls (Accessible Labels & States)" />
              <ResponsiveGrid cols={2}>
                <Card>
                  <CardContent className="p-5 space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="ds-name">Full Name <span className="text-destructive">*</span></Label>
                      <Input id="ds-name" defaultValue="Aarav Mehta" />
                      <p className="text-xs text-muted-foreground">Used as the primary header on exported documents.</p>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="ds-email">Email (Validation Error Example)</Label>
                      <Input id="ds-email" defaultValue="invalid-email" aria-invalid="true" className="border-destructive" />
                      <p className="text-xs text-destructive">Enter a valid email address.</p>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-5 space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="ds-summary">Professional Summary</Label>
                      <Textarea id="ds-summary" rows={3} defaultValue="FP&A specialist with 4+ years in SQL variance reporting and financial modeling." />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="ds-toggle">Preserve 1-page layout</Label>
                      <Switch id="ds-toggle" defaultChecked />
                    </div>
                  </CardContent>
                </Card>
              </ResponsiveGrid>
            </ContentSection>

            <ContentSection>
              <SectionHeader title="Status, Feedback, Loading, Empty & Error States" />
              <div className="flex flex-wrap items-center gap-3">
                <AiModeBadge mode="live_ai" modelName="gemini-3.5-flash-lite" />
                <AiModeBadge mode="deterministic" />
                <AiModeBadge mode="deterministic_fallback" />
                <AiModeBadge mode="research_unavailable" />
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <SaveStatusIndicator status="saved_local" />
                <SaveStatusIndicator status="saved_cloud" />
                <SaveStatusIndicator status="saving" />
                <SaveStatusIndicator status="stale" />
                <SaveStatusIndicator status="error" />
              </div>
              <ValidationBanner
                tone="warning"
                title="Unverified metric detected"
                description="Proposed claim '$99M' is not supported by your resume evidence ledger."
              />
              <ResponsiveGrid cols={3}>
                <LoadingState label="Analyzing resume structure..." />
                <EmptyStateLayout
                  icon={<FileText className="h-5 w-5" />}
                  title="No saved versions yet"
                  description="Create a job-specific version from your Master Resume to compare changes."
                  action={<Button size="sm">Create Version</Button>}
                />
                <ErrorState
                  title="AI provider rate limited"
                  description="Provider requested a 43s cooldown. Retry later or continue with deterministic checks."
                  onRetry={() => {}}
                />
              </ResponsiveGrid>
            </ContentSection>
          </TabsContent>

          {/* 3. Scores, Dialogs & Navigation */}
          <TabsContent value="scores" className="space-y-6 pt-4">
            <ContentSection>
              <SectionHeader
                title="Three-Score Architecture"
                description="Independent scores with tabular numerals, deltas, context, and no combined percentage."
              />
              <ResponsiveGrid cols={3}>
                <ScoreCard
                  kind="job_compatibility"
                  label="Job Compatibility"
                  score={78}
                  previousScore={71}
                  meaning="Matches 7 of 9 mandatory FP&A Manager requirements."
                  context="Simulated example · Infosys FP&A Manager JD"
                  actionLabel="Review 2 missing skills"
                  onAction={() => {}}
                />
                <ScoreCard
                  kind="ats_readiness"
                  label="ATS Readiness"
                  score={94}
                  previousScore={94}
                  meaning="Clean single-column text layer, valid dates, and standard headings."
                  actionLabel="View parsing diagnostics"
                  onAction={() => {}}
                />
                <ScoreCard
                  kind="recruiter_quality"
                  label="Recruiter Quality"
                  score={82}
                  previousScore={76}
                  meaning="Strong action verbs; 2 bullets could include verified scope metrics."
                  actionLabel="Open AI Writer"
                  onAction={() => {}}
                />
              </ResponsiveGrid>
            </ContentSection>

            <ContentSection>
              <SectionHeader title="Dialogs, Drawers, Toolbars & Navigation" />
              <Toolbar
                left={
                  <>
                    <MobileWorkspaceNavDrawer />
                    <Badge variant="outline">Master Resume</Badge>
                    <SaveStatusIndicator status="saved_local" />
                  </>
                }
                right={
                  <>
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button size="sm" variant="outline">Open Dialog</Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Export Verification</DialogTitle>
                          <DialogDescription>All 4 education rows and 2 experience entries passed round-trip checks.</DialogDescription>
                        </DialogHeader>
                        <DialogFooter>
                          <Button size="sm">Download PDF</Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                    <Sheet>
                      <SheetTrigger asChild>
                        <Button size="sm">Open Drawer</Button>
                      </SheetTrigger>
                      <SheetContent>
                        <SheetHeader>
                          <SheetTitle>Inspector Drawer</SheetTitle>
                          <SheetDescription>Accessible focus-trapped drawer with Escape support.</SheetDescription>
                        </SheetHeader>
                      </SheetContent>
                    </Sheet>
                  </>
                }
              />
              <Card>
                <CardContent className="p-4 max-w-xs">
                  <WorkspaceSidebarNav />
                </CardContent>
              </Card>
            </ContentSection>
          </TabsContent>

          {/* 4. 6 Distinct Product Design Concepts */}
          <TabsContent value="concepts" className="space-y-4 pt-4">
            <ValidationBanner
              tone="info"
              title="Isolated Product Design Concepts (Fictional Simulated Data)"
              description="Six structurally distinct layout concepts built with the new design system tokens and shared components."
            />
            <Tabs value={conceptTab} onValueChange={setConceptTab}>
              <TabsList className="flex flex-wrap h-auto bg-surface border border-border">
                <TabsTrigger value="landing">A. Landing</TabsTrigger>
                <TabsTrigger value="dashboard">B. Dashboard</TabsTrigger>
                <TabsTrigger value="builder">C. Builder</TabsTrigger>
                <TabsTrigger value="ats">D. ATS Results</TabsTrigger>
                <TabsTrigger value="writing">E. AI Writing</TabsTrigger>
                <TabsTrigger value="mobile">F. Mobile</TabsTrigger>
              </TabsList>

              {/* A. Landing Concept */}
              <TabsContent value="landing" className="pt-4">
                <Card className="p-6 sm:p-10 space-y-8">
                  <div className="max-w-2xl space-y-4">
                    <Badge variant="success">Evidence-First Career Intelligence</Badge>
                    <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                      Build structured resumes verified against your real experience.
                    </h2>
                    <p className="text-base text-muted-foreground leading-relaxed">
                      ResumeShot pairs canonical document editing, deterministic ATS readiness checks, and grounded AI phrasing — without inventing fake credentials.
                    </p>
                    <div className="flex flex-wrap gap-3 pt-2">
                      <Button size="lg">Build Your Resume</Button>
                      <Button size="lg" variant="outline">Inspect Sample ATS Report</Button>
                    </div>
                  </div>
                  <ResponsiveGrid cols={3}>
                    <Card variant="compact">
                      <div className="font-display font-semibold text-sm">1. Canonical Document V2</div>
                      <p className="text-xs text-muted-foreground mt-1">35 templates with searchable PDF and editable DOCX parity.</p>
                    </Card>
                    <Card variant="compact">
                      <div className="font-display font-semibold text-sm">2. Three Independent Scores</div>
                      <p className="text-xs text-muted-foreground mt-1">Separate Job Compatibility, ATS Readiness, and Recruiter Quality.</p>
                    </Card>
                    <Card variant="compact">
                      <div className="font-display font-semibold text-sm">3. Grounded AI Writing</div>
                      <p className="text-xs text-muted-foreground mt-1">Every proposed improvement is checked against your fact ledger.</p>
                    </Card>
                  </ResponsiveGrid>
                </Card>
              </TabsContent>

              {/* B. Dashboard Concept */}
              <TabsContent value="dashboard" className="pt-4">
                <Card className="overflow-hidden">
                  <div className="flex items-center justify-between border-b border-border bg-surface-inset px-4 py-2">
                    <span className="text-xs font-medium text-muted-foreground">Prototype Workspace</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">Returning user</span>
                      <Switch checked={dashboardReturning} onCheckedChange={setDashboardReturning} aria-label="Toggle returning user state" />
                    </div>
                  </div>
                  <WorkspaceLayout
                    className="min-h-[420px]"
                    sidebar={
                      <SidebarLayout header={<div className="font-display font-bold text-sm px-2">ResumeShot Studio</div>}>
                        <WorkspaceSidebarNav />
                      </SidebarLayout>
                    }
                  >
                    <PageContainer className="space-y-5">
                      {dashboardReturning ? (
                        <>
                          <SectionHeader
                            title="Continue Working"
                            description="Aarav Mehta · Master Resume (Last edited locally)"
                            actions={<Button size="sm"><FileEdit className="h-3.5 w-3.5" /> Resume Editor</Button>}
                          />
                          <ResponsiveGrid cols={3}>
                            <ScoreCard kind="job_compatibility" label="Latest Compatibility" score={78} meaning="Infosys FP&A Manager" />
                            <Card variant="default" className="p-5 space-y-2">
                              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Saved Versions</div>
                              <div className="font-display text-2xl font-bold tabular-nums">2</div>
                              <p className="text-xs text-muted-foreground">Master Resume, Infosys FP&amp;A Manager</p>
                            </Card>
                            <Card variant="default" className="p-5 space-y-2">
                              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Priority Action</div>
                              <p className="text-xs text-foreground">Add SAP BPC or rolling forecast evidence if applicable.</p>
                            </Card>
                          </ResponsiveGrid>
                        </>
                      ) : (
                        <EmptyStateLayout
                          icon={<Sparkles className="h-5 w-5" />}
                          title="Start your first structured resume"
                          description="Import an existing PDF/DOCX or choose from 35 ATS-structured templates."
                          action={<Button>Open Resume Builder</Button>}
                        />
                      )}
                    </PageContainer>
                  </WorkspaceLayout>
                </Card>
              </TabsContent>

              {/* C. Builder Concept */}
              <TabsContent value="builder" className="pt-4">
                <Card className="overflow-hidden">
                  <Toolbar
                    className="rounded-none border-x-0 border-t-0"
                    left={<><Badge variant="outline">harvard-classic</Badge><SaveStatusIndicator status="saved_local" /></>}
                    right={<><Button size="sm" variant="outline">Focus Mode</Button><Button size="sm"><Download className="h-3.5 w-3.5" /> Export PDF</Button></>}
                  />
                  <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[380px]">
                    <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-border p-4 space-y-3 bg-surface">
                      <div className="font-display text-sm font-semibold">Experience · Deloitte</div>
                      <Textarea rows={3} defaultValue={sampleBullet} />
                      <Button size="sm" variant="outline"><Wand2 className="h-3.5 w-3.5" /> Improve Bullet</Button>
                    </div>
                    <div className="lg:col-span-5 p-6 bg-surface-inset flex justify-center">
                      <div className="resume-document-surface w-full max-w-[340px] rounded bg-white text-slate-900 p-5 shadow-md space-y-2 text-xs">
                        <div className="font-bold text-sm">Aarav Mehta</div>
                        <div className="text-slate-600">Senior Financial Analyst · Bengaluru</div>
                        <div className="border-t border-slate-200 pt-2 font-semibold uppercase text-[10px]">Experience</div>
                        <p className="text-[11px] leading-snug">• {sampleBullet}</p>
                      </div>
                    </div>
                    <div className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-border">
                      <InspectorPanel title="Docked Inspector" subtitle="Non-overlapping context">
                        <AiModeBadge mode="deterministic" />
                        <p className="text-xs text-muted-foreground">Inspector docks cleanly beside the preview without covering controls.</p>
                      </InspectorPanel>
                    </div>
                  </div>
                </Card>
              </TabsContent>

              {/* D. ATS Results Concept */}
              <TabsContent value="ats" className="pt-4">
                <Card className="p-5 space-y-5">
                  <ResponsiveGrid cols={3}>
                    <ScoreCard kind="job_compatibility" label="Job Compatibility" score={78} meaning="Strong SQL & Excel match; missing SAP BPC." />
                    <ScoreCard kind="ats_readiness" label="ATS Readiness" score={96} meaning="All sections parsed with clean reading order." />
                    <ScoreCard kind="recruiter_quality" label="Recruiter Quality" score={84} meaning="Clear impact metrics on 4 of 5 bullets." />
                  </ResponsiveGrid>
                  <ValidationBanner
                    tone="info"
                    title="Scores do not guarantee interview selection"
                    description="Scores measure structured alignment, parseability, and clarity."
                  />
                </Card>
              </TabsContent>

              {/* E. AI Writing Concept */}
              <TabsContent value="writing" className="pt-4">
                <Card className="p-5 space-y-4 max-w-2xl">
                  <div className="flex items-center justify-between">
                    <div className="font-display text-sm font-semibold">Contextual Bullet Verification</div>
                    <AiModeBadge mode="deterministic" />
                  </div>
                  <div className="rounded-lg border border-border bg-surface-inset p-3 text-xs space-y-1">
                    <div className="text-muted-foreground">Original:</div>
                    <div>{sampleBullet}</div>
                  </div>
                  <div className="rounded-lg border border-success/40 bg-success/5 p-3 text-xs space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Supported by resume evidence
                    </div>
                    <div>Assisted in preparing monthly FP&amp;A variance reports in Microsoft Excel and SQL, reducing close cycle time by 18%.</div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => setWritingAccepted(true)}>Accept</Button>
                    <Button size="sm" variant="outline" onClick={() => setWritingAccepted(false)}>Undo</Button>
                    {writingAccepted && <Badge variant="success">Applied to canonical bullet</Badge>}
                  </div>
                </Card>
              </TabsContent>

              {/* F. Mobile Concept */}
              <TabsContent value="mobile" className="pt-4 flex justify-center">
                <div className="w-[360px] rounded-2xl border border-border bg-background shadow-lg overflow-hidden">
                  <div className="flex items-center justify-between border-b border-border bg-surface px-4 py-3">
                    <span className="font-display text-sm font-bold">ResumeShot Mobile</span>
                    <Button size="sm"><Download className="h-3.5 w-3.5" /> Export</Button>
                  </div>
                  <div className="p-4 min-h-[220px] text-xs">
                    {mobileProtoTab === "edit" && <div className="space-y-2"><Label>Experience Bullet</Label><Textarea rows={3} defaultValue={sampleBullet} /></div>}
                    {mobileProtoTab === "preview" && <div className="resume-document-surface rounded bg-white text-slate-900 p-3 shadow">Aarav Mehta — Preview Sheet</div>}
                    {mobileProtoTab === "assistant" && <AiModeBadge mode="deterministic" />}
                    {mobileProtoTab === "more" && <div className="text-muted-foreground">Templates, Versions, Settings</div>}
                  </div>
                  <div className="grid grid-cols-4 border-t border-border bg-surface text-[11px]">
                    {(["edit", "preview", "assistant", "more"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setMobileProtoTab(t)}
                        className={`py-2.5 capitalize font-medium ${mobileProtoTab === t ? "text-primary bg-surface-selected" : "text-muted-foreground"}`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </TabsContent>
        </Tabs>
      </PageContainer>
    </div>
  );
}
