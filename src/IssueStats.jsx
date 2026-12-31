import React, { useState } from "react";
import { Bar } from "./SalesCharts";
import { arc } from "./MultiChart";
import { tipProps } from "./tip";
import { ISSUE_TABS } from "./issueSheet";
import {
  QC_FAIL,
  exceptionStats,
  group,
  product,
  qcStats,
  qualityStats,
  returnStats,
} from "./issueStats";

const int = (n) => (n == null ? "–" : n.toLocaleString("ko-KR"));
const pct = (n) => (n == null ? "–" : (n * 100).toFixed(1) + "%");
const fix = (n, d = 1) => (n == null ? "–" : n.toFixed(d));

function Cards({ items }) {
  return (
    <div className="salescards issuecards">
      {items.map(({ label, value, note, tone, onClick, pressed }) => {
        const Tag = onClick ? "button" : "div";
        return (
          <Tag
            className={"card" + (tone ? " edge" : "")}
            style={tone && { "--edge": `var(--st-${tone})` }}
            key={label}
            onClick={onClick}
            aria-pressed={pressed}
          >
            <div className="label">{label}</div>
            <div className="big">{value}</div>
            {note && <div className="dim note">{note}</div>}
          </Tag>
        );
      })}
    </div>
  );
}
// 많은 순서의 가로 막대. 누르면 아래 표가 그 자료만 남는다
function Ranked({ title, cap, by, groups, name, color, pick, onPick, T }) {
  const top = groups.slice(0, 8);
  const most = Math.max(1, ...top.map((g) => g.n));
  const on = pick?.by === by;
  if (!top.length) return null;
  return (
    <div className="panel salesside">
      <div>
        <h2>{title}</h2>
        <p className="cap">
          {cap}
          {groups.length > top.length &&
            " · " + T.topOf(top.length, groups.length)}
        </p>
      </div>
      <div className={"hbars" + (on ? " dim-rest" : "")}>
        {top.map((g) => (
          <Bar
            key={g.key}
            name={name(g.key, g) || "–"}
            value={g.n}
            max={most}
            text={int(g.n)}
            tip={(name(g.key, g) || "–") + "\n" + int(g.n)}
            color={color}
            pressed={on && pick.key === g.key}
            onClick={() => onPick({ by, key: g.key, label: name(g.key, g) })}
          />
        ))}
      </div>
    </div>
  );
}
function Timeline({ title, cap, time, color, pick, onPick, T }) {
  const { items } = time;
  const max = Math.max(1, ...items.map((x) => x.n));
  const unit = 10 ** Math.floor(Math.log10(max / 3 || 1));
  const step = Math.max(
    1,
    [1, 2, 5, 10].map((n) => n * unit).find((n) => max / n <= 3) || 10 * unit,
  );
  const top = Math.ceil((max * 1.12) / step) * step;
  const every = Math.max(1, Math.ceil(items.length / 10));
  const on = pick?.by === "date";
  if (!items.length) return null;
  return (
    <div className="panel salesside">
      <div>
        <h2>{title}</h2>
        <p className="cap">{cap}</p>
      </div>
      <div className={"timebox" + (on ? " dim-rest" : "")}>
        <div className="dplot issueplot">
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
            {items.map((x) => (
              <button
                key={x.key}
                className="dcol"
                disabled={!x.n}
                aria-pressed={on && pick.key === x.key}
                {...tipProps(x.key + "\n" + (x.none ? T.notYet : int(x.n)))}
                onClick={() => onPick({ by: "date", key: x.key, label: x.key })}
              >
                {x.n > 0 && (
                  <span
                    className="seg one"
                    style={{
                      height: (x.n / top) * 100 + "%",
                      background: color,
                    }}
                  />
                )}
                {x.n > 0 && items.length <= 16 && (
                  <span className="tot">{int(x.n)}</span>
                )}
              </button>
            ))}
          </div>
        </div>
        <div className="dlabels">
          {items.map((x, i) => (
            <span key={x.key}>
              {i % every
                ? ""
                : time.unit === "month"
                  ? x.key.slice(2).replace("-", ".")
                  : x.key.slice(5).replace("-", "/") + (x.none ? "*" : "")}
            </span>
          ))}
        </div>
        {items.some((x) => x.none) && <p className="cap">{T.gapNote}</p>}
      </div>
    </div>
  );
}
// 상황 분석표. cols: [머리글, 칸, 숫자 여부]
function Facts({ title, cap, cols, rows, T, children }) {
  const [all, setAll] = useState(false);
  const list = all ? rows : rows.slice(0, 10);
  if (!rows.length) return null;
  return (
    <section className="panel issuefacts">
      <div>
        <h2>{title}</h2>
        <p className="cap">{cap}</p>
      </div>
      {children}
      <div className="tablebox">
        <table className="salestable">
          <thead>
            <tr>
              {cols.map(([h, , n]) => (
                <th key={h} className={n ? "num" : ""}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.key}>
                {cols.map(([h, cell, n]) => (
                  <td key={h} className={n ? "num" : ""}>
                    {cell(r) || "–"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > 10 && (
        <button className="more" onClick={() => setAll(!all)}>
          {all ? T.less : T.more(rows.length)}
        </button>
      )}
    </section>
  );
}
// 구간별 비중 원형 도표. 고른 값마다 하나씩 그린다. 평균은 더할 수 없어 표에만 둔다
const PIES = ["count", "cases", "reviews", "issues"];
function BandPies({ T, bands, label, tab, onBand }) {
  const [chosen, setChosen] = useState(PIES.slice(0, 2));
  const got = bands.filter((b) => b.count != null);
  const used = PIES.filter((k) => chosen.includes(k));
  const sum = (k) => got.reduce((n, b) => n + b[k], 0);
  return (
    <div className="bandpies">
      <div className="pairswitch" role="group" aria-label={T.pieBy}>
        {PIES.map((k) => (
          <label className="dailybox" key={k}>
            <input
              type="checkbox"
              checked={used.includes(k)}
              disabled={used.length === 1 && used[0] === k}
              onChange={() =>
                setChosen(
                  used.includes(k) ? used.filter((x) => x !== k) : [...used, k],
                )
              }
            />{" "}
            {T.pies[k]}
          </label>
        ))}
      </div>
      <div className="pies">
        {used.map((k) => {
          const all = sum(k);
          let at = 0;
          return (
            <div className="bandpie" key={k}>
              <figure>
                <svg
                  viewBox="0 0 160 160"
                  role="img"
                  aria-label={T.pies[k] + " " + int(all)}
                >
                  {!all && (
                    <path
                      d={arc(0, 1)}
                      fillRule="evenodd"
                      style={{ fill: "var(--line)" }}
                    />
                  )}
                  {got
                    .filter((b) => b[k] > 0)
                    .map((b) => {
                      const from = at;
                      at += b[k] / all;
                      return (
                        <path
                          key={b.key}
                          d={arc(from, at)}
                          fillRule="evenodd"
                          style={{ fill: `var(--st-${b.tone})` }}
                          className={tab && tab !== b.key ? "off" : ""}
                          {...tipProps(
                            `${label(b.key)}\n${T.pies[k]} ${int(b[k])} · ${pct(b[k] / all)}`,
                          )}
                          onClick={() => onBand(b.key)}
                        />
                      );
                    })}
                </svg>
                <figcaption>
                  <span>{T.pies[k]}</span>
                  <b>{int(all)}</b>
                </figcaption>
              </figure>
              <ul>
                {got.map((b) => (
                  <li key={b.key}>
                    <i style={{ background: `var(--st-${b.tone})` }} />
                    <span>{label(b.key)}</span>
                    <b>{int(b[k])}</b>
                    <small>{all ? pct(b[k] / all) : "–"}</small>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <p className="cap">{T.pieNote}</p>
    </div>
  );
}
const Name = ({ r }) => (
  <>
    <div className="factname" title={r.name}>
      {r.name}
    </div>
    {r.spu && <span className="dim mono">SPU {r.spu}</span>}
  </>
);

// rows: 이 종류의 모든 탭의 행. collected: 받은 탭 이름. got: 받은 판매점+탭. periods: 받은 기간들
export function IssueStats({
  L,
  kind,
  rows,
  collected,
  got,
  periods,
  asOf,
  stores,
  alias,
  tab,
  setTab,
  pick,
  onPick,
}) {
  const T = L.issue.an;
  const say = (v) => T.values[v] || v;
  const path = (v) => T.values[v] || v.split("/").slice(1).join(" / ") || v;
  const shared = { T, pick, onPick };
  const byStore = stores.length > 1 && (
    <Ranked
      {...shared}
      title={T.byStore}
      cap={T.rowsCap}
      by="store"
      groups={group(
        kind === "qc" ? rows.filter((r) => r.tab === QC_FAIL) : rows,
        "store",
      )}
      name={(n) => alias(n) || n}
      color={kind === "qc" ? "var(--st-urgent)" : undefined}
    />
  );
  if (kind === "returns") {
    const s = returnStats(rows, periods);
    return (
      <>
        <Cards
          items={[
            { label: T.packs, value: int(s.packs) },
            { label: T.qty, value: int(s.qty) },
            { label: T.warehouses, value: int(s.warehouses.length) },
            {
              label: T.waiting,
              value: int(s.waiting),
              tone: s.waiting ? "warn" : "good",
              note: T.waitingNote,
            },
          ]}
        />
        <section className="issuecharts">
          <Timeline
            {...shared}
            title={T.time[s.time.unit](T.qty)}
            cap={T.packedCap}
            time={s.time}
          />
          <Ranked
            {...shared}
            title={T.byWarehouse}
            cap={T.qtyCap}
            by="warehouse"
            groups={s.warehouses}
            name={say}
          />
          <Ranked
            {...shared}
            title={T.byCarrier}
            cap={T.qtyCap}
            by="carrier"
            groups={s.carriers}
            name={say}
          />
          {byStore}
        </section>
        <Facts
          T={T}
          title={T.facts.returns}
          cap={T.factsCap.returns}
          rows={s.table}
          cols={[
            [T.warehouse, (r) => say(r.key)],
            [T.packs, (r) => int(r.packs), 1],
            [T.qty, (r) => int(r.qty), 1],
            [T.share, (r) => pct(r.share), 1],
            [T.waiting, (r) => int(r.waiting), 1],
            [T.carrier, (r) => say(r.carrier)],
            [T.last, (r) => r.last],
          ]}
        />
      </>
    );
  }
  if (kind === "exceptions") {
    const s = exceptionStats(rows, periods);
    return (
      <>
        <Cards
          items={[
            {
              label: T.exceptions,
              value: int(s.count),
              tone: s.count ? "warn" : "good",
            },
            { label: T.orders, value: int(s.orders) },
            { label: T.types, value: int(s.types.length) },
          ]}
        />
        <section className="issuecharts">
          <Timeline
            {...shared}
            title={T.time[s.time.unit](T.exceptions)}
            cap={T.reportedCap}
            time={s.time}
          />
          <Ranked
            {...shared}
            title={T.byType}
            cap={T.rowsCap}
            by="type"
            groups={s.types}
            name={path}
          />
          <Ranked
            {...shared}
            title={T.byCategory}
            cap={T.rowsCap}
            by="leaf"
            groups={s.leaves}
            name={say}
          />
          {byStore}
        </section>
        <Facts
          T={T}
          title={T.facts.exceptions}
          cap={T.factsCap.exceptions}
          rows={s.table}
          cols={[
            [T.type, (r) => path(r.key)],
            [T.exceptions, (r) => int(r.count), 1],
            [T.share, (r) => pct(r.share), 1],
            [T.orders, (r) => int(r.orders), 1],
            [T.category, (r) => say(r.leaf)],
            [
              T.handling,
              (r) => r.handling.map(([h, n]) => say(h) + " " + n).join(" · "),
            ],
            [T.last, (r) => r.last],
          ]}
        />
      </>
    );
  }
  if (kind === "qc") {
    if (!collected.includes(QC_FAIL))
      return <p className="notice">{T.noFail}</p>;
    const s = qcStats(rows, asOf);
    const red = "var(--st-urgent)";
    return (
      <>
        <Cards
          items={[
            {
              label: T.fails,
              value: int(s.count),
              tone: s.count ? "urgent" : "good",
            },
            { label: T.failProducts, value: int(s.products.length) },
            {
              label: T.repeat,
              value: int(s.repeat),
              note: T.repeatNote,
              tone: s.repeat ? "urgent" : undefined,
            },
            { label: T.failOrders, value: int(s.orders) },
            { label: T.recent, value: int(s.recent), note: T.recentNote },
          ]}
        />
        <section className="issuecharts">
          <Timeline
            {...shared}
            title={T.time[s.time.unit](T.fails)}
            cap={T.checkedCap + (s.undated ? " · " + T.undated(s.undated) : "")}
            time={s.time}
            color={red}
          />
          <Ranked
            {...shared}
            title={T.byProduct}
            cap={T.rowsCap}
            by="product"
            groups={s.products}
            name={(_, g) => product(g.rows[0].get("商品信息")).name}
            color={red}
          />
          <Ranked
            {...shared}
            title={T.byCategory}
            cap={T.rowsCap}
            by="category"
            groups={s.categories}
            name={say}
            color={red}
          />
          {byStore}
        </section>
        <Facts
          T={T}
          title={T.facts.qc}
          cap={T.factsCap.qc}
          rows={s.table}
          cols={[
            [T.product, (r) => <Name r={r} />],
            [T.category, (r) => say(r.category)],
            [
              T.fails,
              (r) => (
                <span className={"pill" + (r.count > 1 ? " st-urgent" : "")}>
                  {int(r.count)}
                </span>
              ),
              1,
            ],
            [T.share, (r) => pct(r.share), 1],
            [T.skus, (r) => int(r.skus), 1],
            [T.failOrders, (r) => int(r.orders), 1],
            [T.lastCheck, (r) => r.last],
          ]}
        />
      </>
    );
  }
  const s = qualityStats(rows, collected);
  const label = (k) => L.issue.tabs[k] || k;
  const shown = tab ? rows.filter((r) => r.tab === tab) : rows;
  const most = Math.max(1, ...s.bands.map((b) => b.count || 0));
  const toggle = (k) => setTab(tab === k ? "" : k);
  return (
    <>
      <Cards
        items={s.bands.map((b) => ({
          label: label(b.key),
          value: b.count == null ? T.notYet : int(b.count),
          note: T.bands[b.tone],
          tone: b.tone,
          pressed: tab === b.key,
          onClick: b.count == null ? undefined : () => toggle(b.key),
        }))}
      />
      <section className="issuecharts">
        <div className="panel salesside">
          <div>
            <h2>{T.byBand}</h2>
            <p className="cap">{T.bandCap}</p>
          </div>
          <div className={"hbars" + (tab ? " dim-rest" : "")}>
            {s.bands.map((b) => (
              <Bar
                key={b.key}
                name={label(b.key)}
                value={b.count || 0}
                max={most}
                text={b.count == null ? "–" : int(b.count)}
                tip={
                  label(b.key) +
                  "\n" +
                  (b.count == null
                    ? T.notYet
                    : int(b.count) + " · " + pct(b.share))
                }
                color={`var(--st-${b.tone})`}
                pressed={tab === b.key}
                onClick={b.count == null ? undefined : () => toggle(b.key)}
              />
            ))}
          </div>
        </div>
        <Ranked
          {...shared}
          title={T.byProblem}
          cap={(tab ? label(tab) : T.allBands) + " · " + T.problemCap}
          by="problem"
          groups={s.problems(shown)}
          name={say}
          color={
            tab
              ? `var(--st-${s.bands.find((b) => b.key === tab)?.tone})`
              : undefined
          }
        />
      </section>
      <Facts
        T={T}
        title={T.facts.quality}
        cap={T.factsCap.quality}
        rows={s.bands}
        cols={[
          [
            T.band,
            (b) => <span className={"pill st-" + b.tone}>{label(b.key)}</span>,
          ],
          [T.state, (b) => T.bands[b.tone]],
          [T.products, (b) => (b.count == null ? T.notYet : int(b.count)), 1],
          [T.share, (b) => pct(b.share), 1],
          [T.score, (b) => fix(b.score), 1],
          [T.cases, (b) => (b.count == null ? "–" : int(b.cases)), 1],
          [T.reviews, (b) => (b.count == null ? "–" : int(b.reviews)), 1],
          [T.rate, (b) => (b.rate == null ? "–" : fix(b.rate, 2) + "%"), 1],
          [T.stars, (b) => fix(b.stars, 2), 1],
          [T.problem, (b) => say(b.problem)],
        ]}
      >
        <BandPies {...{ T, label, tab }} bands={s.bands} onBand={toggle} />
      </Facts>
      {stores.length > 1 && (
        <Facts
          T={T}
          title={T.facts.stores}
          cap={T.factsCap.stores}
          rows={stores.map((n) => ({ key: n }))}
          cols={[
            [L.thA, (r) => alias(r.key) || r.key],
            ...ISSUE_TABS.quality.map((k) => [
              label(k),
              (r) =>
                got.has(r.key + k)
                  ? int(
                      rows.filter((x) => x.store === r.key && x.tab === k)
                        .length,
                    )
                  : T.notYet,
              1,
            ]),
          ]}
        />
      )}
    </>
  );
}
