const REQUIRED = [
  "发货单号",
  "发货单创建时间",
  "发货单状态",
  "物流单号",
  "收货仓库",
];
const STATUS = {
  待装箱发货: ["TO_PACK", "포장·발송 대기"],
  待仓库收货: ["IN_TRANSIT", "창고 입고 대기"],
  已收货: ["RECEIVED", "입고 완료"],
  已取消: ["CANCELLED", "취소"],
  部分收货: ["PARTIAL", "부분 입고"],
};
const STATUS_ORDER = [
  "TO_PACK",
  "IN_TRANSIT",
  "PARTIAL",
  "RECEIVED",
  "CANCELLED",
];
const WH_TYPE = { 大件: "대형", 前置备货: "전진 비축" };
const CITY_KO = {
  肇庆: "자오칭",
  南海: "난하이",
  顺德: "순더",
  高明: "가오밍",
  三水: "싼수이",
  东莞: "둥관",
  增城: "쩡청",
  江门: "장먼",
  清远: "칭위안",
  佛山: "포산",
  广州: "광저우",
  深圳: "선전",
  中山: "중산",
  惠州: "후이저우",
  花都: "화두",
  番禺: "판위",
};
const CARRIERS = [
  [/^KY\d+$/, "跨越速运"],
  [/^DPK\d+$/, "德邦快递"],
  [/^77\d{13}$/, "申通快递"],
];

const cell = (v) =>
  v === null || v === undefined || String(v).trim() === ""
    ? null
    : String(v).trim();

// [[发货单号, 创建时间, 状态, 物流单号, 仓库], ...] -> 화면용 행
export function normalize(accounts, lang, L) {
  const raw = accounts.flatMap((a) => a.raw.map((r) => [...r, a.id]));
  const details = Object.fromEntries(
    accounts.map((a) => [a.id, a.details || {}]),
  );
  const track = {};
  for (const r of raw) if (r[3]) track[r[3]] = (track[r[3]] || 0) + 1;
  const labels = { s: {}, t: { NORMAL: "일반" }, city: {} };
  const statusRaw = {};
  const out = raw.map(([n, c, sRaw, tr, w, a]) => {
    const st = STATUS[sRaw] || [sRaw || "미분류", sRaw || "미분류"];
    labels.s[st[0]] = st[1];
    statusRaw[st[0]] = sRaw || "";
    const m = /^(.*?)\d+号子仓(?:（(.+?)）)?$/.exec(w || "");
    const name = m ? m[1] : w || "";
    const t = m && m[2] ? m[2] : "NORMAL";
    if (t !== "NORMAL") labels.t[t] = WH_TYPE[t] || t;
    const city =
      Object.keys(CITY_KO).find((k) => name.startsWith(k)) ||
      name.slice(0, 2) ||
      "기타";
    labels.city[city] = CITY_KO[city] || "";
    const cg = tr
      ? (CARRIERS.find(([re]) => re.test(tr)) || [])[1] || null
      : null;
    return {
      n,
      a,
      c: c || "",
      d: (c || "").slice(0, 10),
      s: st[0],
      t,
      city,
      w: w || "",
      tr,
      cg,
      sc: tr ? track[tr] : 0,
      p: details[a]?.[n] || null, // 발송서 목록 화면에서 읽은 상품 정보
    };
  });
  const ord = (s) => {
    const i = STATUS_ORDER.indexOf(s);
    return i < 0 ? 5 : i;
  };
  out.sort(
    (a, b) => ord(a.s) - ord(b.s) || (a.c < b.c ? 1 : a.c > b.c ? -1 : 0),
  );

  if (lang === "zh") {
    const base = labels;
    for (const k in base.s) labels.s[k] = statusRaw[k] || k;
    for (const k in base.t) labels.t[k] = k === "NORMAL" ? L.normal : k;
    for (const k in base.city) labels.city[k] = "";
  }
  labels.a = {};
  for (const a of accounts)
    labels.a[a.id] = a.name + (a.sample ? L.sampleTag : "");
  return { rows: out, labels, statusRaw };
}
export function fromSheet(aoa, L) {
  const hi = aoa.findIndex((r) => r && r.some((v) => cell(v) === "发货单号"));
  if (hi < 0) throw new Error(L.errNoHead);
  const head = aoa[hi].map(cell);
  const missing = REQUIRED.filter((h) => !head.includes(h));
  if (missing.length) throw new Error(L.errMissing + missing.join(", "));
  const ix = REQUIRED.map((h) => head.indexOf(h));
  const all = aoa
    .slice(hi + 1)
    .map((r) => ix.map((i) => cell(r[i])))
    .filter((r) => r[0]);
  const seen = new Set(),
    raw = all.filter((r) => !seen.has(r[0]) && seen.add(r[0])); // 같은 发货单号는 첫 행만 남긴다
  const dup = all.length - raw.length;
  if (!raw.length) throw new Error(L.errNoRows);
  return { raw, dup };
}

function statusKeys(all) {
  return [
    ...STATUS_ORDER.filter((s) => all[s]),
    ...Object.keys(all).filter((s) => !STATUS_ORDER.includes(s)),
  ];
}
const cls = (s) => (STATUS_ORDER.includes(s) ? s : "");

function dayList(keys) {
  if (!keys.length) return [];
  const t0 = Date.parse(keys[0] + "T00:00:00Z"),
    t1 = Date.parse(keys[keys.length - 1] + "T00:00:00Z");
  const span = Math.round((t1 - t0) / 864e5);
  if (!(span >= 0) || span > 45) return keys;
  return Array.from({ length: span + 1 }, (_, i) =>
    new Date(t0 + i * 864e5).toISOString().slice(0, 10),
  );
}
export { statusKeys, cls, dayList, STATUS_ORDER };
