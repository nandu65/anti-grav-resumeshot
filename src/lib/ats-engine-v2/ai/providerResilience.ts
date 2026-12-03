/**
 * AI Provider Availability, Quota Exhaustion & Circuit Breaker (P3E)
 * Distinguishes per-minute rate limits from hard daily/project quota exhaustion
 * so callers stop hammering exhausted providers and degrade cleanly.
 */

export type ProviderCircuitStatus = "closed" | "open_rate_limited" | "open_quota_exhausted";

export interface ProviderQuotaMetrics {
  providerId: string;
  circuitStatus: ProviderCircuitStatus;
  attemptedRequests: number;
  successfulLiveResponses: number;
  fallbackSessions: number;
  rateLimitedCount: number;
  quotaExhaustedCount: number;
  totalEstimatedCostInr: number;
  cooldownUntil?: string;
  lastErrorMessage?: string;
}

export class ProviderCircuitBreaker {
  private readonly metrics = new Map<string, ProviderQuotaMetrics>();
  private readonly cooldownExpiry = new Map<string, number>();
  private activeConcurrency = 0;
  private readonly maxConcurrency: number;

  constructor(maxConcurrency = 2) {
    this.maxConcurrency = maxConcurrency;
  }

  private getOrInit(providerId: string): ProviderQuotaMetrics {
    let m = this.metrics.get(providerId);
    if (!m) {
      m = {
        providerId,
        circuitStatus: "closed",
        attemptedRequests: 0,
        successfulLiveResponses: 0,
        fallbackSessions: 0,
        rateLimitedCount: 0,
        quotaExhaustedCount: 0,
        totalEstimatedCostInr: 0,
      };
      this.metrics.set(providerId, m);
    }
    return m;
  }

  canCallProvider(providerId: string, now = Date.now()): { allowed: boolean; reason?: string } {
    const m = this.getOrInit(providerId);
    const until = this.cooldownExpiry.get(providerId);
    if (until && now < until) {
      return {
        allowed: false,
        reason: `${m.circuitStatus}: cooldown active until ${new Date(until).toISOString()}`,
      };
    }
    if (until && now >= until) {
      m.circuitStatus = "closed";
      m.cooldownUntil = undefined;
      this.cooldownExpiry.delete(providerId);
    }
    if (this.activeConcurrency >= this.maxConcurrency) {
      return { allowed: false, reason: "Global concurrency limit reached" };
    }
    return { allowed: true };
  }

  recordAttempt(providerId: string): void {
    this.getOrInit(providerId).attemptedRequests += 1;
    this.activeConcurrency += 1;
  }

  recordSuccess(providerId: string, costInr = 0): void {
    this.activeConcurrency = Math.max(0, this.activeConcurrency - 1);
    const m = this.getOrInit(providerId);
    m.successfulLiveResponses += 1;
    m.totalEstimatedCostInr = Number((m.totalEstimatedCostInr + costInr).toFixed(6));
    m.circuitStatus = "closed";
  }

  recordHttpFailure(
    providerId: string,
    status: number,
    message: string,
    retryAfterSeconds?: number,
    now = Date.now()
  ): void {
    this.activeConcurrency = Math.max(0, this.activeConcurrency - 1);
    const m = this.getOrInit(providerId);
    m.fallbackSessions += 1;
    m.lastErrorMessage = message;

    const isHardQuota =
      status === 429 && /exceeded your current quota|billing|daily|project/i.test(message);

    if (isHardQuota) {
      m.quotaExhaustedCount += 1;
      m.circuitStatus = "open_quota_exhausted";
      const until = now + 15 * 60 * 1000; // 15-minute hard quota cooldown
      this.cooldownExpiry.set(providerId, until);
      m.cooldownUntil = new Date(until).toISOString();
    } else if (status === 429 || status === 503) {
      m.rateLimitedCount += 1;
      m.circuitStatus = "open_rate_limited";
      const waitMs = Math.min(120_000, Math.max(5_000, (retryAfterSeconds ?? 15) * 1000));
      const until = now + waitMs;
      this.cooldownExpiry.set(providerId, until);
      m.cooldownUntil = new Date(until).toISOString();
    }
  }

  recordFallback(providerId: string, reason?: string): void {
    this.activeConcurrency = Math.max(0, this.activeConcurrency - 1);
    const m = this.getOrInit(providerId);
    m.fallbackSessions += 1;
    if (reason) m.lastErrorMessage = reason;
  }

  getMetrics(providerId: string): ProviderQuotaMetrics {
    return { ...this.getOrInit(providerId) };
  }
}

export const sharedProviderCircuitBreaker = new ProviderCircuitBreaker(2);
