import DateInput from "./DateInput.jsx";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { PRODUCT_STATUS, PRICE_STATUS } from "./productStatus";
import { SalesCharts } from "./SalesCharts";
import { DayBars } from "./DayBars";
import { productInfo, shortList } from "./productInfo";
import { dailyFiles, isDaily, mergeDays } from "./salesDays";
import { SalesPairs } from "./SalesPairs";

// 매출 분석: 계정마다 가장 최근 매출 수집본(마케팅 데이터 活动商品明细, SPU 한 줄씩)
const fmt = (n, d = 0) =>
  n == null
    ? "–"
    : n.toLocaleString("ko-KR", {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
      });
const pct = (n) => (n == null ? "–" : (n * 100).toFixed(1) + "%");
// 거래액 통화: 마케팅 데이터 원본은 "¥1992.1"(위안). 예전 서버가 통화를 안 넘기면 위안으로 본다
const SYM = { CNY: "¥", USD: "$", EUR: "€", KRW: "₩" };
const money = (n, cur) => (n == null ? "–" : (SYM[cur] || "") + fmt(n, 2));
const spec = (s) => s.split(/[：:]/).slice(1).join(":") || s;

export function Sales({
  L,
  lang,
  stores,
  sales,
  products,
  multi,
  labels,
  ids,
  onCollect,
  alias,
}) {
  const S = L.salesV;
  const [sort, setSort] = useState(["amount", -1]);
  const [q, setQ] = useState("");
  const [wanted, setWanted] = useState("latest");
  const [range, setRange] = useState(null); // 날짜별 보기의 시작·종료일
  const [spu, setSpu] = useState(null); // 팝업으로 연 매출 행
  // 계정별 최근 파일(자료가 있는 것 우선)
  const daily = stores.map((name, i) => ({
    name,
    label: alias?.(ids[i]) || name,
    days: dailyFiles(sales[name]),
  }));
  const allDays = [...new Set(daily.flatMap((s) => [...s.days.keys()]))].sort();
  const periods = [
    ...new Set(
      stores.flatMap((n) =>
        (sales[n] || [])
          .filter((f) => f.rows && !isDaily(f) && f.period)
          .map((f) => f.period),
      ),
    ),
  ]
    .sort()
    .reverse();
  // "latest" 최근 기간 수집본 · "days" 날짜별 수집본의 합 · "2026-12-11~2026-12-17" 그 기간 수집본
  const mode =
    (wanted === "days" && !allDays.length) ||
    (!["latest", "days"].includes(wanted) && !periods.includes(wanted))
      ? "latest"
      : wanted === "latest" && !periods.length && allDays.length
        ? "days"
        : wanted;
  const span = range || { from: allDays[0], to: allDays.at(-1) };
  const picked = stores.map((name, i) => {
    const list = sales[name] || [];
    const has = list.filter((f) => f.rows);
    let file;
    if (mode === "days") {
      const files = [...daily[i].days]
        .filter(([d]) => d >= span.from && d <= span.to)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([, f]) => f);
      const items = mergeDays(files);
      file = files.length
        ? {
            period:
              span.from === span.to ? span.from : span.from + "~" + span.to,
            got: files.length,
            rows: items.length,
            currency: files[0].currency,
            items,
          }
        : undefined;
    } else if (mode === "latest")
      file = has.filter((f) => !isDaily(f)).at(-1) || list.at(-1);
    else file = has.filter((f) => f.period === mode).at(-1);
    return { name, id: ids[i], file, empty: list.length > 0 && !has.length };
  });
  const rows = useMemo(() => {
    const out = [];
    for (const { name, id, file } of picked) {
      const items = products[name]?.items || [];
      for (const r of file?.items || []) {
        const mine = items.filter((x) => x.spu === r.spu);
        const p = mine[0];
        out.push({
          ...r,
          a: id,
          store: name,
          cur: file.currency || "CNY",
          title: p?.title || r.name,
          skc: p?.skc || "",
          info: mine.length
            ? [
                "SKC " + shortList(mine.map((x) => x.skc)),
                S.skuN(new Set(mine.map((x) => x.sku)).size),
                ...productInfo(mine, L, lang),
              ]
            : [],
        });
      }
    }
    return out;
  }, [sales, products, stores.join("\n"), mode, span.from, span.to, lang]);
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = rows.filter((r) =>
    words.every((w) =>
      [r.title, r.name, r.spu, r.skc].join(" ").toLowerCase().includes(w),
    ),
  );
  const [key, dir] = sort;
  if (key)
    list.sort((a, b) => {
      const va = a[key] ?? -Infinity,
        vb = b[key] ?? -Infinity;
      return dir * (va < vb ? -1 : va > vb ? 1 : 0);
    });
  const sum = (k) => list.reduce((n, r) => n + (r[k] || 0), 0);
  const uv = sum("uv"),
    pay = sum("payUv");
  // 보이는 행의 통화가 하나면 머리글·합계에 단위를 붙인다
  const curs = [...new Set(list.map((r) => r.cur))];
  const cur = curs.length === 1 ? curs[0] : curs.length ? null : "CNY";
  const amountLabel =
    S.amount + (cur ? ` (${S.cur?.[cur] || cur}, ${SYM[cur] || cur})` : "");
  const th = (k, label) => (
    <th key={k}>
      <button
        data-dir={key === k ? dir : undefined}
        onClick={() =>
          setSort(k !== key ? [k, -1] : dir === -1 ? [k, 1] : ["amount", -1])
        }
      >
        {label}
      </button>
    </th>
  );
  if (!rows.length && !allDays.length && !periods.length)
    return (
      <section className="prodempty">
        <p>{picked.some((p) => p.empty) ? S.onlyEmpty : S.none}</p>
        {onCollect && (
          <>
            <p className="dim">{S.how}</p>
            <button className="pick" onClick={onCollect}>
              {S.go}
            </button>
          </>
        )}
      </section>
    );
  return (
    <>
      <div className="tools salesperiod">
        <label>
          {S.period}{" "}
          <select
            className="catsel"
            value={mode}
            onChange={(e) => {
              setWanted(e.target.value);
              setRange(null);
            }}
          >
            {periods.length > 0 && <option value="latest">{S.latest}</option>}
            {allDays.length > 0 && (
              <option value="days">{S.dayMode(allDays.length)}</option>
            )}
            {periods.map((p) => (
              <option key={p} value={p}>
                {p.replace("~", " ~ ")}
              </option>
            ))}
          </select>
        </label>
        {mode === "days" && (
          <span className="dates">
            {["from", "to"].map((k, i) => (
              <React.Fragment key={k}>
                {i > 0 && " ~ "}
                <DateInput
                  L={L}
                  aria-label={k === "from" ? L.salesC.from : L.salesC.to}
                  value={span[k]}
                  min={k === "to" ? span.from : allDays[0]}
                  max={k === "from" ? span.to : allDays.at(-1)}
                  onChange={(e) =>
                    e.target.value && setRange({ ...span, [k]: e.target.value })
                  }
                />
              </React.Fragment>
            ))}
            {range && (
              <button className="linkbtn" onClick={() => setRange(null)}>
                {S.allDays}
              </button>
            )}
          </span>
        )}
        {!allDays.length && onCollect && (
          <span className="dim">
            {S.noDaily}{" "}
            <button className="linkbtn" onClick={onCollect}>
              {S.goDaily}
            </button>
          </span>
        )}
      </div>
      {allDays.length > 0 && (
        <DayBars
          {...{ S, L, money }}
          stores={daily}
          range={mode === "days" ? range : null}
          setRange={(r) => {
            setWanted("days");
            setRange(r);
          }}
          cur={daily.flatMap((s) => [...s.days.values()])[0]?.currency || "CNY"}
        />
      )}
      <p className="dim prodfile">
        {picked
          .filter((p) => p.file)
          .map(
            (p) =>
              (multi ? p.name + " · " : "") +
              S.period +
              " " +
              (p.file.period || "–") +
              " · " +
              S.rowsN(p.file.rows) +
              (p.file.got ? " · " + S.gotDays(p.file.got) : ""),
          )
          .join("  /  ")}
      </p>
      <section className="cards salescards">
        {[
          [
            amountLabel,
            cur ? money(sum("amount"), cur) : fmt(sum("amount"), 2),
          ],
          [S.qty, fmt(sum("qty"))],
          [S.uv, fmt(uv)],
          [S.cvr, uv ? pct(pay / uv) : "–"],
        ].map(([label, v]) => (
          <div className="card" key={label}>
            <div className="label">{label}</div>
            <div className="big mono">{v}</div>
          </div>
        ))}
      </section>
      <SalesPairs
        {...{ S, multi, money }}
        rows={[...list]}
        accountName={(id) => alias?.(id) || labels.a[id]}
        onPick={setSpu}
      />
      <SalesCharts
        {...{ S, multi, money }}
        rows={list}
        accountName={(id) => alias?.(id) || labels.a[id]}
      />
      <div className="tools">
        <input
          type="search"
          value={q}
          placeholder={S.search}
          aria-label={S.search}
          onChange={(e) => setQ(e.target.value)}
        />
        <span aria-live="polite">
          <b>{list.length}</b> / {rows.length}
          {S.unit}
        </span>
      </div>
      <div className="tablebox">
        <table className="salestable">
          <thead>
            <tr>
              {multi && <th>{L.thA}</th>}
              {th("title", S.product)}
              {th("spu", "SPU ID")}
              {th("amount", amountLabel)}
              {th("qty", S.qty)}
              {th("uv", S.uv)}
              {th("clickUv", S.clickUv)}
              {th("payUv", S.payUv)}
              {th("ctr", S.ctr)}
              {th("cvr", S.cvr)}
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.a + r.spu}>
                {multi && <td>{labels.a[r.a]}</td>}
                <td className="ptitle">
                  <span className="pname" title={r.title}>
                    {r.title}
                  </span>
                </td>
                <td>
                  <button
                    className="trk"
                    title={S.spuHint}
                    aria-haspopup="dialog"
                    onClick={() => setSpu(r)}
                  >
                    {r.spu}
                  </button>
                </td>
                <td className="mono num">{money(r.amount, r.cur)}</td>
                <td className="mono num">{fmt(r.qty)}</td>
                <td className="mono num">{fmt(r.uv)}</td>
                <td className="mono num">{fmt(r.clickUv)}</td>
                <td className="mono num">{fmt(r.payUv)}</td>
                <td className="mono num">{pct(r.ctr)}</td>
                <td className="mono num">{pct(r.cvr)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="notes">
        {S.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      {spu && (
        <SpuDialog
          row={spu}
          items={(products[spu.store]?.items || []).filter(
            (x) => x.spu === spu.spu,
          )}
          store={multi ? labels.a[spu.a] : ""}
          {...{ L, lang }}
          onClose={() => setSpu(null)}
        />
      )}
    </>
  );
}

