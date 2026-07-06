// מערכת התפקידים: אותה אפליקציית Next רצה על 3 פורטים, וכל פורט "נעול" לתפקיד אחר
// דרך משתנה הסביבה NEXT_PUBLIC_APP_ROLE. כך אין שכפול קוד — רק תצוגה שונה לפי תפקיד.
export type AppRole = 'admin' | 'volunteer' | 'hiker';

// ברירת מחדל 'admin' — כך שהרצה על פורט יחיד עדיין חושפת את כל האתר הציבורי + האדמין.
export const APP_ROLE: AppRole = (process.env.NEXT_PUBLIC_APP_ROLE as AppRole) || 'admin';

// הגדרות לכל תפקיד: כותרת, אימוג'י, קישורי ניווט, ודף הבית של אותו תפקיד.
export const ROLE_CONFIG: Record<AppRole, { title: string; emoji: string; home: string; links: { href: string; label: string }[] }> = {
  admin: {
    title: 'איפה דפי — מערכת ומוקד',
    emoji: '🖥️',
    home: '/',
    links: [
      { href: '/', label: 'בית' },
      { href: '/distress', label: 'קריאת מצוקה' },
      { href: '/register', label: 'רישום' },
      { href: '/admin', label: 'אדמין' },
    ],
  },
  volunteer: {
    title: 'איפה דפי — מתנדב',
    emoji: '🚴',
    home: '/volunteer',
    links: [{ href: '/volunteer', label: 'אפליקציית מתנדב' }],
  },
  hiker: {
    title: 'איפה דפי — מטייל',
    emoji: '🥾',
    home: '/hiker',
    links: [{ href: '/hiker', label: 'אפליקציית מטייל' }],
  },
};

export const roleConfig = ROLE_CONFIG[APP_ROLE];
