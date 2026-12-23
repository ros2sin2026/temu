import React, { useMemo, useRef, useState } from "react";
import { PRODUCT_STATUS, PRODUCT_ORDER, PRICE_STATUS } from "./productStatus";
import { ProductDates } from "./ProductDates";

// 상품 상태 색은 발송서 상태 색을 빌려 쓴다
const COLOR = {
  ON_SALE: "RECEIVED",
  UNPUBLISHED: "TO_PACK",
  ENDED: "CANCELLED",
};
const statusOf = (raw) => (PRODUCT_STATUS[raw] || [raw || "?"])[0];
const spec = (s) => s.split(/[：:]/).slice(1).join(":") || s;
const won = (n) =>
  n == null ? "–" : n.toLocaleString("en-US", { maximumFractionDigits: 2 });

// SKU 행을 SKC(상품 1개 = 색·규격 묶음) 단위로 묶는다
function group(items) {
  const map = new Map();
  for (const it of items) {
    const key = it.a + "|" + (it.skc || it.spu);
    let g = map.get(key);
    if (!g) {
      g = { key, ...it, skus: [], sts: new Set() };
      map.set(key, g);
    }
    g.skus.push(it);
    g.sts.add(statusOf(it.st));
  }
  return [...map.values()].map((g) => {
    const prices = g.skus.map((s) => s.price).filter((p) => p != null);
    return {
      ...g,
      s: PRODUCT_ORDER.find((s) => g.sts.has(s)) || [...g.sts][0],
      pmin: prices.length ? Math.min(...prices) : null,
      pmax: prices.length ? Math.max(...prices) : null,
      text: [g.title, g.spu, g.skc, g.skcNo, g.cat]
        .concat(g.skus.flatMap((s) => [s.sku, s.skuNo, s.s1, s.s2]))
        .join(" ")
        .toLowerCase(),
    };
  });
}

