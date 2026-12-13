import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return ["/admin","/settings","/conversations","/chat","/create-listing","/favorites","/auth"].map(prefix=>({
      source: prefix+"/:path*",
      headers: [{key:"X-Robots-Tag",value:"noindex, follow"}]
    }));
  },
  async redirects() {
    return [
      {source: "/listings", destination: "/pazar", permanent: true},
      {source: "/market-intelligence", destination: "/signals", permanent: true},
      {source: "/premium", destination: "/academy/premium-vitrin", permanent: true}
    ];
  },
};

export default nextConfig;
