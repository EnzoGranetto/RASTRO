import type { Config } from 'tailwindcss';

export default {
  content: ['./src/app/**/*.{ts,tsx}', './src/componentes/**/*.{ts,tsx}'],
  theme: {
    extend: {
      screens: {
        // Ponto em que a grade de 5 colunas degrada para lista vertical.
        grade: '900px',
      },
      colors: {
        papel: 'var(--papel)',
        superficie: 'var(--superficie)',
        tinta: 'var(--tinta)',
        'tinta-fraca': 'var(--tinta-fraca)',
        linha: 'var(--linha)',
        marca: 'var(--marca)',
      },
      fontFamily: {
        display: ['var(--fonte-display)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['var(--fonte-corpo)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['var(--fonte-mono)', 'ui-monospace', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
} satisfies Config;
