import React, { useState } from "react";
import { ISSUE_KINDS, ISSUE_TABS, shownCols } from "./issueSheet";
import { IssueStats } from "./IssueStats.jsx";
import {
  firstDir,
  issueRows,
  matches,
  sortRows,
  toneOf,
  QC_FAIL,
  product,
} from "./issueStats";
import { fileAt } from "./lastCollect";

// 글이 긴 열의 최소 폭
const WIDE = {
  商品信息: 260,
  售后问题: 200,
  负向评价类型: 130,
  合身情况: 110,
  "SKU 信息": 170,
  备货单号: 130,
  最新抽检时间: 140,
};

// 반품·이상·검사결과·품질: 화면에서 읽은 표를 종류와 탭별로 보여 준다
export function Issues({ L, issues, stores, multi, alias, onCollect }) {
  const T = L.issue;
  const [kind, setKind] = useState("returns");
  const [want, setWant] = useState("");
  const [sort, setSort] = useState(null); // [열 이름, 방향]
  const [pick, setPick] = useState(null); // 도표에서 누른 막대
  const [bands, setBands] = useState([]); // 품질 목록에서 고른 점수 구간(비면 전체)
  const [q, setQ] = useState("");
  const have = stores.filter((n) => issues[n]?.[kind]);
  // 판매점마다 받은 탭이 다를 수 있어(검사결과) 이름으로 모은다
  const tabs = [
    ...new Set(have.flatMap((n) => issues[n][kind].sets.map((s) => s.tab))),
  ].sort((a, b) => {
    const order = ISSUE_TABS[kind] || [];
    return order.indexOf(a) - order.indexOf(b);
  });
  // 품질은 네 구간을 함께 보는 "전체"가 먼저다
  const tab = tabs.includes(want) ? want : kind === "quality" ? "" : tabs[0];
  const setTab = (t) => {
    setWant(t);
    setPick(null);
    setBands([]);
  };
  const every = have.flatMap((n) =>
    issues[n][kind].sets.map((s) => ({
      file: issues[n][kind].file,
      ...s,
      store: n,
    })),
  );
  const setsOf = (t) =>
    every.filter((s) => (kind === "quality" && !t) || s.tab === t);
  const sets = have.length ? setsOf(tab) : [];
  const head = sets.find((s) => s.head.length)?.head || [];
  // 상품 정보 한 칸에 든 상품명·SPU·SKC·카테고리는 열을 나눠 보여 준다
  const cols = shownCols(head).flatMap((i) => {
    const name = head[i].split("/").at(-1);
    const label = T.cols[name] || head[i];
    if (name !== "商品信息") return [{ i, name, label }];
    const part = (key, label) => ({ i, name: key, label, part: key });
    return [
      { ...part("name", label), wide: WIDE[name] },
      { ...part("spu", "SPU ID"), wide: 110 },
      ...(kind === "qc" ? [{ ...part("skc", "SKC ID"), wide: 120 }] : []),
      { ...part("category", T.an.category), wide: 110 },
    ];
  });
  const all = sets.flatMap((s) =>
    issueRows([s]).map((r) => ({
      ...r,
      // 판매점마다 열 순서가 달라도 머리글로 맞춘다
      shown: cols.map(({ i, part }) => {
        const text = r.cells[s.head.indexOf(head[i])] || "";
        return part ? product(text)[part] : text;
      }),
    })),
  );
  // 품질은 점수가 낮은 상품부터, 나머지는 읽은 순서
  const base = kind === "quality" ? ["品质分", 1] : null;
  const [sortKey, dir] = sort || base || [];
  const sortedRows = !sortKey
    ? all
    : sortRows(
        all,
        sortKey,
        dir,
        sortKey === "store"
          ? (r) => alias(r.store) || r.store
          : (r) => r.shown[cols.findIndex((c) => c.name === sortKey)] || "",
      );
  // 열 제목을 누를 때마다: 첫 방향 → 반대 방향 → 처음 순서
  const th = (name, label) => {
    const on = sortKey === name;
    const first = firstDir(name);
    const next =
      !on || (!sort && dir !== first) ? first : dir === first ? -dir : 0;
    return (
      <th
        key={name}
        aria-sort={on ? (dir > 0 ? "ascending" : "descending") : undefined}
      >
        <button
          data-dir={on ? dir : undefined}
          onClick={() => setSort(next ? [name, next] : null)}
        >
          {label}
        </button>
      </th>
    );
  };
  // 위에서 한 구간만 보고 있으면 그 구간이 골라진 것으로 보인다
  const shownBands = kind !== "quality" ? [] : tab ? [tab] : bands;
  const setShown = (next) => {
    setWant("");
    setBands(next);
  };
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = sortedRows.filter((r) => {
    const text = r.shown.join(" ").toLowerCase();
    return (
      (!shownBands.length || shownBands.includes(r.tab)) &&
      matches(kind, r, pick) &&
      words.every((w) => text.includes(w))
    );
  });
  const choose = (p) => {
    // 검사결과의 도표는 불합격만 세므로 표도 불합격으로 맞춘다
    if (kind === "qc") setWant(QC_FAIL);
    setPick(pick?.by === p.by && pick.key === p.key ? null : p);
  };
  const short = sets.filter((s) => s.total > s.rows.length);
  const span = cols.length + (multi ? 1 : 0) + (kind === "qc" ? 1 : 0);
  return (
    <>
      <div className="tools">
        <div className="seg" role="group" aria-label={T.kind}>
          {ISSUE_KINDS.map((k) => (
            <button
              key={k}
              aria-pressed={k === kind}
              onClick={() => {
                setKind(k);
                setTab("");
                setSort(null);
              }}
            >
              {T.kinds[k]}
            </button>
          ))}
        </div>
        {ISSUE_TABS[kind] && tabs.length > 0 && (
          <div className="seg" role="group" aria-label={T.tab}>
            {(kind === "quality" ? ["", ...tabs] : tabs).map((t) => (
              <button
                key={t}
                aria-pressed={t === tab}
                onClick={() => setTab(t)}
              >
                {t && (
                  <i
                    className="tone"
                    style={{ background: `var(--st-${toneOf(t)})` }}
                  />
                )}
                {t ? T.tabs[t] || t : T.an.allBands}{" "}
                {setsOf(t).reduce((n, s) => n + s.rows.length, 0)}
              </button>
            ))}
          </div>
        )}
      </div>
      {!have.length ? (
        <section className="prodempty">
          <p>{T.none}</p>
          {onCollect && (
            <button className="pick" onClick={onCollect}>
              {T.go}
            </button>
          )}
        </section>
      ) : (
        <>
          <p className="dim prodfile">
            {[
              ...new Set(
                sets.map(
                  (s) => (multi ? s.store + " · " : "") + fileAt(s.file),
                ),
              ),
            ].join("  /  ")}
          </p>
          {short.map((s) => (
            <p className="dim prodfile" key={s.store + s.tab}>
              {(multi ? s.store + " · " : "") +
                T.an.short(T.tabs[s.tab] || s.tab, s.rows.length, s.total)}
            </p>
          ))}
          <IssueStats
            key={kind}
            {...{ L, kind, alias, tab, setTab, pick }}
            rows={issueRows(every)}
            collected={tabs}
            got={new Set(every.map((s) => s.store + s.tab))}
            periods={have.flatMap((n) => issues[n][kind].periods || [])}
            asOf={every
              .map((s) => /__(\d{4}-\d\d-\d\d)-/.exec(s.file)?.[1] || "")
              .sort()
              .at(-1)}
            stores={have}
            onPick={choose}
          />
          <h2 className="issuelist">{T.an.list}</h2>
          {kind === "quality" && (
            <div
              className="pairswitch bandpick"
              role="group"
              aria-label={T.an.bandPick}
            >
              <button
                className="dailybox"
                aria-pressed={!shownBands.length}
                onClick={() => setShown([])}
              >
                {T.an.allBands}{" "}
                {setsOf("").reduce((n, s) => n + s.rows.length, 0)}
              </button>
              {tabs.map((t) => (
                <label className="dailybox" key={t}>
                  <input
                    type="checkbox"
                    checked={shownBands.includes(t)}
                    onChange={() =>
                      setShown(
                        shownBands.includes(t)
                          ? shownBands.filter((x) => x !== t)
                          : [...shownBands, t],
                      )
                    }
                  />{" "}
                  <i
                    className="tone"
                    style={{ background: `var(--st-${toneOf(t)})` }}
                  />
                  {T.tabs[t] || t}{" "}
                  {every
                    .filter((s) => s.tab === t)
                    .reduce((n, s) => n + s.rows.length, 0)}
                </label>
              ))}
            </div>
          )}
          <div className="tools">
            <input
              type="search"
              value={q}
              placeholder={T.search}
              aria-label={T.search}
              onChange={(e) => setQ(e.target.value)}
            />
            <span aria-live="polite">
              <b>{list.length}</b> / {all.length}
              {L.unit}
            </span>
            {pick && (
              <button onClick={() => setPick(null)}>
                {pick.label || "–"} ✕
              </button>
            )}
          </div>
          <div className="tablebox">
            <table className="issuetable">
              <thead>
                <tr>
                  {kind === "qc" && <th>{T.an.result}</th>}
                  {multi && th("store", L.thA)}
                  {cols.map((c) => th(c.name, c.label))}
                </tr>
              </thead>
              <tbody>
                {list.map((r, i) => (
                  <tr key={i}>
                    {kind === "qc" && (
                      <td>
                        <span className={"pill st-" + toneOf(r.tab)}>
                          {T.tabs[r.tab] || r.tab}
                        </span>
                      </td>
                    )}
                    {multi && <td>{alias(r.store) || r.store}</td>}
                    {r.shown.map((c, k) => (
                      <td
                        key={k}
                        style={{
                          minWidth: cols[k].wide || WIDE[cols[k].name],
                        }}
                      >
                        {kind === "quality" && cols[k].name === "品质分" ? (
                          <span className={"pill st-" + toneOf(r.tab)}>
                            {c || "–"}
                          </span>
                        ) : (
                          c || "–"
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
                {!list.length && (
                  <tr>
                    <td className="empty" colSpan={span || 1}>
                      {all.length ? L.noMatch : T.zero}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
