import React, { useState } from "react";
import { tipProps } from "./tip";

const SLICES = 5;
const pct = (v, all) => (all ? ((v / all) * 100).toFixed(1) + "%" : "–");

// 도넛 조각: 12시에서 시계 방향. 한 조각이 전부면 원 두 개로 그린다.
export function arc(from, to, R = 70, r = 44) {
  const at = (t, rad) => {
    const a = t * 2 * Math.PI - Math.PI / 2;
    return (
      (80 + rad * Math.cos(a)).toFixed(3) +
      " " +
      (80 + rad * Math.sin(a)).toFixed(3)
    );
  };
  if (to - from > 0.9999) {
    const ring = (rad) =>
      `M80 ${80 - rad}A${rad} ${rad} 0 1 1 80 ${80 + rad}A${rad} ${rad} 0 1 1 80 ${80 - rad}Z`;
    return ring(R) + ring(r);
  }
  const big = to - from > 0.5 ? 1 : 0;
  return `M${at(from, R)}A${R} ${R} 0 ${big} 1 ${at(to, R)}L${at(to, r)}A${r} ${r} 0 ${big} 0 ${at(from, r)}Z`;
}

// 여러 지표를 한 도표에서 본다: 가로 막대 · 수직 막대 · 원형. 단위가 달라 축은 지표마다 따로 쓴다.
// metrics: [{key, label, show(값), asc: 적은 순, pie: false면 원형에서 뺌(더할 수 없는 값)}]
// toneOf(행): 가로 막대의 색(재고 상황 등). 다른 모양에서는 이름 옆 점으로만 표시한다
// extra: 가로 막대 오른쪽 끝의 참고 값 {label, text(행)}
export function MultiChart({
  S,
  title,
  rows,
  metrics,
  initial,
  idOf,
  nameOf,
  idLabel,
  aboutOf,
  extra,
  onPick,
  blocked,
  toneOf,
  toneLegend,
}) {
  const [chosen, setBy] = useState(initial || metrics[0].key);
  const [kind, setKind] = useState("bar");
  const [hot, setHot] = useState(""); // 원형에서 가리키는 항목
  const used =
    kind === "pie" ? metrics.filter((m) => m.pie !== false) : metrics;
  const by = used.some((m) => m.key === chosen) ? chosen : used[0].key;
  const main = used.find((m) => m.key === by);
  const cmp = (m, a, b) => {
    const x = a[m.key],
      y = b[m.key];
    if (x == null || y == null) return (x == null) - (y == null);
    return m.asc ? x - y : y - x;
  };
  const order = [main, ...metrics.filter((m) => m !== main)];
  const list = rows
    .filter((r) => metrics.some((m) => r[m.key] > 0))
    .sort((a, b) => {
      for (const m of order) {
        const c = cmp(m, a, b);
        if (c) return c;
      }
      return 0;
    });
  // 지표마다 정해진 색(정렬이나 모양을 바꿔도 그대로)
  const color = (m) => `var(--pie-${metrics.indexOf(m) + 1})`;
  const text = (m, r) => (r[m.key] == null ? "–" : m.show(r[m.key]));
  const max = {},
    total = {},
    chars = {};
  for (const m of metrics) {
    max[m.key] = Math.max(0, ...list.map((r) => r[m.key] || 0)) || 1;
    total[m.key] = list.reduce((n, r) => n + (r[m.key] || 0), 0);
    chars[m.key] = Math.max(2, ...list.map((r) => text(m, r).length));
  }
  const tip = (r) =>
    [
      ...aboutOf(r),
      ...metrics.map((m) => m.label + " " + text(m, r)),
      extra && extra.label + " " + extra.text(r),
    ]
      .filter(Boolean)
      .join("\n");
  // 원형은 조각이 많으면 읽을 수 없어 상위 5개와 나머지로 묶는다. 원마다 같은 항목은 같은 색.
  const rest = list.slice(SLICES);
  const slices = list.slice(0, SLICES).map((r, i) => ({
    ...r,
    id: idOf(r),
    title: nameOf(r),
    color: `var(--pie-${i + 1})`,
    row: r,
  }));
  if (rest.length)
    slices.push({
      ...Object.fromEntries(
        used.map((m) => [m.key, rest.reduce((n, r) => n + (r[m.key] || 0), 0)]),
      ),
      id: "rest",
      title: S.restN(rest.length),
      color: "var(--pie-rest)",
    });
  const hover = (id) => ({
    onMouseEnter: () => setHot(id),
    onMouseLeave: () => setHot(""),
  });
  const grid = {
    gridTemplateColumns: `120px repeat(${metrics.length}, minmax(130px, 1fr))${extra ? " 84px" : ""}`,
    minWidth: 140 + metrics.length * 150 + (extra ? 100 : 0),
  };
  // 원형 조각: 설명 상자를 띄우고 다른 조각을 흐리게
  const sliceProps = (s, m, all) => {
    const t = tipProps(
      [
        ...(s.row ? aboutOf(s.row) : [s.title]),
        m.label + " " + m.show(s[m.key]) + " · " + pct(s[m.key], all),
      ]
        .filter(Boolean)
        .join("\n"),
    );
    return {
      ...t,
      onMouseEnter: (e) => {
        setHot(s.id);
        t.onMouseEnter(e);
      },
      onMouseLeave: () => {
        setHot("");
        t.onMouseLeave();
      },
    };
  };
  const ready = !blocked && list.length > 0;
  return (
    <section className="panel pairpanel">
      <div className="pdhead">
        <div>
          <h2>{title(list.length)}</h2>
          <p className="cap">
            {blocked ||
              (kind === "pie"
                ? S.pieCap(main.label)
                : kind === "col"
                  ? S.colCap
                  : S.pairCap)}
          </p>
        </div>
        <div className="pairswitch">
          {kind !== "bar" && (
            <label className="sortby">
              {kind === "pie" ? S.topBy : S.sortBy}{" "}
              <select
                className="catsel"
                value={by}
                onChange={(e) => setBy(e.target.value)}
              >
                {used.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="seg" role="group" aria-label={S.kind}>
            {["bar", "col", "pie"].map((k) => (
              <button
                key={k}
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
              >
                {S[k]}
              </button>
            ))}
          </div>
        </div>
      </div>
      {ready && toneLegend}
      {ready && kind === "col" && (
        <div className="legend">
          {metrics.map((m) => (
            <span key={m.key}>
              <i style={{ background: color(m) }} />
              {m.label}
            </span>
          ))}
        </div>
      )}
      {ready && kind === "bar" && (
        <div
          className="pairs"
          tabIndex={0}
          role="region"
          aria-label={title(list.length)}
        >
          <div className="pair pairhead" style={grid}>
            <span>{idLabel}</span>
            {metrics.map((m) => (
              <button
                key={m.key}
                aria-pressed={by === m.key}
                onClick={() => setBy(m.key)}
              >
                {m.label}
                {by === m.key ? (m.asc ? " ▴" : " ▾") : ""}
              </button>
            ))}
            {extra && <span className="n">{extra.label}</span>}
          </div>
          {list.map((r) => (
            <button
              key={idOf(r)}
              className="pair"
              style={grid}
              onClick={() => onPick(r)}
              {...tipProps(tip(r))}
            >
              <span className="name">{nameOf(r)}</span>
              {metrics.map((m) => (
                <span className="pbar" key={m.key}>
                  <span className="ptrack">
                    <span
                      className="fill"
                      style={{
                        width: ((r[m.key] || 0) / max[m.key]) * 100 + "%",
                        minWidth: r[m.key] > 0 ? 2 : 0,
                        background: toneOf?.(r),
                      }}
                    />
                  </span>
                  <span className="n" style={{ minWidth: chars[m.key] + "ch" }}>
                    {text(m, r)}
                  </span>
                </span>
              ))}
              {extra && <span className="n">{extra.text(r)}</span>}
            </button>
          ))}
        </div>
      )}
      {ready && kind === "col" && (
        <>
          <div
            className="cols"
            key={by}
            tabIndex={0}
            role="region"
            aria-label={title(list.length)}
          >
            {list.map((r) => (
              <button
                key={idOf(r)}
                className="col"
                style={{ flexBasis: metrics.length * 22 + 26 }}
                onClick={() => onPick(r)}
                {...tipProps(tip(r))}
              >
                <span className="cplot">
                  {metrics.map((m) => (
                    <span className="cbar" key={m.key}>
                      <span className="n">{text(m, r)}</span>
                      <span
                        className="fill"
                        style={{
                          height: ((r[m.key] || 0) / max[m.key]) * 190 + "px",
                          minHeight: r[m.key] > 0 ? 2 : 0,
                          background: color(m),
                        }}
                      />
                    </span>
                  ))}
                </span>
                <span className="cname">
                  {toneOf && (
                    <i className="tone" style={{ background: toneOf(r) }} />
                  )}
                  {nameOf(r)}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
      {ready && kind === "pie" && (
        <>
          <div className="pies">
            {used.map((m) => {
              let at = 0;
              const all = total[m.key];
              return (
                <figure key={m.key}>
                  <svg
                    viewBox="0 0 160 160"
                    role="img"
                    aria-label={m.label + " " + m.show(all)}
                  >
                    {slices
                      .filter((s) => s[m.key] > 0)
                      .map((s) => {
                        const from = at;
                        at += s[m.key] / all;
                        return (
                          <path
                            key={s.id}
                            d={arc(from, at)}
                            fillRule="evenodd"
                            style={{ fill: s.color }}
                            className={hot && hot !== s.id ? "off" : ""}
                            {...sliceProps(s, m, all)}
                          />
                        );
                      })}
                  </svg>
                  <figcaption>
                    <span>{m.label}</span>
                    <b>{m.show(all)}</b>
                  </figcaption>
                </figure>
              );
            })}
          </div>
          <table className="pielegend">
            <thead>
              <tr>
                <th>{idLabel}</th>
                {used.map((m) => (
                  <th key={m.key}>{m.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {slices.map((s) => (
                <tr
                  key={s.id}
                  className={hot === s.id ? "on" : ""}
                  {...hover(s.id)}
                >
                  <td>
                    <i style={{ background: s.color }} />
                    {s.row ? (
                      <button
                        onClick={() => onPick(s.row)}
                        {...tipProps(tip(s.row))}
                      >
                        {s.title}
                      </button>
                    ) : (
                      <span>{s.title}</span>
                    )}
                  </td>
                  {used.map((m) => (
                    <td key={m.key}>
                      {text(m, s)}{" "}
                      <small>{pct(s[m.key] || 0, total[m.key])}</small>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {!blocked && !list.length && <p className="cap">{S.noBars}</p>}
    </section>
  );
}
