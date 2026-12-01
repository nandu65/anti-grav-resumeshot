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

export const SANITIZATION_SECURITY_NOTE =
  "Pattern-based input sanitization is a defense-in-depth layer only; untrusted resume/JD text is additionally isolated with XML delimiters, strict JSON schema validation, and evidence grounding.";

export function redactPiiForAi(text: string, candidateName?: string): string {
  let out = (text || "")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[EMAIL_REDACTED]")
    .replace(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?)\d{3,5}[\s.-]?\d{3,5}/g, "[PHONE_REDACTED]")
    .replace(/https?:\/\/(?:www\.)?(?:linkedin\.com|github\.com|gitlab\.com)\/[^\s|,;)]+/gi, "[PROFILE_URL_REDACTED]")
    .replace(/\b(?:linkedin\.com\/in|github\.com)\/[A-Za-z0-9._-]+/gi, "[PROFILE_URL_REDACTED]")
    .replace(/\b[A-Z]{5}[0-9]{4}[A-Z]\b/g, "[PAN_REDACTED]")
    .replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, "[GOV_ID_REDACTED]")
    .replace(/\b\d{3}-\d{2}-\d{4}\b/g, "[GOV_ID_REDACTED]");

  if (candidateName && candidateName.trim().length >= 3) {
    const escaped = candidateName.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`\\b${escaped}\\b`, "gi"), "[CANDIDATE_NAME_REDACTED]");
  }

  return out;
}

export function validateJdInput(jdText?: string): { sanitizedJd: string; injectionAttemptDetected: boolean } {
  if (!jdText) return { sanitizedJd: "", injectionAttemptDetected: false };
  const res = sanitizeUntrustedText(jdText, MAX_JD_CHARS);
  return { sanitizedJd: res.sanitized, injectionAttemptDetected: res.injectionAttemptDetected };
}
