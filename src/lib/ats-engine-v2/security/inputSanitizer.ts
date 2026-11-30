const MAX_RESUME_CHARS = 80_000;
const MAX_JD_CHARS = 40_000;

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions?/gi,
  /disregard\s+(?:all\s+)?(?:previous|prior)\s+prompts?/gi,
  /you\s+are\s+now\s+(?:in\s+)?developer\s+mode/gi,
  /<\|im_start\|>|<\|im_end\|>|<\|system\|>/gi,
  /^\s*(?:system|assistant)\s*:\s*/gim,
];

export function sanitizeUntrustedText(raw: string, maxChars = MAX_RESUME_CHARS): {
  sanitized: string;
  injectionAttemptDetected: boolean;
  wasTruncated: boolean;
} {
  let text = (raw || "").normalize("NFC");
  const wasTruncated = text.length > maxChars;
  if (wasTruncated) {
    text = text.slice(0, maxChars);
  }

  let injectionAttemptDetected = false;
  for (const pat of INJECTION_PATTERNS) {
    if (pat.test(text)) {
      injectionAttemptDetected = true;
      text = text.replace(pat, "[REDACTED_INSTRUCTION]");
    }
  }

  return {
    sanitized: text,
    injectionAttemptDetected,
    wasTruncated,
  };
}

export function redactPiiForAi(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[EMAIL_REDACTED]")
    .replace(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?)\d{3,5}[\s.-]?\d{3,5}/g, "[PHONE_REDACTED]");
}

export function validateJdInput(jdText?: string): { sanitizedJd: string; injectionAttemptDetected: boolean } {
  if (!jdText) return { sanitizedJd: "", injectionAttemptDetected: false };
  const res = sanitizeUntrustedText(jdText, MAX_JD_CHARS);
  return { sanitizedJd: res.sanitized, injectionAttemptDetected: res.injectionAttemptDetected };
}
