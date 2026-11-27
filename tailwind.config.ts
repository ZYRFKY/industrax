import type { Config } from 'tailwindcss'

export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    container: { center: true, padding: '1.5rem', screens: { '2xl': '1400px' } },
    extend: {
      colors: {
        navy: '#101B2A',
        surface: {
          DEFAULT: '#172536',
          raised: '#203449',
          deep: '#0C1420',
        },
        accent: {
          DEFAULT: '#20B8A5',
          soft: '#1B9C8C',
          dim: 'rgba(32,184,165,0.12)',
        },
        safe: '#22C55E',
        warn: '#F59E0B',
        danger: '#EF4444',
        ink: {
          DEFAULT: '#E7EEF6',
          muted: '#94A3B8',
          faint: '#64748B',
        },
        canvas: '#F4F7FA',
        border: {
          DEFAULT: 'rgba(148,163,184,0.16)',
          strong: 'rgba(148,163,184,0.28)',
        },
        background: '#0C1420',
        foreground: '#E7EEF6',
        muted: { DEFAULT: '#94A3B8', foreground: '#94A3B8' },
        card: { DEFAULT: '#172536', foreground: '#E7EEF6' },
        popover: { DEFAULT: '#172536', foreground: '#E7EEF6' },
        primary: { DEFAULT: '#20B8A5', foreground: '#06201D' },
        secondary: { DEFAULT: '#203449', foreground: '#E7EEF6' },
        destructive: { DEFAULT: '#EF4444', foreground: '#fff' },
        input: 'rgba(148,163,184,0.22)',
        ring: '#20B8A5',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['"Archivo"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      letterSpacing: {
        label: '0.12em',
      },
      borderRadius: {
        lg: '0.625rem',
        md: '0.5rem',
        sm: '0.375rem',
      },
      boxShadow: {
        panel: '0 1px 0 0 rgba(255,255,255,0.03) inset, 0 18px 40px -24px rgba(0,0,0,0.65)',
        lift: '0 24px 60px -30px rgba(2,8,20,0.8)',
      },
      backgroundImage: {
        grid: 'linear-gradient(to right, rgba(148,163,184,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.07) 1px, transparent 1px)',
      },
      backgroundSize: { grid: '48px 48px' },
      keyframes: {
        'pulse-ring': {
          '0%': { boxShadow: '0 0 0 0 rgba(239,68,68,0.45)' },
          '70%': { boxShadow: '0 0 0 10px rgba(239,68,68,0)' },
          '100%': { boxShadow: '0 0 0 0 rgba(239,68,68,0)' },
        },
        'slide-up': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
      },
      animation: {
        'pulse-ring': 'pulse-ring 2.2s ease-out infinite',
        'slide-up': 'slide-up 0.25s ease-out both',
        shimmer: 'shimmer 1.6s infinite',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
} satisfies Config
