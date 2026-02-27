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
                    navy: '#060E1A',      /* Darker, deeper navy base */
                    slate: '#122238',     /* Secondary navy for slightly lighter elements */
                    blue: '#1A3359',      /* Accent navy background */
                    accent: '#94A3B8',    /* Metallic Silver Accent (replaces bright blue) */
                    light: '#F8FAFC',     /* Lightest silver-gray for backgrounds */
                    muted: '#64748B',     /* Slate gray for muted text */
                    border: '#CBD5E1',    /* Silver border */
                },
                silver: {
                    light: '#E2E8F0',     /* Highlight silver */
                    DEFAULT: '#94A3B8',   /* Base metallic */
                    dark: '#475569',      /* Engraved shadow silver */
                },
            },
            maxWidth: {
                '8xl': '88rem',
            },
        },
    },
    plugins: [],
};
