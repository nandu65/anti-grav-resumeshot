import { useEffect, useState } from "react";
import { Download, FileEdit, FileText, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PopoverContent } from "@/components/ui/popover";
import { useAuth } from "@/hooks/useAuth";
import { askForResume, freeResumes, useFreeResumeLimit, type ResumeAccess } from "@/lib/resumeAccess";

export type DownloadChoice = "pdf" | "print" | "docx" | "txt" | "md";

interface Props {
  name: string;
  /** Paper size and number of pages. */
  paper: string;
  busy: boolean;
  onPick: (choice: DownloadChoice) => void;
}

/** What the person has left, said before they pick a file type. */
function useNote(name: string) {
  const { user } = useAuth();
  const limit = useFreeResumeLimit();
  const [access, setAccess] = useState<ResumeAccess | null>(null);
  const userId = user?.id;

  useEffect(() => {
    if (!userId || !name.trim()) { setAccess(null); return; }
    let current = true;
    askForResume(name, "pdf", false).then((a) => { if (current) setAccess(a); }).catch(() => {});
    return () => { current = false; };
  }, [userId, name]);

  if (!userId) return { note: limit > 0 ? `${freeResumes(limit)} when you sign in` : "", paidTypes: true, word: false };
  if (!access) return { note: "", paidTypes: false, word: true };
  const word = access.word === true;
  const total = access.free_limit ?? limit;
  switch (access.source) {
    case "plan": return { note: access.new_name ? `${access.names_left} of ${access.names_limit} names left this month` : "Included in your plan", paidTypes: false, word };
    case "pass": return { note: "You've paid for this resume", paidTypes: false, word };
    case "new_pass": return { note: "You have a paid resume to use", paidTypes: false, word };
    case "again": return { note: "Free to download again today", paidTypes: true, word };
    case "free": return { note: `${access.free_left} of ${freeResumes(total)} left`, paidTypes: true, word };
    default: return { note: access.reason === "limit" || access.reason === "names" ? "₹49 for this resume, paid once" : "", paidTypes: true, word };
  }
}

/** Mounted only while the menu is open, so the numbers are always fresh. */
function MenuItems({ name, paper, busy, onPick }: Props) {
  const { note, paidTypes, word } = useNote(name);
  const items: { choice: DownloadChoice; label: string; hint?: string; Icon: typeof Download; tag?: string }[] = [
    { choice: "pdf", label: "PDF", hint: "Looks the same as on screen", Icon: Download },
    { choice: "print", label: "Print", Icon: Printer },
    { choice: "docx", label: "Word (.docx)", Icon: FileEdit, tag: word ? undefined : "With Max" },
    { choice: "txt", label: "Plain text (.txt)", Icon: FileText, tag: paidTypes ? "Paid" : undefined },
    { choice: "md", label: "Markdown (.md)", Icon: FileText, tag: paidTypes ? "Paid" : undefined },
  ];

  return (
    <>
      {note && <p role="status" className="mx-1 mb-1.5 rounded-md bg-mark px-2.5 py-2 text-sm font-semibold text-mark-foreground">{note}</p>}
      {items.map(({ choice, label, hint, Icon, tag }) => (
        <Button
          key={choice}
          variant="ghost"
          className={`h-11 w-full justify-start gap-2.5 text-sm text-foreground hover:bg-surface-hover hover:text-foreground ${choice === "pdf" ? "font-semibold" : ""}`}
          onClick={() => onPick(choice)}
          disabled={busy || !name.trim()}
        >
          <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="flex flex-col items-start text-left leading-tight">
            <span>{label}</span>
            {hint && <span className="text-xs font-normal text-muted-foreground">{hint}</span>}
          </span>
          {tag && <span className="ml-auto text-xs font-normal text-muted-foreground">{tag}</span>}
        </Button>
      ))}
      <div className="mt-1.5 border-t border-border px-2 pt-1.5 text-xs text-muted-foreground">
        {name.trim() ? paper : "Add your name to download"}
      </div>
    </>
  );
}

export function DownloadMenu(props: Props) {
  return (
    <PopoverContent className="w-64 border-border bg-surface p-2 text-foreground" align="end">
      <MenuItems {...props} />
    </PopoverContent>
  );
}
