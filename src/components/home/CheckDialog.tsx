import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TryNow } from "@/components/TryNow";

/** The free check, without an account. Opens from every "Check my resume" button on the home page. */
export function CheckDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-2xl overflow-y-auto border-white/15 bg-forest text-white">
        <DialogHeader>
          <DialogTitle className="pr-8 text-left text-2xl">Check your resume against a job</DialogTitle>
          <DialogDescription className="text-left text-base text-white/80">Add your resume and paste the job. We show your score and what's missing.</DialogDescription>
        </DialogHeader>
        <TryNow />
      </DialogContent>
    </Dialog>
  );
}
