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
// 이미 받은 날짜 중 다시 받지 않아도 되는 날: 그날이 끝난 뒤에 받은 것만(당일에 받은 자료는 도중까지의 값이다)
export const doneDays = (list) =>
  [...dailyFiles(list)]
    .filter(([d, f]) => {
      const at = /__(\d{4}-\d\d-\d\d)-\d{9}__/.exec(f.file || "");
      return !!at && at[1] > d;
    })
    .map(([d]) => d);
// 날짜마다 계정들의 합계 한 줄. got: 자료가 있는 계정 수. total: 고른 기간(range)의 합계
export function dayTotals(stores, range) {
  const known = [...new Set(stores.flatMap((s) => [...s.days.keys()]))].sort();
  const line = (items) => {
    const r = Object.fromEntries(SUMS.map((k) => [k, addUp(items, k)]));
    return { ...r, cvr: r.uv ? r.payUv / r.uv : null };
  };
  const days = (known.length ? eachDay(known[0], known.at(-1)) : []).map(
    (d) => {
      const files = stores.map((s) => s.days.get(d)).filter(Boolean);
      return { d, got: files.length, ...line(files.flatMap((f) => f.items)) };
    },
  );
  const used = days.filter(
    (x) => x.got && (!range || (x.d >= range.from && x.d <= range.to)),
  );
  return { days, total: { got: used.length, ...line(used) } };
}
// 기간 안에서 아직 받지 않은 날짜. empty: 받아 봤지만 자료가 0건이던 날(빠진 날로 치지 않는다)
export function missingDays(list, from, to, empty = []) {
  const skip = new Set([...doneDays(list), ...empty]);
  return from && to ? eachDay(from, to).filter((d) => !skip.has(d)) : [];
}
// 다른 기간의 파일인데 내용이 같은지: 방문자가 충분한 상품의 절반 이상이 모든 값까지 같으면 같은 자료로 본다
export function sameData(a, b) {
  if (a.length >= 3 && JSON.stringify(a) === JSON.stringify(b)) return true;
  const old = new Map(b.map((x) => [x.spu, x]));
  const big = a.filter((x) => x.uv >= 20);
  const same = big.filter((x) => {
    const y = old.get(x.spu);
    return y && SUMS.every((k) => x[k] === y[k]);
  }).length;
  return same >= 3 && same >= big.length / 2;
}
