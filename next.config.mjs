/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // PDFKit and fontkit load font files from node_modules at runtime, which the
  // bundler must leave external.
  serverExternalPackages: ["pdfkit", "fontkit"],
  outputFileTracingIncludes: {
    "/**/*": [
      "./node_modules/@fontsource/noto-sans-sc/files/noto-sans-sc-chinese-simplified-400-normal.woff2",
      "./node_modules/@fontsource/noto-sans-sc/files/noto-sans-sc-chinese-simplified-400-normal.woff"
    ]
  },
  async headers() {
    // The dev overlay evaluates injected script, so the strict policy is only
    // applied to a production build.
    if (process.env.NODE_ENV !== "production") return [];

    const csp = [
      "default-src 'self'",
      // Next.js injects inline bootstrap scripts; styles are authored inline by
      // the design system. Neither is allowed to load code from a third party.
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      // Attachment previews use inline data URLs and short-lived signed URLs on
      // the object-storage host.
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "form-action 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'"
    ].join("; ");

    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" }
        ]
      }
    ];
  },
  async redirects() {
    return [
      { source: "/preview", destination: "/", permanent: false },
      { source: "/preview/client", destination: "/client", permanent: false },
      { source: "/preview/client/:path*", destination: "/client/:path*", permanent: false },
      { source: "/preview/admin", destination: "/admin", permanent: false },
      { source: "/preview/admin/:path*", destination: "/admin/:path*", permanent: false }
    ];
  }
};

export default nextConfig;
