import React from "react";
import { tipProps } from "./tip";

const int = (n) => (n || 0).toLocaleString("ko-KR");
const rate = (a, b) => (b ? ((a / b) * 100).toFixed(2) + "%" : "–");

export function Bar({
  name,
  value,
  max,
  text,
  tip,
  onClick,
  pressed,
  rest,
  color,
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      className="hrow srow"
      {...tipProps(tip)}
      onClick={onClick}
      aria-pressed={pressed}
    >
      <span className="name">{name}</span>
      <span className="track">
        {rest && <span className="total" style={{ width: "100%" }} />}
        <span
          className="fill"
          style={{
            width: (value / max) * 100 + "%",
            minWidth: value > 0 ? 2 : 0,
            background: color,
          }}
        />
      </span>
      <span className="n">{text}</span>
    </Tag>
  );
}

// 매출 분석: 방문→결제 흐름 · 계정별 거래액(대시보드에서만). 검색으로 걸러진 행을 따라간다.
export function SalesCharts({ S, rows, multi, accountName, money }) {
  const sum = (k) => rows.reduce((n, r) => n + (r[k] || 0), 0);
  const steps = [
    [S.uv, sum("uv")],
    [S.clickUv, sum("clickUv")],
    [S.payUv, sum("payUv")],
  ];
  const accounts = Object.values(
    rows.reduce((m, r) => {
      const a = (m[r.a] ||= { a: r.a, cur: r.cur, amount: 0, qty: 0, uv: 0 });
      for (const k of ["amount", "qty", "uv"]) a[k] += r[k] || 0;
      return m;
    }, {}),
  ).sort((a, b) => accountName(a.a).localeCompare(accountName(b.a)));
  const most = Math.max(1, ...accounts.map((a) => a.amount));
  // 통화가 섞이면 거래액을 한 축에 놓고 비교할 수 없다
  const mixed = new Set(rows.map((r) => r.cur)).size > 1;
  return (
    <section className={"salessummary" + (multi && !mixed ? " two" : "")}>
      <div className="panel salesside">
        <div>
          <h2>{S.funnelTitle}</h2>
          <p className="cap">{S.funnelCap}</p>
        </div>
        <div className="hbars">
          {steps.map(([name, value], i) => (
            <React.Fragment key={name}>
              {i > 0 && (
                <p className="step">
                  ↓ {S.stepRate} {rate(value, steps[i - 1][1])}
                </p>
              )}
              <Bar
                name={name}
                value={value}
                max={Math.max(1, steps[0][1])}
                text={int(value)}
                tip={name + " " + int(value) + "\n" + rate(value, steps[0][1])}
              />
            </React.Fragment>
          ))}
        </div>
      </div>
      {multi && !mixed && (
        <div className="panel salesside">
          <h2>{S.byAccount(S.amount)}</h2>
          <div className="hbars">
            {accounts.map((a) => (
              <Bar
                key={a.a}
                name={accountName(a.a)}
                value={a.amount}
                max={most}
                text={money(a.amount, a.cur)}
                tip={[
                  accountName(a.a),
                  S.amount + " " + money(a.amount, a.cur),
                  S.qty + " " + int(a.qty),
                  S.uv + " " + int(a.uv),
                ].join("\n")}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
