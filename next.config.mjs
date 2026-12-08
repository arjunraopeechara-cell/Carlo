/** @type {import('next').NextConfig} */
// Browser safety headers on every page: no framing by other sites (clickjacking), no file-type guessing,
// no full page addresses sent to other sites, and no camera, microphone or location access.
// ponytail: no full Content-Security-Policy yet; Next's inline scripts need per-request nonces, which would turn off page caching.
const security = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: security }],
};

export default nextConfig;
