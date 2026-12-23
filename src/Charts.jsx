import React, { useRef, useState, useEffect } from "react";
import { dayList, statusKeys, cls } from "./model";
import { inRange } from "./OrderDays";
export function counts(rows, k) {
  const result = Object.create(null);
  for (const r of rows) result[r[k]] = (result[r[k]] || 0) + 1;
  return result;
}
function Bars({ field, rows, matching, filter, L, labels }) {
  const totals = counts(rows, field),
    cur = counts(matching(field), field);
  const max = Math.max(1, ...Object.values(totals));
  return (
    <div
      className="panel"
      style={{ gridArea: field === "city" ? "city" : "type" }}
    >
      <div>
        <h2>{field === "city" ? L.cityTitle : L.typeTitle}</h2>
        {field === "city" && <p className="cap">{L.cityCap}</p>}
      </div>
      <div className="hbars">
        {Object.keys(totals)
          .sort((a, b) => totals[b] - totals[a])
          .map((v) => (
            <button
              key={v}
              className="hrow"
              {...filter(field, v)}
              title={L.tipBar(cur[v] || 0, totals[v])}
            >
              <span className="name">
                {field === "city" ? (
                  <>
                    {v}
                    <small>{labels.city[v]}</small>
                  </>
                ) : (
                  labels.t[v]
                )}
              </span>
              <span className="track">
                <span
                  className="total"
                  style={{ width: (totals[v] / max) * 100 + "%" }}
                />
                <span
                  className="fill"
                  style={{ width: ((cur[v] || 0) / max) * 100 + "%" }}
                />
              </span>
              <span className="n">{cur[v] || 0}</span>
            </button>
          ))}
      </div>
    </div>
  );
}
function Dates({ rows, matching, filter, L, labels, keys, range = {} }) {
  const ref = useRef(null),
    [width, setWidth] = useState(600);
  useEffect(() => {
    const ob = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ob.observe(ref.current);
    return () => ob.disconnect();
  }, []);
  const all = counts(rows, "d"),
    days = dayList(
      Object.keys(all)
        .filter((d) => d && inRange(d, range))
        .sort(),
    );
  const by = Object.groupBy(matching("d"), (r) => r.d);
  const max = Math.max(1, ...Object.values(all)) * 1.12;
  const step =
    [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find(
      (s) => max / s <= 4,
    ) || 10000;
  const top = Math.ceil(max / step) * step,
    every = Math.max(1, Math.ceil((days.length * 40) / (width || 600)));
  const month =
    days.length > 0 && new Set(days.map((d) => d.slice(0, 7))).size === 1;
  return (
    <div className="panel" style={{ gridArea: "date" }}>
      <div>
        <h2>
          {L.dateTitle}
          {month && " · " + L.ym(days[0].slice(0, 4), +days[0].slice(5, 7))}
        </h2>
        <p className="cap">{L.dateCap}</p>
      </div>
      <div className="legend">
        {keys.map((s) => (
          <span key={s}>
            <i className={cls(s)} />
            {labels.s[s]}
          </span>
        ))}
      </div>
      <div>
        <div className="dplot" ref={ref} aria-label={L.dateTitle}>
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
            {days.map((d) => {
              const group = by[d] || [],
                b = counts(group, "s"),
                active = keys.filter((s) => b[s]);
              const tip = [
                d + " " + (L.dow[new Date(d).getUTCDay()] || ""),
                ...active.map((s) => labels.s[s] + " " + b[s] + L.unit),
                L.totalN(group.length),
              ].join("\n");
              return (
                <button
                  key={d}
                  className="dcol"
                  {...filter("d", d)}
                  title={tip}
                  aria-label={tip}
                >
                  {active.map((s) => (
                    <span
                      key={s}
                      className={"seg " + cls(s)}
                      style={{ height: (b[s] / top) * 100 + "%" }}
                    />
                  ))}
                  {group.length > 0 && days.length <= 16 && (
                    <span className="tot">{group.length}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
        <div className="dlabels">
          {days.map((d, i) => (
            <span
              key={d}
              className={filter("d", d)["aria-pressed"] ? "on" : ""}
            >
              {i % every ? "" : d.slice(5).replace("-", "/")}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
export function Statuses(props) {
  const { rows, matching, filter, L, labels, statusRaw, lang } = props;
  const all = counts(rows, "s"),
    cur = counts(matching("s"), "s"),
    keys = statusKeys(all);
  const pct = (s) => Math.round((all[s] / rows.length) * 100) + "%";
  return (
    <section>
      <div className="statusbar">
        {keys.map((s) => (
          <span
            key={s}
            className={cls(s)}
            style={{ flex: all[s] }}
            title={labels.s[s] + " " + all[s] + L.unit}
          />
        ))}
      </div>
      <div className="statuses">
        {keys.map((s) => (
          <button key={s} className={"st " + cls(s)} {...filter("s", s)}>
            <span className="lab">
              <span className="dot" />
              {labels.s[s]}
            </span>
            <span className="num">
              {cur[s] || 0}
              <span className="pct">{pct(s)}</span>
            </span>
            <span className="raw">{lang === "ko" && statusRaw[s]}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
export function Charts(props) {
  const { rows, sel } = props;
  const keys = statusKeys(counts(rows, "s"));
  return (
    <>
      <Statuses {...props} />
      <section
        className={
          "panels " +
          (["city", "t", "d"].some((k) => sel[k]?.length) ? "dim-rest" : "")
        }
      >
        <Dates {...props} keys={keys} />
        <Bars {...props} field="city" />
        <Bars {...props} field="t" />
      </section>
    </>
  );
}
