/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Fraunces"', 'Georgia', 'serif'],
      },
      colors: {
        cream: {
          50: '#FDFBF5',
          100: '#FAF6EA',
          200: '#F4EDDA',
          300: '#EAE0C4',
        },
        leaf: {
          50: '#F0F9F0',
          100: '#DCEFDC',
          200: '#BBDFBB',
          300: '#8FC98F',
          400: '#5FAF63',
          500: '#3E9347',
          600: '#2C7536',
          700: '#245D2D',
          800: '#1F4A27',
          900: '#1A3D22',
          950: '#0E2414',
        },
        soil: {
          500: '#A97B4F',
          600: '#8C6239',
          700: '#6F4D2C',
        },
        sun: {
          100: '#FFF3D6',
          500: '#F2A71B',
          600: '#D98E0A',
        },
        chilli: {
          100: '#FDE5E2',
          500: '#D9534A',
          600: '#B8402F',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(26,61,34,0.06), 0 8px 24px -12px rgba(26,61,34,0.18)',
        'card-lift': '0 2px 4px rgba(26,61,34,0.08), 0 16px 32px -12px rgba(26,61,34,0.28)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pulse-ring': {
          '0%': { transform: 'scale(1)', opacity: '0.55' },
          '100%': { transform: 'scale(1.9)', opacity: '0' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.4s ease-out both',
        'pulse-ring': 'pulse-ring 1.4s ease-out infinite',
      },
    },
  },
  plugins: [],
};
