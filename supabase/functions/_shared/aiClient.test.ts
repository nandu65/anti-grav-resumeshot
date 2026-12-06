import { assertEquals, assertRejects } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { AiClientError, callAi, parseRetryDelayMs } from "./aiClient.ts";

Deno.test("parseRetryDelayMs parses Retry-After seconds and Gemini retryDelay JSON without clamping", () => {
  assertEquals(parseRetryDelayMs("", "12"), 12000);
  assertEquals(
    parseRetryDelayMs(JSON.stringify({ error: { details: [{ retryDelay: "43s" }] } }), null),
    43000,
  );
  assertEquals(parseRetryDelayMs('{"retryDelay":"2.5s"}', null), 2500);
  assertEquals(parseRetryDelayMs("{}", null), undefined);
});

Deno.test("callAi terminates gracefully when Retry-After exceeds remaining budget and does not fall back on 429", async () => {
  const originalFetch = globalThis.fetch;
  const prevKey = Deno.env.get("GEMINI_API_KEY");
  Deno.env.set("GEMINI_API_KEY", "test-key");
  const urls: string[] = [];

  globalThis.fetch = ((input: string | URL | Request) => {
    urls.push(String(input));
    return Promise.resolve(
      new Response('{"error":{"message":"quota"}}', {
        status: 429,
        headers: { "Retry-After": "43" },
      }),
    );
  }) as typeof fetch;

  try {
    await assertRejects(
      () =>
        callAi({
          systemPrompt: "sys",
          userPrompt: "usr",
          model: "gemini-3-flash-preview",
          fallbackModels: ["gemini-3.5-flash-lite"],
          maxRetries: 2,
          timeoutMs: 3000,
          totalBudgetMs: 5000,
        }),
      AiClientError,
      "429",
    );
    // Must NOT retry early and must NOT fall back to another model on shared 429 quota
    assertEquals(urls.length, 1);
  } finally {
    globalThis.fetch = originalFetch;
    if (prevKey === undefined) Deno.env.delete("GEMINI_API_KEY");
    else Deno.env.set("GEMINI_API_KEY", prevKey);
  }
});

Deno.test("callAi does not retry 401/403 auth errors and surfaces AiClientError", async () => {
  const originalFetch = globalThis.fetch;
  const prevKey = Deno.env.get("GEMINI_API_KEY");
  Deno.env.set("GEMINI_API_KEY", "test-key");
  let calls = 0;

  globalThis.fetch = (() => {
    calls++;
    return Promise.resolve(new Response(JSON.stringify({ error: { message: "API key invalid" } }), { status: 403 }));
  }) as typeof fetch;

  try {
    await assertRejects(
      () => callAi({ systemPrompt: "sys", userPrompt: "usr", maxRetries: 2, timeoutMs: 2000 }),
      AiClientError,
      "403",
    );
    assertEquals(calls, 1);
  } finally {
    globalThis.fetch = originalFetch;
    if (prevKey === undefined) Deno.env.delete("GEMINI_API_KEY");
    else Deno.env.set("GEMINI_API_KEY", prevKey);
  }
});

Deno.test("callAi falls back on 404 model unavailable and retries 429 with bounded delay", async () => {
  const originalFetch = globalThis.fetch;
  const prevKey = Deno.env.get("GEMINI_API_KEY");
  Deno.env.set("GEMINI_API_KEY", "test-key");
  const urls: string[] = [];

  globalThis.fetch = ((input: string | URL | Request) => {
    const url = String(input);
    urls.push(url);
    if (urls.length === 1) {
      return Promise.resolve(new Response('{"error":{"message":"not found"}}', { status: 404 }));
    }
    if (urls.length === 2) {
      return Promise.resolve(
        new Response('{"error":{"message":"rate limit"}}', {
          status: 429,
          headers: { "Retry-After": "0" },
        }),
      );
    }
    return Promise.resolve(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
          usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 },
        }),
        { status: 200 },
      ),
    );
  }) as typeof fetch;

  try {
    const res = await callAi({
      systemPrompt: "sys",
      userPrompt: "usr",
      jsonMode: true,
      model: "gemini-3-flash-preview",
      fallbackModels: ["gemini-3.5-flash-lite"],
      maxRetries: 2,
      timeoutMs: 3000,
      totalBudgetMs: 10000,
    });
    assertEquals(res.content, '{"ok":true}');
    assertEquals(res.model, "gemini-3.5-flash-lite");
    assertEquals(res.retryCount, 1);
  } finally {
    globalThis.fetch = originalFetch;
    if (prevKey === undefined) Deno.env.delete("GEMINI_API_KEY");
    else Deno.env.set("GEMINI_API_KEY", prevKey);
  }
});

Deno.test("callAi retries empty or malformed JSON responses", async () => {
  const originalFetch = globalThis.fetch;
  const prevKey = Deno.env.get("GEMINI_API_KEY");
  Deno.env.set("GEMINI_API_KEY", "test-key");
  let attempt = 0;

  globalThis.fetch = (() => {
    attempt++;
    if (attempt === 1) {
      return Promise.resolve(
        new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "{bad-json" }] } }] }), {
          status: 200,
        }),
      );
    }
    return Promise.resolve(
      new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"valid":1}' }] } }] }), {
        status: 200,
      }),
    );
  }) as typeof fetch;

  try {
    const res = await callAi({
      systemPrompt: "sys",
      userPrompt: "usr",
      jsonMode: true,
      maxRetries: 1,
      timeoutMs: 3000,
      totalBudgetMs: 10000,
    });
    assertEquals(res.content, '{"valid":1}');
    assertEquals(attempt, 2);
  } finally {
    globalThis.fetch = originalFetch;
    if (prevKey === undefined) Deno.env.delete("GEMINI_API_KEY");
    else Deno.env.set("GEMINI_API_KEY", prevKey);
  }
});
