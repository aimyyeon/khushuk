import type { Config } from 'tailwindcss';
import tailwindcssRtl from 'tailwindcss-rtl';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        arabic: ['"Amiri"', '"Scheherazade New"', 'serif'],
        'arabic-display': ['"Scheherazade New"', '"Amiri"', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      colors: {
        fiqh: {
          rukun: '#DC2626',
          abad: '#2563EB',
          haiat: '#059669',
          wajib: '#B45309',
        },
        khusyuk: {
          primary: '#0F766E',
          'primary-dark': '#115E59',
          surface: '#F8FAFC',
          card: '#FFFFFF',
          accent: '#D97706',
        },
      },
    },
  },
  plugins: [tailwindcssRtl],
};

export default config;
