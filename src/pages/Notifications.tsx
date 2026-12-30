import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useNotifications } from "@/hooks/useNotifications";
import { Navbar } from "@/components/Navbar";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CheckCheck, CheckCircle2, Info, Loader2 } from "lucide-react";

export default function Notifications() {
  const { items, unread, refresh, markRead, markAllRead } = useNotifications();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto max-w-3xl px-4 py-8">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h1 className="font-display text-[clamp(1.8rem,3.4vw,2.5rem)] font-bold leading-tight">Notifications</h1>
            <p className="text-sm text-muted-foreground">
              {unread > 0 ? `${unread} unread message${unread > 1 ? "s" : ""}` : "You're all caught up."}
            </p>
          </div>
          {unread > 0 && (
            <Button variant="outline" size="sm" onClick={markAllRead}>
              <CheckCheck className="h-4 w-4 mr-2" /> Mark all read
            </Button>
          )}
        </div>

        {loading && items.length === 0 ? (
          <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
        ) : items.length === 0 ? (
          <Card><CardContent className="py-14 text-center text-sm text-muted-foreground">No notifications yet.</CardContent></Card>
        ) : (
          <div className="space-y-3">
            {items.map((n) => {
              if (!n) return null;
              const Icon = n.severity === "warn" ? AlertTriangle : n.severity === "success" ? CheckCircle2 : Info;
              const tone = n.severity === "warn" ? "text-warning"
                : n.severity === "success" ? "text-primary" : "text-primary";
              return (
                <Card key={n.id} className={n.read_at ? "" : "border-primary/40 bg-primary/5"}>
                  <CardContent className="p-4 flex gap-3">
                    <Icon className={`h-5 w-5 mt-0.5 flex-shrink-0 ${tone}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-sm font-semibold">{n.title}</h2>
                        {!n.read_at && <Badge className="text-[0.6rem]">New</Badge>}
                      </div>
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap mt-1">{n.body}</p>
                      <div className="flex items-center gap-3 mt-2">
                        <span className="text-xs text-muted-foreground">{new Date(n.created_at).toLocaleString()}</span>
                        {n.cta_url && (
                          <Link to={n.cta_url} className="text-xs font-medium text-primary hover:underline">
                            {n.cta_label || "Open"} →
                          </Link>
                        )}
                        {!n.read_at && (
                          <button onClick={() => markRead(n.id)} className="text-xs text-muted-foreground hover:underline">
                            Mark as read
                          </button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
