import * as React from "react";
import { cn } from "@/lib/utils";

export function PageContainer({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8", className)}>
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  breadcrumb,
  className,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  breadcrumb?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="space-y-1 min-w-0">
        {breadcrumb && <div className="text-xs text-muted-foreground">{breadcrumb}</div>}
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {title}
        </h1>
        {description && <p className="text-sm text-muted-foreground max-w-2xl">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </header>
  );
}

export function SectionHeader({
  title,
  description,
  actions,
  className,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between", className)}>
      <div className="space-y-0.5">
        <h2 className="font-display text-base font-semibold tracking-tight text-foreground sm:text-lg">
          {title}
        </h2>
        {description && <p className="text-xs text-muted-foreground sm:text-sm">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function WorkspaceLayout({
  sidebar,
  children,
  inspector,
  className,
}: {
  sidebar?: React.ReactNode;
  children: React.ReactNode;
  inspector?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-h-screen flex-col bg-background text-foreground lg:flex-row", className)}>
      {sidebar && (
        <aside className="w-full border-b border-border bg-surface lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
          {sidebar}
        </aside>
      )}
      <main className="min-w-0 flex-1">{children}</main>
      {inspector && (
        <aside className="w-full border-t border-border bg-surface lg:w-80 lg:shrink-0 lg:border-l lg:border-t-0">
          {inspector}
        </aside>
      )}
    </div>
  );
}

export function SidebarLayout({
  header,
  children,
  footer,
  className,
}: {
  header?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex h-full flex-col justify-between p-3 gap-4", className)}>
      <div className="space-y-4">
        {header}
        {children}
      </div>
      {footer && <div className="border-t border-border pt-3">{footer}</div>}
    </div>
  );
}

export function ContentSection({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <section className={cn("space-y-4 py-4", className)}>{children}</section>;
}

export function ResponsiveGrid({
  children,
  cols = 3,
  className,
}: {
  children: React.ReactNode;
  cols?: 2 | 3 | 4;
  className?: string;
}) {
  const colClass =
    cols === 2
      ? "grid-cols-1 md:grid-cols-2"
      : cols === 4
      ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
      : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3";
  return <div className={cn("grid gap-4", colClass, className)}>{children}</div>;
}

export function Toolbar({
  left,
  right,
  className,
}: {
  left?: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role="toolbar"
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-1.5">{left}</div>
      <div className="flex flex-wrap items-center gap-1.5">{right}</div>
    </div>
  );
}

export function InspectorPanel({
  title,
  subtitle,
  actions,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex h-full flex-col bg-surface", className)}>
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="min-w-0">
          <h3 className="font-display text-sm font-semibold text-foreground truncate">{title}</h3>
          {subtitle && <p className="text-xs text-muted-foreground truncate">{subtitle}</p>}
        </div>
        {actions}
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-4">{children}</div>
    </div>
  );
}

export function EmptyStateLayout({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-border-strong bg-surface-inset/50 px-6 py-10 text-center",
        className,
      )}
    >
      {icon && (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground">
          {icon}
        </div>
      )}
      <h3 className="font-display text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
