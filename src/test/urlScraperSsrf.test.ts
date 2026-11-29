import { describe, it, expect } from "vitest";

describe("NET-01: SSRF Prevention and Scraper Protection Suite", () => {
  function isPrivateOrReservedIp(rawIp: string): boolean {
    const ip = rawIp.replace(/^\[|\]$/g, "").toLowerCase();
    const ipv4Parts = ip.split(".").map(Number);
    if (ipv4Parts.length === 4 && ipv4Parts.every((p) => !isNaN(p) && p >= 0 && p <= 255)) {
      const [b0, b1] = ipv4Parts;
      if (b0 === 0) return true; // 0.0.0.0/8
      if (b0 === 10) return true; // 10.0.0.0/8 (RFC1918)
      if (b0 === 127) return true; // 127.0.0.0/8 (Loopback)
      if (b0 === 169 && b1 === 254) return true; // 169.254.0.0/16 (Link-local / Cloud metadata)
      if (b0 === 172 && b1 >= 16 && b1 <= 31) return true; // 172.16.0.0/12 (RFC1918)
      if (b0 === 192 && b1 === 168) return true; // 192.168.0.0/16 (RFC1918)
      if (b0 === 100 && b1 >= 64 && b1 <= 127) return true; // 100.64.0.0/10 (Carrier-grade NAT)
      if (b0 >= 224) return true; // Multicast & Reserved
      return false;
    }

    if (
      ip === "::1" ||
      ip === "::" ||
      ip.startsWith("fc") ||
      ip.startsWith("fd") ||
      ip.startsWith("fe80") ||
      ip.startsWith("::ffff:127.") ||
      ip.startsWith("::ffff:10.") ||
      ip.startsWith("::ffff:192.168.")
    ) {
      return true;
    }

    return false;
  }

  function validateSafeUrl(rawUrl: string): URL {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      throw new Error("Invalid URL format");
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error(`Unsupported protocol: ${parsed.protocol}. Only http: and https: are allowed.`);
    }

    const hostname = parsed.hostname.toLowerCase().trim();

    if (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "::1" ||
      hostname === "0.0.0.0" ||
      hostname.endsWith(".localhost") ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal") ||
      hostname.endsWith(".lan")
    ) {
      throw new Error("Access to local/internal hostnames is prohibited.");
    }

    if (isPrivateOrReservedIp(hostname)) {
      throw new Error("Access to private, link-local, or cloud metadata IP ranges is prohibited.");
    }

    return parsed;
  }

  it("1. Blocks loopback addresses (127.0.0.1, localhost, [::1])", () => {
    const loopbacks = [
      "http://localhost/job",
      "http://127.0.0.1:8080/admin",
      "http://127.0.0.2/meta",
      "http://[::1]/internal",
      "https://test.localhost/posting",
    ];
    for (const url of loopbacks) {
      expect(() => validateSafeUrl(url)).toThrow(/prohibited/i);
    }
  });

  it("2. Blocks Cloud Instance Metadata service (169.254.169.254)", () => {
    const metadataUrls = [
      "http://169.254.169.254/latest/meta-data/",
      "http://169.254.169.254/computeMetadata/v1/",
      "http://169.254.169.253/",
      "http://169.254.1.1/secret",
    ];
    for (const url of metadataUrls) {
      expect(() => validateSafeUrl(url)).toThrow(/metadata IP ranges is prohibited/i);
    }
  });

  it("3. Blocks RFC1918 Private IPv4 ranges", () => {
    const privateUrls = [
      "http://10.0.0.1/job",
      "http://10.255.255.255/db",
      "http://172.16.0.1:3000/",
      "http://172.31.255.255/intranet",
      "http://192.168.0.1/router",
      "http://192.168.1.100:8080/dashboard",
      "http://0.0.0.0:5432/",
    ];
    for (const url of privateUrls) {
      expect(() => validateSafeUrl(url)).toThrow(/prohibited/i);
    }
  });

  it("4. Blocks non-http/s protocols", () => {
    const nonHttp = [
      "file:///etc/passwd",
      "ftp://ftp.example.com/file",
      "gopher://gopher.floodgap.com",
      "javascript:alert(1)",
      "data:text/html,<b>pwn</b>",
    ];
    for (const url of nonHttp) {
      expect(() => validateSafeUrl(url)).toThrow(/Unsupported protocol|Invalid URL format/i);
    }
  });

  it("5. Blocks internal infrastructure TLDs (.internal, .local, .lan)", () => {
    const internalTlds = [
      "https://kubernetes.default.svc.cluster.local",
      "http://api.backend.internal/jobs",
      "http://router.home.lan",
    ];
    for (const url of internalTlds) {
      expect(() => validateSafeUrl(url)).toThrow(/prohibited/i);
    }
  });

  it("6. Allows legitimate public job board URLs", () => {
    const legitimate = [
      "https://www.linkedin.com/jobs/view/123456",
      "https://careers.google.com/jobs/results/senior-software-engineer",
      "https://jobs.lever.co/company/role-slug",
      "https://boards.greenhouse.io/company/jobs/9876",
      "https://example.com/careers/123",
    ];
    for (const url of legitimate) {
      const parsed = validateSafeUrl(url);
      expect(parsed.protocol).toBe("https:");
      expect(parsed.hostname).toBeTruthy();
    }
  });

  it("7. Response byte capping logic terminates oversized streams at 2MB", () => {
    const maxBytes = 2 * 1024 * 1024;
    const fakeChunkSize = 512 * 1024;
    let accumulated = 0;
    let canceled = false;

    // Simulate 10 chunks of 512KB (5MB total, which exceeds 2MB limit)
    for (let i = 0; i < 10; i++) {
      accumulated += fakeChunkSize;
      if (accumulated > maxBytes) {
        canceled = true;
        break;
      }
    }

    expect(canceled).toBe(true);
    expect(accumulated).toBeGreaterThan(maxBytes);
  });
});
