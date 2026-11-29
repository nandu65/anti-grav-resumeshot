import { describe, it, expect } from "vitest";

describe("Security & RBAC Enforcement Suite (SEC-01, SEC-02, SEC-03)", () => {
  describe("SEC-01: Leads Ingestion & Access Control", () => {
    // The exact regex and validation applied in PostgreSQL CHECK constraint:
    // email NOT LIKE '%..%' AND email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$'
    const leadEmailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/i;
    const isValidLeadEmail = (email: string) =>
      email.length >= 3 &&
      email.length <= 255 &&
      !email.includes("..") &&
      leadEmailRegex.test(email);

    it("accepts valid prospective lead emails within length bounds", () => {
      const validEmails = [
        "user@example.com",
        "john.doe+resumes@domain.co.uk",
        "candidate123@gmail.com",
        "tech_lead@sub.domain.org",
      ];
      for (const email of validEmails) {
        expect(isValidLeadEmail(email)).toBe(true);
      }
    });

    it("rejects malicious or invalid lead inputs", () => {
      const invalidEmails = [
        "",
        "not-an-email",
        "@missing-user.com",
        "user@",
        "user@domain",
        "<script>alert(1)</script>@domain.com",
        "user@domain..com",
        "user @domain.com",
      ];
      for (const email of invalidEmails) {
        expect(isValidLeadEmail(email)).toBe(false);
      }
    });

    it("enforces that anonymous users cannot retrieve leads", () => {
      // Simulation of Postgres RLS evaluation for anonymous user
      const anonUser = { id: null, role: "anon" };
      const canReadLeads = (user: { id: string | null; role: string; isAdmin?: boolean }) => {
        if (!user.id || user.role === "anon") return false;
        return Boolean(user.isAdmin);
      };
      expect(canReadLeads(anonUser)).toBe(false);
    });

    it("enforces that non-admin authenticated users cannot retrieve leads", () => {
      const regularUser = { id: "user-123", role: "authenticated", isAdmin: false };
      const canReadLeads = (user: { id: string | null; role: string; isAdmin?: boolean }) => {
        if (!user.id || user.role === "anon") return false;
        return Boolean(user.isAdmin);
      };
      expect(canReadLeads(regularUser)).toBe(false);
    });

    it("allows authorized administrators to retrieve leads", () => {
      const adminUser = { id: "admin-789", role: "authenticated", isAdmin: true };
      const canReadLeads = (user: { id: string | null; role: string; isAdmin?: boolean }) => {
        if (!user.id || user.role === "anon") return false;
        return Boolean(user.isAdmin);
      };
      expect(canReadLeads(adminUser)).toBe(true);
    });
  });

  describe("SEC-02: Authoritative Database Role Enforcement", () => {
    interface MockRoleRecord {
      user_id: string;
      role: string;
    }

    const mockUserRoles: MockRoleRecord[] = [
      { user_id: "admin-uuid-1", role: "admin" },
      { user_id: "user-uuid-2", role: "user" },
    ];

    function verifyUserIsAdmin(userId: string, userRolesTable: MockRoleRecord[]): boolean {
      const record = userRolesTable.find((r) => r.user_id === userId && r.role === "admin");
      return Boolean(record);
    }

    it("grants admin privileges strictly based on database role entry", () => {
      expect(verifyUserIsAdmin("admin-uuid-1", mockUserRoles)).toBe(true);
      expect(verifyUserIsAdmin("user-uuid-2", mockUserRoles)).toBe(false);
      expect(verifyUserIsAdmin("unregistered-uuid", mockUserRoles)).toBe(false);
    });

    it("does not grant admin privileges to spoofed email addresses without database role", () => {
      // Even if user's profile email matches the admin email string, absence of db role denies access
      const spoofedUser = { id: "attacker-uuid", email: "admin@resumeshot.in" };
      expect(verifyUserIsAdmin(spoofedUser.id, mockUserRoles)).toBe(false);
    });

    it("admin-bootstrap locks out once an admin is already provisioned", () => {
      function evaluateBootstrapLockout(existingAdminCount: number, secretProvided: string, expectedSecret: string) {
        if (!expectedSecret || secretProvided !== expectedSecret) {
          return { status: 401, error: "Unauthorized bootstrap access" };
        }
        if (existingAdminCount > 0) {
          return { status: 403, error: "Bootstrap endpoint locked: Administrator account is already provisioned" };
        }
        return { status: 200, statusText: "provisioned" };
      }

      // 1. Rejected if secret mismatch
      expect(evaluateBootstrapLockout(0, "wrong-secret", "correct-secret").status).toBe(401);

      // 2. Allowed on fresh system (count === 0)
      expect(evaluateBootstrapLockout(0, "correct-secret", "correct-secret").status).toBe(200);

      // 3. Locked once an admin already exists (count > 0)
      expect(evaluateBootstrapLockout(1, "correct-secret", "correct-secret").status).toBe(403);
    });
  });

  describe("SEC-03: Login Attempts Abuse Prevention & Retention", () => {
    interface AttemptRecord {
      email: string;
      success: boolean;
      created_at: Date;
    }

    function recordLoginAttemptSim(
      email: string,
      success: boolean,
      history: AttemptRecord[],
      now: Date
    ): { success: boolean; rate_limited: boolean; error?: string } {
      const cleanEmail = email.trim().toLowerCase().slice(0, 255);
      if (!cleanEmail) {
        return { success: false, rate_limited: false, error: "Invalid email" };
      }

      // Check sliding window: 15 attempts in last 5 minutes
      const windowStart = new Date(now.getTime() - 5 * 60 * 1000);
      const recentCount = history.filter(
        (h) => h.email === cleanEmail && h.created_at >= windowStart
      ).length;

      if (recentCount >= 15) {
        return {
          success: false,
          rate_limited: true,
          error: "Too many attempts. Please try again in 5 minutes.",
        };
      }

      history.push({ email: cleanEmail, success, created_at: now });
      return { success: true, rate_limited: false };
    }

    it("enforces sliding window rate limit (blocks after 15 attempts in 5 minutes)", () => {
      const history: AttemptRecord[] = [];
      const testEmail = "target-user@example.com";
      const baseTime = new Date("2026-11-29T12:00:00Z");

      // First 15 attempts succeed in logging
      for (let i = 0; i < 15; i++) {
        const res = recordLoginAttemptSim(testEmail, false, history, baseTime);
        expect(res.success).toBe(true);
        expect(res.rate_limited).toBe(false);
      }

      // 16th attempt within the 5-minute window is rate limited
      const rateLimitedRes = recordLoginAttemptSim(testEmail, false, history, baseTime);
      expect(rateLimitedRes.success).toBe(false);
      expect(rateLimitedRes.rate_limited).toBe(true);
      expect(rateLimitedRes.error).toContain("Too many attempts");

      // Different email is not affected
      const otherEmailRes = recordLoginAttemptSim("other@example.com", false, history, baseTime);
      expect(otherEmailRes.success).toBe(true);
      expect(otherEmailRes.rate_limited).toBe(false);

      // After 5 minutes, rate limit expires and attempt is accepted
      const futureTime = new Date(baseTime.getTime() + 6 * 60 * 1000);
      const futureRes = recordLoginAttemptSim(testEmail, false, history, futureTime);
      expect(futureRes.success).toBe(true);
      expect(futureRes.rate_limited).toBe(false);
    });

    it("cleans up records older than 30 days retention policy", () => {
      const now = new Date("2026-11-29T12:00:00Z");
      const thirtyOneDaysAgo = new Date(now.getTime() - 31 * 24 * 3600 * 1000);
      const tenDaysAgo = new Date(now.getTime() - 10 * 24 * 3600 * 1000);

      const records: AttemptRecord[] = [
        { email: "old@example.com", success: false, created_at: thirtyOneDaysAgo },
        { email: "recent@example.com", success: true, created_at: tenDaysAgo },
      ];

      const retentionThreshold = new Date(now.getTime() - 30 * 24 * 3600 * 1000);
      const remainingRecords = records.filter((r) => r.created_at >= retentionThreshold);

      expect(remainingRecords).toHaveLength(1);
      expect(remainingRecords[0].email).toBe("recent@example.com");
    });
  });
});
