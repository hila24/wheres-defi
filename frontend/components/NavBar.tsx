// סרגל ניווט עליון — מותאם לתפקיד (admin רואה את כל הקישורים; מתנדב/מטייל רואים אפליקציה ממוקדת).
import Link from 'next/link';
import { roleConfig } from '@/lib/role';

export default function NavBar() {
  return (
    <nav className="bg-white border-b shadow-sm">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-6">
        <Link href={roleConfig.home} className="font-bold text-lg text-emergency">
          {roleConfig.emoji} {roleConfig.title}
        </Link>
        <div className="flex gap-4 text-sm">
          {roleConfig.links.map((l) => (
            <Link key={l.href} href={l.href} className="text-slate-600 hover:text-lora transition-colors">
              {l.label}
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
}
