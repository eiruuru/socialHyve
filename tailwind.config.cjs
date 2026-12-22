const hivePalette = require('./hive-palette.cjs');

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Outfit', 'system-ui', 'sans-serif'],
        sans: ['Manrope', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
        'hyve-sm': 'var(--r-sm)',
        'hyve-md': 'var(--r-md)',
        'hyve-lg': 'var(--r-lg)',
        'hyve-full': 'var(--r-full)',
      },
      boxShadow: {
        'hyve-sm': 'var(--shadow-sm)',
        'hyve-md': 'var(--shadow-md)',
        'hyve-lg': 'var(--shadow-lg)',
      },
      transitionTimingFunction: {
        hive: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      },
      colors: {
        ...hivePalette,
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        sidebar: {
          DEFAULT: 'hsl(var(--sidebar-background))',
          foreground: 'hsl(var(--sidebar-foreground))',
          primary: 'hsl(var(--sidebar-primary))',
          accent: 'hsl(var(--sidebar-accent))',
          border: 'hsl(var(--sidebar-border))',
        },
        // Plain values so opacity modifiers such as bg-ink/80 work. Keep in step with index.css.
        honey: {
          DEFAULT: '#F8C025',
          dark: '#8A5C00',
          light: '#FEF0C7',
        },
        ink: {
          DEFAULT: '#231F20',
          soft: '#2E292A',
        },
        paper: {
          DEFAULT: '#FFF8F0',
          alt: '#F6EEE3',
        },
        neutral: {
          50: '#FFFCF8',
          100: '#F6EEE3',
          200: '#E9DECF',
          300: '#D6C8B3',
          400: '#A4957F',
          500: '#75695A',
          600: '#5D5142',
          700: '#40382F',
          800: '#2E292A',
          900: '#231F20',
          950: '#231F20',
        },
        coral: { DEFAULT: '#C24A37', ...hivePalette.coral },
        moss: { DEFAULT: '#3B7136', pale: '#E7F2E4' },
        rust: { DEFAULT: '#A3422A', pale: '#F5E1DB' },
        status: {
          draft: 'var(--s-draft)',
          pending: 'var(--s-pending)',
          approved: 'var(--s-approved)',
          changes: 'var(--s-changes)',
          scheduled: 'var(--s-scheduled)',
          published: 'var(--s-published)',
        },
        platform: {
          fb: 'var(--fb)',
        },
      },
      keyframes: {
        'page-in': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'none' },
        },
        'progress-indeterminate': {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(400%)' },
        },
      },
      animation: {
        'page-in': 'page-in 200ms cubic-bezier(0.2, 0.8, 0.2, 1)',
        'progress-indeterminate': 'progress-indeterminate 1.2s ease-in-out infinite',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
