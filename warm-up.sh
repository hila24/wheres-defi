#!/bin/bash
# מחמם את כל ארבעת שירותי Render לפני הדגמה חיה.
# בתוכנית החינמית שירות שלא קיבל בקשה 15 דק' נכבה, וההתעוררות לוקחת ~40 שנ'.
# הרצה: bash warm-up.sh   (כ-2 דקות לפני שמציגים)
URLS=(
  "https://wheres-defi.onrender.com/api/health"
  "https://wheres-defi-web.onrender.com/"
  "https://wheres-defi-1.onrender.com/volunteer"
  "https://wheres-defi-hiker.onrender.com/hiker"
)
echo "מעיר ${#URLS[@]} שירותים במקביל…"
for u in "${URLS[@]}"; do
  ( t0=$(date +%s)
    code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 180 "$u")
    printf "  %-52s HTTP %s  (%ss)\n" "${u#https://}" "$code" "$(( $(date +%s) - t0 ))" ) &
done
wait
echo "✅ כולם ערים. שומרים אותם ערים בלחיצה כלשהי כל 15 דקות."
