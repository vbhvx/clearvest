/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    // The sign-up page used to live at /register.
    return [{ source: '/register', destination: '/signup', permanent: true }];
  },
  async rewrites() {
    return {
      // Signed-out visitors see the landing page at "/" without the URL changing.
      beforeFiles: [
        { source: '/', missing: [{ type: 'cookie', key: 'clearvest_session' }], destination: '/landing/index.html' },
        // /explore is the in-app investment comparison once signed in; signed out it is the public catalog page.
        { source: '/explore', missing: [{ type: 'cookie', key: 'clearvest_session' }], destination: '/landing/explore.html' },
        // The other public pages are static siblings of the landing, served at clean URLs.
        ...['pricing', 'docs', 'about', 'contact'].map((page) => ({
          source: `/${page}`,
          destination: `/landing/${page}.html`,
        })),
      ],
    };
  },
};

export default nextConfig;
