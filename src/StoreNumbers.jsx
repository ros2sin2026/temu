import React, { useState } from "react";
import { FORMS, StoreChart } from "./StoreChart.jsx";
import { addNumbers, storeNumbers, storeTrend, trendSlots } from "./stats";

const SYM = { CNY: "¥", USD: "$", EUR: "€", KRW: "₩" };
const num = (n, digits = 0) =>
  n == null
    ? "–"
    : n.toLocaleString("ko-KR", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      });

// 로그인 번호마다 색 하나. 판매점이 늘거나 순서가 바뀌어도 색은 그대로다
const loginColor = (no) =>
  no >= 1 && no <= 5 ? `var(--login-${no})` : "var(--m-cancelled)";
const KEY = "temu-stats-forms";
function savedForms() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

// 수집 통계: 판매점별 상품·발주·매출·재고 수를 도표와 표로 비교한다.
// 단위가 다른 지표는 한 축에 섞지 않고 도표를 나눈다
export function StoreNumbers({
  T,
  label,
  groups,
  alias,
  accounts,
  products,
  sales,
  stock,
  events,
}) {
  const N = T.numbers;
  const [forms, setForms] = useState(savedForms);
  function setForm(id, form) {
    const next = { ...forms, [id]: form };
    setForms(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
  }
  const stores = groups.flatMap((g) =>
    g.names.map((name, nth) => {
      const raw = accounts.find((a) => a.id === "store:" + name)?.raw;
      return {
        name,
        nth, // 같은 로그인 안에서의 순서
        color: loginColor(g.no),
        short: alias(name) || name,
        full: [alias(name), name].filter(Boolean).join(" · "),
        trend: storeTrend({
          name,
          raw,
          products: products[name],
          sales: sales[name],
          stock: stock[name],
          events,
        }),
        ...storeNumbers({
          raw,
          products: products[name]?.items,
          sales: sales[name],
          stock: stock[name]?.items,
        }),
      };
    }),
  );
  const total = addNumbers(stores);
  const money = (n, cur, digits = 2) =>
    n == null ? "–" : (SYM[cur] || "") + num(n, digits);
  const perDay = (k) => (s) => (s[k] == null ? null : s[k] / s.days);
  const whole = (n) => num(n);
  const charts = [
    { id: "sku", value: (s) => s.sku, show: whole },
    { id: "shipments", value: (s) => s.shipments, show: whole },
    { id: "stock", value: (s) => s.stock, show: whole },
    {
      id: "qtyDay",
      value: perDay("qty"),
      show: (n) => num(n, 1),
      showDay: whole,
      daily: true,
    },
    // 통화가 섞이면 한 축에서 비교할 수 없다
    !total.mixed && {
      id: "amountDay",
      value: perDay("amount"),
      show: (n) => money(n, total.cur, 0),
      daily: true,
    },
    { id: "uvDay", value: perDay("uv"), show: whole, daily: true },
  ].filter(Boolean);
  const cells = (s) => (
    <>
      <td className="mono num">{num(s.spu)}</td>
      <td className="mono num">{num(s.skc)}</td>
      <td className="mono num">{num(s.sku)}</td>
      <td className="mono num">{num(s.shipments)}</td>
      <td className="mono num">{s.days ? N.dayCount(s.days) : "–"}</td>
      <td className="mono num">{num(s.qty)}</td>
      <td className="mono num">{s.mixed ? "–" : money(s.amount, s.cur)}</td>
      <td className="mono num">{num(s.uv)}</td>
      <td className="mono num">{num(s.stockSku)}</td>
      <td className="mono num">{num(s.stock)}</td>
    </>
  );
  return (
    <section className="acctlist">
      <h3>{N.title}</h3>
      <div className="legend">
        {groups.map((g) => (
          <span key={g.title}>
            <i style={{ background: loginColor(g.no) }} />
            {g.title}
          </span>
        ))}
      </div>
      <div className="statscharts">
        {charts.map(({ id, value, show, showDay, daily }) => (
          <StoreChart
            key={id}
            {...{ N, id, show }}
            showDay={showDay || show}
            axis={whole}
            form={FORMS.includes(forms[id]) ? forms[id] : "bar"}
            setForm={(form) => setForm(id, form)}
            slots={trendSlots(stores.map((s) => s.trend[id]))}
            stores={stores.map((s) => ({
              ...s,
              v: value(s),
              line: s.trend[id],
              sparse: id === "stock",
              about: daily && s.days ? N.over(s.days) : "",
            }))}
          />
        ))}
      </div>
      <div className="tablebox">
        <table className="histtable numberstable">
          <thead>
            <tr>
              <th rowSpan="2">{label}</th>
              <th colSpan="3">{T.kinds.goods}</th>
              <th>{T.kinds.orders}</th>
              <th colSpan="4">{T.kinds.sales}</th>
              <th colSpan="2">{T.kinds.stock}</th>
            </tr>
            <tr>
              {N.columns.map((c, i) => (
                <th className="num" key={i}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {stores.map((s) => (
              <tr key={s.name}>
                <td className="statsname">
                  <i className="logindot" style={{ background: s.color }} />
                  {alias(s.name) && (
                    <span className="alias">{alias(s.name)}</span>
                  )}{" "}
                  {s.name}
                </td>
                {cells(s)}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th>{N.total}</th>
              {cells({ ...total, days: 0 })}
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="dim histnote">{N.note}</p>
    </section>
  );
}
