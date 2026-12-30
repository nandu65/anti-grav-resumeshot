import { useLayoutEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { ArrowUp, Plus, Trash2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { tidyBullet } from "@/lib/tidyText";

interface BulletLinesProps {
  label: string;
  bullets: string[];
  onChange: (bullets: string[]) => void;
  placeholder?: string;
  spellCheck?: boolean;
  /** Opens the AI writer for one line. */
  onImprove?: (index: number, text: string) => void;
  testId?: string;
}

const letters = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Edits resume lines one by one, offering a tidier wording under a line when there is one. */
export function BulletLines({ label, bullets, onChange, placeholder, spellCheck, onImprove, testId }: BulletLinesProps) {
  const root = useRef<HTMLDivElement>(null);
  const focusNext = useRef<number | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [kept, setKept] = useState<string[]>([]);
  const lines = bullets.length ? bullets : [""];

  useLayoutEffect(() => {
    const boxes = root.current?.querySelectorAll("textarea") ?? [];
    boxes.forEach((box) => {
      box.style.height = "auto";
      if (box.scrollHeight) box.style.height = `${box.scrollHeight + 2}px`;
    });
    if (focusNext.current !== null) {
      boxes[focusNext.current]?.focus();
      focusNext.current = null;
    }
  });

  const replace = (index: number, ...next: string[]) => onChange([...lines.slice(0, index), ...next, ...lines.slice(index + 1)]);

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>, i: number) => {
    const { selectionStart, selectionEnd, value } = e.currentTarget;
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      focusNext.current = i + 1;
      replace(i, value.slice(0, selectionStart).trimEnd(), value.slice(selectionEnd).trimStart());
    } else if (e.key === "Backspace" && !value && lines.length > 1) {
      e.preventDefault();
      focusNext.current = Math.max(0, i - 1);
      replace(i);
    }
  };

  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>, i: number) => {
    const pasted = e.clipboardData.getData("text").split(/\r?\n/).map((l) => l.replace(/^\s*[â€¢â—â–ª*â€“-]\s+/, "").trim()).filter(Boolean);
    if (pasted.length < 2) return;
    e.preventDefault();
    const { selectionStart, selectionEnd, value } = e.currentTarget;
    focusNext.current = i + pasted.length - 1;
    pasted[0] = value.slice(0, selectionStart) + pasted[0];
    pasted[pasted.length - 1] += value.slice(selectionEnd);
    replace(i, ...pasted);
  };

  return (
    <div ref={root} data-testid={testId}>
      <div className="mb-2 text-sm font-medium">What you did</div>
      <div className="space-y-2">
        {lines.map((line, i) => {
          const tidy = active === i || line.trim().split(/\s+/).length < 4 ? "" : tidyBullet(line);
          const suggest = tidy && letters(tidy) !== letters(line) && !kept.includes(line);
          return (
            <div key={i} className="group/line">
              <div className="flex items-start gap-1">
                <textarea
                  aria-label={`${label}, line ${i + 1}`}
                  rows={1}
                  value={line}
                  spellCheck={spellCheck}
                  placeholder={i === 0 ? placeholder : "Another thing you did"}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive((a) => (a === i ? null : a))}
                  onChange={(e) => replace(i, e.target.value.replace(/\r?\n/g, " "))}
                  onKeyDown={(e) => onKeyDown(e, i)}
                  onPaste={(e) => onPaste(e, i)}
                  className="min-h-11 flex-1 resize-none overflow-hidden rounded-[8px] border border-input bg-card px-3.5 py-2.5 text-[15px] leading-normal placeholder:text-muted-foreground focus:border-leaf focus:outline-none focus:ring-1 focus:ring-leaf"
                />
                <div className="flex shrink-0 flex-col">
                  {i > 0 && (
                    <button type="button" aria-label={`Move line ${i + 1} up`} title="Move up" onClick={() => onChange(lines.map((l, j) => (j === i - 1 ? lines[i] : j === i ? lines[i - 1] : l)))} className="flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-surface-hover hover:text-foreground"><ArrowUp className="h-4 w-4" /></button>
                  )}
                  {(line || lines.length > 1) && (
                    <button type="button" aria-label={`Delete line ${i + 1}`} title="Delete" onClick={() => replace(i)} className="flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
                  )}
                </div>
              </div>
              {suggest && (
                <div className="mr-8 mt-1.5 rounded-[8px] bg-mark-soft p-3.5">
                  <div className="text-sm font-semibold">Clearer, same facts</div>
                  <p className="mt-0.5 text-[15px] leading-normal">{tidy}</p>
                  <div className="mt-2.5 flex gap-2">
                    <Button type="button" size="sm" onClick={() => replace(i, tidy)}>Use this</Button>
                    <Button type="button" size="sm" variant="outline" className="bg-card" onClick={() => setKept((k) => [...k, line])}>Keep mine</Button>
                  </div>
                </div>
              )}
              {onImprove && line.trim() && (
                <button type="button" onClick={() => onImprove(i, line)} className="mt-0.5 flex min-h-8 items-center gap-1.5 text-sm font-medium text-leaf hover:underline">
                  <Wand2 className="h-3.5 w-3.5" aria-hidden="true" /> Improve with AI
                </button>
              )}
            </div>
          );
        })}
      </div>
      <button type="button" onClick={() => { focusNext.current = lines.length; onChange([...lines, ""]); }} className="mt-1 flex min-h-10 items-center gap-1.5 font-semibold text-leaf hover:underline">
        <Plus className="h-4 w-4" aria-hidden="true" /> Add a line
      </button>
    </div>
  );
}
