import { useEffect, useRef } from "react";
import { Logo } from "@/components/Logo";

/** A short first-visit screen while the builder's templates load. */
export function BuilderIntroLoader({ onDone }: { onDone: () => void }) {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const timer = window.setTimeout(() => doneRef.current(), 700);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div role="status" className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-background">
      <Logo />
      <p className="text-muted-foreground">Preparing your builder</p>
    </div>
  );
}
