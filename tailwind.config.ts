/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        './app/**/*.{js,ts,jsx,tsx,mdx}',
        './components/**/*.{js,ts,jsx,tsx,mdx}',
    ],
    theme: {
        extend: {
            fontFamily: {
                sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
            },
            colors: {
                brand: {
                    navy: '#0A1628',
                    slate: '#1E2D45',
                    blue: '#1A4F8A',
                    accent: '#2563EB',
                    light: '#EFF4FB',
                    muted: '#6B7A90',
                    border: '#D1DCF0',
                },
                gold: {
                    DEFAULT: '#C9A84C',
                    light: '#F5E9C3',
                },
            },
            maxWidth: {
                '8xl': '88rem',
            },
        },
    },
    plugins: [],
};
