// Asks the database whether someone may download, AI-polish or recruiter-check a resume.
export interface ResumeUse {
  allowed: boolean;
  source?: "plan" | "pass" | "again" | "new_pass" | "free";
  reason?: "limit" | "format" | "no_name" | "no_profile" | "names" | "word";
  counted_by?: "account" | "device";
  plan?: string;
  free_left?: number;
  free_limit?: number;
  use_id?: string;
  /** Bought Pro before it had limits. */
  no_limits?: boolean;
}

/** The caller's connection. A home IPv6 connection is a /64, so only that part is kept. */
export function networkOf(req: Request): string {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim().toLowerCase();
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [head, tail = ""] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = ip.includes("::") ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right] : left;
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":");
}

const short = (value: unknown) => (typeof value === "string" ? value.slice(0, 200) : "");

export interface FreeTry {
  allowed: boolean;
  source?: "plan" | "again" | "free";
  reason?: "limit" | "not_found" | "no_profile";
  counted_by?: "account" | "device";
  plan?: string;
  use_id?: string;
}

/** One free try of a Pro tool. Pro and Max are always allowed and nothing is counted for them. */
export async function useFreeTry(
  // deno-lint-ignore no-explicit-any
  admin: { rpc(fn: string, args: Record<string, unknown>): PromiseLike<any> },
  req: Request,
  use: { userId: string; kind: "rewrite" | "compare" | "skill_gap"; ref?: unknown; device: unknown; commit: boolean },
): Promise<FreeTry> {
  const device = (use.device ?? {}) as { id?: unknown; look?: unknown };
  const { data, error } = await admin.rpc("use_free_try", {
    _user_id: use.userId,
    _kind: use.kind,
    _ref: short(use.ref),
    _device: short(device.id),
    _fingerprint: short(device.look),
    _network: networkOf(req),
    _commit: use.commit,
  });
  if (error) throw new Error(`use_free_try: ${error.message}`);
  return data as FreeTry;
}

export async function useResume(
  // deno-lint-ignore no-explicit-any
  admin: { rpc(fn: string, args: Record<string, unknown>): PromiseLike<any> },
  req: Request,
  use: { userId: string; kind: "download" | "polish" | "recruiter"; format?: string; name: unknown; device: unknown; commit: boolean },
): Promise<ResumeUse> {
  const device = (use.device ?? {}) as { id?: unknown; look?: unknown };
  const { data, error } = await admin.rpc("use_resume", {
    _user_id: use.userId,
    _kind: use.kind,
    _format: use.format ?? "pdf",
    _name: short(use.name),
    _device: short(device.id),
    _fingerprint: short(device.look),
    _network: networkOf(req),
    _commit: use.commit,
  });
  if (error) throw new Error(`use_resume: ${error.message}`);
  return data as ResumeUse;
}
