import React, { useMemo, useState } from "react";
import { parseStock, stockState } from "./stockSheet";
import { StateLegend, StockCharts, inBand } from "./StockCharts";
import { MultiChart } from "./MultiChart";
import { productInfo } from "./productInfo";

const when = (file) => {
  const m = /__(\d{4}-\d\d-\d\d)-(\d\d)(\d\d)/.exec(file || "");
  return m ? `${m[1]} ${m[2]}:${m[3]}` : "";
};

// 재고 수집: 판매점을 골라 sku-sale-out 화면을 읽는다
export function StockCollect({
  L,
  stock,
  connected,
  busy,
  names,
  alias,
  onCollect,
  onOpen,
}) {
  const S = L.stockV;
  const [picked, setPicked] = useState(null);
  const chosen = picked ?? names;
  const all = chosen.length === names.length;
  const off = !connected || !!busy;
  const flip = (n) =>
    setPicked(
      chosen.includes(n) ? chosen.filter((x) => x !== n) : [...chosen, n],
    );
  return (
    <>
      <section className="drop">
        <button
          className="pick"
          disabled={off || !chosen.length}
          onClick={() => onCollect(chosen)}
        >
          {busy === "stock"
            ? S.collecting
            : all
              ? L.prod.collectAll(names.length)
              : L.prod.collectSome(chosen.length)}
        </button>
        <p className="dim">{connected ? S.hint : S.needsExt}</p>
      </section>
      <div className="tablebox">
        <table className="histtable goodstable">
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label={L.prod.pickAll}
                  checked={all}
                  onChange={(e) => setPicked(e.target.checked ? names : [])}
                />
              </th>
              <th>{L.thA}</th>
              <th>{L.goodsAt}</th>
              <th>{S.read}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {names.map((name) => {
              const info = stock[name];
              return (
                <tr key={name}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={name}
                      checked={chosen.includes(name)}
                      onChange={() => flip(name)}
                    />
                  </td>
                  <td>
                    {alias(name) && (
                      <span className="alias">{alias(name)}</span>
                    )}{" "}
                    <button className="linkbtn" onClick={() => onOpen(name)}>
                      {name}
                    </button>
                  </td>
                  <td className="mono">{when(info?.file) || L.goodsNone}</td>
                  <td className="mono">{info ? info.items.length : "–"}</td>
                  <td>
                    <button
                      className="pick secondary small"
                      disabled={off}
                      onClick={() => onCollect([name])}
                    >
                      {L.prod.collectOne}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ul className="notes">
        {S.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </>
  );
}

const METRICS = ["stock", "today", "sales7", "sales30", "days", "pending"];
// 재고 관리: 화면에서 읽은 SKU별 재고·판매량. 못 알아본 열은 행을 펼치면 원문으로 보인다.
export function Stock({
  L,
  lang,
  stock,
  products,
  stores,
  multi,
  alias,
  onCollect,
}) {
  const S = L.stockV;
  const [sort, setSort] = useState(["sales7", -1]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState("");
  const [band, setBand] = useState(""); // 판매 가능 일수 구간
  const rows = useMemo(
    () =>
      stores.flatMap((name) => {
        const items = products[name]?.items || [];
        const bySku = new Map(items.map((x) => [x.sku, x]));
        const bySkc = new Map(items.map((x) => [x.skc, x]));
        // 원문 칸에서 다시 읽어, 열 인식이 늘어도 서버를 다시 띄울 필요가 없게 한다
        const parsed = parseStock({
          head: stock[name]?.head,
          rows: (stock[name]?.items || []).map((r) => r.cells),
        }).items;
        return parsed.map((r, i) => {
          const exact = bySku.get(r.sku);
          const p = exact || bySkc.get(r.skc);
          return {
            ...r,
            key: name + i,
            state: ["good", "other", "urgent"].indexOf(stockState(r)), // 정렬: 긴급이 먼저
            store: name,
            head: stock[name].head,
            skc: r.skc || p?.skc || "",
            title:
              p?.title ||
              r.cells.find((c) => /[\u4e00-\u9fff]{4}/.test(c)) ||
              "",
            info: productInfo(p ? [p] : [], L, lang),
            spec: exact ? [exact.s1, exact.s2].filter(Boolean).join(" ") : "",
          };
        });
      }),
    [stock, products, stores.join("\n"), lang],
  );
  if (!rows.length)
    return (
      <section className="prodempty">
        <p>{S.none}</p>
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
  const shown = METRICS.filter((k) => rows.some((r) => r[k] != null));
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = rows.filter((r) => {
    const text = [r.title, r.spec, r.skc, ...r.cells].join(" ").toLowerCase();
    return words.every((w) => text.includes(w));
  });
  const list = found.filter((r) => inBand(r, band));
  // 이 화면은 품절 임박 상품판이라, 판매 중 SKU 가운데 몇 개가 나왔는지 함께 보여 준다
  const coverage = stores
    .filter((n) => stock[n] && products[n]?.items?.length)
    .map((n) => {
      const on = new Set(
        products[n].items.filter((x) => x.st === "在售中").map((x) => x.sku),
      );
      const seen = new Set(
        rows.filter((r) => r.store === n && on.has(r.sku)).map((r) => r.sku),
      );
      return {
        name: n,
        label: alias?.(n) || n,
        seen: seen.size,
        all: on.size,
      };
    })
    .filter((c) => c.all);
  const sum = (k) => list.reduce((n, r) => n + (r[k] || 0), 0);
  const num = (n) => (n == null ? "–" : n.toLocaleString("ko-KR"));
  // 함께 보기 도표의 지표. 판매 가능 일수는 더할 수 없는 값이라 원형에서는 뺀다
  const joint = [
    { key: "stock", label: S.stock, show: num },
    { key: "sales7", label: S.sales7, show: num },
    { key: "pending", label: S.pending, show: num },
    {
      key: "days",
      label: S.days,
      show: (n) => S.dayN(n),
      asc: true,
      pie: false,
    },
  ].filter((m) => rows.some((r) => r[m.key] != null));
  const pickRow = (r) => {
    setOpen(r.key);
    setTimeout(
      () =>
        document
          .querySelector(".stocktable [aria-expanded=true]")
          ?.scrollIntoView({ block: "center", behavior: "smooth" }),
      50,
    );
  };
  const [key, dir] = sort;
  list.sort((a, b) => {
    const x = a[key] ?? "",
      y = b[key] ?? "";
    if (x === "" || y === "") return (x === "") - (y === "");
    return dir * (x < y ? -1 : x > y ? 1 : 0);
  });
  const th = (k, label) => (
    <th key={k}>
      <button
        data-dir={key === k ? dir : undefined}
        onClick={() => setSort([k, key === k ? -dir : -1])}
      >
        {label}
      </button>
    </th>
  );
  return (
    <>
      <p className="dim prodfile">
        {stores
          .filter((n) => stock[n])
          .map(
            (n) =>
              (multi ? n + " · " : "") +
              when(stock[n].file) +
              " · " +
              S.rowsN(stock[n].items.length),
          )
          .join("  /  ")}
      </p>
      <section className="cards salescards">
        {[
          [S.skuCount, list.length],
          [S.stock, sum("stock")],
          [S.sales7, sum("sales7")],
          [
            S.noPending,
            list.some((r) => r.pending != null)
              ? list.filter((r) => r.pending === 0).length
              : null,
          ],
        ].map(([label, v]) => (
          <div className="card" key={label}>
            <div className="label">{label}</div>
            <div className="big mono">{num(v)}</div>
          </div>
        ))}
      </section>
      {joint.length > 0 && (
        <MultiChart
          S={{ ...L.salesV, pairCap: S.jointCap, noBars: L.noMatch }}
          title={S.jointTitle}
          rows={list}
          metrics={joint}
          initial="days"
          idOf={(r) => r.key}
          nameOf={(r) => r.skc || r.sku}
          idLabel="SKC ID"
          aboutOf={(r) => [
            r.title,
            r.spec,
            "SKC " + (r.skc || "–"),
            "SKU " + r.sku,
            multi && (alias?.(r.store) || r.store),
            S.stateLabel + " " + S.state[stockState(r)],
            ...r.info,
          ]}
          onPick={pickRow}
          toneOf={(r) => `var(--st-${stockState(r)})`}
          toneLegend={<StateLegend S={S} rows={list} />}
        />
      )}
      <StockCharts {...{ S, found, band, setBand, coverage }} />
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
        <table className="stocktable salestable">
          <thead>
            <tr>
              {multi && th("store", L.thA)}
              {th("title", S.product)}
              {th("state", S.stateLabel)}
              {th("skc", "SKC ID")}
              {th("sku", "SKU ID")}
              {shown.map((k) => th(k, S[k]))}
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <React.Fragment key={r.key}>
                <tr
                  className="prow"
                  onClick={() => setOpen(open === r.key ? "" : r.key)}
                >
                  {multi && <td>{r.store}</td>}
                  <td className="ptitle">
                    <button className="pexp" aria-expanded={open === r.key}>
                      <span className="pname" title={r.title}>
                        {r.title || "–"}
                      </span>
                    </button>
                    {r.spec && <span className="dim pid">{r.spec}</span>}
                  </td>
                  <td>
                    <span className={"pill st-" + stockState(r)}>
                      {S.state[stockState(r)]}
                    </span>
                  </td>
                  <td className="mono">{r.skc || "–"}</td>
                  <td className="mono">{r.sku || "–"}</td>
                  {shown.map((k) => (
                    <td className="mono num" key={k}>
                      {num(r[k])}
                    </td>
                  ))}
                </tr>
                {open === r.key && (
                  <tr className="skus">
                    <td colSpan={4 + shown.length + (multi ? 1 : 0)}>
                      <dl className="rawcells">
                        {r.cells.map((c, i) => (
                          <div key={i}>
                            <dt>{r.head[i] || "#" + (i + 1)}</dt>
                            <dd>{c || "–"}</dd>
                          </div>
                        ))}
                      </dl>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
            {!list.length && (
              <tr>
                <td
                  className="empty"
                  colSpan={4 + shown.length + (multi ? 1 : 0)}
                >
                  {L.noMatch}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="dim">{S.rawNote}</p>
    </>
  );
}
