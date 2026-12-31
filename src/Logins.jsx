import React, { useState } from "react";
import { readStores, reportRead, surveyPages } from "./stores";
import { CLOUD, local } from "./local";

// "코드 · 자세한 내용"을 안내 문구로 바꾼다. 모르는 코드면 빈 값
export function loginError(L, message) {
  const [code, ...rest] = message.split(" · ");
  const text = L.login.errors[code];
  return text && text + (rest.length ? " (" + rest.join(" · ") + ")" : "");
}

// Temu 로그인 ID 등록: 지금 Chrome에 로그인된 판매점을 읽어 확인한 뒤 account 폴더에 저장한다
export function Logins({
  L,
  logins,
  connected,
  busy,
  setBusy,
  aliasOf,
  onSaved,
}) {
  const T = L.login;
  const [id, setId] = useState("");
  const [found, setFound] = useState(null); // { id, names } 확인을 기다리는 판매점
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  async function work(job) {
    setBusy("login");
    setMsg("");
    setError("");
    try {
      await job();
    } catch (e) {
      setError(loginError(L, e.message) || e.message);
    } finally {
      setBusy("");
    }
  }
  const read = (e) => {
    e.preventDefault();
    work(() =>
      navigator.locks.request(
        "temu-collect",
        { ifAvailable: true },
        async (lock) => {
          if (!lock) throw Error("busy");
          try {
            const names = await readStores();
            setFound({ id: id.trim(), names });
            await reportRead({ step: "read", names });
          } catch (e) {
            await reportRead({ step: "read", failed: e.message });
            throw e;
          }
        },
      ),
    );
  };
  const survey = () =>
    work(() =>
      navigator.locks.request(
        "temu-collect",
        { ifAvailable: true },
        async (lock) => {
          if (!lock) throw Error("busy");
          const failed = await surveyPages((n) => setMsg(T.surveying(n)));
          setMsg(T.surveyed(failed));
        },
      ),
    );
  const save = () =>
    work(async () => {
      const res = await local("/api/accounts", {
        method: "POST",
        headers: { "X-Temu": "1", "Content-Type": "application/json" },
        body: JSON.stringify(found),
      });
      if (res.status === 404) throw Error("serverOld");
      if (!res.ok) {
        const { error: failed } = await res.json();
        await reportRead({ step: "save", failed, names: found.names });
        throw Error(failed);
      }
      await onSaved();
      setMsg(T.saved(found.id));
      setFound(null);
      setId("");
    });
  return (
    <section className="acctlist logins">
      <h3>{T.title}</h3>
      {logins.map((l) => (
        <div className="acctedit" key={l.id}>
          <b className="mono">{l.id}</b>
          {l.stores.map((s) => (
            <span key={s.name}>
              <span className="alias">{aliasOf(s.name)}</span> {s.name}
            </span>
          ))}
        </div>
      ))}
      {found ? (
        <div className="acctedit">
          <span>{T.found(found.id, found.names.length)}</span>
          <b>{found.names.join(" / ")}</b>
          <button className="pick small" disabled={!!busy} onClick={save}>
            {T.save}
          </button>
          <button
            className="pick secondary small"
            disabled={!!busy}
            onClick={() => setFound(null)}
          >
            {T.cancel}
          </button>
        </div>
      ) : (
        <form className="acctedit" onSubmit={read}>
          <input
            className="loginid"
            aria-label={T.id}
            placeholder={T.id}
            maxLength={60}
            autoComplete="off"
            value={id}
            onChange={(e) => setId(e.target.value)}
          />
          <button
            className="pick secondary small"
            disabled={!connected || !!busy || !id.trim()}
            title={connected ? undefined : L.collectNeedsExt}
          >
            {busy === "login" ? T.reading : T.read}
          </button>
        </form>
      )}
      {!CLOUD && (
        <div className="acctedit">
          <button
            className="pick secondary small"
            disabled={!connected || !!busy}
            title={T.surveyHint}
            onClick={survey}
          >
            {T.survey}
          </button>
          <span className="dim">{T.surveyHint}</span>
        </div>
      )}
      {!connected && <p role="alert">{L.collectNeedsExt}</p>}
      {msg && (
        <p className="okmsg" role="status">
          {msg}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <p className="dim histnote">{T.hint}</p>
    </section>
  );
}
