import React, { useEffect, useRef, useState } from "react";
import { Bar } from "./SalesCharts";
import { tipProps } from "./tip";

export const FORMS = ["pie", "bar", "line"];
// 같은 로그인의 판매점은 색이 같으므로 원형은 농도, 선형은 선 모양으로 나눈다
const SHADES = [100, 68, 42];
const DASHES = ["", "7 4", "2 4"];
const shade = (s) =>
  `color-mix(in srgb, ${s.color} ${SHADES[s.nth % 3]}%, var(--surface))`;

// 지표 하나의 도표. stores: [{name, short, full, color, nth, v, line: Map(때 -> 값)}]
export function StoreChart({
  N,
  id,
  stores,
  show,
  showDay, // 선형에서 하루 값을 적는 방법
  axis,
  slots,
  form,
  setForm,
}) {
  return (
    <div className="panel salesside" data-chart={id}>
      <div className="charthead">
        <div>
          <h2>{N.charts[id][0]}</h2>
          <p className="cap">
            {form === "line" ? N.charts[id][2] : N.charts[id][1]}
            {form === "pie" && " · " + N.share}
          </p>
        </div>
        <div className="seg" role="group" aria-label={N.form}>
          {FORMS.map((f) => (
            <button
              key={f}
              aria-pressed={form === f}
              onClick={() => setForm(f)}
            >
              {N.forms[f]}
            </button>
          ))}
        </div>
      </div>
      {form === "pie" ? (
        <Pie {...{ N, stores, show }} />
      ) : form === "line" ? (
        <Lines {...{ N, stores, axis, slots }} show={showDay} />
      ) : (
        <Bars {...{ N, stores, show }} />
      )}
    </div>
  );
}
function Bars({ N, stores, show }) {
  const max = Math.max(1e-9, ...stores.map((s) => s.v || 0));
  return (
    <div className="hbars">
      {stores.map((s) => {
        const text = s.v == null ? N.none : show(s.v);
        return (
          <Bar
            key={s.name}
            name={s.short}
            value={s.v || 0}
            max={max}
            text={text}
            color={s.color}
            tip={[s.full, text, s.about].filter(Boolean).join("\n")}
          />
        );
      })}
    </div>
  );
}
function Pie({ N, stores, show }) {
  const sum = stores.reduce((n, s) => n + (s.v || 0), 0);
  if (!sum) return <p className="dim">{N.none}</p>;
  const at = (t) => {
    const a = t * 2 * Math.PI - Math.PI / 2;
    return `${50 + 48 * Math.cos(a)} ${50 + 48 * Math.sin(a)}`;
  };
  let t = 0;
  const parts = stores.map((s) => {
    const from = t;
    const part = (s.v || 0) / sum;
    t += part;
    const pct = s.v == null ? "–" : (part * 100).toFixed(1) + "%";
    const text = s.v == null ? N.none : show(s.v);
    return {
      s,
      pct,
      text,
      part,
      d: `M50 50L${at(from)}A48 48 0 ${part > 0.5 ? 1 : 0} 1 ${at(t)}Z`,
      tip: [s.full, text + " · " + pct, s.about].filter(Boolean).join("\n"),
    };
  });
  return (
    <div className="storepie">
      <svg viewBox="0 0 100 100" role="img" aria-label={N.share}>
        {parts
          .filter((p) => p.part > 0)
          .map((p) =>
            p.part > 0.9999 ? (
              <circle
                key={p.s.name}
                cx="50"
                cy="50"
                r="48"
                fill={shade(p.s)}
                {...tipProps(p.tip)}
              />
            ) : (
              <path
                key={p.s.name}
                d={p.d}
                fill={shade(p.s)}
                {...tipProps(p.tip)}
              />
            ),
          )}
      </svg>
      <ul>
        {parts.map((p) => (
          <li key={p.s.name}>
            <i style={{ background: shade(p.s) }} />
            <span>{p.s.short}</span>
            <span className="mono">{p.text}</span>
            <b className="mono">{p.pct}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
const H = 132;
const LEFT = 46;
function Lines({ N, stores, show, axis, slots }) {
  const ref = useRef(null);
  const [width, setWidth] = useState(270);
  const [on, setOn] = useState(-1);
  useEffect(() => {
    const ob = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ob.observe(ref.current);
    return () => ob.disconnect();
  }, []);
  const all = stores.flatMap((s) =>
    slots.map((d) => s.line.get(d)).filter((v) => v != null),
  );
  const max = Math.max(1, ...all);
  const unit = 10 ** Math.floor(Math.log10(max / 3));
  const step = Math.max(
    1,
    [1, 2, 5, 10].map((n) => n * unit).find((n) => max / n <= 3) || 10 * unit,
  );
  const top = Math.ceil(max / step) * step;
  const x = (i) =>
    slots.length < 2
      ? (LEFT + width) / 2
      : LEFT + 5 + (i * (width - LEFT - 12)) / (slots.length - 1);
  const y = (v) => 6 + (1 - v / top) * (H - 12);
  const every = Math.max(1, Math.ceil((slots.length * 44) / (width - LEFT)));
  const gap = slots.length < 2 ? width - LEFT : x(1) - x(0);
  return (
    <div className="storelines" ref={ref}>
      {!all.length ? (
        <p className="dim">{N.none}</p>
      ) : (
        <svg
          width={width}
          height={H + 18}
          role="img"
          aria-label={slots[0] + " ~ " + slots.at(-1)}
          onMouseLeave={() => setOn(-1)}
        >
          {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => (
            <g key={i}>
              <line
                className="grid"
                x1={LEFT}
                x2={width}
                y1={y(i * step)}
                y2={y(i * step)}
              />
              <text x={LEFT - 6} y={y(i * step) + 4} textAnchor="end">
                {axis(i * step)}
              </text>
            </g>
          ))}
          {slots.map((d, i) =>
            (slots.length - 1 - i) % every ? null : (
              <text
                key={d}
                x={Math.min(x(i), width - 17)}
                y={H + 14}
                textAnchor="middle"
              >
                {d.length > 7 ? d.slice(5) : d.slice(2)}
              </text>
            ),
          )}
          {on >= 0 && (
            <line className="cross" x1={x(on)} x2={x(on)} y1="6" y2={H - 6} />
          )}
          {stores.map((s) => {
            // 받지 않은 날은 선을 잇지 않는다. 드문드문 잰 재고(sparse)만 잰 날끼리 잇는다
            const runs = [];
            let open = false;
            slots.forEach((d, i) => {
              const v = s.line.get(d);
              if (v == null) {
                if (!s.sparse) open = false;
                return;
              }
              if (!open) runs.push([]);
              open = true;
              runs.at(-1).push([x(i), y(v), i]);
            });
            return (
              <g key={s.name} style={{ stroke: s.color, fill: s.color }}>
                {runs.map((r) => (
                  <polyline
                    key={r[0][2]}
                    points={r.map(([a, b]) => a + "," + b).join(" ")}
                    strokeDasharray={DASHES[s.nth % 3]}
                  />
                ))}
                {runs.flatMap((r) =>
                  r
                    .filter(([, , i]) => s.sparse || r.length === 1 || i === on)
                    .map(([a, b, i]) => <circle key={i} cx={a} cy={b} r="4" />),
                )}
              </g>
            );
          })}
          {slots.map((d, i) => (
            <rect
              key={d}
              x={x(i) - gap / 2}
              y="0"
              width={gap}
              height={H}
              fill="transparent"
              onMouseOver={() => setOn(i)}
              {...tipProps(
                [
                  d,
                  ...stores.map((s) => {
                    const v = s.line.get(d);
                    return s.short + " " + (v == null ? "–" : show(v));
                  }),
                ].join("\n"),
              )}
            />
          ))}
        </svg>
      )}
      <div className="linekeys">
        {stores.map((s) => (
          <span key={s.name}>
            <svg width="18" height="8" aria-hidden="true">
              <line
                x1="0"
                x2="18"
                y1="4"
                y2="4"
                style={{ stroke: s.color }}
                strokeDasharray={DASHES[s.nth % 3]}
              />
            </svg>
            {s.short}
          </span>
        ))}
      </div>
    </div>
  );
}
