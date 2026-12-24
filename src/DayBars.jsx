import React, { useEffect, useRef, useState } from "react";
import { addUp, eachDay } from "./salesDays";
import { tipProps } from "./tip";

const int = (n) => (n || 0).toLocaleString("ko-KR");

// 날짜별 매출: 단위가 다른 지표를 한 축에 겹치지 않고 도표를 하나씩 나란히 둔다.
// stores: [{name, label, days: Map(날짜 -> 파일)}]
export function DayBars(props) {
  const { S, stores } = props;
  const got = [...new Set(stores.flatMap((s) => [...s.days.keys()]))];
  const part = got.some((d) => stores.some((s) => !s.days.has(d)));
  return (
    <section className="panel daybars">
      <h2>{S.dayCharts}</h2>
      <p className="cap">{S.dayCap}</p>
      <div className="daygrid">
        {["amount", "qty", "uv", "payUv"].map((by) => (
          <DayPlot key={by} by={by} {...props} />
        ))}
      </div>
      {part && <p className="cap">{S.partNote}</p>}
    </section>
  );
}
function DayPlot({ by, S, L, stores, range, setRange, money, cur }) {
  const ref = useRef(null);
  const [width, setWidth] = useState(500);
  useEffect(() => {
    const ob = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ob.observe(ref.current);
    return () => ob.disconnect();
  }, []);
  const got = [...new Set(stores.flatMap((s) => [...s.days.keys()]))].sort();
  const days = eachDay(got[0], got.at(-1)).slice(-62);
  const show = (v) => (by === "amount" ? money(v, cur) : int(v));
  const data = days.map((d) => {
    const parts = stores.map((s) => {
      const f = s.days.get(d);
      return { label: s.label, v: f ? addUp(f.items, by) : null };
    });
    return {
      d,
      parts,
      none: parts.every((p) => p.v == null),
      part: parts.some((p) => p.v == null),
      v: parts.reduce((n, p) => n + (p.v || 0), 0),
    };
  });
  const max = Math.max(1, ...data.map((x) => x.v)) * 1.12;
  const unit = 10 ** Math.floor(Math.log10(max / 4 || 1));
  const step = Math.max(
    1,
    [1, 2, 5, 10].map((n) => n * unit).find((n) => max / n <= 4) || 10 * unit,
  );
  const top = Math.ceil(max / step) * step;
  const every = Math.max(1, Math.ceil((days.length * 46) / width));
  const one = range && range.from === range.to ? range.from : "";
  const inside = (d) => !range || (d >= range.from && d <= range.to);
  return (
    <div className="dayplot">
      <h3>
        {S[by]}{" "}
        <span className="mono dim">
          {show(data.reduce((n, x) => n + (inside(x.d) ? x.v : 0), 0))}
        </span>
      </h3>
      <div>
        <div className="dplot wide" ref={ref} aria-label={S.dayTitle(S[by])}>
          {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => (
            <div
              className="gl"
              key={i}
              style={{ bottom: ((i * step) / top) * 100 + "%" }}
            >
              <span>{int(i * step)}</span>
            </div>
          ))}
          <div className="dcols">
            {data.map((x) => {
              const tip = [
                x.d + " " + (L.dow[new Date(x.d).getUTCDay()] || ""),
                ...(x.parts.length > 1
                  ? x.parts.map(
                      (p) =>
                        p.label + " " + (p.v == null ? S.notYet : show(p.v)),
                    )
                  : []),
                x.none ? S.notYet : S[by] + " " + show(x.v),
              ].join("\n");
              return (
                <button
                  key={x.d}
                  className={"dcol" + (inside(x.d) ? "" : " off")}
                  disabled={x.none}
                  aria-pressed={one === x.d}
                  {...tipProps(tip)}
                  aria-label={tip}
                  onClick={() =>
                    setRange(one === x.d ? null : { from: x.d, to: x.d })
                  }
                >
                  {x.v > 0 && (
                    <span
                      className="seg one"
                      style={{ height: (x.v / top) * 100 + "%" }}
                    />
                  )}
                  {!x.none && width / days.length >= 56 && (
                    <span className="tot">
                      {by === "amount" ? int(Math.round(x.v)) : int(x.v)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
        <div className="dlabels wide">
          {data.map((x, i) => (
            <span key={x.d} className={one === x.d ? "on" : ""}>
              {i % every
                ? ""
                : x.d.slice(5).replace("-", "/") +
                  (x.part && !x.none ? "*" : "")}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
