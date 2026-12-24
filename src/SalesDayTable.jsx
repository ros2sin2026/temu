import React from "react";
import { dayTotals } from "./salesDays";

const int = (n) => (n == null ? "–" : n.toLocaleString("ko-KR"));
const pct = (n) => (n == null ? "–" : (n * 100).toFixed(2) + "%");

// 날짜별 매출 표: 하루가 한 줄. 날짜를 누르면 아래 자료가 모두 그날로 바뀐다.
export function SalesDayTable({ S, L, stores, range, setRange, money, cur }) {
  const { days, total } = dayTotals(stores, range);
  const one = range && range.from === range.to ? range.from : "";
  const inside = (d) => !range || (d >= range.from && d <= range.to);
  const cells = (x) => (
    <>
      <td className="mono num">{money(x.amount, cur)}</td>
      <td className="mono num">{int(x.qty)}</td>
      <td className="mono num">{int(x.uv)}</td>
      <td className="mono num">{int(x.clickUv)}</td>
      <td className="mono num">{int(x.payUv)}</td>
      <td className="mono num">{pct(x.cvr)}</td>
    </>
  );
  return (
    <div className="tablebox salesdays">
      <table>
        <thead>
          <tr>
            <th>{S.date}</th>
            {["amount", "qty", "uv", "clickUv", "payUv", "cvr"].map((k) => (
              <th key={k} className="num">
                {S[k]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="sum">
            <th scope="row">{S.daySum(total.got)}</th>
            {cells(total)}
          </tr>
          {[...days].reverse().map((x) => (
            <tr key={x.d} className={inside(x.d) ? "" : "off"}>
              <th scope="row">
                {x.got ? (
                  <button
                    className="linkbtn mono"
                    aria-pressed={one === x.d}
                    onClick={() =>
                      setRange(one === x.d ? null : { from: x.d, to: x.d })
                    }
                  >
                    {x.d}
                  </button>
                ) : (
                  <span className="mono">{x.d}</span>
                )}{" "}
                <span className="dim">
                  {L.dow[new Date(x.d).getUTCDay()]}
                  {x.got > 0 && x.got < stores.length && " *"}
                </span>
              </th>
              {x.got ? (
                cells(x)
              ) : (
                <td colSpan={6} className="dim">
                  {S.notYet}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
