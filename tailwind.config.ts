import type { Config } from 'tailwindcss'
import animate from 'tailwindcss-animate'

export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    container: { center: true, padding: '1rem' },
    extend: {
      // Short windows (laptops, browser zoom): compact the sidebar.
      screens: { short: { raw: '(max-height: 760px)' } },
      fontFamily: {
        sans: ['Jost', 'Outfit', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: { DEFAULT: 'hsl(var(--primary))', foreground: 'hsl(var(--primary-foreground))' },
        secondary: { DEFAULT: 'hsl(var(--secondary))', foreground: 'hsl(var(--secondary-foreground))' },
        destructive: { DEFAULT: 'hsl(var(--destructive))', foreground: 'hsl(var(--destructive-foreground))' },
        muted: { DEFAULT: 'hsl(var(--muted))', foreground: 'hsl(var(--muted-foreground))' },
        accent: { DEFAULT: 'hsl(var(--accent))', foreground: 'hsl(var(--accent-foreground))' },
        popover: { DEFAULT: 'hsl(var(--popover))', foreground: 'hsl(var(--popover-foreground))' },
        card: { DEFAULT: 'hsl(var(--card))', foreground: 'hsl(var(--card-foreground))' },
        ink: { DEFAULT: '#121216', soft: '#24242c', muted: '#8d8fa0' },
        subtle: '#f4f5fa',
        txt: { secondary: '#6e7183', tertiary: '#a2a5b5' },
        success: '#16a34a',
        warning: '#e58a00',
        danger: { DEFAULT: '#e5484d', soft: '#fdecec' },
        royal: { DEFAULT: '#1f3fd1', 50: '#eef1fd', 100: '#dce3fb', 200: '#b6c4f6', 500: '#3354e6', 600: '#1f3fd1', 700: '#1932a8' },
        canvas: '#e9ebf4',
        lavender: '#b9bccb',
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 4px)',
        sm: 'calc(var(--radius) - 8px)',
        '4xl': '2rem',
        '3xl': '1.5rem',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(18,18,23,.04), 0 12px 32px -12px rgba(31,64,209,.10)',
        card: '0 1px 2px rgba(18,18,23,.04), 0 12px 32px 0 rgba(31,64,209,.10)',
      },
    },
  },
  plugins: [animate],
} satisfies Config
