import type { Config } from 'tailwindcss';

/**
 * 设计系统：
 * - 浅色背景 #F2F2F7 / 卡片 #FFFFFF；深色背景 #000 / 卡片 #1C1C1E
 * - 品牌色沿用 iOS 系统蓝，主视觉使用蓝 → 靛蓝渐变
 * - 文本次级色提升到 #6E6E73，保证小字号在浅灰背景上的可读性
 */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          '"SF Pro Display"',
          'Inter',
          '"PingFang SC"',
          '"Helvetica Neue"',
          '"Microsoft YaHei"',
          'sans-serif',
        ],
      },
      colors: {
        ios: {
          blue: '#007AFF',
          indigo: '#5856D6',
          purple: '#AF52DE',
          green: '#34C759',
          red: '#FF3B30',
          orange: '#FF9500',
          yellow: '#FFCC00',
          teal: '#30B0C7',
          bg: '#F2F2F7',
          card: '#FFFFFF',
          darkbg: '#000000',
          darkcard: '#1C1C1E',
          darkcard2: '#2C2C2E',
          separator: 'rgba(60,60,67,0.26)',
          darkseparator: 'rgba(84,84,88,0.6)',
          secondary: '#6E6E73',
          tertiary: '#8E8E93',
          label: '#000000',
        },
        brand: {
          50: '#EDF4FF',
          100: '#D8E7FF',
          200: '#B4D2FF',
          400: '#3B9BFF',
          500: '#0A84FF',
          600: '#0071E3',
          700: '#0057B8',
        },
      },
      borderRadius: {
        card: '18px',
        btn: '12px',
        sheet: '24px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,24,40,0.04), 0 10px 28px -20px rgba(16,24,40,0.22)',
        float: '0 10px 26px -8px rgba(0,90,220,0.55)',
        hero: '0 20px 44px -22px rgba(6,58,150,0.65)',
      },
    },
  },
  plugins: [],
} satisfies Config;
