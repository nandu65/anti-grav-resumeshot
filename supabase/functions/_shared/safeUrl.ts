// Blocks fetches to private, loopback, link-local and reserved addresses.
export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.replace(/^\[|\]$/g, "").toLowerCase();

  // Only IPv6 literals contain a colon. Allow global unicast (2000::/3) only, which
  // rejects loopback, ULA, link-local and every IPv4-mapped form such as ::ffff:7f00:1.
  if (ip.includes(":")) {
    if (!/^[23][0-9a-f]{3}:/.test(ip)) return true;
    // 2002::/16 (6to4) embeds an IPv4 address; 2001:db8::/32 is documentation only.
    return ip.startsWith("2002:") || ip.startsWith("2001:db8:");
  }

  const parts = ip.split(".").map(Number);
  if (parts.length === 4 && parts.every((p) => !isNaN(p) && p >= 0 && p <= 255)) {
    const [b0, b1] = parts;
    if (b0 === 0 || b0 === 10 || b0 === 127) return true;
    if (b0 === 169 && b1 === 254) return true; // link-local / cloud metadata
    if (b0 === 172 && b1 >= 16 && b1 <= 31) return true;
    if (b0 === 192 && b1 === 168) return true;
    if (b0 === 100 && b1 >= 64 && b1 <= 127) return true; // carrier-grade NAT
    if (b0 >= 224) return true; // multicast & reserved
  }
  return false;
}
