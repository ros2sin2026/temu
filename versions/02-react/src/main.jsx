import React, { useState, useMemo, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { I18N } from "./i18n";
import { normalize, statusKeys, cls, STATUS_ORDER } from "./model";
import { Charts, counts } from "./Charts";
import "./style.css";

function Table({ list, L, labels, multi, sort, setSort, setQuery, total }) {
  const [key, dir] = sort;
  const value = (r) =>
    key === "s"
      ? STATUS_ORDER.indexOf(r.s)
      : key === "a"
        ? labels.a[r.a]
        : (r[key] ?? "");
  if (key)
    list.sort(
      (a, b) => dir * (value(a) < value(b) ? -1 : value(a) > value(b) ? 1 : 0),
    );
  return (
    <div className="tablebox">
      <table>
        <thead>
          <tr>
            {["s", ...(multi ? ["a"] : []), "n", "c", "w", "t", "tr"].map(
              (k) => (
                <th key={k}>
                  <button
                    data-dir={key === k ? dir : undefined}
                    onClick={() =>
                      setSort(k !== key ? [k, 1] : dir === 1 ? [k, -1] : [])
                    }
                  >
                    {L["th" + k[0].toUpperCase() + k.slice(1)]}
                  </button>
                </th>
              ),
            )}
            <th>{L.thCg}</th>
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={JSON.stringify([r.a, r.n])}>
              <td>
                <span className={"pill " + cls(r.s)}>{labels.s[r.s]}</span>
              </td>
              {multi && <td>{labels.a[r.a]}</td>}
              <td className="mono">{r.n}</td>
              <td className="mono">{r.c.slice(5, 16)}</td>
              <td>{r.w}</td>
              <td>
                <span className={r.t === "NORMAL" ? "dim" : "tag"}>
                  {labels.t[r.t]}
                </span>
              </td>
              <td>
                {r.tr ? (
                  <>
                    <button className="trk" onClick={() => setQuery(r.tr)}>
                      {r.tr}
                    </button>
                    {r.sc > 1 && (
                      <span className="share" title={L.share(r.sc)}>
                        ×{r.sc}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="dim">{L.none}</span>
                )}
              </td>
              <td>{r.cg || "–"}</td>
            </tr>
          ))}
          {!list.length && (
            <tr>
              <td colSpan={8} className="empty">
                {total ? L.noMatch : L.noFile}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
function Accounts({
  accounts,
  setAccounts,
  active,
  setActive,
  matching,
  labels,
  L,
}) {
  const one =
    accounts.length === 1 ? accounts[0] : accounts.find((a) => a.id === active);
  const rows = matching("a");
  return (
    <section className="accts">
      <div className="tabs">
        {(accounts.length > 1 ? [{ id: "" }, ...accounts] : accounts).map(
          ({ id }) => {
            const group = rows.filter((r) => !id || r.a === id),
              c = counts(group, "s");
            return (
              <button
                key={id}
                className="tab"
                aria-pressed={active === id || accounts.length === 1}
                onClick={() => setActive(id)}
              >
                <span className="row">
                  <span className="nm">{id ? labels.a[id] : L.all}</span>
                  <span className="n">{group.length}</span>
                </span>
                <span className="mini">
                  {statusKeys(c).map((s) => (
                    <i key={s} className={cls(s)} style={{ flex: c[s] }} />
                  ))}
                </span>
              </button>
            );
          },
        )}
      </div>
      {one && (
        <div className="acctedit">
          <label htmlFor="aname">{L.acctName}</label>
          <input
            id="aname"
            maxLength={40}
            value={one.name}
            onChange={(e) =>
              setAccounts(
                accounts.map((a) =>
                  a === one ? { ...a, name: e.target.value } : a,
                ),
              )
            }
          />
          <button
            id="adel"
            onClick={() => {
              setAccounts(accounts.filter((a) => a !== one));
              setActive("");
            }}
          >
            {L.acctDel}
          </button>
        </div>
      )}
    </section>
  );
}
function App() {
  const [lang, setLang] = useState(
    localStorage.getItem("temu-lang") === "zh" ? "zh" : "ko",
  );
  const L = I18N[lang],
    ko = lang === "ko";
  const [accounts, setAccounts] = useState([]),
    [active, setActive] = useState(""),
    [sel, setSel] = useState({}),
    [query, setQuery] = useState(""),
    [sort, setSort] = useState([]);
  const [busy, setBusy] = useState("latest"),
    [msg, setMsg] = useState(""),
    [error, setError] = useState(""),
    [over, setOver] = useState(false);
  const input = useRef();
  const [connected, setConnected] = useState(false);
  const pending = useRef(null);
  useEffect(() => {
    function receive(e) {
      if (e.origin !== location.origin || e.source !== window) return;
      if (e.data === "temu:ready") setConnected(true);
      if (e.data === "temu:failed") pending.current?.abort();
    }
    window.addEventListener("message", receive);
    window.postMessage("temu:ping", location.origin);
    return () => window.removeEventListener("message", receive);
  }, []);
  const model = useMemo(() => normalize(accounts, lang, L), [accounts, lang]),
    { rows, labels } = model;
  function reset() {
    setSel({});
    setQuery("");
    setSort([]);
  }
  function add(data, id) {
    setAccounts((prev) => {
      const old = prev.find((a) => a.id === id || a.file === data.file);
      const item = {
        ...data,
        id,
        name:
          old?.name ||
          (id === "auto" ? "Temu" : data.file.replace(/\.[^.]+$/, "")),
      };
      return [...prev.filter((a) => a.id !== id && a.file !== data.file), item];
    });
    reset();
    setActive(id === "auto" ? id : "");
  }
  async function load(action) {
    setBusy(action);
    setError("");
    setMsg("");
    try {
      const chrome = connected && action === "collect";
      pending.current = new AbortController();
      const res = await fetch("/api/" + (chrome ? "chrome" : action), {
        signal: pending.current.signal,
        method: action === "latest" ? "GET" : "POST",
        headers: { "X-Temu": "1" },
      });
      if (res.status === 409)
        return setError(
          ko ? "다른 창에서 수집 중입니다." : "其他窗口正在采集。",
        );
      if (!res.ok) throw Error();
      if (chrome) window.postMessage("temu:collect", location.origin);
      const data = await res.json();
      if (action === "collect" && !data) throw Error();
      if (data) {
        add(data, "auto");
        if (action === "collect")
          setMsg(
            (ko ? "수집 완료 · " : "采集完成 · ") +
              L.totalN(data.raw.length) +
              " · " +
              data.file,
          );
      }
    } catch {
      setError(
        action === "latest"
          ? ko
            ? "저장된 자료를 열지 못했습니다."
            : "无法读取已保存的数据。"
          : connected
            ? ko
              ? "수집 실패 · 이 Chrome에서 Temu 로그인, 100건 표시, Downloads 저장 경로를 확인하세요."
              : "请检查当前 Chrome 登录状态、每页 100 条和下载路径。"
            : ko
              ? "수집 실패 · 전용 Chrome에서 로그인과 전체 탭의 100건 표시를 확인한 뒤 다시 시도하세요."
              : "采集失败，请确认专用 Chrome 已登录，全部页显示 100 条后重试。",
      );
    } finally {
      pending.current = null;
      setBusy("");
    }
  }
  useEffect(() => {
    load("latest");
  }, []);
  useEffect(() => {
    document.title = L.title;
    document.documentElement.lang = ko ? "ko" : "zh-CN";
    localStorage.setItem("temu-lang", lang);
  }, [lang]);
  async function upload(files) {
    if (busy) return;
    setError("");
    setMsg("");
    setBusy("upload");
    try {
      const { parseExcel } = await import("./workbook");
      for (const f of files)
        try {
          add(
            { file: f.name, ...parseExcel(await f.arrayBuffer(), L) },
            "file:" + f.name,
          );
        } catch (e) {
          setError((prev) => prev + " " + f.name + " " + e.message);
        }
    } finally {
      setBusy("");
    }
  }
  const matching = (skip) =>
    rows.filter(
      (r) =>
        (skip === "a" || !active || active === r.a) &&
        Object.entries(sel).every(
          ([k, v]) => k === skip || !v.length || v.includes(r[k]),
        ) &&
        [r.n, r.tr, r.w]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    );
  const filter = (k, v) => {
    const values = sel[k] || [],
      on = values.includes(v);
    return {
      "aria-pressed": on,
      onClick: () =>
        setSel({
          ...sel,
          [k]: on ? values.filter((x) => x !== v) : [...values, v],
        }),
    };
  };
  const cur = accounts.filter((a) => !active || active === a.id),
    dates = rows
      .filter((r) => !active || active === r.a)
      .map((r) => r.d)
      .filter(Boolean)
      .sort(),
    dup = cur.reduce((n, a) => n + a.dup, 0);
  const list = matching();
  return (
    <main
      className="wrap"
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        upload([...e.dataTransfer.files]);
      }}
    >
      <header>
        <div>
          <h1>{L.title}</h1>
          <p className="sub">
            {!cur.length ? (
              L.noLoaded
            ) : (
              <>
                {cur.length === 1 ? cur[0].file : L.acctN(cur.length)}{" "}
                {dates.length > 0 &&
                  " · " +
                    L.created +
                    " " +
                    dates[0] +
                    " ~ " +
                    dates.at(-1)}{" "}
                · {L.totalN(cur.reduce((n, a) => n + a.raw.length, 0))}
                {dup > 0 && " · " + L.dup(dup)}
              </>
            )}
          </p>
        </div>
        <div className="lang">
          {["ko", "zh"].map((l) => (
            <button
              key={l}
              aria-pressed={l === lang}
              onClick={() => setLang(l)}
            >
              {l === "ko" ? "한국어" : "中文"}
            </button>
          ))}
        </div>
      </header>
      <section className={"drop " + (over ? "over" : "")}>
        <button
          className="pick"
          disabled={!!busy}
          onClick={() => load("collect")}
        >
          {busy === "collect"
            ? ko
              ? "수집 중…"
              : "采集中…"
            : ko
              ? "수집"
              : "采集"}
        </button>
        <button
          className="pick secondary"
          disabled={!!busy}
          onClick={() => input.current.click()}
        >
          {L.pick}
        </button>
        <input
          hidden
          ref={input}
          type="file"
          multiple
          accept=".xlsx,.xls,.csv"
          onChange={(e) => {
            upload([...e.target.files]);
            e.target.value = "";
          }}
        />
        <span className="hint" role="status">
          {connected
            ? ko
              ? "현재 Chrome · "
              : "当前 Chrome · "
            : ko
              ? "전용 Chrome · "
              : "专用 Chrome · "}
          {busy === "collect" && connected
            ? ko
              ? "다운로드를 기다리고 있습니다."
              : "正在等待下载。"
            : busy === "collect"
              ? ko
                ? "Temu 창에서 로그인이 필요하면 3분 안에 완료하세요. 창을 닫지 마세요."
                : "如需登录，请在 3 分钟内完成，请勿关闭窗口。"
              : msg ||
                (ko
                  ? "전체 탭의 최신 100건을 수집합니다. 엑셀 파일을 여기로 끌어 놓아도 됩니다."
                  : "采集全部页最新 100 条，也可拖入 Excel 文件。")}
        </span>
        {error && (
          <p id="msg" role="alert">
            {error}
          </p>
        )}
      </section>
      {!!accounts.length && (
        <Accounts
          {...{ accounts, setAccounts, active, setActive, matching, labels, L }}
        />
      )}
      <Charts {...{ ...model, matching, filter, L, lang, sel }} />
      <div className="tools">
        <input
          id="q"
          type="search"
          value={query}
          placeholder={L.search}
          aria-label={L.search}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button id="reset" onClick={reset}>
          {L.reset}
        </button>
        <span id="count">
          <b>{list.length}</b> / {rows.length}
          {L.unit}
        </span>
      </div>
      <Table
        {...{ list, L, labels, sort, setSort, setQuery }}
        multi={accounts.length > 1}
        total={rows.length}
      />
      <ul className="notes">
        {[1, 2, 3, 4, 5].map((n) => (
          <li key={n}>{L["note" + n]}</li>
        ))}
      </ul>
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
