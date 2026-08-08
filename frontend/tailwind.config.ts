import type { Config } from 'tailwindcss';

// Tailwind סורק את הקבצים האלה כדי לדעת אילו מחלקות CSS לייצר (tree-shaking).
// אם נמחק נתיב מכאן — מחלקות שבשימוש באותם קבצים לא ייווצרו והעיצוב יישבר.
const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // צבעי המותג — אדום חירום ותכלת LoRa.
        emergency: '#dc2626',
        lora: '#0ea5e9',
      },
      fontFamily: {
        // הגופנים נטענים ב-layout.tsx ומוזרקים כמשתני CSS.
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'var(--font-sans)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
