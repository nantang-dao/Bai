/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./components/**/*.{js,vue,ts}",
    "./layouts/**/*.vue",
    "./pages/**/*.vue",
    "./plugins/**/*.{js,ts}",
    "./app.vue",
    "./error.vue"
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#4F46E5',
          hover: '#4338CA',
          soft: '#EEF0FF',
          foreground: '#ffffff'
        },
        accent: {
          DEFAULT: '#4F46E5',
          foreground: '#ffffff'
        },
        background: '#F4F6FB',
        foreground: '#1A1D2E',
        card: {
          DEFAULT: '#FFFFFF',
          foreground: '#1A1D2E'
        },
        'input-bg': '#F8F9FC',
        surface: {
          DEFAULT: '#FFFFFF',
          muted: '#F8F9FC'
        },
        'text-title': '#1A1D2E',
        'text-body': '#5C6478',
        'text-placeholder': '#8B93A7',
        border: {
          DEFAULT: '#E6E9F2',
          strong: '#D5DAE8'
        },
        muted: {
          DEFAULT: '#F8F9FC',
          foreground: '#5C6478'
        },
        destructive: {
          DEFAULT: '#B91C1C',
          soft: '#FDECEC',
          foreground: '#ffffff'
        },
        success: {
          DEFAULT: '#047857',
          soft: '#E7F6EF',
          foreground: '#ffffff'
        },
        warning: {
          DEFAULT: '#B45309',
          soft: '#FFF4E5',
          foreground: '#ffffff'
        },
        info: {
          DEFAULT: '#1D4ED8',
          soft: '#E8F0FE',
          foreground: '#ffffff'
        }
      },
      fontFamily: {
        sans: ['Inter', 'PingFang SC', '-apple-system', 'BlinkMacSystemFont', 'sans-serif']
      },
      boxShadow: {
        'soft': '0 1px 2px rgba(16, 24, 40, 0.04), 0 8px 24px rgba(16, 24, 40, 0.04)',
        'soft-lg': '0 12px 32px rgba(16, 24, 40, 0.12)',
        'primary': '0 8px 20px -8px rgba(79, 70, 229, 0.45)'
      }
    }
  },
  plugins: []
}
