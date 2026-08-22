// עזרי תצוגה טהורים (בלי React ובלי Leaflet).
// חשוב שהם יֵשבו כאן ולא בקומפוננטת המפה: קומפוננטות המפה נטענות עם ssr:false
// כי Leaflet ניגש ל-window בזמן הייבוא. ייבוא *ערך* מהן לתוך דף היה גורר את Leaflet
// לרינדור בשרת ומפיל את הדף (ייבוא טיפוסים בלבד נמחק בקומפילציה ולכן בטוח).

// גיל השידור בשפה קריאה. "לפני 69120 דק׳" הוא מספר שאף אחד לא מפענח.
export function formatAge(seconds: number): string {
  if (seconds < 90) return 'לפני פחות מדקה';
  const min = Math.round(seconds / 60);
  if (min < 60) return `לפני ${min} דק׳`;
  const hours = Math.round(min / 60);
  if (hours < 24) return `לפני ${hours} שע׳`;
  const days = Math.round(hours / 24);
  return `לפני ${days} ימים`;
}
