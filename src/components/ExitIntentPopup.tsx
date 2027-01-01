import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const STORAGE_KEY = "exit_intent_shown_v1";

export function ExitIntentPopup() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const armed = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (localStorage.getItem(STORAGE_KEY)) return;
    // Arm after 5s to avoid instant triggers
    const t = setTimeout(() => { armed.current = true; }, 5000);

    const onMouseLeave = (e: MouseEvent) => {
      if (!armed.current) return;
      if (e.clientY <= 0 && !open) {
        setOpen(true);
        localStorage.setItem(STORAGE_KEY, "1");
        document.removeEventListener("mouseleave", onMouseLeave);
      }
    };
    document.addEventListener("mouseleave", onMouseLeave);
    return () => {
      clearTimeout(t);
      document.removeEventListener("mouseleave", onMouseLeave);
    };
  }, [open]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      toast.error("Please enter a valid email");
      return;
    }
    setLoading(true);
    const { error } = await supabase.from("leads").insert({ email: trimmed, source: "exit_intent", granted: false });
    setLoading(false);
    if (error && !String(error.message).toLowerCase().includes("duplicate")) {
      toast.error(error.message);
      return;
    }
    toast.success("Saved. Sign up with this email to get your extra resume check.");
    setOpen(false);
    // Redirect to auth so they convert
    setTimeout(() => { window.location.href = `/auth?email=${encodeURIComponent(trimmed)}`; }, 400);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-2xl">Take a free resume check with you</DialogTitle>
          <DialogDescription className="text-base">
            Sign up with this email and you get <span className="bg-mark px-1 font-semibold text-mark-foreground">1 extra resume check</span>, free.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <Input
            type="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoFocus
          />
          <Button type="submit" disabled={loading} className="w-full bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-glow">
            {loading ? "Saving" : "Get my free resume check"}
          </Button>
          <button type="button" onClick={() => setOpen(false)} className="mx-auto block min-h-10 text-sm text-muted-foreground hover:text-foreground">
            No thanks
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
