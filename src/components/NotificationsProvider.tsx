import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { NotificationsContext, type AppNotification } from "@/hooks/useNotifications";
import { NotificationPopup } from "@/components/NotificationPopup";

const COLUMNS = "id,type,title,body,severity,cta_label,cta_url,read_at,created_at";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// When the last popup was shown, so other tabs and later visits don't repeat it.
const shownKey = (userId: string) => `rs-notification-shown-${userId}`;
function lastShown(userId: string) {
  try { return Number(localStorage.getItem(shownKey(userId))) || 0; } catch { return 0; }
}
function saveShown(userId: string, at: number) {
  try { localStorage.setItem(shownKey(userId), String(Math.max(at, lastShown(userId)))); } catch { /* storage blocked */ }
}

/** One source of notifications for every bell, and the popup that flies into it. */
export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [items, setItems] = useState<AppNotification[]>([]);
  const [queue, setQueue] = useState<AppNotification[]>([]);
  const [landed, setLanded] = useState(0);
  const known = useRef<Set<string> | null>(null);
  const lastArrival = useRef(0);

  const add = useCallback((rows: AppNotification[]) => {
    if (!userId || !rows.length) return;
    const first = known.current === null;
    const seen = (known.current ??= new Set());
    const fresh = rows.filter((n) => !seen.has(n.id));
    fresh.forEach((n) => seen.add(n.id));
    setItems((prev) => {
      const merged = new Map([...prev, ...rows].map((n) => [n.id, n]));
      return [...merged.values()].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 100);
    });

    const since = lastShown(userId) || Date.now() - WEEK_MS;
    let popups = fresh.filter((n) => !n.read_at && Date.parse(n.created_at) > since);
    // On arrival, only the latest payment news from while the user was away.
    if (first) popups = popups.filter((n) => n.type.startsWith("billing_")).slice(0, 1);
    else if (fresh.length) lastArrival.current = Date.now();
    if (popups.length) setQueue((q) => [...q, ...popups.slice(0, 3).reverse()]);
  }, [userId]);

  const refresh = useCallback(async () => {
    if (!userId) return false;
    const { data } = await supabase
      .from("user_notifications")
      .select(COLUMNS)
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (data) {
      add(data as AppNotification[]);
      known.current ??= new Set();
    }
    return Date.now() - lastArrival.current < 10_000;
  }, [userId, add]);

  useEffect(() => {
    known.current = null;
    setItems([]);
    setQueue([]);
    if (!userId) return;
    refresh();
    const channel = supabase
      .channel(`user-notifications-${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "user_notifications", filter: `user_id=eq.${userId}` },
        // Before the first load has finished, that load brings this one too.
        (payload) => { if (known.current) add([payload.new as AppNotification]); },
      )
      .subscribe();
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      supabase.removeChannel(channel);
    };
  }, [userId, refresh, add]);

  const recordCheckout = useCallback(async (item: "resume" | "pack" | "max_pack" | "pro" | "max" | "offer", outcome: "failed" | "closed") => {
    const { data, error } = await supabase.rpc("record_checkout_outcome", { _item: item, _outcome: outcome });
    if (error || !data) return false;
    add([data as unknown as AppNotification]);
    return true;
  }, [add]);

  const setRead = useCallback(async (ids: string[]) => {
    if (!ids.length) return;
    const now = new Date().toISOString();
    setItems((prev) => prev.map((i) => (ids.includes(i.id) ? { ...i, read_at: i.read_at ?? now } : i)));
    await supabase.from("user_notifications").update({ read_at: now }).in("id", ids);
  }, []);

  const value = useMemo(() => {
    const onTheWay = new Set(queue.map((n) => n.id));
    const unreadIds = items.filter((i) => !i.read_at).map((i) => i.id);
    return {
      items,
      unread: unreadIds.filter((id) => !onTheWay.has(id)).length,
      landed,
      refresh,
      recordCheckout,
      markRead: (id: string) => setRead([id]),
      markAllRead: () => setRead(unreadIds),
    };
  }, [items, queue, landed, refresh, recordCheckout, setRead]);

  const current = queue[0];
  const next = () => setQueue((q) => q.slice(1));

  return (
    <NotificationsContext.Provider value={value}>
      {children}
      {current && userId && (
        <NotificationPopup
          key={current.id}
          notification={current}
          alreadyShown={() => Date.parse(current.created_at) <= lastShown(userId)}
          onShown={() => saveShown(userId, Date.parse(current.created_at))}
          onSkip={next}
          onLanded={() => { next(); setLanded((n) => n + 1); }}
          onOpenLink={() => setRead([current.id])}
        />
      )}
    </NotificationsContext.Provider>
  );
}
