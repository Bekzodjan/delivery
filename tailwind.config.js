/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,jsx}",
    "./src/components/**/*.{js,jsx}",
    "./src/app/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#f35c2b',
          hover: '#df4d1e',
          light: '#fff5e9',
          tag: '#ffe7d2',
          tagText: '#a94320',
        },
        dark: {
          DEFAULT: '#202d28',
          text: '#202d28',
        },
        muted: {
          DEFAULT: '#748079',
          light: '#65716a',
        },
        border: {
          DEFAULT: '#e9ede9',
        },
        bgLight: '#f7f8f5',
        success: '#237451',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(-4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pageEnter: {
          '0%': { opacity: '0.4', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        heroSlideUp: {
          '0%': { opacity: '0', transform: 'translateY(32px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        heroImagePop: {
          '0%': { opacity: '0', transform: 'scale(0.90) translateY(24px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        badgeFloat: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        badgePulse: {
          '0%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.22)' },
          '100%': { transform: 'scale(1)' },
        },
        cartBounce: {
          '0%': { transform: 'scale(1)' },
          '35%': { transform: 'scale(1.25) rotate(-3deg)' },
          '65%': { transform: 'scale(0.95) rotate(2deg)' },
          '100%': { transform: 'scale(1) rotate(0deg)' },
        },
        revealCard: {
          '0%': { opacity: '0', transform: 'translateY(24px) scale(0.98)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
      },
      animation: {
        float: 'float 4s ease-in-out infinite',
        'fade-in': 'fadeIn 0.25s ease-out forwards',
        'in': 'fadeIn 0.25s ease-out forwards',
        'page-enter': 'pageEnter 0.5s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'hero-title': 'heroSlideUp 0.7s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'hero-desc': 'heroSlideUp 0.7s cubic-bezier(0.16, 1, 0.3, 1) 0.15s forwards',
        'hero-cta': 'heroSlideUp 0.7s cubic-bezier(0.16, 1, 0.3, 1) 0.28s forwards',
        'hero-stats': 'heroSlideUp 0.7s cubic-bezier(0.16, 1, 0.3, 1) 0.38s forwards',
        'hero-img': 'heroImagePop 0.9s cubic-bezier(0.16, 1, 0.3, 1) 0.2s forwards',
        'badge-float': 'badgeFloat 4.5s ease-in-out infinite',
        'badge-pulse': 'badgePulse 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
        'cart-bounce': 'cartBounce 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)',
        'reveal': 'revealCard 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards',
      },
    },
  },
  plugins: [],
};
