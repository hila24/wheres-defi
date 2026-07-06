/** @type {import('next').NextConfig} */
// קונפיגורציית Next בסיסית.
// reactStrictMode מכבה במכוון: ב-dev הוא מרנדר רכיבים פעמיים כדי לחשוף באגים,
// אבל אתחול המפה של react-leaflet אינו idempotent וזורק "Map container is already
// initialized" באתחול כפול. כיבוי משפיע רק על dev; ה-build לפרודקשן אינו מושפע.
const nextConfig = {
  reactStrictMode: false,
  // כל תפקיד רץ עם תיקיית build נפרדת (NEXT_DIST_DIR) — אחרת 3 שרתי הפיתוח (3000/3001/3002)
  // היו כותבים לאותה תיקיית .next ודורסים זה את זה (מה שגורם ל-404 אקראיים).
  distDir: process.env.NEXT_DIST_DIR || '.next',
};

module.exports = nextConfig;
