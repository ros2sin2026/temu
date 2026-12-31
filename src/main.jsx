import DateInput from "./DateInput.jsx";
import Filters from "./Filters";
import {
  collectStores,
  collectProducts,
  collectSales,
  collectStock,
  note,
} from "./stores";
import { Stock, StockCollect } from "./Stock";
import { DateRange, OrderDays, inRange } from "./OrderDays";
import { dailyFiles, doneDays, missingDays } from "./salesDays";
import { Sales } from "./Sales";
import React, { useState, useMemo, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { I18N } from "./i18n";
import { normalize, statusKeys, cls, STATUS_ORDER } from "./model";
import { Charts, counts } from "./Charts";
import Products from "./Products.jsx";
import Admin from "./Admin.jsx";
import { Logins, loginError } from "./Logins.jsx";
import { AccountPick } from "./AccountPick.jsx";
import { CollectStats } from "./CollectStats.jsx";
import { PageCount } from "./PageCount.jsx";
import { AutoSync } from "./AutoSync.jsx";
import { Bell } from "./Bell.jsx";
import { shortages } from "./stockSheet";
import { collectIssue } from "./stores";
import { DATED, ISSUE_KINDS } from "./issueSheet";
import { Issues } from "./Issues.jsx";
import { lastRows, savedTimes } from "./lastCollect";
import { BatchCollect } from "./BatchCollect.jsx";
import { CLOUD, LOCAL_APP, local, localState } from "./local";
import { buildIndex, matchDetail } from "./match";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./style.css";

// 판매점 이름 -> 계정 번호. account 폴더에 등록된 값을 서버가 자료와 함께 보내 준다
const storeNo = new Map();
const storeLogin = new Map(); // 판매점 이름 -> 몇 번째 로그인 ID인지(1부터)
const setStoreNo = (stores) => {
  for (const { name, no, login } of stores) {
    if (no) storeNo.set(name, no);
    if (login) storeLogin.set(name, login);
  }
};
const storeName = (id) => (id.startsWith("store:") ? id.slice(6) : null);
// 판매점 배지: 로그인 순서-그 안의 판매점 순서(예: 계정2의 첫 판매점은 2-1)
export function aliasOf(L, name) {
  const no = storeNo.get(name),
    login = storeLogin.get(name);
  if (!no) return "";
  if (!login) return L.alias(no);
  const before = [...storeNo].filter(
    ([other, n]) => n < no && storeLogin.get(other) === login,
  );
  return login + "-" + (before.length + 1);
}
function accountRank(account) {
  return storeNo.get(storeName(account.id)) ?? 1e6;
}

// 발주 표의 상품 칸: 모든 계정이 같은 모양(출처 표시 · 상품명 한 줄 · 옵션 한 줄).
// 잘린 이름은 누르면 전체가 펼쳐지고, 다시 누르면 접힌다.
function Product({ p, m, L }) {
  const [full, setFull] = useState(false);
  if (!p) return <span className="dim">–</span>;
  const item = m?.item;
  // 상품 기본정보와 맞으면 그 제목·옵션, 아니면 판매자 화면에서 읽은 값
  const title = item?.title || p.name || L.prodUnknown;
  const spec = m
    ? m.skus.map((s) => [s.s1, s.s2].filter(Boolean).join(" ")).join(", ")
    : (p.specs || []).join(", ");
  const level = m?.level || "PAGE";
  return (
    <button
      type="button"
      className={"oprod" + (full ? " full" : "")}
      aria-expanded={full}
      title={full ? "" : title}
      onClick={() => setFull(!full)}
    >
      <span className="opname">
        <span
          className={"mlevel " + level}
          title={level === "PAGE" ? L.prodPage : L.prodSheet}
        >
          {level === "PAGE" ? L.prodPageTag : level}
        </span>
        {title}
      </span>
      {spec && <span className="opspec dim">{spec}</span>}
    </button>
  );
}
// 발송서 한 건의 SKC·SKU ID (상품 기본정보와 맞춘 값 우선)
const ids = (r, index) => {
  const m = r.p ? matchDetail(r.p, index) : null;
  return {
    m,
    skc: m?.item?.skc || r.p?.skc || "",
    sku:
      m?.level === "SKU"
        ? m.skus.map((s) => s.sku).join(", ")
        : (r.p?.skuIds || []).join(", "),
  };
};
const rowKey = (r) => JSON.stringify([r.a, r.n]);
function Table({
  list,
  L,
  labels,
  multi,
  sort,
  setSort,
  setQuery,
  total,
  index = null,
  checked,
  setChecked,
}) {
  const all = list.length > 0 && list.every((r) => checked.has(rowKey(r)));
  const some = list.some((r) => checked.has(rowKey(r)));
  const check = (rows, on) =>
    setChecked((prev) => {
      const next = new Set(prev);
      for (const r of rows) on ? next.add(rowKey(r)) : next.delete(rowKey(r));
      return next;
    });
  const [key, dir] = sort;
  const accountIds = Object.keys(labels.a);
  const value = (r) =>
    key === "s"
      ? STATUS_ORDER.indexOf(r.s)
      : key === "a"
        ? accountIds.indexOf(r.a)
        : key === "pd"
          ? r.p?.name || ""
          : key === "wb"
            ? r.p?.order || ""
            : key === "skc" || key === "sku"
              ? ids(r, index)[key]
              : key === "q"
                ? (r.p?.qty ?? -1)
                : (r[key] ?? "");
  if (key)
    list.sort(
      (a, b) => dir * (value(a) < value(b) ? -1 : value(a) > value(b) ? 1 : 0),
    );
  return (
    <div className="tablebox">
      <table className="ordertable">
        <thead>
          <tr>
            <th className="ck">
              <input
                type="checkbox"
                aria-label={L.checkAll}
                title={L.checkAll}
                checked={all}
                ref={(el) => el && (el.indeterminate = some && !all)}
                onChange={(e) => check(list, e.target.checked)}
              />
            </th>
            {[
              "s",
              ...(multi ? ["a"] : []),
              "n",
              "wb",
              "pd",
              "skc",
              "sku",
              "q",
              "c",
              "w",
              "t",
              "tr",
            ].map((k) => (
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
            ))}
            <th>{L.thCg}</th>
          </tr>
        </thead>
        <tbody>
          {list.map((r) => {
            const id = ids(r, index);
            return (
              <tr key={rowKey(r)}>
                <td className="ck">
                  <input
                    type="checkbox"
                    aria-label={r.n}
                    checked={checked.has(rowKey(r))}
                    onChange={(e) => check([r], e.target.checked)}
                  />
                </td>
                <td>
                  <span className={"pill " + cls(r.s)}>{labels.s[r.s]}</span>
                </td>
                {multi && <td>{labels.a[r.a]}</td>}
                <td className="mono">{r.n}</td>
                <td className="mono">{r.p?.order || "–"}</td>
                <td className="pdcell">
                  <Product p={r.p} m={id.m} L={L} />
                </td>
                <td className="mono">{id.skc || "–"}</td>
                <td className="mono skucell">{id.sku || "–"}</td>
                <td className="mono">{r.p?.qty ?? "–"}</td>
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
            );
          })}
          {!list.length && (
            <tr>
              <td colSpan={14} className="empty">
                {total ? L.noMatch : L.noFile}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
const FEATURES = ["accounts", "collection", "export"]; // 메뉴 말고 켜고 끌 수 있는 기능
const ITEMS = ["orders", "inventory", "products", "sales", "issues"];
// 수집 관리 아래 메뉴: 발주 수집(기존 수집 관리) · 상품 수집 · 매출 수집
const COLLECT = [
  "collection",
  "collectGoods",
  "collectSales",
  "collectStock",
  "collectBatch",
];
// 로그인 묶음 제목: 계정1(로그인 ID). ID는 관리자에게만 있고, 없으면 번호만 보인다
const loginTitle = (L, logins, no) =>
  no
    ? L.alias(no) + (logins[no - 1] ? "(" + logins[no - 1].id + ")" : "")
    : L.thA;
// 판매점을 로그인 ID별로 묶는다: [[번호, [판매점 id]]]. 등록되지 않은 자료(직접 올린 파일 등)는 맨 뒤(0)
function groupByLogin(accounts) {
  const groups = new Map();
  for (const { id } of accounts) {
    const no = storeLogin.get(storeName(id)) ?? 0;
    groups.set(no, [...(groups.get(no) || []), id]);
  }
  return [...groups].sort(([a], [b]) => (a || Infinity) - (b || Infinity));
}
// 상품 수집: 판매점별 상품 기본정보를 下载查询结果로 받는 화면
function GoodsCollect({
  L,
  products,
  connected,
  busy,
  names,
  onCollect,
  onUpload,
  canUpload,
  onOpen,
}) {
  const P = L.prod;
  const input = useRef();
  const [into, setInto] = useState(""); // 엑셀을 올릴 판매점
  // 고른 판매점만 수집한다(처음에는 모두 선택)
  const [picked, setPicked] = useState(null);
  const chosen = picked ?? names;
  const flip = (name) =>
    setPicked(
      chosen.includes(name)
        ? chosen.filter((n) => n !== name)
        : [...chosen, name],
    );
  const off = !connected || !!busy;
  return (
    <>
      <section className="drop">
        <button
          className="pick"
          disabled={off || !chosen.length}
          title={connected ? P.collectHint : P.collectNeedsExt}
          onClick={() => onCollect(chosen)}
        >
          {busy === "goods"
            ? P.collecting
            : chosen.length === names.length
              ? P.collectAll(names.length)
              : P.collectSome(chosen.length)}
        </button>
        <p className="dim">{connected ? P.collectHint : P.collectNeedsExt}</p>
      </section>
      <div className="tablebox">
        <table className="histtable goodstable">
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label={P.pickAll}
                  checked={chosen.length === names.length}
                  onChange={(e) => setPicked(e.target.checked ? names : [])}
                />
              </th>
              <th>{L.thA}</th>
              <th>{L.goodsAt}</th>
              <th>SKC</th>
              <th>SKU</th>
              <th>{L.goodsFile}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {names.map((name) => {
              const info = products[name];
              const at = info?.file.match(
                /__(\d{4}-\d\d-\d\d)-(\d\d)(\d\d)(\d\d)/,
              );
              return (
                <tr key={name}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={name}
                      checked={chosen.includes(name)}
                      onChange={() => flip(name)}
                    />
                  </td>
                  <td>
                    {aliasOf(L, name) && (
                      <span className="alias">{aliasOf(L, name)}</span>
                    )}{" "}
                    <button className="linkbtn" onClick={() => onOpen(name)}>
                      {name}
                    </button>
                  </td>
                  <td className="mono">
                    {at ? at[1] + " " + at[2] + ":" + at[3] : L.goodsNone}
                  </td>
                  <td className="mono">
                    {info ? new Set(info.items.map((x) => x.skc)).size : "–"}
                  </td>
                  <td className="mono">{info ? info.items.length : "–"}</td>
                  <td className="mono dim">{info?.file || "–"}</td>
                  <td>
                    <button
                      className="pick secondary small"
                      disabled={off}
                      onClick={() => onCollect([name])}
                    >
                      {P.collectOne}
                    </button>{" "}
                    <button
                      className="pick secondary small"
                      disabled={!canUpload || !!busy}
                      title={canUpload ? P.uploadHint : L.bridge.needed}
                      aria-label={name + " · " + P.upload}
                      onClick={() => {
                        setInto(name);
                        input.current.click();
                      }}
                    >
                      {P.upload}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <input
        hidden
        ref={input}
        type="file"
        accept=".xlsx"
        onChange={(e) => {
          if (e.target.files[0]) onUpload(e.target.files[0], into);
          e.target.value = "";
        }}
      />
      <ul className="notes">
        {L.goodsNotes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </>
  );
}
// 매출 수집: 기간을 고르고 판매점별로 마케팅 데이터를 받는다
const ymd = (d) =>
  new Date(d.getTime() + 9 * 3600000).toISOString().slice(0, 10);
// 0건으로 확인된 날짜(판매점별). 저장할 파일이 없어 이 브라우저에만 기억한다
function emptyDays() {
  try {
    return JSON.parse(localStorage.getItem("temu-empty-days")) || {};
  } catch {
    return {};
  }
}
function rememberEmpty(results) {
  const today = ymd(new Date());
  const all = emptyDays();
  for (const r of results)
    if (r.emptyDays?.length)
      all[r.name] = [
        ...new Set([
          ...(all[r.name] || []),
          ...r.emptyDays.filter((d) => d < today),
        ]),
      ];
  localStorage.setItem("temu-empty-days", JSON.stringify(all));
}
function SalesCollect({ L, sales, connected, busy, names, onCollect }) {
  const S = L.salesC;
  const [picked, setPicked] = useState(null);
  const chosen = picked ?? names;
  const [preset, setPreset] = useState(""); // 처음부터 날짜를 직접 고른다
  const today = ymd(new Date());
  const ago = (n) => ymd(new Date(Date.now() - n * 86400000));
  const [range, setRange] = useState({ start: ago(7), end: ago(1) });
  const [daily, setDaily] = useState(false); // 하루씩 나눠 수집(매출 분석은 이 자료만 쓴다)
  const period = {
    daily,
    ...(preset === ""
      ? { preset: "", ...range }
      : { preset, start: ago(Number(preset)), end: ago(1) }),
  };
  const length =
    (Date.parse(period.end) - Date.parse(period.start)) / 86400000 + 1;
  const off = !connected || !!busy || !(length >= 1) || (daily && length > 31);
  // 빠진 날짜: 날짜별로 처음 받은 날(없으면 고른 시작일)부터 어제까지, 최대 31일
  const firstDay = names
    .flatMap((n) => [...dailyFiles(sales[n]).keys()])
    .sort()[0];
  const since = [firstDay || period.start, ago(31)].sort().at(-1);
  const empties = emptyDays();
  const gaps = names
    .map((name) => ({
      name,
      days: missingDays(sales[name], since, ago(1), empties[name]),
    }))
    .filter((g) => g.days.length);
  const gapDays = [...new Set(gaps.flatMap((g) => g.days))].sort();
  const flip = (name) =>
    setPicked(
      chosen.includes(name)
        ? chosen.filter((n) => n !== name)
        : [...chosen, name],
    );
  return (
    <>
      <section className="drop salesbar">
        <div className="seg" role="group" aria-label={S.period}>
          {["", "7", "30"].map((p) => (
            <button
              key={p}
              aria-pressed={preset === p}
              onClick={() => setPreset(p)}
            >
              {p ? S.lastN(p) : S.custom}
            </button>
          ))}
        </div>
        {preset === "" ? (
          <span className="dates">
            <DateInput
              L={L}
              aria-label={S.from}
              value={range.start}
              max={today}
              onChange={(e) => setRange({ ...range, start: e.target.value })}
            />
            ~
            <DateInput
              L={L}
              aria-label={S.to}
              value={range.end}
              max={today}
              onChange={(e) => setRange({ ...range, end: e.target.value })}
            />
          </span>
        ) : (
          <span className="mono dim">
            {period.start} ~ {period.end}
          </span>
        )}
        <label className="dailybox" title={S.dailyHint}>
          <input
            type="checkbox"
            checked={daily}
            onChange={(e) => setDaily(e.target.checked)}
          />
          {S.daily}
        </label>
        <button
          className="pick"
          disabled={off || !chosen.length}
          title={connected ? S.hint : L.prod.collectNeedsExt}
          onClick={() => onCollect(chosen, period)}
        >
          {busy === "sales"
            ? S.collecting
            : chosen.length === names.length
              ? S.collectAll(names.length)
              : S.collectSome(chosen.length)}
        </button>
        <p className="dim dailynote">
          {!daily
            ? S.totalInfo
            : length > 31
              ? S.dailyMax
              : S.dailyInfo(length * chosen.length)}
        </p>
      </section>
      <section className="drop salesbar gapbar">
        {gapDays.length ? (
          <>
            <span>
              <b>{S.gapTitle(gapDays.length)}</b>{" "}
              <span className="dim">
                {since} ~ {ago(1)} ·{" "}
                {gaps
                  .map(
                    (g) =>
                      (aliasOf(L, g.name) || g.name) +
                      " " +
                      S.gapN(g.days.length),
                  )
                  .join(" · ")}
              </span>
            </span>
            <button
              className="pick"
              disabled={!connected || !!busy}
              title={connected ? undefined : L.prod.collectNeedsExt}
              onClick={() =>
                onCollect(
                  gaps.map((g) => g.name),
                  {
                    preset: "",
                    daily: true,
                    start: gapDays[0],
                    end: gapDays.at(-1),
                  },
                )
              }
            >
              {S.gapGo(gaps.reduce((n, g) => n + g.days.length, 0))}
            </button>
          </>
        ) : (
          <span className="dim">{S.gapNone(since, ago(1))}</span>
        )}
      </section>
      <div className="tablebox">
        <table className="histtable goodstable">
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label={L.prod.pickAll}
                  checked={chosen.length === names.length}
                  onChange={(e) => setPicked(e.target.checked ? names : [])}
                />
              </th>
              <th>{L.thA}</th>
              <th>{L.goodsAt}</th>
              <th>{S.period}</th>
              <th>{S.rows}</th>
              <th>{S.times}</th>
              <th>{S.dailyDays}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {names.map((name) => {
              const list = sales[name] || [];
              const last = list.at(-1);
              const at = last?.file.match(
                /__(\d{4}-\d\d-\d\d)-(\d\d)(\d\d)(\d\d)/,
              );
              return (
                <tr key={name}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={name}
                      checked={chosen.includes(name)}
                      onChange={() => flip(name)}
                    />
                  </td>
                  <td>
                    {aliasOf(L, name) && (
                      <span className="alias">{aliasOf(L, name)}</span>
                    )}{" "}
                    {name}
                  </td>
                  <td className="mono">
                    {at ? at[1] + " " + at[2] + ":" + at[3] : L.goodsNone}
                  </td>
                  <td className="mono">{last?.period || "–"}</td>
                  <td className="mono">{last ? last.rows : "–"}</td>
                  <td className="mono">{list.length || "–"}</td>
                  <td className="mono">{dailyFiles(list).size || "–"}</td>
                  <td>
                    <button
                      className="pick secondary small"
                      disabled={off}
                      onClick={() => onCollect([name], period)}
                    >
                      {L.prod.collectOne}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ul className="notes">
        {S.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </>
  );
}
async function logout() {
  await fetch("/api/logout", {
    method: "POST",
    headers: { "X-Temu": "1" },
  }).catch(() => {});
  location.href = CLOUD ? "/login" : "/";
}
// 배경은 밝게가 기본이고, 고른 값은 이 브라우저에 남는다
const savedTheme = () =>
  localStorage.getItem("temu-theme") === "dark" ? "dark" : "light";
document.documentElement.dataset.theme = savedTheme();
function ThemeSwitch({ lang }) {
  const [theme, setTheme] = useState(savedTheme);
  const dark = theme === "dark";
  const label = lang === "ko" ? "어두운 배경" : "深色背景";
  return (
    <button
      className="themeswitch"
      role="switch"
      aria-checked={dark}
      aria-label={label}
      title={label}
      onClick={() => {
        const next = dark ? "light" : "dark";
        localStorage.setItem("temu-theme", next);
        document.documentElement.dataset.theme = next;
        setTheme(next);
      }}
    >
      <i>
        <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
          {dark ? (
            <path
              d="M13 10A5.6 5.6 0 0 1 6 3a5.6 5.6 0 1 0 7 7Z"
              fill="currentColor"
            />
          ) : (
            <>
              <circle cx="8" cy="8" r="3" fill="currentColor" />
              <path
                d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.4 1.4M11.6 11.6 13 13M3 13l1.4-1.4M11.6 4.4 13 3"
                stroke="currentColor"
                strokeWidth="1.5"
              />
            </>
          )}
        </svg>
      </i>
    </button>
  );
}
function Controls({ lang, setLang, role, fixed, children }) {
  return (
    <div className="controls">
      {children}
      <ThemeSwitch lang={lang} />
      {!fixed && (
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
      )}
      {role === "admin" || (CLOUD && role) ? (
        <button className="account" onClick={logout}>
          {lang === "ko" ? "로그아웃" : "退出登录"}
        </button>
      ) : (
        role && (
          <a className="account" href="/login">
            {lang === "ko" ? "관리자 로그인" : "管理员登录"}
          </a>
        )
      )}
    </div>
  );
}
// 계정 배경색 번호(1~5를 돌아가며 쓴다). 미등록 자료는 색이 없다
const toneOf = (no) => (no ? ((no - 1) % 5) + 1 : undefined);
function Sidebar({
  accounts,
  active,
  setActive,
  matching,
  labels,
  L,
  view,
  setView,
  collects,
  views,
  can,
  admin,
  logins,
  loginNos,
  login,
  setLogin,
}) {
  const rows = matching("a");
  const loginGroups = accounts.length ? groupByLogin(accounts) : [[0, []]];
  // 항목 메뉴는 화살표로만 여닫는다. 항목 전환은 본문 위쪽 탭에서도 할 수 있다.
  const [expanded, setExpanded] = useState([]),
    [folded, setFolded] = useState([]), // 접은 로그인 묶음
    [collectOpen, setCollectOpen] = useState(true),
    [shut, setShut] = useState([]); // 접은 수집 폴더
  const toggle = (id) =>
    setExpanded((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  const only = (id) =>
    id ? active.length === 1 && active[0] === id : active.length !== 1;
  function scope(id) {
    const group = rows.filter((r) => !id || r.a === id),
      c = counts(group, "s"),
      open = expanded.includes(id),
      name = id ? labels.a[id] : L.sections.dashboard;
    return (
      <div className="acct" key={id}>
        <div className="acchead">
          <button
            className="tab"
            aria-pressed={id ? active.includes(id) : !active.length}
            aria-current={
              !id && view === views[0] && only("") ? "page" : undefined
            }
            onClick={() => {
              setActive(id);
              if (!id || !views.includes(view)) setView(views[0] || "none");
            }}
          >
            <span className="row">
              <span className="nm">
                {id && aliasOf(L, name) && (
                  <span className="alias">{aliasOf(L, name)}</span>
                )}
                <span className="nmt">{name}</span>
              </span>
              {views.includes("orders") && (
                <span className="n">{group.length}</span>
              )}
            </span>
            <span className="mini" hidden={!group.length}>
              {statusKeys(c).map((s) => (
                <i key={s} className={cls(s)} style={{ flex: c[s] }} />
              ))}
            </span>
          </button>
          <button
            className="tog"
            aria-expanded={open}
            aria-label={name + " · " + (open ? L.fold : L.unfold)}
            title={open ? L.fold : L.unfold}
            onClick={() => toggle(id)}
          />
        </div>
        {open && (
          <div className="items">
            {views.map((key) => (
              <button
                key={key}
                className="nav"
                aria-current={view === key && only(id) ? "page" : undefined}
                onClick={() => {
                  setActive(id);
                  setView(key);
                }}
              >
                {L.sections[key]}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }
  return (
    <aside className="side" id="side">
      <h1>{L.title}</h1>
      <nav aria-label={L.title}>
        {views.length > 0 && scope("")}
        {can("accounts") &&
          views.length > 0 &&
          loginGroups.map(([no, list]) => (
            <div className="loginbox" data-tone={toneOf(no)} key={"login" + no}>
              <button
                className="navhead"
                aria-expanded={!folded.includes(no)}
                onClick={() =>
                  setFolded((prev) =>
                    prev.includes(no)
                      ? prev.filter((x) => x !== no)
                      : [...prev, no],
                  )
                }
              >
                {loginTitle(L, logins, no)}
                <span className="n">{list.length}</span>
              </button>
              {!folded.includes(no) && (
                <div className="accts">
                  {!list.length && <p className="navempty">{L.noLoaded}</p>}
                  {list.map((id) => scope(id))}
                </div>
              )}
            </div>
          ))}
        {collects.length > 0 && (
          <button
            className="navhead sep"
            aria-expanded={collectOpen}
            onClick={() => setCollectOpen(!collectOpen)}
          >
            {L.sections.collectGroup}
          </button>
        )}
        {admin && collectOpen && (
          <button
            className="nav statsnav"
            aria-current={view === "collectStats" ? "page" : undefined}
            onClick={() => setView("collectStats")}
          >
            {L.sections.collectStats}
          </button>
        )}
        {collects.length > 0 &&
          collectOpen &&
          loginNos.map((no) => (
            <div className="collectlogin" data-tone={toneOf(no)} key={no}>
              {no > 0 && (
                <button
                  className="navhead"
                  aria-expanded={!shut.includes(no)}
                  onClick={() =>
                    setShut((prev) =>
                      prev.includes(no)
                        ? prev.filter((x) => x !== no)
                        : [...prev, no],
                    )
                  }
                >
                  {loginTitle(L, logins, no)}
                </button>
              )}
              {!shut.includes(no) && (
                <div className="items collects">
                  {collects.map((key) => (
                    <button
                      key={key}
                      className="nav"
                      aria-current={
                        view === key && login === no ? "page" : undefined
                      }
                      onClick={() => {
                        setLogin(no);
                        setView(key);
                      }}
                    >
                      {L.sections[key]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        {admin && (
          <button
            className="nav adminnav"
            aria-current={view === "admin" ? "page" : undefined}
            onClick={() => setView("admin")}
          >
            {L.sections.admin}
          </button>
        )}
      </nav>
    </aside>
  );
}
const RECORDS = "temu-last-collect";
const readRecords = () => {
  try {
    return JSON.parse(localStorage.getItem(RECORDS)) || {};
  } catch {
    return {};
  }
};
const langKey = (me) => "temu-lang:" + me.id + ":" + me.lang;
function App() {
  const [view, setView] = useState("orders"); // 대시보드 도표는 발주 관리 안에 있다
  const [lang, setLang] = useState(
    localStorage.getItem("temu-lang") === "zh" ? "zh" : "ko",
  );
  const L = I18N[lang],
    ko = lang === "ko";
  const [loadedAccounts, setAccounts] = useState([]),
    [sel, setSel] = useState({}),
    [query, setQuery] = useState(""),
    [days, setDays] = useState({ from: "", to: "" }), // 발주 생성일 범위
    [byDay, setByDay] = useState(false), // 발주 표를 날짜별 합계로
    [checked, setChecked] = useState(() => new Set()), // 엑셀로 받을 발송서
    [sort, setSort] = useState([]);
  const [busy, setBusy] = useState("latest"),
    [msg, setMsg] = useState(""),
    [error, setError] = useState(""),
    [over, setOver] = useState(false);
  // 대시보드에서 한 일(자료 열기·엑셀 내보내기·파일 올리기)의 실패만 대시보드에도 보여 준다
  const [dashFail, setDashFail] = useState("");
  const failHere = (text) => {
    setError(text);
    setDashFail(text);
  };
  const input = useRef();
  const [sideOpen, setSideOpen] = useState(
    () => localStorage.getItem("temu-side") !== "closed",
  );
  const [extension, setExtension] = useState(false); // 확장 프로그램이 답했는지
  const [bridge, setBridge] = useState(""); // 웹에서 본 로컬 앱 상태(localState)
  const connected = extension && (!CLOUD || bridge === "ready");
  const [mode, setMode] = useState("download"); // 마지막으로 누른 수집 방식
  const [pages, setPages] = useState(1); // 발주 수집에서 판매점마다 받을 페이지 수
  const [products, setProducts] = useState({});
  const pending = useRef(null);
  // 서버가 admin이라고 확인해 줄 때만 수집 관리 메뉴를 보여 준다(서버도 따로 막는다)
  const [me, setMe] = useState({});
  const role = me.role || "";
  const admin = role === "admin";
  useEffect(() => {
    fetch("/api/me", { headers: { "X-Temu": "1" } })
      .then((r) => (r.ok ? r.json() : {}))
      .then((data) => {
        const next = { role: "viewer", ...data };
        setMe(next);
        // 사용자마다 관리자가 정한 언어로 시작한다. 직접 바꾼 적이 있으면 그 언어를 쓴다
        if (next.lang)
          setLang(
            (!next.langOnly && localStorage.getItem(langKey(next))) ||
              next.lang,
          );
        // 볼 수 있는 첫 화면부터 연다. 로컬 앱의 웹 관리자 센터 링크는 #admin
        const seen = next.views || [];
        if (next.role === "admin" && location.hash === "#admin")
          setView("admin");
        else if (CLOUD)
          setView(
            [...ITEMS, "collection"].find((v) => seen.includes(v)) || "none",
          );
      })
      .catch(() => setMe({ role: "viewer" }));
  }, []);
  // 로컬 앱은 이 PC에서만 열리므로 조회는 모두 된다
  const views = CLOUD ? ITEMS.filter((v) => me.views?.includes(v)) : ITEMS;
  const can = (feature) => !CLOUD || !!me.views?.includes(feature);
  // 수집은 관리자만. 권한을 받은 사용자는 웹에서 수집 내역만 본다
  const collects = admin
    ? COLLECT
    : CLOUD && can("collection")
      ? ["collection"]
      : [];
  // 직접 고른 언어는 사용자별로 기억한다(관리자가 기본 언어를 바꾸면 다시 그 언어로 시작)
  function chooseLang(next) {
    setLang(next);
    localStorage.setItem(me.lang ? langKey(me) : "temu-lang", next);
  }
  useEffect(() => {
    function receive(e) {
      if (e.origin !== location.origin || e.source !== window) return;
      if (e.data === "temu:stores-ready") {
        setExtension(true);
        if (CLOUD) localState().then(setBridge);
      }
      if (e.data === "temu:ready")
        setError(
          "chrome://extensions → Temu 발송서 수집 → 새로고침 후 앱도 새로고침하세요.",
        );
      if (e.data === "temu:failed") pending.current?.abort();
    }
    window.addEventListener("message", receive);
    const ping = () => window.postMessage("temu:ping", location.origin);
    ping();
    // 로컬 앱을 켜거나 로그인하고 돌아오면 다시 확인한다
    window.addEventListener("focus", ping);
    return () => {
      window.removeEventListener("message", receive);
      window.removeEventListener("focus", ping);
    };
  }, []);
  const accounts = useMemo(
    () => [...loadedAccounts].sort((a, b) => accountRank(a) - accountRank(b)),
    [loadedAccounts],
  );
  const model = useMemo(() => normalize(accounts, lang, L), [accounts, lang]),
    { rows, labels } = model;
  const active = sel.a || [];
  const target =
    active.length === 1
      ? active[0]
      : accounts.length === 1
        ? accounts[0].id
        : "";
  const scopeIds = active.length ? active : accounts.map((a) => a.id);
  // 상품 기본정보를 SKU·SKC·SPU ID로 찾는 색인(발주 표의 상품 매칭)
  const index = useMemo(
    () => buildIndex(Object.values(products).flatMap((p) => p.items)),
    [products],
  );
  const scopeProducts = useMemo(() => {
    const items = [],
      files = [];
    for (const id of scopeIds) {
      const p = products[storeName(id) || ""];
      if (!p) continue;
      files.push(p.file);
      for (const it of p.items) items.push({ ...it, a: id });
    }
    return { items, files };
  }, [products, scopeIds.join("\n")]);
  const setActive = (id) => setSel((prev) => ({ ...prev, a: id ? [id] : [] }));
  function reset() {
    setSel({});
    setDays({ from: "", to: "" });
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
  function mergeStores(items) {
    setStoreNo(items);
    setAccounts((prev) => {
      const next = prev.filter(
        (a) =>
          a.id !== "auto" &&
          !items.some(
            (item) => a.id === "store:" + item.name || a.file === item.file,
          ),
      );
      // 새 수집본은 기존 발송서에 더한다. 같은 발송서 번호는 새 값으로 바꾼다.
      return [
        ...next,
        ...items.map((item) => {
          const id = "store:" + item.name,
            old = prev.find((a) => a.id === id);
          if (!old || old.file === item.file || item.history)
            return { ...item, id };
          const rows = new Map(old.raw.map((r) => [r[0], r]));
          for (const r of item.raw) {
            rows.delete(r[0]);
            rows.set(r[0], r);
          }
          return {
            ...item,
            id,
            raw: [...rows.values()],
            files: (old.files || 1) + 1,
          };
        }),
      ];
    });
    reset();
    setActive("");
  }
  // 수집이 끝나면 서버에서 합친 자료와 수집 내역을 다시 받는다
  async function refresh() {
    const res = await local("/api/latest", { headers: { "X-Temu": "1" } });
    const data = res.ok ? await res.json() : null;
    if (data?.accounts) mergeStores(data.accounts);
  }
  // 자동 싱크 설정(로컬 앱에 저장): { ready, off: [끈 로그인 ID] }
  const [autoSync, setAutoSync] = useState(null);
  const [syncSaving, setSyncSaving] = useState(false);
  const [syncStatus, setSyncStatus] = useState(null); // { key, at }
  async function loadAutoSync() {
    const res = await local("/api/sync", { headers: { "X-Temu": "1" } });
    if (res.ok) setAutoSync(await res.json());
  }
  async function saveAutoSync(off) {
    setSyncSaving(true);
    setError("");
    try {
      const res = await local("/api/sync", {
        method: "PUT",
        headers: { "X-Temu": "1", "Content-Type": "application/json" },
        body: JSON.stringify({ off }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      setAutoSync(data);
      setSyncStatus(null);
    } catch (e) {
      setError(L.autoSync.saveFailed(e.message));
    } finally {
      setSyncSaving(false);
    }
  }
  // 수집이 끝나면 이 Mac에 저장된 결과를 웹에도 올린다. 올릴지는 서버가 자동 싱크 설정을 보고 정한다
  async function publish(no = login) {
    if (CLOUD && !connected) return;
    setSyncStatus({ key: "running" });
    try {
      const res = await local("/api/sync", {
        method: "POST",
        headers: { "X-Temu": "1", "Content-Type": "application/json" },
        body: JSON.stringify({ login: logins[no - 1]?.id }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      if (data.skipped === "setup" && CLOUD) throw Error("CLOUD_URL");
      setSyncStatus({
        key: data.skipped ? "skipped" : "done",
        at: new Date().toTimeString().slice(0, 5),
      });
    } catch (e) {
      setSyncStatus({ key: "failed" });
      setError((prev) =>
        [prev, L.bridge.syncFailed(e.message)].filter(Boolean).join("\n"),
      );
    }
  }
  // 지금 싱크: 수집하지 않고 체크한 계정을 모두 올린다(0: 방금 수집한 계정 없음)
  async function syncNow() {
    setBusy("sync");
    setError("");
    try {
      await publish(0);
    } finally {
      setBusy("");
    }
  }
  async function load(action, mode = "download") {
    setBusy(action);
    setError("");
    setMsg("");
    try {
      const collecting = action === "collect";
      if (collecting && connected) {
        const done = await collectOne("orders", [], { mode, pages });
        remember("orders", done);
        setMsg(done.msg);
        setError(done.error);
        return await publish();
      }
      if (collecting && CLOUD) return;
      pending.current = new AbortController();
      const res = await fetch("/api/" + (collecting ? "chrome" : "latest"), {
        signal: pending.current.signal,
        method: action === "latest" ? "GET" : "POST",
        // 수동 내보내기: 서버가 이 Mac의 Chrome으로 판매자 센터를 연다
        headers: {
          "X-Temu": "1",
          ...(collecting ? { "X-Temu-Open": "1" } : {}),
        },
      });
      if (res.status === 409)
        return setError(
          ko ? "다른 창에서 수집 중입니다." : "其他窗口正在采集。",
        );
      if (!res.ok) throw Error();

      const data = await res.json();
      if (action === "collect" && !data) throw Error();
      if (data?.error) throw Error(data.error);
      if (data?.conflicts?.length)
        setError(
          (ko
            ? "확인 필요 · 여러 판매점에 같은 발송서가 있습니다: "
            : "请确认 · 多个店铺含相同发货单：") +
            data.conflicts
              .slice(0, 3)
              .map((c) => c.n + " (" + c.stores.join(" / ") + ")")
              .join(", "),
        );
      if (data?.accounts) return mergeStores(data.accounts);
      // 수동 내보내기라도 기존 수집본과 대조해 판매점을 알아냈으면 그 계정에 더한다
      if (data?.unchanged) {
        setMsg(L.collected([data]));
        return await publish(storeLogin.get(data.name));
      }
      if (data?.name) {
        mergeStores([data]);
        await refresh().catch(() => {});
        setMsg(
          (ko ? "수집 완료 · 판매점 확인: " : "采集完成 · 店铺核对：") +
            data.name +
            (ko
              ? " (기존 발송서 " + data.matched + "건 일치)"
              : "（" + data.matched + " 单一致）"),
        );
        return await publish(storeLogin.get(data.name));
      }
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
    } catch (e) {
      if (e.message.startsWith("wrongStore"))
        return setError(
          (ko
            ? "저장 안 함 · 다른 판매점의 파일로 보입니다. 판매자 센터의 当前登录 판매점을 확인하세요. "
            : "未保存 · 文件似乎属于其他店铺，请检查卖家中心当前登录的店铺。") +
            "(" +
            e.message.slice(12) +
            ")",
        );
      (action === "latest" ? failHere : setError)(
        action === "latest"
          ? ko
            ? "저장된 자료를 열지 못했습니다."
            : "无法读取已保存的数据。"
          : ko
            ? "수집 실패 · Mac Chrome이 설치돼 있는지, Temu 로그인, 100건 표시, Downloads 저장 경로를 확인하세요."
            : "请检查本机 Chrome、登录状态、每页 100 条和下载路径。",
      );
    } finally {
      pending.current = null;
      setBusy("");
    }
  }
  useEffect(() => {
    load("latest");
    fetch("/api/products", { headers: { "X-Temu": "1" } })
      .then((r) => (r.ok ? r.json() : {}))
      .then((data) => setProducts(data || {}))
      .catch(() => {});
  }, []);
  // 매출(마케팅 데이터) 수집
  const [sales, setSales] = useState({});
  const loadSales = (get = fetch) =>
    get("/api/sales", { headers: { "X-Temu": "1" } })
      .then((r) => (r.ok ? r.json() : {}))
      .then(setSales)
      .catch(() => {});
  useEffect(() => {
    loadSales();
  }, []);
  // 재고(sku-sale-out 화면 읽기)
  const [stock, setStock] = useState({});
  const loadStock = (get = fetch) =>
    get("/api/stock", { headers: { "X-Temu": "1" } })
      .then((r) => (r.ok ? r.json() : {}))
      .then(setStock)
      .catch(() => {});
  useEffect(() => {
    loadStock();
  }, []);
  // 반품·이상·검사결과·품질
  const [issues, setIssues] = useState({});
  const loadIssues = (get = fetch) =>
    get("/api/issues", { headers: { "X-Temu": "1" } })
      .then((r) => (r.ok ? r.json() : {}))
      .then(setIssues)
      .catch(() => {});
  useEffect(() => {
    loadIssues();
  }, []);
  const lowStock = useMemo(() => shortages(stock, products), [stock, products]);
  // 로그인 ID 문제는 어느 수집에서나 같은 말로 알린다
  const collectError = (e) => {
    const [code, ...rest] = e.split(" · ");
    const text = L.issue.errors[code];
    return (
      loginError(L, e) ||
      (text && text + (rest.length ? " (" + rest.join(" · ") + ")" : "")) ||
      L.prod.collectFailed(e)
    );
  };
  // 등록한 Temu 로그인 ID(관리자만). 아직 수집하지 않은 판매점도 수집 화면에 나오게 한다
  const [logins, setLogins] = useState([]);
  const loadLogins = async () => {
    const res = await local("/api/accounts", { headers: { "X-Temu": "1" } });
    if (!res.ok) return;
    const list = await res.json();
    setStoreNo(
      list.flatMap((l, i) => l.stores.map((s) => ({ ...s, login: i + 1 }))),
    );
    setLogins(list);
  };
  useEffect(() => {
    if (!admin || (CLOUD && !connected)) return;
    loadLogins().catch(() => {});
    loadAutoSync().catch(() => {});
  }, [admin, connected]);
  // 수집 관리의 폴더(로그인 ID). 등록된 ID가 없거나 조회만 하는 사용자는 나누지 않는다(0)
  const [pickedLogin, setLogin] = useState(0);
  const loginNos = !admin
    ? [0]
    : logins.length
      ? logins.map((_, i) => i + 1)
      : [...new Set(accounts.map((a) => storeLogin.get(storeName(a.id)) || 0))]
          .filter(Boolean)
          .sort((a, b) => a - b);
  if (!loginNos.length) loginNos.push(0);
  const login = loginNos.includes(pickedLogin) ? pickedLogin : loginNos[0];
  // 등록되지 않은 자료(직접 올린 파일 등)는 어느 폴더에서나 보인다
  const inLogin = (name) => !login || (storeLogin.get(name) ?? login) === login;
  // 조회 화면에서 수집 화면으로 갈 때는 보고 있던 판매점의 폴더를 연다
  function goCollect(key) {
    const nos = new Set(active.map((id) => storeLogin.get(storeName(id))));
    const [no] = nos;
    if (nos.size === 1 && no) setLogin(no);
    setView(key);
  }
  const allNames = (saved) =>
    [
      ...new Set([
        ...logins.flatMap((l) => l.stores.map((s) => s.name)),
        ...accounts.map((a) => storeName(a.id)).filter(Boolean),
        ...Object.keys(saved),
      ]),
    ].sort((a, b) => (storeNo.get(a) ?? 1e6) - (storeNo.get(b) ?? 1e6));
  const collectNames = (saved) => allNames(saved).filter(inLogin);
  // 수집 통계: 로그인 ID별로 모든 판매점(등록되지 않은 것은 맨 뒤)
  function statGroups() {
    const names = allNames({ ...products, ...sales, ...stock });
    return [...loginNos.filter(Boolean), 0]
      .map((no) => ({
        no,
        title: loginTitle(L, logins, no),
        names: names.filter((n) => (storeLogin.get(n) || 0) === no),
      }))
      .filter((g) => g.names.length);
  }
  // 한 항목을 수집하고 결과 문구를 돌려준다. stop: 로그인·연결 문제라 다음 항목도 못 하는 경우
  async function collectOne(
    kind,
    only,
    { mode, period, issuePeriod, tabs, pages = 1 } = {},
    prefix = "",
  ) {
    const doing =
      {
        orders: "",
        goods: L.prod.collecting,
        sales: L.salesC.collecting,
        stock: L.stockV.collecting,
      }[kind] ?? L.issue.collecting(L.issue.kinds[kind]);
    const id = logins[login - 1]?.id;
    let step = "";
    const progress = (i, name) => {
      step = i + " · " + name;
      setMsg(prefix + [step, doing].filter(Boolean).join(" · "));
    };
    setMsg(prefix + (ko ? "판매점 확인 중" : "正在检查店铺"));
    try {
      const results = await navigator.locks.request(
        "temu-collect",
        { ifAvailable: true },
        (lock) => {
          if (!lock) throw Error("busy");
          if (kind === "goods") return collectProducts(progress, only, id);
          if (kind === "stock") return collectStock(progress, only, id);
          if (ISSUE_KINDS.includes(kind))
            return collectIssue(
              kind,
              progress,
              only,
              {
                period: DATED[kind] ? issuePeriod : undefined,
                tabs: tabs?.[kind],
              },
              id,
            );
          if (kind === "sales")
            return collectSales(
              progress,
              only,
              period,
              (name) => doneDays(sales[name]),
              id,
            );
          return collectStores(
            progress,
            (item) => mergeStores([item]),
            (name) =>
              Object.entries(
                accounts.find((a) => a.id === "store:" + name)?.details || {},
              )
                .filter(([, d]) => d.pkg)
                .map(([fh]) => fh),
            mode,
            only,
            id,
            pages,
          );
        },
      );
      if (kind === "orders") {
        await refresh().catch(() => {});
        return {
          error: results
            .filter((d) => d.pageError)
            .map((d) => d.name + " · " + L.pages.failed(d.pageError))
            .join("\n"),
          msg: results.some((d) => d.pkgOnly)
            ? L.pkgMatched(results)
            : results.some((d) => d.matchOnly)
              ? L.matchedOnly(results)
              : L.collected(results),
        };
      }
      const ok = results.filter((r) => !r.error);
      if (kind === "stock") await loadStock(local);
      if (ISSUE_KINDS.includes(kind)) await loadIssues(local);
      if (kind === "sales") {
        await loadSales(local);
        rememberEmpty(ok);
      }
      if (kind === "goods") {
        const res = await local("/api/products", {
          headers: { "X-Temu": "1" },
        });
        if (res.ok) setProducts(await res.json());
      }
      const text =
        { goods: L.prod, sales: L.salesC, stock: L.stockV }[kind] || L.issue;
      return {
        msg: ok.length ? text.collected(ok) : "",
        error: results
          .filter((r) => r.error)
          .map((r) => r.name + " · " + collectError(r.error))
          .join("\n"),
      };
    } catch (e) {
      note("수집 중단 · " + kind + " · " + step + " · " + e.message);
      const known = L.orderErrors[e.message] || loginError(L, e.message);
      const reason =
        kind !== "orders"
          ? collectError(e.message)
          : (ko
              ? "수집 중단. 로그인과 계정 전환 메뉴를 확인하세요. 완료한 자료는 유지됩니다."
              : "采集停止，请检查登录和切换店铺菜单。已保存成功的数据。") +
            " (" +
            (known || e.message) +
            ")";
      return {
        msg: "",
        error: (step ? step + " · " : "") + reason,
        stop: /^(login|serverOld|path$|busy$|extension$)/.test(e.message),
      };
    }
  }
  // 계정별 항목의 마지막 수집 결과. 새로고침해도 일괄 수집 화면에 남게 이 브라우저에 둔다
  const [records, setRecords] = useState(readRecords);
  function remember(kind, done) {
    const item = {
      state: done.error ? "bad" : "ok",
      // 끝난 시각(한국 시간), 예: 2026-12-31 14:05
      at: new Date(Date.now() + 9 * 3600000)
        .toISOString()
        .slice(0, 16)
        .replace("T", " "),
      text: [done.msg, done.error].filter(Boolean).join("\n"),
    };
    const id = logins[login - 1]?.id || "";
    const all = readRecords();
    const next = { ...all, [id]: { ...all[id], [kind]: item } };
    localStorage.setItem(RECORDS, JSON.stringify(next));
    setRecords(next);
    return item;
  }
  async function collectNow(kind, only, options) {
    setBusy(kind);
    setError("");
    try {
      const done = await collectOne(kind, only, options);
      remember(kind, done);
      setMsg(done.msg);
      setError(done.error);
      await publish();
    } finally {
      setBusy("");
    }
  }
  // 일괄 수집: 체크한 항목을 차례로 수집한다. 한 항목이 실패해도 다음 항목은 계속한다
  const [batchLog, setBatchLog] = useState({ login: 0, items: [] });
  async function collectBatch(kinds, only, options) {
    const items = kinds.map((kind) => ({ kind, state: "wait", text: "" }));
    const show = () =>
      setBatchLog({ login, items: items.map((x) => ({ ...x })) });
    setBusy("batch");
    setError("");
    try {
      for (const [i, item] of items.entries()) {
        item.state = "run";
        show();
        const done = await collectOne(
          item.kind,
          only,
          options,
          i + 1 + "/" + items.length + " · ",
        );
        Object.assign(item, remember(item.kind, done));
        if (done.stop) {
          for (const rest of items.slice(i + 1)) rest.state = "skip";
          show();
          break;
        }
        show();
      }
      setMsg("");
      await publish();
    } finally {
      setBusy("");
    }
  }
  async function uploadProducts(file, id) {
    const name = storeName(id || "");
    if (!name) return failHere(L.prod.pickAccount);
    if (CLOUD && !connected) return failHere(L.bridge.needed);
    setBusy("upload");
    setError("");
    setMsg("");
    let saved = false;
    try {
      const res = await local("/api/products", {
        method: "POST",
        headers: {
          "X-Temu": "1",
          "X-Temu-Store": encodeURIComponent(name),
        },
        body: file,
      });
      if (!res.ok) throw Error();
      const data = await res.json();
      saved = true;
      setProducts((prev) => ({ ...prev, [name]: data }));
      setMsg(L.prod.saved(data.file));
    } catch {
      failHere(L.prod.failed + " (" + file.name + ")");
    } finally {
      if (saved) await publish(storeLogin.get(name));
      setBusy("");
    }
  }
  useEffect(() => {
    document.title = L.title;
    document.documentElement.lang = ko ? "ko" : "zh-CN";
  }, [lang]);
  async function upload(files) {
    if (busy || !admin) return; // 파일은 관리자만 올린다
    setError("");
    setMsg("");
    setBusy("upload");
    const failed = [];
    try {
      const { parseExcel } = await import("./workbook");
      const { isProductSheet } = await import("./productSheet");
      for (const f of files)
        try {
          const bytes = await f.arrayBuffer();
          if (isProductSheet(bytes)) {
            setBusy("");
            await uploadProducts(f, target);
            setView("products");
            continue;
          }
          add({ file: f.name, ...parseExcel(bytes, L) }, "file:" + f.name);
        } catch (e) {
          failed.push(f.name + " " + e.message);
          failHere(failed.join("\n"));
        }
    } finally {
      setBusy("");
    }
  }
  const matching = (skip) =>
    rows.filter(
      (r) =>
        inRange(r.d, days) &&
        Object.entries(sel).every(
          ([k, v]) => k === skip || !v.length || v.includes(r[k]),
        ) &&
        [
          r.n,
          r.tr,
          r.w,
          r.p?.order,
          r.p?.name,
          r.p?.skc,
          r.p?.spu,
          ...(r.p?.skuIds || []),
          index.skc[r.p?.skc]?.[0]?.title,
        ]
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
  const cur = accounts.filter((a) => !active.length || active.includes(a.id)),
    dates = rows
      .filter((r) => !active.length || active.includes(r.a))
      .map((r) => r.d)
      .filter(Boolean)
      .sort(),
    dup = cur.reduce((n, a) => n + a.dup, 0);
  const list = matching();
  // 체크한 것 중 지금 표에 보이는 발송서만, 화면 순서대로 내보낸다
  const chosen = list.filter((r) => checked.has(rowKey(r)));
  async function exportChosen() {
    setError("");
    try {
      const { downloadOrders } = await import("./exportOrders");
      const E = L.exportCols;
      const rows = chosen.map((r) => {
        const { m, skc, sku } = ids(r, index);
        const spec = m
          ? m.skus.map((s) => [s.s1, s.s2].filter(Boolean).join(" ")).join(", ")
          : (r.p?.specs || []).join(", ");
        return [
          labels.s[r.s],
          can("accounts") ? aliasOf(L, storeName(r.a) || "") : "",
          can("accounts") ? labels.a[r.a] : "",
          r.n,
          r.p?.order || "",
          m?.item?.title || r.p?.name || "",
          spec,
          skc,
          sku,
          r.p?.qty ?? "",
          r.c,
          r.w,
          labels.t[r.t],
          r.tr || "",
          r.cg || "",
        ];
      });
      const day = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
      downloadOrders(rows, E, L.exportName(day, rows.length));
    } catch (e) {
      failHere(L.exportFailed + " (" + e.message + ")");
    }
  }
  const noScope = !ITEMS.includes(view); // 수집·관리자 화면은 판매점과 상관없다
  const shownError = noScope
    ? error
    : dashFail && error.includes(dashFail)
      ? dashFail
      : "";
  const lastAll = accounts
    .map((a) => a.history?.at(-1)?.at || "")
    .sort()
    .at(-1)
    ?.slice(0, 16);
  const history = accounts
    .filter((a) => inLogin(storeName(a.id)))
    .flatMap((a) => (a.history || []).map((h) => ({ ...h, id: a.id })))
    .sort((a, b) => (a.at < b.at ? 1 : -1));
  const scopeName =
    active.length === 1
      ? labels.a[active[0]]
      : accounts.length === 1
        ? labels.a[accounts[0].id]
        : accounts.length
          ? L.all
          : "";
  // 계정(로그인 ID)별로 보거나 합쳐 보기. 계정 단위로 골랐으면 제목에 계정 이름을 쓴다
  const loginGroups = groupByLogin(accounts).map(([no, ids]) => ({
    no,
    ids,
    title: no ? loginTitle(L, logins, no) : L.acctPick.other,
  }));
  const pickedGroups = loginGroups.filter((g) =>
    g.ids.every((id) => active.includes(id)),
  );
  const groupTitle =
    can("accounts") &&
    active.length > 0 &&
    pickedGroups.flatMap((g) => g.ids).length === active.length
      ? pickedGroups.map((g) => g.title).join(" + ") +
        (active.length === 1 ? " · " + labels.a[active[0]] : "")
      : "";
  if (!role) return null; // 권한을 확인하기 전에는 메뉴를 그리지 않는다
  return (
    <div
      className={"app" + (sideOpen ? "" : " noside")}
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
      <Sidebar
        {...{
          accounts,
          active,
          setActive,
          matching,
          labels,
          L,
          view,
          setView,
          collects,
          views,
          can,
          admin,
          logins,
          loginNos,
          login,
          setLogin,
        }}
      />
      <main className="wrap">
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
        <div className="topbar">
          <button
            className="sidetoggle"
            aria-controls="side"
            aria-expanded={sideOpen}
            aria-label={
              ko
                ? sideOpen
                  ? "메뉴 접기"
                  : "메뉴 펼치기"
                : sideOpen
                  ? "收起菜单"
                  : "展开菜单"
            }
            title={
              ko
                ? sideOpen
                  ? "메뉴 접기"
                  : "메뉴 펼치기"
                : sideOpen
                  ? "收起菜单"
                  : "展开菜单"
            }
            onClick={() => {
              localStorage.setItem("temu-side", sideOpen ? "closed" : "open");
              setSideOpen(!sideOpen);
            }}
          >
            <svg
              viewBox="0 0 20 20"
              width="18"
              height="18"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <rect x="2.5" y="3.5" width="15" height="13" rx="2" />
              <path d="M7.5 3.5v13" />
            </svg>
          </button>
          <div className="pagehead">
            <h2>
              {noScope
                ? (collects.includes(view) && login
                    ? loginTitle(L, logins, login) + " · "
                    : "") + (L.sections[view] || L.title)
                : groupTitle ||
                  (active.length === 1 && aliasOf(L, scopeName)
                    ? aliasOf(L, scopeName) + " · "
                    : "") + (scopeName || L.sections[view])}
            </h2>
            {!noScope && views.includes("orders") && !!cur.length && (
              <p className="sub">
                {cur.length === 1
                  ? cur[0].history?.length
                    ? L.lastAt(
                        cur[0].history.at(-1).at.slice(0, 16),
                        cur[0].history.length,
                      )
                    : cur[0].file
                  : (can("accounts") ? L.acctN(cur.length) : L.all) +
                    (lastAll ? " · " + L.lastAt(lastAll, 0) : "")}{" "}
                {dates.length > 0 &&
                  " · " +
                    L.created +
                    " " +
                    dates[0] +
                    " ~ " +
                    dates.at(-1)}{" "}
                · {L.totalN(cur.reduce((n, a) => n + a.raw.length, 0))}
                {dup > 0 && " · " + L.dup(dup)}
              </p>
            )}
          </div>
          <Controls
            {...{ lang, setLang: chooseLang, role }}
            fixed={me.langOnly}
          >
            {views.includes("inventory") && (
              <Bell
                L={L}
                list={lowStock}
                alias={(name) => (can("accounts") ? aliasOf(L, name) : "")}
              />
            )}
          </Controls>
        </div>
        {!noScope && can("accounts") && loginGroups.length > 1 && (
          <AccountPick
            {...{ L, active }}
            groups={loginGroups}
            onPick={(ids) => setSel((prev) => ({ ...prev, a: ids }))}
          />
        )}
        {!noScope && (
          <div className="vtabs" role="tablist" aria-label={scopeName}>
            {views.map((key) => (
              <button
                key={key}
                role="tab"
                className="vtab"
                aria-selected={view === key}
                onClick={() => setView(key)}
              >
                {L.sections[key]}
              </button>
            ))}
          </div>
        )}
        {msg &&
          (view === "products" ||
            view === "collectGoods" ||
            view === "collectSales" ||
            view === "collectStock") && (
            <p className="okmsg" role="status">
              {msg}
            </p>
          )}
        {/* 수집에서 난 오류는 수집 화면에서만 보인다 */}
        {shownError && (
          <p id="msg" role="alert">
            {shownError}
          </p>
        )}
        {CLOUD &&
          admin &&
          [...COLLECT, "collectStats"].includes(view) &&
          !connected && (
            <section className="prodempty">
              <p>
                <b>{L.bridge.title}</b>
              </p>
              <p>
                {!extension
                  ? L.bridge.extension
                  : bridge
                    ? L.bridge[bridge]
                    : L.bridge.checking}
              </p>
              {extension && bridge === "login" && (
                <a
                  className="pick"
                  href={LOCAL_APP + "login"}
                  target="_blank"
                  rel="noopener"
                >
                  {L.bridge.goLogin}
                </a>
              )}
            </section>
          )}
        {admin &&
          [...COLLECT, "collectStats"].includes(view) &&
          (!CLOUD || connected) &&
          autoSync &&
          logins.length > 0 && (
            <AutoSync
              L={L}
              state={autoSync}
              logins={logins.map(({ id }, i) => ({
                id,
                title: loginTitle(L, logins, i + 1),
              }))}
              disabled={!!busy || syncSaving}
              status={
                syncStatus && L.autoSync.status[syncStatus.key](syncStatus.at)
              }
              onChange={saveAutoSync}
              running={syncStatus?.key === "running"}
              onSync={syncNow}
            />
          )}
        {view === "admin" ? (
          <Admin
            {...{ L, lang }}
            menus={ITEMS}
            features={FEATURES}
            cloud={CLOUD}
            web={me.web && new URL("/#admin", me.web).href}
          />
        ) : view === "none" ? (
          <section className="prodempty">
            <p>{L.sections.noViews}</p>
          </section>
        ) : view === "collection" ? (
          <>
            {admin && (
              <section className={"drop " + (over ? "over" : "")}>
                {/* 수집 방식 3가지: 엑셀만 / + 목록 화면 SKC / + 包裹详情 SKU */}
                {[
                  "download",
                  "skc",
                  "sku",
                  "skcOnly",
                  "skuOnly",
                  "pkgOnly",
                ].map((m) => (
                  <button
                    key={m}
                    className={"pick" + (m === "download" ? "" : " secondary")}
                    disabled={
                      !!busy || ((CLOUD || m !== "download") && !connected)
                    }
                    title={
                      m !== "download" && !connected
                        ? L.collectNeedsExt
                        : L.collectHint[m]
                    }
                    onClick={() => {
                      setMode(m);
                      load("collect", m);
                    }}
                  >
                    {busy === "collect" && mode === m
                      ? ko
                        ? "수집 중…"
                        : "采集中…"
                      : L.collectBtn[m]}
                  </button>
                ))}
                <button
                  className="pick secondary"
                  disabled={!!busy}
                  onClick={() => input.current.click()}
                >
                  {L.pick}
                </button>
                {connected && (
                  <PageCount
                    L={L}
                    value={pages}
                    onChange={setPages}
                    disabled={!!busy}
                  />
                )}
                <span className="hint" role="status">
                  {CLOUD && !connected
                    ? L.bridge.off
                    : connected
                      ? ko
                        ? "현재 Chrome · 자동 수집"
                        : "当前 Chrome · 自动采集"
                      : ko
                        ? "Mac Chrome · 수동 내보내기"
                        : "本机 Chrome · 手动导出"}
                  {" · "}
                  {busy === "collect" ? (
                    connected ? (
                      msg
                    ) : (
                      <>
                        <a
                          href="https://seller.kuajingmaihuo.com/main/order-manager/shipping-list"
                          target="_blank"
                          rel="noopener"
                        >
                          {ko ? "발송서 목록" : "发货单列表"}
                        </a>
                        {ko
                          ? "에서 全部 → 导出列表数据 → 确认을 누르세요. 2분간 다운로드를 기다립니다."
                          : "中点击 全部 → 导出列表数据 → 确认，等待下载 2 分钟。"}
                      </>
                    )
                  ) : (
                    msg ||
                    (connected
                      ? ko
                        ? "지금 로그인된 ID의 판매점(半托管 제외)에서 수집합니다. 기본은 최신 100건(1페이지)입니다."
                        : "采集当前登录账号的店铺（排除半托管），默认各采集最新 100 条（第 1 页）。"
                      : CLOUD
                        ? L.bridge.needed
                        : ko
                          ? "수집을 누르면 이 Mac의 Chrome(평소 로그인한 프로필)에서 판매자 센터가 열립니다. 자동 수집은 확장 프로그램을 연결하세요."
                          : "点击采集会在本机 Chrome（常用登录的配置文件）中打开卖家中心。自动采集需连接扩展程序。")
                  )}
                </span>
              </section>
            )}
            {admin && (
              <Logins
                {...{ L, logins, connected, busy, setBusy }}
                aliasOf={(name) => aliasOf(L, name)}
                onSaved={loadLogins}
              />
            )}
            {admin && (
              <section className="acctlist">
                <h3>{L.thA}</h3>
                {!accounts.length && <p className="dim">{L.noLoaded}</p>}
                {accounts
                  .filter((a) => inLogin(storeName(a.id)))
                  .map((one) => (
                    <div className="acctedit" key={one.id}>
                      <input
                        className="aname"
                        aria-label={L.acctName}
                        maxLength={40}
                        value={one.name}
                        onChange={(e) =>
                          setAccounts((prev) =>
                            prev.map((a) =>
                              a.id === one.id
                                ? { ...a, name: e.target.value }
                                : a,
                            ),
                          )
                        }
                      />
                      <span className="file">
                        {one.history?.length
                          ? L.lastAt(
                              one.history.at(-1).at.slice(0, 16),
                              one.history.length,
                            )
                          : one.file}{" "}
                        · {L.totalN(one.raw.length)}
                        {one.linked != null &&
                          " · " + L.linked(one.linked, one.raw.length)}
                      </span>
                      <button
                        className="adel"
                        onClick={() => {
                          setAccounts((prev) =>
                            prev.filter((a) => a.id !== one.id),
                          );
                          setActive("");
                        }}
                      >
                        {L.acctDel}
                      </button>
                    </div>
                  ))}
              </section>
            )}
            <section className="acctlist">
              <h3>{L.hist.title}</h3>
              {!history.length ? (
                <p className="dim">{L.hist.none}</p>
              ) : (
                <div className="tablebox">
                  <table className="histtable">
                    <thead>
                      <tr>
                        <th>{L.hist.at}</th>
                        {can("accounts") && <th>{L.thA}</th>}
                        <th>{L.hist.rows}</th>
                        <th>{L.hist.added}</th>
                        <th>{L.hist.changed}</th>
                        <th>{L.hist.total}</th>
                        {can("accounts") && <th>{L.hist.file}</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {history.map((h) => (
                        <tr key={h.file}>
                          <td className="mono">{h.at}</td>
                          {can("accounts") && (
                            <td>
                              {aliasOf(L, storeName(h.id)) && (
                                <span className="alias">
                                  {aliasOf(L, storeName(h.id))}
                                </span>
                              )}{" "}
                              {labels.a[h.id]}
                            </td>
                          )}
                          <td className="mono">{h.rows}</td>
                          <td className="mono">
                            {h.added ? "+" + h.added : "0"}
                          </td>
                          <td className="mono">{h.changed}</td>
                          <td className="mono">{h.total}</td>
                          {can("accounts") && <td className="dim">{h.file}</td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="dim histnote">{L.hist.note}</p>
            </section>
            {admin && (
              <ul className="notes">
                <li>{L.hint}</li>
                <li>{L.note6}</li>
              </ul>
            )}
          </>
        ) : view === "collectGoods" ? (
          <GoodsCollect
            {...{ L, products, connected, busy, labels }}
            names={collectNames(products)}
            key={login}
            onCollect={(only) => collectNow("goods", only)}
            onUpload={(f, name) => uploadProducts(f, "store:" + name)}
            canUpload={!CLOUD || connected}
            onOpen={(name) => {
              setActive("store:" + name);
              setView("products");
            }}
          />
        ) : view === "collectStats" && admin ? (
          <CollectStats
            {...{ L, accounts, products, sales, stock, busy }}
            groups={statGroups()}
            alias={(name) => aliasOf(L, name)}
            empties={emptyDays()}
            ready={!CLOUD || connected}
          />
        ) : view === "collectBatch" ? (
          <BatchCollect
            key={login}
            {...{ L, connected, busy, msg }}
            names={collectNames({})}
            alias={(name) => aliasOf(L, name)}
            rows={lastRows(
              batchLog.login === login ? batchLog.items : [],
              records[logins[login - 1]?.id || ""] || {},
              savedTimes(collectNames({}), {
                accounts,
                products,
                sales,
                stock,
                issues,
              }),
            )}
            onCollect={collectBatch}
          />
        ) : view === "collectStock" ? (
          <StockCollect
            {...{ L, stock, connected, busy }}
            alias={(name) => aliasOf(L, name)}
            names={collectNames(stock)}
            key={login}
            onCollect={(only) => collectNow("stock", only)}
            onOpen={(name) => {
              setActive("store:" + name);
              setView("inventory");
            }}
          />
        ) : view === "collectSales" ? (
          <SalesCollect
            {...{ L, sales, connected, busy }}
            names={collectNames(sales)}
            key={login}
            onCollect={(only, period) => collectNow("sales", only, { period })}
          />
        ) : !accounts.length ? (
          <section className="coming-soon">
            <h2>{L.noLoaded}</h2>
            {collects.length > 0 && (
              <p>
                <button className="pick" onClick={() => setView("collection")}>
                  {L.sections.collection}
                </button>
              </p>
            )}
          </section>
        ) : view === "orders" ? (
          <>
            {/* 발주 데이터로 만든 도표(상태·날짜·도시·유형)를 표 위에 함께 둔다. 도표를 누르면 표가 걸러진다 */}
            <DateRange L={L} value={days} onChange={setDays} />
            <Charts
              {...{ ...model, matching, filter, L, lang, sel }}
              range={days}
            />
            <div className="tools">
              <div className="seg" role="group" aria-label={L.days.view}>
                {[false, true].map((v) => (
                  <button
                    key={String(v)}
                    aria-pressed={byDay === v}
                    onClick={() => setByDay(v)}
                  >
                    {v ? L.days.byDay : L.days.byOrder}
                  </button>
                ))}
              </div>
              <Filters
                {...{ rows, matching, labels, sel, setSel, filter, L }}
                byAccount={can("accounts")}
              />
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
              {can("export") && (
                <button
                  className="pick secondary"
                  disabled={!chosen.length}
                  title={chosen.length ? undefined : L.exportHint}
                  onClick={exportChosen}
                >
                  {L.exportBtn(chosen.length)}
                </button>
              )}
              <span id="count" aria-live="polite">
                <b>{list.length}</b> / {rows.length}
                {L.unit}
              </span>
            </div>
            {byDay ? (
              <OrderDays
                {...{ list, L, labels }}
                onPick={(d) => {
                  setDays({ from: d, to: d });
                  setByDay(false);
                }}
              />
            ) : (
              <Table
                {...{ list, L, labels, sort, setSort, setQuery, index }}
                {...{ checked, setChecked }}
                multi={can("accounts") && accounts.length > 1}
                total={rows.length}
              />
            )}
            <ul className="notes">
              {[1, 2, 3, 4, 5, 7].map((n) => (
                <li key={n}>{L["note" + n]}</li>
              ))}
            </ul>
          </>
        ) : view === "products" ? (
          <Products
            {...scopeProducts}
            labels={labels}
            multi={
              can("accounts") &&
              new Set(scopeProducts.items.map((i) => i.a)).size > 1
            }
            showFiles={can("accounts")}
            L={L}
            lang={lang}
            target={storeName(target) ? labels.a[target] : ""}
            onCollect={!admin ? null : () => goCollect("collectGoods")}
          />
        ) : view === "inventory" ? (
          <Stock
            {...{ L, lang, stock, products }}
            alias={(name) => aliasOf(L, name)}
            stores={scopeIds.map((id) => storeName(id)).filter(Boolean)}
            multi={can("accounts") && scopeIds.length > 1}
            onCollect={!admin ? null : () => goCollect("collectStock")}
          />
        ) : view === "issues" ? (
          <Issues
            {...{ L, issues }}
            alias={(name) => aliasOf(L, name)}
            stores={scopeIds.map((id) => storeName(id)).filter(Boolean)}
            multi={can("accounts") && scopeIds.length > 1}
            onCollect={!admin ? null : () => goCollect("collectBatch")}
          />
        ) : view === "sales" ? (
          <Sales
            alias={(id) => aliasOf(L, storeName(id) || "")}
            {...{ L, lang, sales, products, labels }}
            ids={scopeIds.filter((id) => storeName(id))}
            stores={scopeIds.map((id) => storeName(id)).filter(Boolean)}
            multi={can("accounts") && scopeIds.length > 1}
            onCollect={!admin ? null : () => goCollect("collectSales")}
          />
        ) : (
          <section className="coming-soon">
            <h2>{L.sections[view]}</h2>
            <p>{L.soon}</p>
          </section>
        )}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
