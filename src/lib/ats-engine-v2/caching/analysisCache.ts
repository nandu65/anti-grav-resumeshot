import { ATS_ENGINE_V2_VERSION } from "../types/canonical.ts";
import type { AtsEngineV2Result } from "../types/analysis.ts";
import { SCORING_CONFIG_VERSION } from "../scoring/scoringConfig.ts";

interface CacheEntry {
  userId: string;
  result: AtsEngineV2Result;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_ENTRIES = 200;

export class UserIsolatedAnalysisCache {
  private store = new Map<string, CacheEntry>();
  private inFlight = new Map<string, Promise<AtsEngineV2Result>>();

  private hashString(input: string): string {
    let h1 = 0x811c9dc5;
    let h2 = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
      const c = input.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= c + i;
      h2 = Math.imul(h2, 0x01000193);
    }
    return `${(h1 >>> 0).toString(16)}_${(h2 >>> 0).toString(16)}`;
  }

  public buildKey(
    userId: string,
    resumeFingerprint: string,
    jdText: string,
    aiConfigVersion = "deterministic_only"
  ): string {
    if (!userId || !userId.trim()) {
      throw new Error("Cache key requires an authenticated, non-empty userId for tenant isolation.");
    }
    const contentHash = this.hashString(`${resumeFingerprint}\n---\n${jdText || "GENERAL_AUDIT"}\n---\n${aiConfigVersion}`);
    return `${userId.trim()}:${ATS_ENGINE_V2_VERSION}:${SCORING_CONFIG_VERSION}:${aiConfigVersion}:${contentHash}`;
  }

  public get(key: string, requestingUserId: string): AtsEngineV2Result | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.userId !== requestingUserId) {
      // Strict cross-user isolation check
      return null;
    }
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return {
      ...entry.result,
      performance: {
        ...entry.result.performance,
        cacheHit: true,
      },
    };
  }

  public set(key: string, userId: string, result: AtsEngineV2Result, ttlMs = DEFAULT_TTL_MS): void {
    if (this.store.size >= MAX_ENTRIES) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey) this.store.delete(oldestKey);
    }
    this.store.set(key, {
      userId,
      result,
      expiresAt: Date.now() + ttlMs,
    });
  }

  public async deduplicate<T extends AtsEngineV2Result>(
    key: string,
    userId: string,
    computeFn: () => Promise<T>
  ): Promise<AtsEngineV2Result> {
    const cached = this.get(key, userId);
    if (cached) return cached;

    const existing = this.inFlight.get(key);
    if (existing) {
      return existing;
    }

    const promise = computeFn()
      .then((res) => {
        this.set(key, userId, res);
        return res;
      })
      .finally(() => {
        this.inFlight.delete(key);
      });

    this.inFlight.set(key, promise);
    return promise;
  }

  public clear(): void {
    this.store.clear();
    this.inFlight.clear();
  }
}

export const globalAnalysisCache = new UserIsolatedAnalysisCache();
