import React, { useState } from "react";
import { PageCount } from "./PageCount.jsx";
import DateInput from "./DateInput.jsx";

const KINDS = [
  ["orders", "collection"],
  ["goods", "collectGoods"],
  ["sales", "collectSales"],
  ["stock", "collectStock"],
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
  log,
  onCollect,
}) {
  const B = L.batch;
  const [kinds, setKinds] = useState(KINDS.map(([k]) => k));
  const [off, setOff] = useState([]); // 체크를 푼 판매점
  const [mode, setMode] = useState("skc");
  const [pages, setPages] = useState(1);
  const [range, setRange] = useState({ start: ago(7), end: ago(1) });
  const chosen = names.filter((n) => !off.includes(n));
  const days = (Date.parse(range.end) - Date.parse(range.start)) / 86400000 + 1;
  const badRange = kinds.includes("sales") && !(days >= 1 && days <= 31);
  const flip = (list, x) =>
    list.includes(x) ? list.filter((y) => y !== x) : [...list, x];
  const label = Object.fromEntries(KINDS.map(([k, s]) => [k, L.sections[s]]));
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
            !connected || !!busy || !kinds.length || !chosen.length || badRange
          }
          title={connected ? undefined : L.collectNeedsExt}
          onClick={() =>
            onCollect(
              KINDS.map(([k]) => k).filter((k) => kinds.includes(k)),
              chosen,
              { mode, pages, period: { preset: "", daily: true, ...range } },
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
      {log.length > 0 && (
        <div className="tablebox">
          <table className="histtable batchlog">
            <tbody>
              {log.map(({ kind, state, text }) => (
                <tr key={kind}>
                  <th>{label[kind]}</th>
                  <td className={"state " + state}>{B.state[state]}</td>
                  <td>{text}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
