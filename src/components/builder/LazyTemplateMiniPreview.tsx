import { useEffect, useRef, useState } from "react";
import { TemplateMiniPreview, type TemplateId } from "@/lib/resumeTemplates";
import { ensureResumeFontLoaded } from "@/lib/fonts";

/**
 * Renders a lightweight placeholder until the template card nears the viewport
 * (or is in the initial visible batch), avoiding mounting all 35 full DOM
 * resume previews simultaneously on initial builder load. The page is scaled to
 * fill the card's width; `scale` is only the size before the card is measured.
 */
export function LazyTemplateMiniPreview({
  template,
  scale = 0.19,
  className = "",
  eager = false,
  fontFamily,
}: {
  template: TemplateId;
  scale?: number;
  className?: string;
  eager?: boolean;
  fontFamily?: string;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(eager);
  const [fitted, setFitted] = useState<number | null>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => { if (el.clientWidth > 0) setFitted(el.clientWidth / 794); };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (visible) {
      if (fontFamily) ensureResumeFontLoaded(fontFamily);
      return;
    }
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "220px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible, fontFamily]);

  return (
    <div ref={hostRef} className="w-full h-full flex items-start justify-center">
      {visible ? (
        <TemplateMiniPreview template={template} scale={fitted ?? scale} className={className} />
      ) : (
        <div
          aria-hidden="true"
          className="w-full h-full rounded-lg bg-surface-inset border border-border/60 p-3 flex flex-col gap-2"
        >
          <div className="h-3 w-2/3 rounded bg-muted" />
          <div className="h-2 w-1/2 rounded bg-muted/70" />
          <div className="mt-2 h-1.5 w-full rounded bg-muted/50" />
          <div className="h-1.5 w-5/6 rounded bg-muted/50" />
          <div className="h-1.5 w-4/6 rounded bg-muted/50" />
        </div>
      )}
    </div>
  );
}
