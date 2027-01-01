import { useState } from "react";
import { Check, Copy, Mail } from "lucide-react";

export const SUPPORT_EMAIL = "support@resumeshot.in";
const SUBJECT = "Question about ResumeShot";

/** Opens a new message to support: the phone's mail app (Gmail on most phones), or Gmail in a new tab on a laptop. */
export function supportLink() {
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    return { href: `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(SUBJECT)}` };
  }
  return {
    href: `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(SUPPORT_EMAIL)}&su=${encodeURIComponent(SUBJECT)}`,
    target: "_blank",
    rel: "noopener noreferrer",
  };
}

/** The address inside a sentence. */
export function SupportEmail() {
  return <a className="text-primary underline" {...supportLink()}>{SUPPORT_EMAIL}</a>;
}

/** The "Ask a query" pill, with a copy button for people who don't use Gmail. */
export function AskQuery({ className = "" }: { className?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* the address is on the page to copy by hand */
    }
  };
  return (
    <div className={className}>
      <p className="font-semibold">Didn't find your answer?</p>
      <p className="mt-1 text-muted-foreground">Write to us. We reply within 2 business days.</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a {...supportLink()} className="inline-flex min-h-12 items-center gap-2.5 rounded-full bg-mark px-5 font-semibold text-mark-foreground transition-opacity hover:opacity-90">
          <Mail className="h-5 w-5 shrink-0" aria-hidden="true" />Ask a query
        </a>
        <button type="button" onClick={copy} aria-label={`Copy ${SUPPORT_EMAIL}`} className="inline-flex min-h-12 items-center gap-2 rounded-full px-3 text-muted-foreground transition-colors hover:text-foreground">
          <span aria-live="polite">{copied ? "Copied" : SUPPORT_EMAIL}</span>
          {copied ? <Check className="h-4 w-4 shrink-0" aria-hidden="true" /> : <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}
