import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Cpu,
  HardDrive,
  Info,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type AiExecutionBadgeMode =
  | "live_ai"
  | "deterministic"
  | "deterministic_fallback"
  | "research_unavailable";

export function AiModeBadge({
  mode,
  modelName,
}: {
  mode: AiExecutionBadgeMode;
  modelName?: string | null;
}) {
  if (mode === "live_ai") {
    return (
      <Badge variant="success">
        <Sparkles className="h-3 w-3" aria-hidden="true" />
        <span>Live AI{modelName ? ` (${modelName})` : ""}</span>
      </Badge>
    );
  }
  if (mode === "deterministic_fallback") {
    return (
      <Badge variant="warning">
        <Cpu className="h-3 w-3" aria-hidden="true" />
        <span>Deterministic Fallback</span>
      </Badge>
    );
  }
  if (mode === "research_unavailable") {
    return (
      <Badge variant="destructive">
        <WifiOff className="h-3 w-3" aria-hidden="true" />
        <span>Research Unavailable</span>
      </Badge>
    );
  }
  return (
    <Badge variant="secondary">
      <Cpu className="h-3 w-3" aria-hidden="true" />
      <span>Deterministic</span>
    </Badge>
  );
}

export type SaveLocationStatus = "saved_local" | "saved_cloud" | "saving" | "error" | "stale";

export function SaveStatusIndicator({ status }: { status: SaveLocationStatus }) {
  if (status === "saving") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" role="status">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden="true" />
        <span>Saving...</span>
      </span>
    );
  }
  if (status === "saved_cloud") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-success" role="status">
        <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Saved to cloud</span>
      </span>
    );
  }
  if (status === "saved_local") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" role="status">
        <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Saved locally</span>
      </span>
    );
  }
  if (status === "stale") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-warning" role="status">
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Analysis stale</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-destructive" role="status">
      <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Save failed</span>
    </span>
  );
}

export function ValidationBanner({
  tone = "info",
  title,
  description,
  className,
}: {
  tone?: "success" | "warning" | "error" | "info";
  title: string;
  description?: string;
  className?: string;
}) {
  const styles =
    tone === "success"
      ? "border-success/30 bg-success/10 text-foreground"
      : tone === "warning"
      ? "border-warning/30 bg-warning/10 text-foreground"
      : tone === "error"
      ? "border-destructive/30 bg-destructive/10 text-foreground"
      : "border-information/30 bg-information/10 text-foreground";

  const Icon =
    tone === "success"
      ? CheckCircle2
      : tone === "warning"
      ? ShieldAlert
      : tone === "error"
      ? AlertCircle
      : Info;

  const iconColor =
    tone === "success"
      ? "text-success"
      : tone === "warning"
      ? "text-warning"
      : tone === "error"
      ? "text-destructive"
      : "text-information";

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs", styles, className)}
    >
      <Icon className={cn("h-4 w-4 shrink-0 mt-0.5", iconColor)} aria-hidden="true" />
      <div className="space-y-0.5">
        <div className="font-semibold">{title}</div>
        {description && <p className="text-muted-foreground leading-relaxed">{description}</p>}
      </div>
    </div>
  );
}

export function LoadingState({ label = "Loading workspace..." }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 rounded-xl border border-border bg-surface p-8 text-center"
    >
      <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
    </div>
  );
}

export function ErrorState({
  title = "Unable to complete request",
  description,
  onRetry,
}: {
  title?: string;
  description: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center"
    >
      <AlertCircle className="h-6 w-6 text-destructive" aria-hidden="true" />
      <div className="space-y-1">
        <h3 className="font-display text-sm font-semibold text-foreground">{title}</h3>
        <p className="max-w-md text-xs text-muted-foreground">{description}</p>
      </div>
      {onRetry && (
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
          Retry
        </Button>
      )}
    </div>
  );
}
