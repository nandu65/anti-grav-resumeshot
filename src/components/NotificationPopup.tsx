import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Bell, CheckCircle2, Info, X } from "lucide-react";
import type { AppNotification } from "@/hooks/useNotifications";

const VISIBLE_MS = 6000;
// A page that is still loading has no bell yet; a few pages never have one.
const WAIT_FOR_BELL_MS = 5000;

interface Props {
  notification: AppNotification;
  /** Another tab may have shown it while this one was waiting. */
  alreadyShown: () => boolean;
  onShown: () => void;
  onSkip: () => void;
  onLanded: () => void;
  onOpenLink: () => void;
}

// There is a bell for computers and one for phones; only one is visible.
function bellCentre() {
  for (const bell of document.querySelectorAll("[data-notification-bell]")) {
    const r = bell.getBoundingClientRect();
    if (r.width > 0) return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  return null;
}

const screenIsFree = () =>
  document.visibilityState === "visible" &&
  !document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]');

/** Comes out of the bell, stays a few seconds, then flies back into it. */
export function NotificationPopup({ notification: n, alreadyShown, onShown, onSkip, onLanded, onOpenLink }: Props) {
  const card = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);
  const [showing, setShowing] = useState(false);
  const [held, setHeld] = useState(false);
  const callbacks = useRef({ alreadyShown, onShown, onSkip, onLanded });
  callbacks.current = { alreadyShown, onShown, onSkip, onLanded };

  // Wait for open windows, such as the payment thank-you, to be closed.
  useEffect(() => {
    if (showing) return;
    let freeSince = 0;
    const tryShow = () => {
      if (!screenIsFree()) return;
      freeSince ||= Date.now();
      if (!bellCentre() && Date.now() - freeSince < WAIT_FOR_BELL_MS) return;
      if (callbacks.current.alreadyShown()) return callbacks.current.onSkip();
      callbacks.current.onShown();
      setShowing(true);
    };
    const timer = setInterval(tryShow, 300);
    return () => clearInterval(timer);
  }, [showing]);

  const move = useCallback((direction: "out" | "in") => {
    const el = card.current;
    if (!el?.animate) return null;
    const bell = bellCentre();
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const r = el.getBoundingClientRect();
    const rest = { transform: "none", opacity: 1 };
    if (!bell || calm) {
      const gone = { transform: calm ? "none" : "translateY(-24px)", opacity: 0 };
      return el.animate(direction === "out" ? [gone, rest] : [rest, gone], { duration: 250, easing: "ease-out", fill: "both" });
    }
    const x = bell.x - (r.left + r.width / 2), y = bell.y - (r.top + r.height / 2);
    const inBell = { transform: `translate(${x}px, ${y}px) scale(0.05)`, opacity: 0.3 };
    return direction === "out"
      ? el.animate([inBell, { transform: "scale(1.04)", opacity: 1, offset: 0.75 }, rest], { duration: 550, easing: "ease-out", fill: "both" })
      : el.animate(
          [rest, { transform: "translateY(10px) scale(0.96)", opacity: 1, offset: 0.2 }, { transform: `translate(${x * 0.6}px, ${y * 0.45}px) scale(0.45)`, opacity: 1, offset: 0.65 }, inBell],
          { duration: 900, easing: "ease-in-out", fill: "both" },
        );
  }, []);

  useLayoutEffect(() => {
    if (showing) move("out");
  }, [showing, move]);

  const leave = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    const animation = move("in");
    if (!animation) return callbacks.current.onLanded();
    animation.onfinish = () => callbacks.current.onLanded();
  }, [move]);

  useEffect(() => {
    if (!showing || held) return;
    const timer = setTimeout(leave, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [showing, held, leave]);

  if (!showing) return null;

  const Icon = n.severity === "warn" ? AlertTriangle : n.severity === "success" ? CheckCircle2 : Info;
  const tone = n.severity === "warn" ? "text-amber-600 dark:text-amber-400"
    : n.severity === "success" ? "text-emerald-600 dark:text-emerald-400" : "text-primary";

  return (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-[60] flex justify-center px-4">
      <div
        ref={card}
        role="status"
        data-notification-popup
        onPointerEnter={(e) => { if (e.pointerType === "mouse") setHeld(true); }}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
        className="pointer-events-auto w-full max-w-md rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl p-4"
      >
        <div className="flex gap-3">
          <Icon className={`h-6 w-6 shrink-0 ${tone}`} aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <div className="font-semibold">{n.title}</div>
            <p className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap">{n.body}</p>
          </div>
          <button type="button" onClick={leave} aria-label="Close and keep in notifications" className="self-start rounded p-1 text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 pt-3 border-t border-border flex items-center justify-between gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <Bell className="h-3.5 w-3.5" aria-hidden="true" /> Saved in your notifications
          </span>
          {n.cta_url && (
            <Link to={n.cta_url} onClick={() => { onOpenLink(); leave(); }} className="font-medium text-primary hover:underline">
              {n.cta_label || "Open"} →
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
