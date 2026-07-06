/**
 * @FilePath: /tailwind.config.js
 * @Description: Tailwind CSS 配置（class 暗色模式 + 主题色映射 CSS 变量）
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
 */

/** @type {import('tailwindcss').Config} */
export default {
  // 使用 class 策略切换暗色模式，配合 VueUse useColorMode 自动添加 .dark 类
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // 主题色全部映射到 CSS 变量，明暗主题切换无需改 Tailwind 类名
        border: 'var(--color-border)',
        bg: 'var(--color-bg)',
        'bg-soft': 'var(--color-bg-soft)',
        fg: 'var(--color-fg)',
        'fg-soft': 'var(--color-fg-soft)',
        primary: 'var(--color-primary)',
        'primary-soft': 'var(--color-primary-soft)',
      },
      borderRadius: {
        '2xl': '1rem',
      },
    },
  },
  plugins: [],
}
