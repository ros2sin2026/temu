const DAY = 86400000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);
function months(from, to) {
  const out = [];
  let [y, m] = from.split("-").map(Number);
  for (let k = from; k <= to; ) {
    out.push(k);
    if (++m > 12) [y, m] = [y + 1, 1];
    k = y + "-" + String(m).padStart(2, "0");
  }
  return out;
}
// 도표에 그릴 칸: 월별은 첫 달~마지막 달, 일별은 고른 달(없으면 최근 31일). 빈 칸도 0으로 둔다.
export function dateSlots(dates, unit, picked) {
  const sorted = dates.filter((d) => /^\d{4}-\d\d-\d\d/.test(d)).sort();
  if (!sorted.length) return [];
  const last = sorted.at(-1).slice(0, 10);
  if (unit === "month") return months(sorted[0].slice(0, 7), last.slice(0, 7));
  const out = [];
  if (picked) {
    const month = picked.slice(0, 7);
    for (let t = Date.parse(month + "-01"); iso(t).startsWith(month); t += DAY)
      out.push(iso(t));
  } else
    for (let i = 30; i >= 0; i--) out.push(iso(Date.parse(last) - i * DAY));
  return out;
}
