import React from "react";

// 대시보드의 계정(로그인 ID) 선택: 이름을 누르면 그 계정만, 체크하면 여러 계정을 합쳐서 본다.
// groups: [{ no, title, ids }]  active: 보고 있는 판매점 id(비어 있으면 전체)
export function AccountPick({ L, groups, active, onPick }) {
  const T = L.acctPick;
  const all = groups.flatMap((g) => g.ids);
  const seen = active.length ? active : all;
  const pick = (ids) => onPick(ids.length === all.length ? [] : ids);
  return (
    <div className="acctpick" role="group" aria-label={T.title}>
      <button
        className="acctall"
        aria-pressed={!active.length}
        onClick={() => onPick([])}
      >
        {T.all}
      </button>
      {groups.map(({ no, title, ids }) => {
        const n = ids.filter((id) => seen.includes(id)).length;
        const on = n === ids.length;
        const rest = seen.filter((id) => !ids.includes(id));
        return (
          <span className="acctchip" key={no} data-on={n > 0}>
            <input
              type="checkbox"
              aria-label={T.merge(title)}
              title={T.merge(title)}
              checked={on}
              ref={(el) => {
                if (el) el.indeterminate = n > 0 && !on; // 판매점 일부만 보는 중
              }}
              disabled={on && !rest.length} // 마지막 하나는 끌 수 없다
              onChange={() => pick(on ? rest : [...rest, ...ids])}
            />
            <button
              aria-pressed={on && !rest.length}
              title={T.only(title)}
              onClick={() => pick(ids)}
            >
              {title}
              <small>{T.stores(ids.length)}</small>
            </button>
          </span>
        );
      })}
      <span className="dim">{T.hint}</span>
    </div>
  );
}
