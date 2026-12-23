import React, { useEffect, useRef, useState } from "react";

import { dateSlots } from "./dateSlots";

// 상품 관리: 등록일별 상품 수(상태별로 쌓은 막대). 막대를 누르면 표가 그 기간으로 걸러진다.
// rows: [{c: 등록 시각, s: 상태}], allDates: 필터와 관계없이 가로축을 고정하는 전체 등록일
export function ProductDates({
  P,
  rows,
  allDates,
  keys,
  color,
  label,
  unit,
  setUnit,
  picked,
  setPicked,
  count,
}) {
  const ref = useRef(null);
  const [width, setWidth] = useState(900);
  useEffect(() => {
    const ob = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ob.observe(ref.current);
    return () => ob.disconnect();
  }, []);
  const slots = dateSlots(allDates, unit, picked);
  const size = unit === "month" ? 7 : 10;
  const by = {};
  for (const r of rows) {
    const b = (by[r.c.slice(0, size)] ||= {});
    b[r.s] = (b[r.s] || 0) + 1;
  }
  const sum = (b) => Object.values(b || {}).reduce((n, x) => n + x, 0);
  const max = Math.max(1, ...slots.map((d) => sum(by[d]))) * 1.12;
  const step =
    [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((s) => max / s <= 4) ||
    2000;
  const top = Math.ceil(max / step) * step;
  const every = Math.max(1, Math.ceil((slots.length * 46) / width));
  return (
    <div className="panel">
      <div className="pdhead">
        <div>
          <h2>{P.dateTitle(count)}</h2>
          <p className="cap">
            {unit === "month"
              ? P.dateCapMonth
              : picked
                ? P.dateCapIn(picked.slice(0, 7))
                : P.dateCapDay}
          </p>
        </div>
        <div className="seg" role="group" aria-label={P.dateUnit}>
          {["month", "day"].map((u) => (
            <button
              key={u}
              aria-pressed={unit === u}
              onClick={() => setUnit(u)}
            >
              {P[u]}
            </button>
          ))}
        </div>
      </div>
      <div className="legend">
        {keys.map((s) => (
          <span key={s}>
            <i className={color[s] || ""} />
            {label(s)}
          </span>
        ))}
        {picked && (
          <button className="linkbtn" onClick={() => setPicked("")}>
            {P.dateClear(picked)}
          </button>
        )}
      </div>
      <div>
        <div className="dplot" ref={ref} aria-label={P.dateTitle(count)}>
          {Array.from({ length: top / step + 1 }, (_, i) => (
            <div
              className="gl"
              key={i}
              style={{ bottom: ((i * step) / top) * 100 + "%" }}
            >
              <span>{i * step}</span>
            </div>
          ))}
          <div className="dcols">
            {slots.map((d) => {
              const b = by[d] || {},
                active = keys.filter((s) => b[s]),
                on = picked === d;
              const tip = [
                d,
                ...active.map((s) => label(s) + " " + b[s] + P.unit),
                P.dateSum(sum(b)),
              ].join("\n");
              return (
                <button
                  key={d}
                  className={
                    "dcol" + (picked.length === size && !on ? " off" : "")
                  }
                  aria-pressed={on}
                  title={tip}
                  aria-label={tip}
                  onClick={() => setPicked(on ? "" : d)}
                >
                  {active.map((s) => (
                    <span
                      key={s}
                      className={"seg " + (color[s] || "")}
                      style={{ height: (b[s] / top) * 100 + "%" }}
                    />
                  ))}
                  {sum(b) > 0 && width / slots.length >= 24 && (
                    <span className="tot">{sum(b)}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
        <div className="dlabels">
          {slots.map((d, i) => (
            <span key={d} className={picked === d ? "on" : ""}>
              {i % every
                ? ""
                : (unit === "month" ? d.slice(2) : d.slice(5)).replace(
                    "-",
                    "/",
                  )}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
