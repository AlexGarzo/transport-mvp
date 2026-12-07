import type { Config } from 'tailwindcss'
import tailwindcssAnimate from 'tailwindcss-animate'

export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    fontSize: {
      '2xs': ['0.875rem', { lineHeight: '1.25rem' }],
      xs: ['1rem', { lineHeight: '1.5rem' }],
      sm: ['1.125rem', { lineHeight: '1.75rem' }],
      base: ['1.25rem', { lineHeight: '1.75rem' }],
      lg: ['1.375rem', { lineHeight: '2rem' }],
      xl: ['1.5rem', { lineHeight: '2rem' }],
      '2xl': ['1.75rem', { lineHeight: '2.25rem' }],
      '3xl': ['2.125rem', { lineHeight: '2.5rem' }],
      '4xl': ['2.5rem', { lineHeight: '2.75rem' }],
      '5xl': ['3.25rem', { lineHeight: '1.1' }],
      '6xl': ['4rem', { lineHeight: '1' }],
      '7xl': ['4.75rem', { lineHeight: '1' }],
      '8xl': ['6.25rem', { lineHeight: '1' }],
      '9xl': ['8.25rem', { lineHeight: '1' }],
    },
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        brand: {
          primary: '#1E40AF',
          secondary: '#0EA5E9',
          accent: '#7C3AED',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
    },
  },
  plugins: [tailwindcssAnimate],
} satisfies Config
