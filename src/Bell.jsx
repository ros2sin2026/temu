import React, { useEffect, useRef, useState } from "react";

const SEEN = "temu-bell-seen";
const readSeen = () => {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN)) || []);
  } catch {
    return new Set();
  }
};
// 알림벨: 재고 부족 SKU 가운데 안 읽은 수를 보여 주고, 누르면 팝업으로 목록을 연다.
// 읽은 것은 이 브라우저에 기억한다
export function Bell({ L, list, alias }) {
  const T = L.bell;
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(readSeen);
  const box = useRef(null),
    button = useRef(null);
  const unread = list.filter((n) => !seen.has(n.id)).length;
  useEffect(() => {
    if (!open) return;
    const ids = list.map((n) => n.id);
    setSeen(new Set(ids));
    localStorage.setItem(SEEN, JSON.stringify(ids));
  }, [open, list]);
  useEffect(() => {
    if (!open) return;
    const outside = (e) => {
      if (!box.current?.contains(e.target)) setOpen(false);
    };
    const key = (e) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  return (
    <div className="bell" ref={box}>
      <button
        ref={button}
        className="bellbtn"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={T.title}
        title={T.title}
        onClick={() => setOpen(!open)}
      >
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
          <path
            d="M10 3a4.5 4.5 0 0 0-4.5 4.5c0 4-1.5 5.5-1.5 5.5h12s-1.5-1.5-1.5-5.5A4.5 4.5 0 0 0 10 3ZM8.3 15.5a1.8 1.8 0 0 0 3.4 0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span role="status">
          {unread > 0 && (
            <b className="bellcount" aria-label={T.unread(unread)}>
              {unread > 99 ? "99+" : unread}
            </b>
          )}
        </span>
      </button>
      {open && (
        <div className="bellpop" role="dialog" aria-label={T.title}>
          <div className="bellhead">
            <b>{T.title}</b>
            {list.length > 0 && (
              <span className="dim">{T.count(list.length)}</span>
            )}
          </div>
          {!list.length ? (
            <p className="dim">{T.none}</p>
          ) : (
            <ul>
              {list.map((n) => (
                <li key={n.id}>
                  {alias(n.store) && (
                    <span className="alias">{alias(n.store)}</span>
                  )}{" "}
                  <b>{T.left(n.stock, n.days)}</b>
                  <p>{[n.title, n.spec].filter(Boolean).join(" · ")}</p>
                  <p className="dim mono">SKU {n.sku || "–"}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