export default function Products({
  items,
  files,
  labels,
  multi,
  L,
  lang,
  target,
  onUpload,
  onCollect,
  connected,
  readOnly,
  canUpload,
  showFiles,
  busy,
}) {
  const P = L.prod;
  const ko = lang === "ko";
  const all = useMemo(() => group(items), [items]);
  const [st, setSt] = useState([]),
    [cat, setCat] = useState(""),
    [q, setQ] = useState(""),
    [open, setOpen] = useState(() => new Set()),
    [sort, setSort] = useState(["c", -1]),
    [when, setWhen] = useState(""), // 등록일 필터: "2026-11" 또는 "2026-11-05"
    [unit, setUnit] = useState("month"),
    [mode, setMode] = useState("skc"); // skc: 상품(SKC)별, sku: SKU별 한 줄씩
  const input = useRef();
  const stLabel = (s) =>
    ko
      ? (Object.values(PRODUCT_STATUS).find(([k]) => k === s) || [, s])[1]
      : Object.keys(PRODUCT_STATUS).find((k) => PRODUCT_STATUS[k][0] === s) ||
        s;
  const cats = useMemo(() => {
    const m = {};
    for (const g of all) m[g.cat] = (m[g.cat] || 0) + 1;
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [all]);
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const inSt = (x) => !st.length || st.includes(x.s);
  const inWhen = (x) => x.c.startsWith(when);
  // 상태 카드·도표가 자기 조건을 뺀 나머지 조건의 수를 보여 주도록 단계별로 거른다
  const found = all.filter(
    (g) => (!cat || g.cat === cat) && words.every((w) => g.text.includes(w)),
  );
  const base = found.filter(inWhen);
  const list = base.filter(inSt);
  const [key, dir] = sort;
  const val = (g) =>
    key === "s"
      ? PRODUCT_ORDER.indexOf(g.s)
      : key === "n"
        ? g.skus.length
        : key === "p"
          ? (g.pmin ?? -1)
          : g[key] || "";
  list.sort((a, b) => dir * (val(a) < val(b) ? -1 : val(a) > val(b) ? 1 : 0));
  // SKU별 보기: 검색어는 SKU 한 줄 기준으로 다시 거른다
  const skuRows = found
    .flatMap((g) =>
      g.skus.map((x) => ({
        ...x,
        g,
        s: statusOf(x.st),
        key: g.key + "|" + x.sku,
      })),
    )
    .filter((x) =>
      words.every((w) =>
        [x.title, x.spu, x.skc, x.sku, x.skcNo, x.skuNo, x.s1, x.s2, x.cat]
          .join(" ")
          .toLowerCase()
          .includes(w),
      ),
    );
  const flat = skuRows.filter((x) => inWhen(x) && inSt(x));
  if (mode === "sku" && key)
    flat.sort((a, b) => {
      const v = (x) =>
        key === "s"
          ? PRODUCT_ORDER.indexOf(x.s)
          : key === "p"
            ? (x.price ?? -1)
            : key === "n"
              ? x.g.skus.length
              : x[key] || x.g[key] || "";
      return dir * (v(a) < v(b) ? -1 : v(a) > v(b) ? 1 : 0);
    });
  const cols = (multi ? 1 : 0) + (mode === "sku" ? 11 : 10);
  const keys = PRODUCT_ORDER.filter((s) => all.some((g) => g.s === s)).concat(
    [...new Set(all.map((g) => g.s))].filter((s) => !PRODUCT_ORDER.includes(s)),
  );
  const cnt = (rows, s) => rows.filter((g) => g.s === s);
  const toggle = (k) =>
    setOpen((prev) => {
      const next = new Set(prev);
      next.has(k) ? next.delete(k) : next.add(k);
      return next;
    });
  // 3개 판매점 상품 목록에서 下载查询结果로 자동 수집
  const collect = !readOnly && (
    <button
      className="pick"
      disabled={!connected || !!busy}
      title={connected ? P.collectHint : P.collectNeedsExt}
      onClick={onCollect}
    >
      {busy === "goods" ? P.collecting : target ? P.collectOne : P.collectAll}
    </button>
  );
  const pick = !readOnly && (
    <>
      {collect}
      <input
        hidden
        ref={input}
        type="file"
        accept=".xlsx"
        onChange={(e) => {
          if (e.target.files[0]) onUpload(e.target.files[0]);
          e.target.value = "";
        }}
      />
      <button
        className="pick secondary"
        disabled={!target || !!busy || !canUpload}
        title={
          !canUpload ? L.bridge.needed : target ? undefined : P.pickAccount
        }
        onClick={() => input.current.click()}
      >
        {P.upload}
      </button>
    </>
  );
  if (!all.length)
    return (
      <section className="prodempty">
        <p>{target ? P.none(target) : P.noneAll}</p>
        {!readOnly && <p className="dim">{P.how}</p>}
        {target ? pick : collect}
      </section>
    );
  const th = (k, label) => (
    <th>
      <button
        data-dir={key === k ? dir : undefined}
        onClick={() => setSort(k !== key ? [k, k === "c" ? -1 : 1] : [k, -dir])}
      >
        {label}
      </button>
    </th>
  );
  return (
    <>
      <div className="prodmeta">
        <span>
          {showFiles && files.join(" · ") + " · "}
          {P.summary(all.length, items.length)}
        </span>
        {pick}
      </div>
      <section>
        <div className="statusbar">
          {keys.map((s) => (
            <span
              key={s}
              className={COLOR[s] || ""}
              style={{ flex: cnt(all, s).length }}
            />
          ))}
        </div>
        <div className="statuses">
          {keys.map((s) => {
            const g = cnt(base, s);
            return (
              <button
                key={s}
                className={"st " + (COLOR[s] || "")}
                aria-pressed={st.includes(s)}
                onClick={() =>
                  setSt(st.includes(s) ? st.filter((x) => x !== s) : [...st, s])
                }
              >
                <span className="lab">
                  <span className="dot" />
                  {stLabel(s)}
                </span>
                <span className="num">
                  {g.length}
                  <span className="pct">
                    SKU {g.reduce((n, x) => n + x.skus.length, 0)}
                  </span>
                </span>
                <span className="raw">
                  {ko &&
                    Object.keys(PRODUCT_STATUS).find(
                      (k) => PRODUCT_STATUS[k][0] === s,
                    )}
                </span>
              </button>
            );
          })}
        </div>
      </section>
      <ProductDates
        {...{ P, keys, unit, setUnit }}
        rows={(mode === "sku" ? skuRows : found).filter(inSt)}
        allDates={all.map((g) => g.c)}
        color={COLOR}
        label={stLabel}
        picked={when}
        setPicked={setWhen}
        count={mode === "sku" ? "SKU" : "SKC"}
      />
      <div className="tools">
        <div className="seg" role="group" aria-label={P.view}>
          {["skc", "sku"].map((m) => (
            <button
              key={m}
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
            >
              {P["by" + m]}
            </button>
          ))}
        </div>
        <select
          className="catsel"
          value={st.length > 1 ? "*" : st[0] || ""}
          aria-label={P.status}
          onChange={(e) => setSt(e.target.value ? [e.target.value] : [])}
        >
          <option value="">
            {P.status} · {L.all}
          </option>
          {st.length > 1 && (
            <option value="*" disabled>
              {st.map(stLabel).join(" + ")}
            </option>
          )}
          {keys.map((s) => (
            <option key={s} value={s}>
              {stLabel(s)} (
              {mode === "sku"
                ? skuRows.filter((x) => x.s === s && inWhen(x)).length
                : cnt(base, s).length}
              )
            </option>
          ))}
        </select>
        <select
          className="catsel"
          value={cat}
          aria-label={P.cat}
          onChange={(e) => setCat(e.target.value)}
        >
          <option value="">
            {P.cat} · {L.all}
          </option>
          {cats.map(([c, n]) => (
            <option key={c} value={c}>
              {c} ({n})
            </option>
          ))}
        </select>
        <input
          id="q"
          type="search"
          value={q}
          placeholder={P.search}
          aria-label={P.search}
          onChange={(e) => setQ(e.target.value)}
        />
        <button
          id="reset"
          onClick={() => {
            setSt([]);
            setCat("");
            setQ("");
            setWhen("");
          }}
        >
          {L.reset}
        </button>
        <span id="count" aria-live="polite">
          {mode === "sku" ? (
            <>
              SKU <b>{flat.length}</b> / {items.length}
              {P.unit}
            </>
          ) : (
            <>
              <b>{list.length}</b> / {all.length}
              {P.unit}
            </>
          )}
        </span>
      </div>
      <div className="tablebox">
        <table className="prodtable">
          <thead>
            <tr>
              {th("s", L.thS)}
              {multi && th("a", L.thA)}
              {th("title", P.title)}
              {th("spu", "SPU ID")}
              {th("skc", "SKC ID")}
              {th("sku", "SKU ID")}
              {mode === "sku" ? (
                <>
                  {th("s1", P.opt1)}
                  {th("s2", P.opt2)}
                  {th("p", P.price)}
                  {th("pst", P.priceSt)}
                </>
              ) : (
                <>
                  {th("cat", P.cat)}
                  {th("skcNo", P.no)}
                  {th("p", P.price)}
                </>
              )}
              {th("c", P.created)}
            </tr>
          </thead>
          <tbody>
            {mode === "sku" &&
              flat.map((x) => (
                <tr key={x.key}>
                  <td>
                    <span className={"pill " + (COLOR[x.s] || "")}>
                      {stLabel(x.s)}
                    </span>
                  </td>
                  {multi && <td>{labels.a[x.g.a]}</td>}
                  <td className="ptitle">
                    <span className="pname" title={x.title}>
                      {x.title}
                    </span>
                  </td>
                  <td className="mono">{x.spu}</td>
                  <td className="mono">{x.skc}</td>
                  <td className="mono">{x.sku}</td>
                  <td title={x.s1}>{spec(x.s1) || "–"}</td>
                  <td title={x.s2}>{spec(x.s2) || "–"}</td>
                  <td className="mono">{won(x.price)}</td>
                  <td className={x.pst === "已生效" ? "" : "dim"}>
                    {ko ? PRICE_STATUS[x.pst] || x.pst : x.pst}
                  </td>
                  <td className="mono">{x.c.slice(0, 10)}</td>
                </tr>
              ))}
            {mode === "skc" &&
              list.map((g) => {
                const opened = open.has(g.key);
                return (
                  <React.Fragment key={g.key}>
                    <tr className="prow" onClick={() => toggle(g.key)}>
                      <td>
                        <span className={"pill " + (COLOR[g.s] || "")}>
                          {stLabel(g.s)}
                        </span>
                      </td>
                      {multi && <td>{labels.a[g.a]}</td>}
                      <td className="ptitle">
                        <button
                          className="pexp"
                          aria-expanded={opened}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggle(g.key);
                          }}
                        >
                          <span className="pname" title={g.title}>
                            {g.title}
                          </span>
                        </button>
                      </td>
                      <td className="mono">{g.spu}</td>
                      <td className="mono">{g.skc}</td>
                      <td className="mono">
                        {g.skus[0].sku}
                        {g.skus.length > 1 && (
                          <span className="dim">
                            {" "}
                            {P.more(g.skus.length - 1)}
                          </span>
                        )}
                      </td>
                      <td>{g.cat}</td>
                      <td className="mono">{g.skcNo || "–"}</td>
                      <td className="mono">
                        {g.pmin === g.pmax
                          ? won(g.pmin)
                          : won(g.pmin) + " ~ " + won(g.pmax)}
                      </td>
                      <td className="mono">{g.c.slice(0, 10)}</td>
                    </tr>
                    {opened && (
                      <tr className="skus">
                        <td colSpan={cols}>
                          <table>
                            <thead>
                              <tr>
                                <th>{P.opt1}</th>
                                <th>{P.opt2}</th>
                                <th>SKU ID</th>
                                <th>{P.skuNo}</th>
                                <th>{P.price}</th>
                                <th>{P.priceSt}</th>
                                <th>{L.thS}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {g.skus.map((s) => (
                                <tr key={s.sku}>
                                  <td title={s.s1}>{spec(s.s1) || "–"}</td>
                                  <td title={s.s2}>{spec(s.s2) || "–"}</td>
                                  <td className="mono">{s.sku}</td>
                                  <td className="mono">{s.skuNo || "–"}</td>
                                  <td className="mono">{won(s.price)}</td>
                                  <td
                                    className={s.pst === "已生效" ? "" : "dim"}
                                  >
                                    {ko ? PRICE_STATUS[s.pst] || s.pst : s.pst}
                                  </td>
                                  <td>{stLabel(statusOf(s.st))}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            {!list.length && (
              <tr>
                <td colSpan={cols} className="empty">
                  {L.noMatch}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <ul className="notes">
        {P.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </>
  );
}
