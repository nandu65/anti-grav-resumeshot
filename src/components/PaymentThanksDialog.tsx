import { Loader2, PartyPopper, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const CONFETTI_COLORS = ["#34d399", "#fbbf24", "#60a5fa", "#f472b6", "#a78bfa"];
const DETAILS = {
  pro: { enjoy: "Enjoy ResumeShot Pro now.", ready: "Your Pro plan is on, with 50 resume checks a month.", start: "Start tailoring my resume" },
  pack: { enjoy: "There is no autopay. You're all set.", ready: "You have Pro for 3 months, with 50 resume checks a month.", start: "Start tailoring my resume" },
  max: { enjoy: "Enjoy ResumeShot Max now.", ready: "Your Max plan is on, with Word files and 100 resume checks a month.", start: "Start tailoring my resume" },
  max_pack: { enjoy: "There is no autopay. You're all set.", ready: "You have Max for 3 months, with Word files and 100 resume checks a month.", start: "Start tailoring my resume" },
  resume: { enjoy: "There is no autopay. You're all set.", ready: "One more resume is ready to download, and 3 resume checks are added.", start: "Open the builder" },
} as const;

interface Props {
  /** What was just paid for, or null when closed. */
  item: keyof typeof DETAILS | null;
  /** waiting: paid, not switched on yet. delayed: taking longer than usual. */
  status: "waiting" | "active" | "delayed";
  onClose: () => void;
  onStart: () => void;
}

export function PaymentThanksDialog({ item, status, onClose, onStart }: Props) {
  if (!item) return null;
  const details = DETAILS[item];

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
          <div className="h-16 w-16 rounded-xl bg-primary/15 text-primary flex items-center justify-center mb-2">
            <PartyPopper className="h-8 w-8" />
          </div>
          <DialogTitle className="font-display text-2xl">Thanks for your payment! 🎉</DialogTitle>
          <DialogDescription className="text-base">{details.enjoy}</DialogDescription>
        </DialogHeader>

        <div role="status" className="rounded-xl border border-border bg-muted/50 p-4 text-sm">
          {status === "active" && (
            <span className="font-semibold">{details.ready}</span>
          )}
          {status === "waiting" && (
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Switching it on…
            </span>
          )}
          {status === "delayed" && (
            <span>Your payment went through, but it is taking longer than usual to switch on. Please don't pay again. Check back in a few minutes.</span>
          )}
        </div>

        <Button onClick={onStart} className="w-full h-11 font-semibold">
          <Sparkles className="h-4 w-4 mr-2" /> {details.start}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
