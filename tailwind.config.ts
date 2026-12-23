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
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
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
        ink: { DEFAULT: '#37352f', soft: '#4a4843', muted: '#9b9a97' },
        subtle: '#f7f7f5',
        hover: '#efefed',
        callout: '#f1f1ef',
        txt: { secondary: '#787774', tertiary: '#a5a29c' },
        success: '#448361',
        warning: '#cb912f',
        danger: { DEFAULT: '#d44c47', soft: '#fdebec' },
        royal: { DEFAULT: '#1f3fd1', 50: '#eef1fd', 100: '#dce3fb', 200: '#b6c4f6', 500: '#3354e6', 600: '#1f3fd1', 700: '#1932a8' },
        canvas: '#ffffff',
        lavender: '#b9bccb',
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 4px)',
        sm: 'calc(var(--radius) - 8px)',
        // Notion-style: small radii everywhere (overrides Tailwind's defaults too).
        '4xl': '0.625rem',
        '3xl': '0.5rem',
        '2xl': '0.5rem',
        xl: '0.375rem',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(15,15,15,.04)',
        card: 'rgba(15,15,15,.05) 0 0 0 1px, rgba(15,15,15,.1) 0 3px 6px, rgba(15,15,15,.2) 0 9px 24px',
      },
    },
  },
  plugins: [animate],
} satisfies Config
