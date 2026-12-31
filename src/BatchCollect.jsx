import React, { useState } from "react";
import { PageCount } from "./PageCount.jsx";
import DateInput from "./DateInput.jsx";
import { DATED, ISSUE_KINDS, ISSUE_TABS } from "./issueSheet";

const KINDS = [
  ["orders", "collection"],
  ["goods", "collectGoods"],
  ["sales", "collectSales"],
  ["stock", "collectStock"],
  ...ISSUE_KINDS.map((k) => [k]),
];
const MODES = ["download", "skc", "sku"];
// 한국 시간으로 n일 전 날짜
const ago = (n) =>
  new Date(Date.now() + 9 * 3600000 - n * 86400000).toISOString().slice(0, 10);

// 일괄 수집: 한 로그인 ID에서 체크한 항목을 차례로 수집한다
export function BatchCollect({
  L,
  connected,
  busy,
  msg,
  names,
  alias,
  rows,
  onCollect,
}) {
  const B = L.batch;
  // 상품은 매일 받을 필요가 없어 처음에는 체크하지 않는다
  const [kinds, setKinds] = useState(
    KINDS.map(([k]) => k).filter((k) => k !== "goods"),
  );
  const [off, setOff] = useState([]); // 체크를 푼 판매점
  const [mode, setMode] = useState("skc");
  const [pages, setPages] = useState(1);
  const [range, setRange] = useState({ start: ago(7), end: ago(1) });
  const chosen = names.filter((n) => !off.includes(n));
  const [daily, setDaily] = useState(false); // 하루씩 나눠 수집(매출 분석은 이 자료만 쓴다)
  const days = (Date.parse(range.end) - Date.parse(range.start)) / 86400000 + 1;
  // 반품·이상이 함께 쓰는 기간
  const [issueRange, setIssueRange] = useState({ start: ago(7), end: ago(1) });
  const issueDays =
    (Date.parse(issueRange.end) - Date.parse(issueRange.start)) / 86400000 + 1;
  // 검사결과는 주로 불합격만, 품질은 네 구간을 모두 받는다
  const [tabs, setTabs] = useState({
    qc: ISSUE_TABS.qc.slice(0, 1),
    quality: ISSUE_TABS.quality,
  });
  const badRange =
    (kinds.includes("sales") && !(days >= 1 && (!daily || days <= 31))) ||
    (kinds.some((k) => DATED[k]) && !(issueDays >= 1 && issueDays <= 31));
  const flip = (list, x) =>
    list.includes(x) ? list.filter((y) => y !== x) : [...list, x];
  const label = Object.fromEntries(
    KINDS.map(([k, s]) => [k, s ? L.sections[s] : L.issue.collect[k]]),
  );
  return (
    <>
      <section className="drop batch">
        <fieldset className="batchkinds" disabled={!!busy}>
          <legend>{B.what}</legend>
          {KINDS.map(([kind]) => (
            <div key={kind}>
              <label className="dailybox">
                <input
                  type="checkbox"
                  checked={kinds.includes(kind)}
                  onChange={() => setKinds(flip(kinds, kind))}
                />
                {label[kind]}
              </label>
              {kind === "orders" && kinds.includes(kind) && (
                <select
                  aria-label={B.mode}
                  value={mode}
                  onChange={(e) => setMode(e.target.value)}
                >
                  {MODES.map((m) => (
                    <option key={m} value={m}>
                      {L.collectBtn[m]}
                    </option>
                  ))}
                </select>
              )}
              {kind === "orders" && kinds.includes(kind) && (
                <PageCount L={L} value={pages} onChange={setPages} />
              )}
              {ISSUE_TABS[kind] &&
                kinds.includes(kind) &&
                ISSUE_TABS[kind].map((tab) => (
                  <label className="dailybox" key={tab}>
                    <input
                      type="checkbox"
                      checked={tabs[kind].includes(tab)}
                      onChange={() =>
                        setTabs({ ...tabs, [kind]: flip(tabs[kind], tab) })
                      }
                    />
                    {L.issue.tabs[tab] || tab}
                  </label>
                ))}
              {DATED[kind] && kinds.includes(kind) && (
                <span className="dates">
                  {["start", "end"].map((k) => (
                    <DateInput
                      key={k}
                      L={L}
                      aria-label={k === "start" ? L.salesC.from : L.salesC.to}
                      value={issueRange[k]}
                      max={ago(0)}
                      onChange={(e) =>
                        setIssueRange({ ...issueRange, [k]: e.target.value })
                      }
                    />
                  ))}
                </span>
              )}
              {kind === "sales" && kinds.includes(kind) && (
                <span className="dates">
                  {["start", "end"].map((k) => (
                    <DateInput
                      key={k}
                      L={L}
                      aria-label={k === "start" ? L.salesC.from : L.salesC.to}
                      value={range[k]}
                      max={ago(0)}
                      onChange={(e) =>
                        setRange({ ...range, [k]: e.target.value })
                      }
                    />
                  ))}
                </span>
              )}
              {kind === "sales" && kinds.includes(kind) && (
                <label className="dailybox" title={L.salesC.dailyHint}>
                  <input
                    type="checkbox"
                    checked={daily}
                    onChange={(e) => setDaily(e.target.checked)}
                  />
                  {L.salesC.daily}
                </label>
              )}
              {kind === "sales" && kinds.includes(kind) && !daily && (
                <span className="dim">{L.salesC.totalInfo}</span>
              )}
            </div>
          ))}
        </fieldset>
        <fieldset disabled={!!busy}>
          <legend>{B.stores}</legend>
          {names.map((name) => (
            <label className="dailybox" key={name}>
              <input
                type="checkbox"
                checked={!off.includes(name)}
                onChange={() => setOff(flip(off, name))}
              />
              {alias(name) && <span className="alias">{alias(name)}</span>}{" "}
              {name}
            </label>
          ))}
        </fieldset>
        <button
          className="pick"
          disabled={
            !connected ||
            !!busy ||
            !kinds.length ||
            kinds.some((k) => tabs[k]?.length === 0) ||
            !chosen.length ||
            badRange
          }
          title={connected ? undefined : L.collectNeedsExt}
          onClick={() =>
            onCollect(
              KINDS.map(([k]) => k).filter((k) => kinds.includes(k)),
              chosen,
              {
                mode,
                pages,
                period: { preset: "", daily, ...range },
                issuePeriod: issueRange,
                tabs,
              },
            )
          }
        >
          {busy === "batch" ? B.running : B.go(kinds.length, chosen.length)}
        </button>
        {busy === "batch" && (
          <span className="hint" role="status">
            {msg}
          </span>
        )}
        <p className="dim">
          {!connected ? L.collectNeedsExt : badRange ? B.range : B.hint}
        </p>
      </section>
      <div className="tablebox">
        <table className="histtable batchlog">
          <caption>{B.recent}</caption>
          <tbody>
            {rows.map(({ kind, state, at, text, savedAt, stores }) => (
              <tr key={kind}>
                <th>{label[kind]}</th>
                <td className={"state " + state}>{B.state[state]}</td>
                <td className="at mono">{at}</td>
                <td>
                  {[
                    text,
                    ...stores.map((s) =>
                      [alias(s.name), s.name, s.at].filter(Boolean).join(" · "),
                    ),
                    // 끝나지 않았거나 실패했으면 전에 저장된 자료의 시각을 알려 준다
                    state !== "ok" && savedAt && B.savedAt(savedAt),
                  ]
                    .filter(Boolean)
                    .join("\n")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
