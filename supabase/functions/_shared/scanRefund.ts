// Gives a scan back when it was used but the user got no result.

export interface UsedScan {
  source: string;
  usedAt: string;
}

/** `usedAt` must be taken before consume_scan is called. */
export function toUsedScan(gate: unknown, usedAt: string): UsedScan {
  const source = (gate as { source?: unknown } | null)?.source;
  return { source: source === "bonus" ? "bonus" : "monthly", usedAt };
}

/** Never throws: a failed refund must not hide the original error. */
export async function refundScan(
  // deno-lint-ignore no-explicit-any
  admin: { rpc(fn: string, args: Record<string, unknown>): PromiseLike<any> },
  userId: string,
  scan: UsedScan,
): Promise<boolean> {
  try {
    const { data, error } = await admin.rpc("refund_scan", {
      _user_id: userId,
      _source: scan.source,
      _consumed_at: scan.usedAt,
    });
    if (error || data !== true) {
      console.error("refund_scan failed", { userId, source: scan.source, error });
      return false;
    }
    return true;
  } catch (error) {
    console.error("refund_scan failed", { userId, source: scan.source, error });
    return false;
  }
}

export function failedScanMessage(refunded: boolean): string {
  return refunded
    ? "We couldn't finish this analysis, so your resume check was given back. Please try again in a few minutes."
    : "We couldn't finish this analysis. Please try again in a few minutes, or contact support if your resume check count looks wrong.";
}
