import { dailyFiles, missingDays } from "./salesDays.js";

// 저장된 파일 이름 -> 판매점, 수집 일시(한국 시간), 매출 기간
export function savedFile(file) {
  const m =
    /^(.+)__(\d{4}-\d\d-\d\d)-(\d\d)(\d\d)(\d\d)\d{3}(?:__(.+))?\.(?:xlsx|json)$/.exec(
      file,
    );
  return m
    ? { name: m[1], at: `${m[2]} ${m[3]}:${m[4]}:${m[5]}`, period: m[6] || "" }
    : null;
}
// 날짜·시각 글자들의 가장 이른 날과 늦은 날
export function dateRange(values) {
  const days = values
    .map((v) => String(v || "").slice(0, 10))
    .filter((d) => /^\d{4}-\d\d-\d\d$/.test(d))
    .sort();
  return { from: days[0] || "", to: days.at(-1) || "" };
}
// 발송서는 생성일, 상품은 등록일(创建时间) 범위
export const createdRange = (raw = []) => dateRange(raw.map((r) => r[1]));
export const productRange = (items = []) => dateRange(items.map((x) => x.c));
// 이어지는 날짜를 [처음, 끝] 구간으로 묶는다
export function dayRuns(days) {
  const runs = [];
  for (const d of days) {
    const last = runs.at(-1);
    if (last && Date.parse(d) - Date.parse(last[1]) === 86400000) last[1] = d;
    else runs.push([d, d]);
  }
  return runs;
}
// 판매점 하나의 매출: 하루씩 받은 날짜가 어디부터 어디까지인지, 그 뒤 어제까지 빠진 날은 언제인지
export function salesRange(files, yesterday, empty = []) {
  const days = [...dailyFiles(files).keys()].sort();
  return {
    from: days[0] || "",
    to: days.at(-1) || "",
    days: days.length,
    missing: missingDays(files, days[0], yesterday, empty),
  };
}
