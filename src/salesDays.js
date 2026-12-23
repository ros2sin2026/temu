// 매출 파일은 기간 합계라, 시작일과 종료일이 같은 파일만 '그날의 매출'이다.
export const span = (f) => {
  const m = /^(\d{4}-\d\d-\d\d)~(\d{4}-\d\d-\d\d)$/.exec(f?.period || "");
  return m ? [m[1], m[2]] : null;
};
export const isDaily = (f) => {
  const s = span(f);
  return !!s && s[0] === s[1];
};
export function eachDay(from, to) {
  const out = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += 86400000)
    out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}
// 날짜 -> 그날 파일(여러 번 받았으면 마지막 것). 목록은 수집 시각 순서다.
export function dailyFiles(list = []) {
  const out = new Map();
  for (const f of list) if (f.rows && isDaily(f)) out.set(span(f)[0], f);
  return out;
}
const SUMS = ["amount", "qty", "uv", "clickUv", "payUv"];
export const addUp = (items, k) => items.reduce((n, x) => n + (x[k] || 0), 0);
// 여러 날의 파일을 SPU별로 더한다. 비율은 더하지 않고 다시 계산한다.
export function mergeDays(files) {
  const by = new Map();
  for (const f of files)
    for (const x of f.items) {
      const r = by.get(x.spu);
      if (!r) by.set(x.spu, { ...x });
      else for (const k of SUMS) r[k] = (r[k] || 0) + (x[k] || 0);
    }
  return [...by.values()].map((r) => ({
    ...r,
    ctr: r.uv ? (r.clickUv || 0) / r.uv : null,
    cvr: r.uv ? (r.payUv || 0) / r.uv : null,
  }));
}
