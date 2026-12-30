// Universal AI client that automatically uses GEMINI_API_KEY (direct Google API)
// or LOVABLE_API_KEY (Lovable AI Gateway) with bounded timeouts, retries,
// Retry-After / retryDelay backoff, cancellation, and safe model fallback.

export interface AiCallOptions {
  systemPrompt: string;
  userPrompt: string;
  jsonMode?: boolean;
  responseSchema?: unknown;
  model?: string;
  fallbackModels?: string[];
  timeoutMs?: number;
  maxRetries?: number;
  totalBudgetMs?: number;
  signal?: AbortSignal;
  useSearchGrounding?: boolean;
}

export interface AiCallResult {
  content: string;
  inputTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  model: string;
  retryCount: number;
  groundingSources?: Array<{ title: string; uri: string }>;
}

export type AiErrorCategory =
  | "invalid_credentials"
  | "rate_limited"
  | "timeout"
  | "model_unavailable"
  | "malformed_json"
  | "empty_response"
  | "cancelled"
  | "provider_error";

export class AiClientError extends Error {
  category: AiErrorCategory;
  status?: number;
  retryAfterMs?: number;

  constructor(message: string, category: AiErrorCategory, status?: number, retryAfterMs?: number) {
    super(message);
    this.name = "AiClientError";
    this.category = category;
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

export function parseRetryDelayMs(errText: string, retryAfterHeader: string | null): number | undefined {
  if (retryAfterHeader) {
    const sec = Number(retryAfterHeader);
    if (!Number.isNaN(sec) && sec >= 0) return Math.ceil(sec * 1000);
  }
  const retryMatch =
    errText.match(/retry in\s+(\d+(?:\.\d+)?)s/i) ||
    errText.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i);
  if (retryMatch) {
    return Math.ceil(Number(retryMatch[1]) * 1000);
  }
  return undefined;
}

async function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return;
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new AiClientError("Request cancelled", "cancelled"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new AiClientError("Request cancelled", "cancelled"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export async function callAi(options: AiCallOptions): Promise<AiCallResult> {
  const {
    systemPrompt,
    userPrompt,
    jsonMode = true,
    responseSchema,
    model = "gemini-3-flash-preview",
    fallbackModels = ["gemini-3.5-flash-lite", "gemini-flash-latest"],
    timeoutMs = 30000,
    maxRetries = 2,
    totalBudgetMs = 70000,
    signal,
    useSearchGrounding = false,
  } = options;

  const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

  if (!GEMINI_API_KEY && !LOVABLE_API_KEY) {
    throw new AiClientError(
      "AI API Key is not configured. Please set GEMINI_API_KEY or LOVABLE_API_KEY in your Supabase project secrets.",
      "invalid_credentials",
      401
    );
  }

  const startedAt = Date.now();
  let totalRetries = 0;

  if (GEMINI_API_KEY) {
    const modelsToTry = Array.from(
      new Set([model, ...fallbackModels].map((m) => m.replace(/^google\//, "")))
    );

    let lastError: AiClientError | null = null;

    for (const cleanModel of modelsToTry) {
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        if (signal?.aborted) {
          throw new AiClientError("Request cancelled by caller", "cancelled");
        }
        const elapsed = Date.now() - startedAt;
        const remainingBudget = totalBudgetMs - elapsed;
        if (remainingBudget <= 500) {
          throw lastError || new AiClientError("AI operation latency budget exceeded", "timeout", 504);
        }

        const attemptTimeout = Math.min(timeoutMs, remainingBudget);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), attemptTimeout);
        const onOuterAbort = () => controller.abort();
        signal?.addEventListener("abort", onOuterAbort, { once: true });

        try {
          const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${cleanModel}:generateContent`;
          const body: Record<string, unknown> = {
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: jsonMode ? "application/json" : "text/plain",
              ...(responseSchema && jsonMode ? { responseSchema } : {}),
            },
            ...(useSearchGrounding ? { tools: [{ google_search: {} }] } : {}),
          };

          const resp = await fetch(geminiUrl, {
            method: "POST",
            signal: controller.signal,
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": GEMINI_API_KEY,
            },
            body: JSON.stringify(body),
          });

          if (!resp.ok) {
            const errText = await resp.text().catch(() => "");
            const retryAfterMs = parseRetryDelayMs(errText, resp.headers.get("retry-after"));

            // Never retry invalid credentials or client bad requests
            if (resp.status === 400 || resp.status === 401 || resp.status === 403) {
              throw new AiClientError(
                `Gemini authentication/request error (${resp.status})`,
                "invalid_credentials",
                resp.status
              );
            }
            // Model unavailable: break inner retry loop and try next fallback model
            if (resp.status === 404) {
              lastError = new AiClientError(
                `Model ${cleanModel} unavailable (404)`,
                "model_unavailable",
                404
              );
              break;
            }
            // Rate limit (429): respect provider retry delay strictly; never retry early
            // and never circumvent shared provider quotas via model fallback.
            if (resp.status === 429) {
              const rateErr = new AiClientError(
                `Gemini rate limit (429) on ${cleanModel}`,
                "rate_limited",
                429,
                retryAfterMs
              );
              if (attempt < maxRetries) {
                const requiredWaitMs =
                  retryAfterMs !== undefined
                    ? retryAfterMs
                    : Math.min(600 * Math.pow(2, attempt), 4000) + Math.floor(Math.random() * 200);
                if (requiredWaitMs > remainingBudget - 500) {
                  throw rateErr;
                }
                totalRetries++;
                if (requiredWaitMs > 0) {
                  await sleepWithAbort(requiredWaitMs, signal);
                }
                continue;
              }
              throw rateErr;
            }
            // Transient 5xx: bounded exponential backoff with jitter within remaining budget
            if (resp.status >= 500) {
              lastError = new AiClientError(
                `Gemini transient error (${resp.status}) on ${cleanModel}`,
                "provider_error",
                resp.status,
                retryAfterMs
              );
              if (attempt < maxRetries) {
                const backoffBase = Math.min(600 * Math.pow(2, attempt), 4000);
                const jitter = Math.floor(Math.random() * 200);
                const requiredWaitMs = retryAfterMs !== undefined ? retryAfterMs : backoffBase + jitter;
                if (requiredWaitMs <= remainingBudget - 500) {
                  totalRetries++;
                  if (requiredWaitMs > 0) {
                    await sleepWithAbort(requiredWaitMs, signal);
                  }
                  continue;
                }
              }
              break;
            }
            throw new AiClientError(`Gemini API error (${resp.status})`, "provider_error", resp.status);
          }

          const data = await resp.json();
          const content = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
          if (!content) {
            lastError = new AiClientError("Gemini returned an empty response", "empty_response", 502);
            if (attempt < maxRetries) {
              totalRetries++;
              await sleepWithAbort(400, signal);
              continue;
            }
            break;
          }

          if (jsonMode) {
            try {
              JSON.parse(content);
            } catch {
              lastError = new AiClientError("Gemini returned malformed JSON", "malformed_json", 502);
              if (attempt < maxRetries) {
                totalRetries++;
                await sleepWithAbort(300, signal);
                continue;
              }
              break;
            }
          }

          const usage = data.usageMetadata || {};
          const groundingChunks = data?.candidates?.[0]?.groundingMetadata?.groundingChunks;
          const groundingSources = Array.isArray(groundingChunks)
            ? groundingChunks
                .filter((c: { web?: { uri?: string; title?: string } }) => c?.web?.uri)
                .map((c: { web: { uri: string; title?: string } }) => ({
                  title: c.web.title || c.web.uri,
                  uri: c.web.uri,
                }))
            : undefined;

          return {
            content,
            inputTokens: usage.promptTokenCount ?? Math.ceil((systemPrompt.length + userPrompt.length) / 4),
            outputTokens: usage.candidatesTokenCount ?? Math.ceil(content.length / 4),
            thinkingTokens: usage.thoughtsTokenCount ?? 0,
            model: cleanModel,
            retryCount: totalRetries,
            ...(groundingSources && groundingSources.length > 0 ? { groundingSources } : {}),
          };
        } catch (err) {
          if (err instanceof AiClientError) {
            if (
              err.category === "invalid_credentials" ||
              err.category === "cancelled" ||
              err.category === "rate_limited"
            ) {
              throw err;
            }
            lastError = err;
          } else if ((err as { name?: string })?.name === "AbortError") {
            if (signal?.aborted) throw new AiClientError("Request cancelled", "cancelled");
            lastError = new AiClientError(`Gemini request timed out after ${attemptTimeout}ms`, "timeout", 504);
            break; // The same model would most likely be too slow again: go to the next one.
          } else {
            lastError = new AiClientError(String(err), "provider_error", 502);
          }
        } finally {
          clearTimeout(timer);
          signal?.removeEventListener("abort", onOuterAbort);
        }
      }
    }

    throw lastError || new AiClientError("All Gemini models failed", "provider_error", 502);
  }

  // Lovable AI Gateway path with AbortController timeout
  const gatewayModel = model.startsWith("google/") ? model : `google/${model}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      signal: signal || controller.signal,
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: gatewayModel,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: jsonMode ? { type: "json_object" } : undefined,
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text().catch(() => "");
      throw new AiClientError(`AI Gateway error (${resp.status}): ${errText || "Request failed"}`, "provider_error", resp.status);
    }

    const data = await resp.json();
    const content = data.choices?.[0]?.message?.content?.trim() || "";
    if (!content) throw new AiClientError("AI Gateway returned an empty response", "empty_response", 502);
    const usage = data.usage || {};
    return {
      content,
      inputTokens: usage.prompt_tokens ?? Math.ceil((systemPrompt.length + userPrompt.length) / 4),
      outputTokens: usage.completion_tokens ?? Math.ceil(content.length / 4),
      thinkingTokens: 0,
      model: gatewayModel,
      retryCount: 0,
    };
  } finally {
    clearTimeout(timer);
  }
}
