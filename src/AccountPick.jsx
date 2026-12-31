import React from "react";

// 전체: 겹친 판 / 계정: 가게
const ICONS = {
  all: "M10 3 3 6.5l7 3.5 7-3.5L10 3ZM3 10l7 3.5 7-3.5M3 13.5 10 17l7-3.5",
  store:
    "M4 9v7.5h12V9M3 7l1.5-3.5h11L17 7a2.3 2.3 0 0 1-4.67 0 2.3 2.3 0 0 1-4.66 0A2.3 2.3 0 0 1 3 7ZM8 16.5V12h4v4.5",
};
const Icon = ({ name }) => (
  <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
    <path
      d={ICONS[name]}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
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
        <Icon name="all" />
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
              <Icon name="store" />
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
