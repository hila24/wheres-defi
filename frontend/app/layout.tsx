// ה-layout הראשי — עוטף כל דף. כאן מגדירים RTL ועברית ברמת ה-<html>.
import type { Metadata } from 'next';
import './globals.css';
import NavBar from '@/components/NavBar';

export const metadata: Metadata = {
  title: 'איפה דפי בתנועה — רשת דפיברילטורים ניידים',
  description: 'מיפוי דפיברילטורים ניידים בזמן אמת מעל רשת LoRa/Meshtastic',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // dir="rtl" + lang="he" הופכים את כל האתר לעברית מימין-לשמאל כברירת מחדל.
  return (
    <html lang="he" dir="rtl">
      <body>
        <NavBar />
        <main className="max-w-6xl mx-auto px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
