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
            { source: '/careers', destination: '/', permanent: true }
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
                        // Minimal dynamic CSP that allows inline styles from Tailwind/React but strictly locks down iframe framing and object execution
                        value: "frame-ancestors 'none'; object-src 'none'; base-uri 'none';"
                    }
                ],
            },
        ];
    },
};

module.exports = nextConfig;
