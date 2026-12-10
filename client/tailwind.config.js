/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: 'var(--text)',
        canvas: 'var(--background)',
        river: 'var(--primary)',
        'river-soft': 'var(--primary-soft)',
        alert: 'var(--accent)',
        'alert-soft': 'var(--accent-soft)'
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace']
      }
    }
  },
  plugins: []
};
