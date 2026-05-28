/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return {
      // Signed-out visitors see the landing page at "/" without the URL changing.
      beforeFiles: [
        { source: "/", missing: [{ type: "cookie", key: "clearvest_session" }], destination: "/landing/index.html" },
        // The standard public pages are static siblings of the landing, served at clean URLs.
        // (/explore is the app's own investment comparison page.)
        ...["pricing", "docs", "about", "contact"].map((page) => ({
          source: `/${page}`,
          destination: `/landing/${page}.html`,
        })),
      ],
    };
  },
};

export default nextConfig;
