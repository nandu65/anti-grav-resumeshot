import { useState } from "react";
import { Textarea, type TextareaProps } from "@/components/ui/textarea";

type Props = Omit<TextareaProps, "value" | "onChange"> & {
  value: string;
  onText: (text: string) => void;
};

/**
 * A textarea whose text is parsed into a list on every change. While it has focus it shows
 * exactly what was typed, so commas, spaces and new lines are not tidied away mid-word.
 */
export function DraftTextarea({ value, onText, onFocus, onBlur, ...props }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Textarea
      {...props}
      value={draft ?? value}
      onFocus={(e) => { setDraft(value); onFocus?.(e); }}
      onChange={(e) => { setDraft(e.target.value); onText(e.target.value); }}
      onBlur={(e) => { setDraft(null); onBlur?.(e); }}
    />
  );
}
