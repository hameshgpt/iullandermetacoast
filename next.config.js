/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: true,
    async redirects() {
        return [
            { source: '/login', destination: '/auth', permanent: true },
            { source: '/signin', destination: '/auth', permanent: true },
            { source: '/services', destination: '/', permanent: true },
            { source: '/about', destination: '/', permanent: true },
            { source: '/get-started', destination: '/apply', permanent: true },
            { source: '/apply-now', destination: '/apply', permanent: true },
            { source: '/join', destination: '/apply', permanent: true },
            { source: '/career', destination: '/apply', permanent: true },
            { source: '/careers', destination: '/', permanent: true },
            { source: '/earnings', destination: '/commissions', permanent: false },
            { source: '/leaderboard', destination: '/leaderboards', permanent: false }
        ];
    },
    async headers() {
        return [
            {
                source: '/(.*)',
                headers: [
                    {
                        key: 'X-Frame-Options',
                        value: 'DENY',
                    },
                    {
                        key: 'X-Content-Type-Options',
                        value: 'nosniff',
                    },
                    {
                        key: 'Referrer-Policy',
                        value: 'strict-origin-when-cross-origin',
                    },
                    {
                        key: 'Strict-Transport-Security',
                        value: 'max-age=63072000; includeSubDomains; preload',
                    },
                    {
                        key: 'Permissions-Policy',
                        value: 'camera=(), microphone=(), geolocation=()',
                    },
                    {
                        key: 'Content-Security-Policy',
                        // Upgraded Pragmatic CSP: Default to self, explicit tracking domains, blocks unapproved framing/objects/base tracking. 
                        // Note: 'unsafe-inline' for scripts remains temporarily required due to inline FBQ event pushes. Next iteration: Strict nonce enforcement via Next.js Middleware.
                        value: "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://connect.facebook.net; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://www.facebook.com; connect-src 'self' https://vitals.vercel-insights.com; font-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self';"
                    }
                ],
            },
        ];
    },
};

module.exports = nextConfig;