// SPU ID를 누르면 상품 관리(商品基础信息)에서 같은 SPU의 SKC·SKU를 모아 보여 준다
function SpuDialog({ row, items, store, L, lang, onClose }) {
  const S = L.salesV,
    P = L.prod;
  const ref = useRef();
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.open && d.close();
  }, []);
  const ko = lang === "ko";
  const stOf = (raw) => {
    const m = PRODUCT_STATUS[raw];
    return m ? [m[0], ko ? m[1] : raw] : ["", raw || "–"];
  };
  const COLOR = {
    ON_SALE: "RECEIVED",
    UNPUBLISHED: "TO_PACK",
    ENDED: "CANCELLED",
  };
  const skcs = [...new Set(items.map((x) => x.skc))];
  const first = items[0];
  const cats = [...new Set(items.map((x) => x.cat).filter(Boolean))];
  const created = items
    .map((x) => x.c)
    .filter(Boolean)
    .sort()[0];
  return (
    <dialog
      ref={ref}
      className="spudlg"
      aria-labelledby="spudlg-title"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current.close()}
    >
      <header>
        <div>
          <p className="dim spudlg-sub">
            {S.spuTitle} · {S.spuFrom}
            {store && " · " + store}
          </p>
          <h2 id="spudlg-title">{first?.title || row.title}</h2>
          <p className="mono dim">
            SPU {row.spu}
            {items.length > 0 &&
              ` · ${S.skcN(skcs.length)} · ${S.skuN(items.length)}`}
          </p>
        </div>
        <button className="pick secondary" onClick={() => ref.current.close()}>
          {S.close}
        </button>
      </header>
      <dl className="spudlg-stats">
        <div>
          <dt>
            {S.spuSales} · {S.amount}
          </dt>
          <dd className="mono">{money(row.amount, row.cur)}</dd>
        </div>
        <div>
          <dt>{S.qty}</dt>
          <dd className="mono">{fmt(row.qty)}</dd>
        </div>
        <div>
          <dt>{S.cvr}</dt>
          <dd className="mono">{pct(row.cvr)}</dd>
        </div>
        {cats.length > 0 && (
          <div>
            <dt>{P.cat}</dt>
            <dd>{cats.join(", ")}</dd>
          </div>
        )}
        {created && (
          <div>
            <dt>{P.created}</dt>
            <dd className="mono">{created.slice(0, 10)}</dd>
          </div>
        )}
      </dl>
      {items.length === 0 ? (
        <p className="empty">{S.spuNone}</p>
      ) : (
        <div className="tablebox">
          <table className="spudlg-table">
            <thead>
              <tr>
                <th>{L.thS}</th>
                <th>SKC ID</th>
                <th>{P.no}</th>
                <th>{P.opt1}</th>
                <th>{P.opt2}</th>
                <th>SKU ID</th>
                <th>{P.skuNo}</th>
                <th>{P.price}</th>
                <th>{P.priceSt}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((x) => {
                const [code, label] = stOf(x.st);
                return (
                  <tr key={x.sku}>
                    <td>
                      <span className={"pill " + (COLOR[code] || "")}>
                        {label}
                      </span>
                    </td>
                    <td className="mono">{x.skc}</td>
                    <td className="mono">{x.skcNo || "–"}</td>
                    <td title={x.s1}>{spec(x.s1) || "–"}</td>
                    <td title={x.s2}>{spec(x.s2) || "–"}</td>
                    <td className="mono">{x.sku}</td>
                    <td className="mono">{x.skuNo || "–"}</td>
                    <td className="mono num">{money(x.price, "CNY")}</td>
                    <td className={x.pst === "已生效" ? "" : "dim"}>
                      {ko ? PRICE_STATUS[x.pst] || x.pst : x.pst}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </dialog>
  );
}
