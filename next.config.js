/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async headers() {
    const privateRoutes = [
      "/admin",
      "/settings",
      "/conversations",
      "/chat",
      "/create-listing",
      "/favorites",
      "/auth",
      "/qr-login",
      "/my-listings",
      "/notifications",
      "/payment",
      "/ticaret",
      "/support/my-tickets",
      "/support/:id",
    ];
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(self), payment=(), usb=()" },
          { key: "Content-Security-Policy", value: "object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; upgrade-insecure-requests" },
        ],
      },
      ...privateRoutes.map((prefix) => ({
        source: prefix + "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }],
      })),
      ...["/profile", "/404"].map((source) => ({
        source,
        headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }],
      })),
    ];
  },
  async redirects() {
    return [
      { source: "/listings", destination: "/pazar", permanent: true },
      { source: "/listing", destination: "/pazar", permanent: true },
      {
        source: "/market-intelligence",
        destination: "/signals",
        permanent: true,
      },
      {
        source: "/premium",
        destination: "/academy/premium-vitrin",
        permanent: true,
      },
    ];
  },
};

module.exports = nextConfig;
