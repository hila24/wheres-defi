// ה-layout הראשי — עוטף כל דף. כאן מגדירים RTL ועברית ברמת ה-<html>.
import type { Metadata } from 'next';
import { Assistant, Secular_One } from 'next/font/google';
import './globals.css';
import NavBar from '@/components/NavBar';

// שני גופנים עבריים: Assistant לגוף הטקסט, Secular One ככותרות תצוגה.
// next/font מוריד ומארח אותם מקומית בזמן ה-build — בלי בקשה חיצונית בזמן ריצה.
const assistant = Assistant({ subsets: ['hebrew', 'latin'], variable: '--font-sans', display: 'swap' });
const secularOne = Secular_One({ subsets: ['hebrew', 'latin'], weight: '400', variable: '--font-display', display: 'swap' });

export const metadata: Metadata = {
  title: 'איפה דפי בתנועה — רשת דפיברילטורים ניידים',
  description: 'מיפוי דפיברילטורים ניידים בזמן אמת מעל רשת LoRa/Meshtastic',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // dir="rtl" + lang="he" הופכים את כל האתר לעברית מימין-לשמאל כברירת מחדל.
  return (
    <html lang="he" dir="rtl" className={`${assistant.variable} ${secularOne.variable}`}>
      <body>
        <NavBar />
        <main className="max-w-6xl mx-auto px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
