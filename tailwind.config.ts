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
                    navy: '#0A111C',      /* Deep institutional navy */
                    slate: '#162032',     /* Muted structural navy */
                    blue: '#1A2942',      /* Accent navy background */
                    accent: '#059669',    /* Restrained emerald green for accents */
                    light: '#F8FAFC',     /* Clean white/light surface base */
                    muted: '#64748B',     /* Professional muted text */
                    border: '#E2E8F0',    /* Subtle structural border */
                },
                silver: {
                    light: '#F1F5F9',     /* Highlight silver */
                    DEFAULT: '#94A3B8',   /* Base metallic */
                    dark: '#475569',      /* Engraved shadow silver */
                },
                /* CRM dark theme tokens */
                crm: {
                    bg: '#0a0f1a',
                    surface: '#0f172a',
                    'surface-elevated': '#1e293b',
                    border: '#1e293b',
                    'border-hover': '#334155',
                },
            },
            maxWidth: {
                '8xl': '88rem',
            },
        },
    },
    plugins: [],
};
