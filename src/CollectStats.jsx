import React, { useEffect, useState } from "react";
import { local } from "./local";
import { StoreNumbers } from "./StoreNumbers.jsx";
import {
  createdRange,
  dayRuns,
  productRange,
  salesRange,
  savedFile,
} from "./stats";

const KINDS = ["orders", "details", "goods", "sales", "stock"];
const PAGE = 50;
const ymd = (ms) => new Date(ms + 9 * 3600000).toISOString().slice(0, 10);

// 수집 통계(관리자): 계정마다 자료가 어디까지 있는지와 모든 수집 내역
export function CollectStats({
  L,
  groups, // [{ title, names }] 로그인 ID별 판매점
  alias,
  accounts,
  products,
  sales,
  stock,
  empties,
  ready,
  busy,
}) {
  const T = L.stats;
  const [events, setEvents] = useState(null);
  const [error, setError] = useState("");
  const [store, setStore] = useState("");
  const [kind, setKind] = useState("");
  const [shown, setShown] = useState(PAGE);
  useEffect(() => {
    if (!ready || busy) return; // 수집이 끝나면 다시 읽는다
    let live = true;
    local("/api/stats", { headers: { "X-Temu": "1" } })
      .then(async (res) => {
        if (!res.ok) throw Error(res.status === 404 ? "serverOld" : "load");
        const list = await res.json();
        if (live) {
          setEvents(list);
          setError("");
        }
      })
      .catch((e) => live && setError(L.login.errors[e.message] || T.failed));
    return () => {
      live = false;
    };
  }, [ready, busy]);
  const today = ymd(Date.now());
  const yesterday = ymd(Date.now() - 86400000);
  const range = (a, b) => (a === b ? a : a + " ~ " + b);
  // 최근 수집이 며칠 전인지
  const ago = (at) =>
    Math.round((Date.parse(today) - Date.parse(at.slice(0, 10))) / 86400000);

  // 판매점·종류 하나의 현황 한 줄
  function coverage(name, k) {
    const list = (events || []).filter((e) => e.name === name && e.kind === k);
    const row = { from: "", to: "", amount: "", detail: "", check: "" };
    // 내역을 못 받아도(예전 서버) 최근 자료의 파일 이름에서 수집 시각을 안다
    const file = {
      goods: products[name]?.file,
      sales: sales[name]?.at(-1)?.file,
      stock: stock[name]?.file,
    }[k];
    row.at = list[0]?.at || savedFile(file || "")?.at || "";
    row.times = events ? list.length : null;
    if (k === "orders") {
      const a = accounts.find((x) => x.id === "store:" + name);
      if (a?.raw.length) {
        Object.assign(row, createdRange(a.raw), {
          amount: T.shipments(a.raw.length),
        });
        if (a.linked != null) row.detail = T.linked(a.linked);
        if (a.linked === 0) row.check = T.noMatch;
      }
    } else if (k === "goods") {
      const items = products[name]?.items;
      if (items)
        Object.assign(row, productRange(items), {
          amount: T.sku(items.length),
          detail: T.skc(new Set(items.map((x) => x.skc)).size),
        });
    } else if (k === "sales") {
      const r = salesRange(sales[name], yesterday, empties[name]);
      if (r.days) {
        Object.assign(row, { from: r.from, to: r.to, amount: T.days(r.days) });
        if (r.missing.length) {
          const runs = dayRuns(r.missing).map(([a, b]) =>
            a === b ? a.slice(5) : a.slice(5) + "~" + b.slice(5),
          );
          row.check = T.missing(r.missing.length);
          row.detail =
            runs.slice(0, 3).join(", ") + (runs.length > 3 ? " …" : "");
          row.all = runs.join(", ");
        }
      } else if (sales[name]?.length) row.amount = T.totalsOnly;
    } else {
      const items = stock[name]?.items;
      if (items) {
        row.amount = T.sku(items.length);
        row.to = row.at.slice(0, 10);
      }
    }
    row.none = !row.amount && !row.times;
    return row;
  }
  const names = groups.flatMap((g) => g.names);
  const rows = (events || []).filter(
    (e) => (!store || e.name === store) && (!kind || e.kind === kind),
  );
  const pick = (set) => (value) => {
    set(value);
    setShown(PAGE);
  };
  const columns = KINDS.filter((k) => k !== "details");
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <StoreNumbers
        {...{ T, groups, alias, accounts, products, sales, stock, events }}
        label={L.thA}
      />
      <section className="acctlist">
        <h3>{T.coverage}</h3>
        <div className="tablebox">
          <table className="histtable statstable">
            <thead>
              <tr>
                <th>{L.thA}</th>
                <th>{T.kind}</th>
                <th>{T.from}</th>
                <th>{T.to}</th>
                <th>{T.amount}</th>
                <th>{T.detail}</th>
                <th>{T.lastAt}</th>
                <th>{T.times}</th>
                <th>{T.check}</th>
              </tr>
            </thead>
            {groups.map((g) => (
              <tbody key={g.title}>
                <tr className="statsgroup">
                  <th colSpan="9">{g.title}</th>
                </tr>
                {g.names.flatMap((name) =>
                  columns.map((k, i) => {
                    const r = coverage(name, k);
                    return (
                      <tr
                        key={name + k}
                        className={"statsrow" + (i ? "" : " first")}
                      >
                        {i === 0 && (
                          <td rowSpan={columns.length} className="statsname">
                            {alias(name) && (
                              <span className="alias">{alias(name)}</span>
                            )}{" "}
                            {name}
                          </td>
                        )}
                        <td>
                          <b>{T.kinds[k]}</b>{" "}
                          <span className="dim">{T.basis[k]}</span>
                        </td>
                        <td className="mono">{r.from || "–"}</td>
                        <td className="mono">{r.to || "–"}</td>
                        <td>{r.amount || "–"}</td>
                        <td className="dim" title={r.all}>
                          {r.detail || "–"}
                        </td>
                        <td className="mono">
                          {r.at ? r.at.slice(5, 16) : "–"}{" "}
                          {r.at && (
                            <span className="dim">{T.ago(ago(r.at))}</span>
                          )}
                        </td>
                        <td className="mono">{r.times ?? "–"}</td>
                        <td className="statscheck">
                          {r.none ? T.none : r.check}
                        </td>
                      </tr>
                    );
                  }),
                )}
              </tbody>
            ))}
          </table>
        </div>
        <p className="dim histnote">{T.note}</p>
      </section>
      <section className="acctlist">
        <h3>
          {T.history} {events && <span className="dim">{rows.length}</span>}
        </h3>
        <div className="statsbar">
          <select
            aria-label={L.thA}
            value={store}
            onChange={(e) => pick(setStore)(e.target.value)}
          >
            <option value="">{T.allStores}</option>
            {names.map((n) => (
              <option key={n} value={n}>
                {[alias(n), n].filter(Boolean).join(" · ")}
              </option>
            ))}
          </select>
          <div className="seg" role="group" aria-label={T.kind}>
            {["", ...KINDS].map((k) => (
              <button
                key={k}
                aria-pressed={kind === k}
                onClick={() => pick(setKind)(k)}
              >
                {k ? T.kinds[k] : L.all}
              </button>
            ))}
          </div>
        </div>
        {!rows.length ? (
          <p className="dim">{error || (events ? T.empty : T.loading)}</p>
        ) : (
          <div className="tablebox">
            <table className="histtable statslog">
              <thead>
                <tr>
                  <th>{L.hist.at}</th>
                  <th>{L.thA}</th>
                  <th>{T.kind}</th>
                  <th>{T.period}</th>
                  <th>{L.hist.rows}</th>
                  <th>{L.hist.added}</th>
                  <th>{L.hist.changed}</th>
                  <th>{L.hist.file}</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, shown).map((e) => (
                  <tr key={e.kind + e.file}>
                    <td className="mono">{e.at}</td>
                    <td>
                      {alias(e.name) && (
                        <span className="alias">{alias(e.name)}</span>
                      )}{" "}
                      {e.name}
                    </td>
                    <td>{T.kinds[e.kind]}</td>
                    <td className="mono">
                      {e.from ? range(e.from, e.to) : "–"}
                    </td>
                    <td className="mono">{e.rows ?? T.broken}</td>
                    <td className="mono">
                      {e.added == null ? "–" : e.added ? "+" + e.added : "0"}
                    </td>
                    <td className="mono">{e.changed ?? "–"}</td>
                    <td className="dim">{e.file}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {rows.length > shown && (
          <button
            className="pick secondary small"
            onClick={() => setShown(shown + PAGE)}
          >
            {T.more(rows.length - shown)}
          </button>
        )}
      </section>
    </>
  );
}
