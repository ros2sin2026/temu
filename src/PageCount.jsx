import React from "react";

export const MAX_PAGES = 20;

// 발주 수집에서 판매점마다 받을 페이지 수(1페이지 = 최신 100건). 기본은 1페이지
export function PageCount({ L, value, onChange, disabled }) {
  const set = (n) =>
    onChange(Math.min(MAX_PAGES, Math.max(1, Math.floor(Number(n)) || 1)));
  return (
    <span className="pagecount">
      <label>
        {L.pages.label}{" "}
        <input
          type="number"
          min="1"
          max={MAX_PAGES}
          value={value}
          disabled={disabled}
          onChange={(e) => set(e.target.value)}
          onFocus={(e) => e.target.select()}
        />
      </label>
      <span className="dim">{L.pages.info(value)}</span>
    </span>
  );
}
