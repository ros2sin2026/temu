import React from "react";
import { Bar } from "./SalesCharts";
import { STATES, stockState } from "./stockSheet";

const int = (n) => (n ?? 0).toLocaleString("ko-KR");
// 판매 가능 일수 구간: [이름 키, 초과, 이하, 재고 상황]
export const DAY_BANDS = [
  ["d1", -1, 1, "urgent"],
  ["d3", 1, 3, "urgent"],
  ["d7", 3, 7, "other"],
  ["more", 7, Infinity, "good"],
];
// 색만으로 구분하지 않도록 이름과 수를 함께 적는다
export function StateLegend({ S, rows }) {
  return (
    <div className="legend statelegend">
      {STATES.map((k) => (
        <span key={k}>
          <i style={{ background: `var(--st-${k})` }} />
          {S.state[k]} <b>{rows.filter((r) => stockState(r) === k).length}</b>{" "}
          <span className="dim">{S.stateCap[k]}</span>
        </span>
      ))}
    </div>
  );
}
export const inBand = (r, band) => {
  const b = DAY_BANDS.find(([k]) => k === band);
  return !b || (r.days != null && r.days > b[1] && r.days <= b[2]);
};

// 재고 관리: 판매 가능 일수 구간(누르면 걸러짐) · 판매점별 수집 범위. found: 검색만 적용된 행
export function StockCharts({ S, found, band, setBand, coverage }) {
  const days = found.some((r) => r.days != null);
  const bands = DAY_BANDS.map(([k, , , state]) => [
    k,
    state,
    found.filter((r) => inBand(r, k)).length,
  ]);
  const most = Math.max(1, ...bands.map(([, , n]) => n));
  if (!days && !coverage.length) return null;
  return (
    <section
      className={"salessummary" + (days && coverage.length ? " two" : "")}
    >
      {days && (
        <div className="panel salesside">
          <div>
            <h2>{S.bandTitle}</h2>
            <p className="cap">{S.bandCap}</p>
          </div>
          <div className={"hbars" + (band ? " dim-rest" : "")}>
            {bands.map(([k, state, n]) => (
              <Bar
                key={k}
                name={S[k]}
                value={n}
                max={most}
                text={int(n)}
                tip={S[k] + " " + int(n) + "\n" + S.state[state]}
                color={`var(--st-${state})`}
                pressed={band === k}
                onClick={() => setBand(band === k ? "" : k)}
              />
            ))}
          </div>
        </div>
      )}
      {coverage.length > 0 && (
        <div className="panel salesside">
          <div>
            <h2>{S.coverTitle}</h2>
            <p className="cap">{S.coverCap}</p>
          </div>
          <div className="hbars">
            {coverage.map((c) => (
              <Bar
                key={c.name}
                name={c.label}
                value={c.seen}
                max={c.all}
                rest
                text={c.seen + " / " + c.all}
                tip={c.name + "\n" + c.seen + " / " + c.all}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
