/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{vue,js,ts}'
  ],
  theme: {
    extend: {
      colors: {
        // 主题强调色
        accent: '#10B981',
        'accent-light': '#34D399',
        'accent-dark': '#059669',
        // 面板色
        panel: '#F5F5F7',
        // 文本色
        'text-primary': '#1a1a1a',
        'text-secondary': '#666',
        'text-muted': '#999'
      },
      fontFamily: {
        serif: ['Noto Serif SC', 'serif'],
        sans: ['Noto Sans SC', 'sans-serif']
      },
      // 自定义间距
      spacing: {
        '4.5': '1.125rem',
        '18': '4.5rem'
      },
      // 自定义阴影
      boxShadow: {
        'book': '0 1px 3px rgba(0,0,0,0.05)',
        'book-hover': '0 4px 12px rgba(0,0,0,0.08)',
        'panel': '0 -1px 0 rgba(0,0,0,0.04)',
        'modal': '0 8px 30px rgba(0,0,0,0.12)'
      },
      // 自定义动画
      animation: {
        'fade-in': 'aFade 0.3s ease-out',
        'slide-up': 'aUp 0.3s ease-out',
        'slide-right': 'aRight 0.3s ease-out',
        'scale-in': 'aScale 0.3s ease-out'
      },
      // 自定义过渡
      transitionTimingFunction: {
        'smooth': 'cubic-bezier(0.25, 0.46, 0.45, 0.94)'
      },
      // 自定义网格
      gridTemplateColumns: {
        'book': 'repeat(auto-fill, minmax(140px, 1fr))'
      }
    }
  },
  plugins: []
}
