/**
 * Whether an address is private, loopback, link-local or metadata (IPv4 and IPv6). Plain
 * TypeScript, no Deno APIs. The pinned fetch in ../public-fetch.ts checks every address it
 * resolves here.
 */

/** The dotted IPv4 address as a 32-bit number, or null when it is not one. */
function parseIPv4(host: string): number | null {
  const parts = host.split(".");
  if (parts.length !== 4) {
    return null;
  }
  const nums = parts.map((part) =>
    /^\d{1,3}$/.test(part) ? Number(part) : NaN,
  );
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null;
  }
  return ((nums[0] << 24) | (nums[1] << 16) | (nums[2] << 8) | nums[3]) >>> 0;
}

/** Whether the IPv4 address is inside network/bits. */
function ipv4InCidr(ip: number, network: number, bits: number): boolean {
  return ip >>> (32 - bits) === network >>> (32 - bits);
}

/** Whether the IPv4 address is in a private, loopback, link-local, shared or reserved range. */
function isPrivateIPv4(ip: number): boolean {
  return (
    ipv4InCidr(ip, 0x00000000, 8) ||
    ipv4InCidr(ip, 0x0a000000, 8) ||
    ipv4InCidr(ip, 0x7f000000, 8) ||
    ipv4InCidr(ip, 0xa9fe0000, 16) ||
    ipv4InCidr(ip, 0xac100000, 12) ||
    ipv4InCidr(ip, 0xc0a80000, 16) ||
    ipv4InCidr(ip, 0x64400000, 10) ||
    ipv4InCidr(ip, 0xc0000000, 24) ||
    ipv4InCidr(ip, 0xe0000000, 4) ||
    ipv4InCidr(ip, 0xf0000000, 4)
  );
}

/** The IPv6 address as its eight 16-bit groups, or null when it is not one. */
function expandIPv6(host: string): Array<number> | null {
  let ip = host.toLowerCase().replace(/^\[|\]$/g, "");
  const v4tail = ip.match(/:(\d+\.\d+\.\d+\.\d+)$/);
  if (v4tail) {
    const n = parseIPv4(v4tail[1]);
    if (n === null) {
      return null;
    }
    ip = `${ip.slice(0, -v4tail[1].length)}${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}`;
  }
  if (ip.includes(".")) {
    return null;
  }
  const sides = ip.split("::");
  if (sides.length > 2) {
    return null;
  }
  const parseSide = (side: string) => (side === "" ? [] : side.split(":"));
  const left = parseSide(sides[0]).map((part) =>
    /^[0-9a-f]{1,4}$/.test(part) ? Number.parseInt(part, 16) : NaN,
  );
  const right = (sides.length === 2 ? parseSide(sides[1]) : []).map((part) =>
    /^[0-9a-f]{1,4}$/.test(part) ? Number.parseInt(part, 16) : NaN,
  );
  if (left.some(Number.isNaN) || right.some(Number.isNaN)) {
    return null;
  }
  if (sides.length === 2) {
    const fill = 8 - left.length - right.length;
    if (fill < 0) {
      return null;
    }
    return [...left, ...Array(fill).fill(0), ...right];
  }
  return left.length === 8 ? left : null;
}

/** Whether the IPv6 address is loopback, unspecified, unique-local, link-local or a private IPv4 inside IPv6. */
function isPrivateIPv6(host: string): boolean {
  const groups = expandIPv6(host);
  if (!groups) {
    return true;
  }
  if (groups.every((group) => group === 0)) {
    return true;
  }
  if (groups.slice(0, 7).every((group) => group === 0) && groups[7] === 1) {
    return true;
  }
  if ((groups[0] & 0xffc0) === 0xfe80) {
    return true;
  }
  if ((groups[0] & 0xfe00) === 0xfc00) {
    return true;
  }
  if ((groups[0] & 0xff00) === 0xff00) {
    return true;
  }
  const ipv4Mapped =
    groups[0] === 0 &&
    groups[1] === 0 &&
    groups[2] === 0 &&
    groups[3] === 0 &&
    groups[4] === 0 &&
    groups[5] === 0xffff;
  if (ipv4Mapped) {
    return isPrivateIPv4(((groups[6] << 16) | groups[7]) >>> 0);
  }
  const ipv4Compatible =
    groups.slice(0, 6).every((group) => group === 0) &&
    groups[6] !== 0 &&
    groups[7] !== 1;
  if (ipv4Compatible) {
    return isPrivateIPv4(((groups[6] << 16) | groups[7]) >>> 0);
  }
  return false;
}

/** Whether Carmen must not connect to this resolved address; anything that is not an IP address is blocked. */
export function isBlockedAddress(address: string): boolean {
  const host = address
    .replace(/^\[|\]$/g, "")
    .toLowerCase()
    .replace(/\.$/, "");
  const ipv4 = parseIPv4(host);
  if (ipv4 !== null) {
    return isPrivateIPv4(ipv4);
  }
  if (host.includes(":")) {
    return isPrivateIPv6(host);
  }
  return true;
}
