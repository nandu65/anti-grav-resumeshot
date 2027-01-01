import { useState } from "react";
import { Laptop } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

const KEY = "rs-phone-tip-seen";
const shouldShow = () => {
  try {
    return window.innerWidth < 768 && !localStorage.getItem(KEY);
  } catch {
    return false;
  }
};

/** A friendly note the first time someone opens the builder on a phone. Everything still works there. */
export function PhoneTip({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(shouldShow);
  const close = () => {
    setOpen(false);
    try {
      localStorage.setItem(KEY, "true");
    } catch {
      /* private browsing: the note simply shows again next time */
    }
  };
  return (
    <Sheet open={open} onOpenChange={(next) => !next && close()}>
      <SheetContent side="bottom" className="rounded-t-2xl px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-7">
        <span className="mb-4 grid h-12 w-12 place-items-center rounded-xl bg-mark text-mark-foreground"><Laptop className="h-6 w-6" aria-hidden="true" /></span>
        <SheetTitle className="font-display text-2xl font-bold">You can do it all right here</SheetTitle>
        <SheetDescription className="mt-2 text-base leading-relaxed text-muted-foreground">
          Write, design and download, all from your phone. For a better experience, open resumeshot.in on a laptop or desktop when you can.
          {signedIn ? " Your resume will be waiting there." : ""}
        </SheetDescription>
        <Button className="mt-5 h-12 w-full text-base" onClick={close}>Continue on my phone</Button>
      </SheetContent>
    </Sheet>
  );
}
