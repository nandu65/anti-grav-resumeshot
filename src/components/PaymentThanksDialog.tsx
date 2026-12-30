import { Loader2, PartyPopper, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const CONFETTI_COLORS = ["#34d399", "#fbbf24", "#60a5fa", "#f472b6", "#a78bfa"];
const PLAN_DETAILS = { basic: { name: "Basic", scans: 10 }, pro: { name: "Pro", scans: 50 } } as const;

interface Props {
  /** The plan just paid for, or null when closed. */
  tier: "basic" | "pro" | null;
  /** waiting: paid, plan not switched on yet. delayed: taking longer than usual. */
  status: "waiting" | "active" | "delayed";
  onClose: () => void;
  onStart: () => void;
}

export function PaymentThanksDialog({ tier, status, onClose, onStart }: Props) {
  if (!tier) return null;
  const plan = PLAN_DETAILS[tier];

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md overflow-hidden text-center">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden">
          {Array.from({ length: 36 }, (_, i) => (
            <span
              key={i}
              className="confetti-piece"
              style={{
                left: `${(i * 37) % 100}%`,
                backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                animationDelay: `${(i % 9) * 0.12}s`,
                animationDuration: `${2.2 + (i % 5) * 0.3}s`,
              }}
            />
          ))}
        </div>

        <DialogHeader className="items-center sm:text-center">
          <div className="h-16 w-16 rounded-2xl bg-primary/15 text-primary flex items-center justify-center mb-2">
            <PartyPopper className="h-8 w-8" />
          </div>
          <DialogTitle className="font-display text-2xl">Thanks for your payment! 🎉</DialogTitle>
          <DialogDescription className="text-base">Enjoy ResumeShot {plan.name} now.</DialogDescription>
        </DialogHeader>

        <div role="status" className="rounded-xl border border-border bg-muted/50 p-4 text-sm">
          {status === "active" && (
            <span className="font-semibold">Your {plan.name} plan is on, with {plan.scans} scans a month.</span>
          )}
          {status === "waiting" && (
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Switching on your {plan.name} plan…
            </span>
          )}
          {status === "delayed" && (
            <span>Your payment went through, but your plan is taking longer than usual to switch on. Please don't pay again. Check back in a few minutes.</span>
          )}
        </div>

        <Button onClick={onStart} className="w-full h-11 font-semibold">
          <Sparkles className="h-4 w-4 mr-2" /> Start tailoring my resume
        </Button>
      </DialogContent>
    </Dialog>
  );
}
