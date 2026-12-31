import React from "react";

// 자동 싱크 설정: 전체 계정이 기본이고, 계정(로그인 ID)마다 따로 끌 수 있다.
// state: { ready, off: [끈 로그인 ID] }  logins: [{ id, title }]
export function AutoSync({
  L,
  state,
  logins,
  disabled,
  running,
  status,
  onChange,
  onSync,
}) {
  const T = L.autoSync;
  const { ready, off } = state;
  const on = logins.filter((l) => !off.includes(l.id));
  const all = on.length === logins.length;
  return (
    <section className="drop autosync">
      <fieldset disabled={disabled || !ready}>
        <legend>{T.title}</legend>
        <label className="dailybox">
          <input
            type="checkbox"
            checked={all}
            ref={(el) => {
              if (el) el.indeterminate = on.length > 0 && !all;
            }}
            onChange={() => onChange(all ? logins.map((l) => l.id) : [])}
          />
          {T.all}
        </label>
        {logins.map(({ id, title }) => (
          <label className="dailybox" key={id}>
            <input
              type="checkbox"
              checked={!off.includes(id)}
              onChange={() =>
                onChange(
                  off.includes(id) ? off.filter((x) => x !== id) : [...off, id],
                )
              }
            />
            {title}
          </label>
        ))}
        <button
          type="button"
          className="pick"
          disabled={!on.length}
          title={T.nowHint}
          onClick={onSync}
        >
          {running ? T.status.running() : T.now}
        </button>
      </fieldset>
      <p className="dim" role="status">
        {!ready ? T.setup : status || T.hint}
      </p>
    </section>
  );
}
