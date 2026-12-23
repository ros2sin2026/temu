import DateInput from "./DateInput.jsx";
import React from "react";
import { statusKeys, cls } from "./model";

const ymd = (t) => {
  const d = new Date(t);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("-");
};
// 발주 생성일 범위: 빠른 선택 + 직접 입력
export function DateRange({ L, value, onChange }) {
  const D = L.days;
  const ago = (n) => ymd(Date.now() - n * 86400000);
  const quick = [
    ["all", "", ""],
    ["today", ago(0), ago(0)],
    ["yesterday", ago(1), ago(1)],
    ["d7", ago(6), ago(0)],
    ["d30", ago(29), ago(0)],
  ];
  return (
    <div className="daterange">
      <div className="seg" role="group" aria-label={D.range}>
        {quick.map(([k, from, to]) => (
          <button
            key={k}
            aria-pressed={value.from === from && value.to === to}
            onClick={() => onChange({ from, to })}
          >
            {D[k]}
          </button>
        ))}
      </div>
      <span className="dates">
        <DateInput
          L={L}
          aria-label={D.from}
          value={value.from}
          max={value.to || undefined}
          onChange={(e) => onChange({ ...value, from: e.target.value })}
        />
        ~
        <DateInput
          L={L}
          aria-label={D.to}
          value={value.to}
          min={value.from || undefined}
          onChange={(e) => onChange({ ...value, to: e.target.value })}
        />
      </span>
    </div>
  );
}
export const inRange = (d, { from, to }) =>
  (!from || d >= from) && (!to || (!!d && d <= to));

// 날짜별 합계 표: 하루 한 줄, 상태별 건수와 상품 수량. 날짜를 누르면 그날 발송서를 본다.
export function OrderDays({ list, L, labels, onPick }) {
  const D = L.days;
  const keys = statusKeys(Object.fromEntries(list.map((r) => [r.s, 1])));
  const by = new Map();
  for (const r of list) {
    const x = by.get(r.d) || { d: r.d, n: 0, q: 0, miss: 0, s: {} };
    x.n++;
    x.s[r.s] = (x.s[r.s] || 0) + 1;
    if (r.p?.qty == null) x.miss++;
    else x.q += Number(r.p.qty) || 0;
    by.set(r.d, x);
  }
  const days = [...by.values()].sort((a, b) => (a.d < b.d ? 1 : -1));
  const total = (f) => days.reduce((n, x) => n + f(x), 0);
  const qty = (q, miss) => q.toLocaleString("ko-KR") + (miss ? "*" : "");
  return (
    <>
      <div className="tablebox">
        <table className="daytable">
          <thead>
            <tr>
              <th>{D.day}</th>
              <th className="num">{D.count}</th>
              {keys.map((s) => (
                <th className="num" key={s}>
                  {labels.s[s]}
                </th>
              ))}
              <th className="num">{D.qty}</th>
            </tr>
          </thead>
          <tbody>
            {days.map((x) => (
              <tr key={x.d}>
                <td className="mono">
                  {x.d ? (
                    <button className="linkbtn" onClick={() => onPick(x.d)}>
                      {x.d} {L.dow[new Date(x.d).getUTCDay()]}
                    </button>
                  ) : (
                    "–"
                  )}
                </td>
                <td className="mono num">
                  <b>{x.n}</b>
                </td>
                {keys.map((s) => (
                  <td className="mono num" key={s}>
                    {x.s[s] ? (
                      <span className={"pill " + cls(s)}>{x.s[s]}</span>
                    ) : (
                      <span className="dim">0</span>
                    )}
                  </td>
                ))}
                <td className="mono num">{qty(x.q, x.miss)}</td>
              </tr>
            ))}
            {!days.length && (
              <tr>
                <td className="empty" colSpan={3 + keys.length}>
                  {L.noMatch}
                </td>
              </tr>
            )}
          </tbody>
          {days.length > 1 && (
            <tfoot>
              <tr>
                <td>{D.sum(days.length)}</td>
                <td className="mono num">{total((x) => x.n)}</td>
                {keys.map((s) => (
                  <td className="mono num" key={s}>
                    {total((x) => x.s[s] || 0)}
                  </td>
                ))}
                <td className="mono num">
                  {qty(
                    total((x) => x.q),
                    total((x) => x.miss),
                  )}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {total((x) => x.miss) > 0 && (
        <p className="dim">{D.missing(total((x) => x.miss))}</p>
      )}
    </>
  );
}
