import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useNotifications } from "@/hooks/useNotifications";
import { Bell, CheckCheck, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function timeAgo(iso: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 0) return "just now";
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export function NotificationBell() {
  const { user } = useAuth();
  const { items: all, unread, landed, refresh, markRead, markAllRead } = useNotifications();
  const items = all.slice(0, 20);
  const icon = useRef<SVGSVGElement>(null);

  // Ring when a notification lands in the bell.
  useEffect(() => {
    if (!landed || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    icon.current?.animate?.(
      [0, -22, 18, -14, 10, -5, 0].map((deg) => ({ transform: `rotate(${deg}deg) scale(${deg ? 1.25 : 1})` })),
      { duration: 800, easing: "ease-in-out" },
    );
  }, [landed]);

  if (!user) return null;

  return (
    <DropdownMenu onOpenChange={(o) => o && refresh()}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" data-notification-bell className="relative px-2" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
          <Bell ref={icon} className="h-4 w-4 origin-top" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[1.05rem] h-[1.05rem] px-1 rounded-full bg-destructive text-destructive-foreground text-[0.6rem] font-bold flex items-center justify-center">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(20rem,calc(100vw-1.5rem))] p-0">
        <div className="flex items-center justify-between px-3 py-2 border-b">
          <span className="text-sm font-semibold">Notifications</span>
          {unread > 0 && (
            <button onClick={markAllRead} className="text-xs text-primary hover:underline inline-flex items-center gap-1">
              <CheckCheck className="h-3 w-3" /> Mark all read
            </button>
          )}
        </div>
        <div className="max-h-[22rem] overflow-y-auto">
          {items.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-muted-foreground">You're all caught up.</div>
          ) : (
            items.map((n) => {
              if (!n) return null;
              const Icon = n.severity === "warn" ? AlertTriangle : n.severity === "success" ? CheckCircle2 : Info;
              const tone =
                n.severity === "warn" ? "text-amber-600 dark:text-amber-400"
                : n.severity === "success" ? "text-emerald-600 dark:text-emerald-400"
                : "text-primary";
              return (
                <div
                  key={n.id}
                  onClick={() => markRead(n.id)}
                  className={`px-3 py-2.5 border-b last:border-b-0 cursor-default ${n.read_at ? "" : "bg-primary/5"}`}
                >
                  <div className="flex gap-2">
                    <Icon className={`h-4 w-4 mt-0.5 flex-shrink-0 ${tone}`} />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold">{n.title}</div>
                      <p className="text-[0.7rem] text-muted-foreground mt-0.5 whitespace-pre-wrap">{n.body}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[0.65rem] text-muted-foreground">{timeAgo(n.created_at)}</span>
                        {n.cta_url && (
                          <Link to={n.cta_url} className="text-[0.65rem] font-medium text-primary hover:underline">
                            {n.cta_label || "Open"} →
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
        <Link to="/notifications" className="block px-3 py-2 border-t text-center text-xs font-medium text-primary hover:underline">
          View all
        </Link>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
