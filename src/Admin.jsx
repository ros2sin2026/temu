import React, { useEffect, useState } from "react";
// 관리자 센터: 조회 사용자를 만들고 볼 수 있는 메뉴를 정한다(자료는 Cloudflare에 저장)
const T = {
  ko: {
    add: "사용자 만들기",
    id: "아이디",
    idHint: "영문 소문자와 숫자 3~32자",
    pw: "비밀번호",
    pwHint: "8자 이상",
    views: "볼 수 있는 메뉴",
    features: "쓸 수 있는 기능",
    lang: "기본 언어",
    langOnly: "이 언어만 사용",
    create: "만들기",
    list: "사용자",
    none: "아직 만든 사용자가 없습니다. 위에서 첫 사용자를 만드세요.",
    status: "상태",
    on: "사용 중",
    off: "사용 중지",
    save: "저장",
    newPw: "비밀번호 변경",
    newPwFor: (id) => id + "의 새 비밀번호",
    del: "삭제",
    delSure: "정말 삭제",
    cancel: "취소",
    created: (id) => id + " 사용자를 만들었습니다.",
    saved: (id) => id + "의 권한을 저장했습니다.",
    pwSaved: (id) => id + "의 비밀번호를 바꿨습니다. 다시 로그인해야 합니다.",
    deleted: (id) => id + " 사용자를 삭제했습니다.",
    notes: [
      "수집 관리를 켜면 웹에서 수집 내역을 볼 수 있습니다. 실제 수집은 관리자(admin)만 관리자 PC에서 합니다.",
      "계정 보기를 끄면 왼쪽 계정 목록과 계정별 구분이 숨겨지고 전체 합계로 보입니다.",
      "기본 언어는 처음 로그인할 때 적용되며, 사용자가 오른쪽 위에서 바꿀 수 있습니다. '이 언어만 사용'을 켜면 바꿀 수 없습니다.",
      "바꾼 권한과 사용 중지, 삭제는 1분 안에 적용됩니다.",
      "상품 관리를 끄면 다른 메뉴에서도 상품 기본정보(옵션, 신고가 등)가 보이지 않습니다.",
    ],
    err: {
      id: "아이디는 영문 소문자나 숫자로 시작하는 3~32자여야 합니다. 점, 밑줄, 하이픈도 쓸 수 있습니다.",
      password: "비밀번호는 8자 이상이어야 합니다.",
      exists: "이미 있는 아이디입니다.",
      none: "없는 사용자입니다. 새로고침하세요.",
      login: "로그인이 풀렸습니다. 다시 로그인하세요.",
      other: "저장하지 못했습니다. 잠시 뒤 다시 시도하세요.",
    },
    local:
      "사용자는 웹(Cloudflare)에서 관리합니다. 이 PC의 로컬 앱은 로그인 없이 조회할 수 있어 사용자 권한이 적용되지 않습니다.",
    open: "웹 관리자 센터 열기",
    noUrl: ".env의 CLOUD_URL에 배포 주소를 적고 서버를 다시 시작하세요.",
  },
  zh: {
    add: "新建用户",
    id: "账号",
    idHint: "3~32 位小写字母或数字",
    pw: "密码",
    pwHint: "至少 8 位",
    views: "可查看的菜单",
    features: "可使用的功能",
    lang: "默认语言",
    langOnly: "仅使用此语言",
    create: "创建",
    list: "用户",
    none: "还没有用户，请在上方创建。",
    status: "状态",
    on: "使用中",
    off: "已停用",
    save: "保存",
    newPw: "修改密码",
    newPwFor: (id) => id + " 的新密码",
    del: "删除",
    delSure: "确认删除",
    cancel: "取消",
    created: (id) => "已创建用户 " + id + "。",
    saved: (id) => "已保存 " + id + " 的权限。",
    pwSaved: (id) => "已修改 " + id + " 的密码，需要重新登录。",
    deleted: (id) => "已删除用户 " + id + "。",
    notes: [
      "开启采集管理后可在网页版查看采集记录；实际采集仅由管理员（admin）在管理员电脑上进行。",
      "关闭查看店铺后，左侧店铺列表和按店铺区分的内容会隐藏，仅显示合计。",
      "默认语言在首次登录时生效，用户可在右上角自行切换。勾选“仅使用此语言”后则不能切换。",
      "权限修改、停用和删除会在 1 分钟内生效。",
      "关闭商品管理后，其他菜单中也不会显示商品基础信息（规格、申报价等）。",
    ],
    err: {
      id: "账号须以小写字母或数字开头，长度 3~32 位，可使用点、下划线和连字符。",
      password: "密码至少 8 位。",
      exists: "账号已存在。",
      none: "用户不存在，请刷新页面。",
      login: "登录已失效，请重新登录。",
      other: "保存失败，请稍后重试。",
    },
    local:
      "用户在网页版（Cloudflare）中管理。本机应用无需登录即可查看，不适用用户权限。",
    open: "打开网页版管理中心",
    noUrl: "请在 .env 的 CLOUD_URL 中填写部署地址并重启服务器。",
  },
};
async function api(method, path = "", body) {
  const res = await fetch("/api/users" + path, {
    method,
    headers: { "X-Temu": "1", "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Error(res.status === 401 ? "login" : data.error);
  return data;
}
function Views({ L, all, value, onChange, label }) {
  return (
    <div className="viewchecks" role="group" aria-label={label}>
      {all.map((v) => (
        <label key={v}>
          <input
            type="checkbox"
            checked={value.includes(v)}
            onChange={(e) =>
              onChange(
                e.target.checked ? [...value, v] : value.filter((x) => x !== v),
              )
            }
          />
          {L.sections[v === "collection" ? "collectGroup" : v]}
        </label>
      ))}
    </div>
  );
}
function Lang({ t, value, onChange, langOnly, setLangOnly, label }) {
  return (
    <div className="langset">
      <select
        className="catsel"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="ko">한국어</option>
        <option value="zh">中文</option>
      </select>
      <div className="viewchecks">
        <label>
          <input
            type="checkbox"
            checked={langOnly}
            onChange={(e) => setLangOnly(e.target.checked)}
          />
          {t.langOnly}
        </label>
      </div>
    </div>
  );
}
function User({ user, t, L, menus, features, run, onChange, onDelete }) {
  const [views, setViews] = useState(user.views);
  const [active, setActive] = useState(user.active);
  const [lang, setLang] = useState(user.lang || "ko");
  const [langOnly, setLangOnly] = useState(!!user.langOnly);
  const all = [...menus, ...features];
  const [mode, setMode] = useState(""); // "pw" 비밀번호 변경 · "del" 삭제 확인
  const [pw, setPw] = useState("");
  const dirty =
    active !== user.active ||
    lang !== (user.lang || "ko") ||
    langOnly !== !!user.langOnly ||
    all.some((v) => views.includes(v) !== user.views.includes(v));
  const path = "/" + user.id;
  return (
    <li className="userrow">
      <b className="uid">{user.id}</b>
      <div className="userperms">
        {[
          [menus, t.views],
          [features, t.features],
        ].map(([list, label]) => (
          <div className="permline" key={label}>
            <span className="dim">{label}</span>
            <Views
              {...{ L, label }}
              all={list}
              value={views}
              onChange={setViews}
            />
          </div>
        ))}
      </div>
      <Lang
        {...{ t, langOnly, setLangOnly }}
        value={lang}
        onChange={setLang}
        label={user.id + " " + t.lang}
      />
      <select
        className="catsel"
        aria-label={user.id + " " + t.status}
        value={active ? "on" : "off"}
        onChange={(e) => setActive(e.target.value === "on")}
      >
        <option value="on">{t.on}</option>
        <option value="off">{t.off}</option>
      </select>
      <div className="useracts">
        <button
          className="pick small"
          disabled={!dirty}
          onClick={() =>
            run(async () => {
              onChange(
                await api("PATCH", path, { views, active, lang, langOnly }),
              );
              return t.saved(user.id);
            })
          }
        >
          {t.save}
        </button>
        <button
          className="pick secondary small"
          aria-expanded={mode === "pw"}
          onClick={() => setMode(mode === "pw" ? "" : "pw")}
        >
          {t.newPw}
        </button>
        {mode === "del" ? (
          <>
            <button
              className="pick small danger"
              onClick={() =>
                run(async () => {
                  await api("DELETE", path);
                  onDelete();
                  return t.deleted(user.id);
                })
              }
            >
              {t.delSure}
            </button>
            <button
              className="pick secondary small"
              onClick={() => setMode("")}
            >
              {t.cancel}
            </button>
          </>
        ) : (
          <button
            className="pick secondary small"
            onClick={() => setMode("del")}
          >
            {t.del}
          </button>
        )}
      </div>
      {mode === "pw" && (
        <form
          className="pwform"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await api("PATCH", path, { password: pw });
              setPw("");
              setMode("");
              return t.pwSaved(user.id);
            });
          }}
        >
          <input
            className="aname"
            type="password"
            autoComplete="new-password"
            autoFocus
            aria-label={t.newPwFor(user.id)}
            placeholder={t.newPwFor(user.id) + " (" + t.pwHint + ")"}
            value={pw}
            onChange={(e) => setPw(e.target.value)}
          />
          <button className="pick small">{t.save}</button>
        </form>
      )}
    </li>
  );
}
export default function Admin({ L, lang, menus, features, cloud, web }) {
  const t = T[lang];
  const all = [...menus, ...features];
  const blank = {
    id: "",
    password: "",
    views: menus,
    lang: "ko",
    langOnly: false,
  };
  const [users, setUsers] = useState(null);
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  async function run(work) {
    if (busy) return;
    setBusy(true);
    setMsg("");
    setError("");
    try {
      setMsg((await work()) || "");
    } catch (e) {
      setError(t.err[e.message] || t.err.other);
    }
    setBusy(false);
  }
  useEffect(() => {
    if (cloud)
      run(async () => {
        setUsers((await api("GET")).users);
      });
  }, []);
  if (!cloud)
    return (
      <section className="prodempty">
        <p>{t.local}</p>
        {web ? (
          <a className="pick" href={web} target="_blank" rel="noopener">
            {t.open}
          </a>
        ) : (
          <p className="dim">{t.noUrl}</p>
        )}
      </section>
    );
  return (
    <>
      {msg && (
        <p className="okmsg" role="status">
          {msg}
        </p>
      )}
      {error && (
        <p id="msg" role="alert">
          {error}
        </p>
      )}
      <section className="panel">
        <h2>{t.add}</h2>
        <form
          className="userform"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              const user = await api("POST", "", form);
              setUsers((prev) => [...(prev || []), user]);
              setForm(blank);
              return t.created(user.id);
            });
          }}
        >
          <label>
            {t.id}
            <input
              className="aname"
              required
              autoComplete="off"
              autoCapitalize="none"
              placeholder={t.idHint}
              value={form.id}
              onChange={(e) => setForm({ ...form, id: e.target.value })}
            />
          </label>
          <label>
            {t.pw}
            <input
              className="aname"
              type="password"
              required
              autoComplete="new-password"
              placeholder={t.pwHint}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </label>
          <div className="viewfield">
            <span>{t.lang}</span>
            <Lang
              t={t}
              label={t.lang}
              value={form.lang}
              onChange={(lang) => setForm({ ...form, lang })}
              langOnly={form.langOnly}
              setLangOnly={(langOnly) => setForm({ ...form, langOnly })}
            />
          </div>
          <span className="rowbreak" />
          {[
            [menus, t.views],
            [features, t.features],
          ].map(([list, label]) => (
            <div className="viewfield" key={label}>
              <span>{label}</span>
              <Views
                {...{ L, label }}
                all={list}
                value={form.views}
                onChange={(views) => setForm({ ...form, views })}
              />
            </div>
          ))}
          <button className="pick" disabled={busy}>
            {t.create}
          </button>
        </form>
      </section>
      <section className="panel">
        <h2>{t.list}</h2>
        {users && !users.length && <p className="dim">{t.none}</p>}
        <ul className="users">
          {[...(users || [])]
            .sort((a, b) => (a.id < b.id ? -1 : 1))
            .map((user) => (
              <User
                key={user.id}
                {...{ user, t, L, menus, features, run }}
                onChange={(next) =>
                  setUsers((prev) =>
                    prev.map((u) => (u.id === next.id ? next : u)),
                  )
                }
                onDelete={() =>
                  setUsers((prev) => prev.filter((u) => u.id !== user.id))
                }
              />
            ))}
        </ul>
      </section>
      <ul className="notes">
        {t.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </>
  );
}
