import { Link, useLocation } from "react-router-dom";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { WORKSPACE_NAV_GROUPS, type NavGroupConfig } from "./NavigationConfig";
import { cn } from "@/lib/utils";

export function WorkspaceSidebarNav({
  compact = false,
  groups = WORKSPACE_NAV_GROUPS,
  onNavigate,
}: {
  compact?: boolean;
  groups?: NavGroupConfig[];
  onNavigate?: () => void;
}) {
  const location = useLocation();

  return (
    <nav aria-label="Workspace navigation" className="space-y-4">
      {groups.map((group) => (
        <div key={group.id} className="space-y-1">
          {!compact && (
            <div className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {group.label}
            </div>
          )}
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <li key={item.id}>
                  <Link
                    to={item.to}
                    onClick={onNavigate}
                    title={compact ? item.label : undefined}
                    aria-label={item.label}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      compact && "justify-center px-2",
                      active
                        ? "bg-surface-selected text-accent-foreground"
                        : "text-muted-foreground hover:bg-surface-hover hover:text-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {!compact && <span className="truncate">{item.label}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function MobileWorkspaceNavDrawer() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" aria-label="Open workspace navigation">
          <Menu className="h-4 w-4" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 bg-surface border-border">
        <SheetHeader>
          <SheetTitle className="font-display text-base">ResumeShot Workspace</SheetTitle>
        </SheetHeader>
        <div className="mt-4">
          <WorkspaceSidebarNav />
        </div>
      </SheetContent>
    </Sheet>
  );
}
