import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getDevice } from "@/lib/device";
import { getFunctionErrorMessage } from "@/lib/functionError";

export type ResumeFormat = "pdf" | "docx" | "txt" | "md";

export interface ResumeAccess {
  allowed: boolean;
  /** What covers it: a plan, a paid resume, the same free resume again, an unused paid resume, or a free one. */
  source?: "plan" | "pass" | "again" | "new_pass" | "free";
  reason?: "limit" | "format" | "no_name" | "no_profile" | "names" | "word";
  /** This resume can be downloaded as a Word file: with Max, or bought when Word was included. */
  word?: boolean;
  counted_by?: "account" | "device";
  plan?: string;
  free_left?: number;
  free_limit?: number;
  /** Pro and Max: how many more names can be used now, and when the next place opens if there are none. */
  names_left?: number;
  names_limit?: number;
  new_name?: boolean;
  next_at?: string;
}

/** Asks the server about a download. It is counted only when `commit` is true. */
export async function askForResume(name: string, format: ResumeFormat, commit: boolean): Promise<ResumeAccess> {
  const { data, error } = await supabase.functions.invoke("resume-access", {
    body: { name, format, commit, device: await getDevice() },
  });
  if (error) throw new Error(await getFunctionErrorMessage(error, "We couldn't check your downloads. Please try again."));
  return data as ResumeAccess;
}

/** Opens the recruiter view for a resume and counts it. The same resume can be opened again for 24 hours. */
export async function askForRecruiterView(name: string): Promise<ResumeAccess> {
  const { data, error } = await supabase.functions.invoke("resume-access", {
    body: { kind: "recruiter", name, commit: true, device: await getDevice() },
  });
  if (error) throw new Error(await getFunctionErrorMessage(error, "We couldn't open the recruiter view. Please try again."));
  return data as ResumeAccess;
}

export const DEFAULT_FREE_RESUMES = 2;
let limitRequest: Promise<number> | null = null;

/** How many free resumes everyone gets. It is set in the admin panel. */
export function useFreeResumeLimit(): number {
  const [limit, setLimit] = useState(DEFAULT_FREE_RESUMES);
  useEffect(() => {
    let current = true;
    limitRequest ??= Promise.resolve(supabase.rpc("free_resume_limit"))
      .then(({ data }) => (typeof data === "number" ? data : DEFAULT_FREE_RESUMES))
      .catch(() => DEFAULT_FREE_RESUMES);
    void limitRequest.then((value) => { if (current) setLimit(value); });
    return () => { current = false; };
  }, []);
  return limit;
}

export const resumes = (count: number) => `${count} resume${count === 1 ? "" : "s"}`;
export const freeResumes = (count: number) => `${count} free resume${count === 1 ? "" : "s"}`;
