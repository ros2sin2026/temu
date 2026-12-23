import React from "react";

// 날짜 칸의 "연도. 월. 일."은 Chrome이 컴퓨터 언어로 그려 번역할 수 없다.
// 그 글자는 감추고 화면 언어에 맞춘 글자를 그 자리에 놓는다.
export default function DateInput({ L, value, ...props }) {
  return (
    <span className="datefield">
      <input
        type="date"
        value={value}
        onClick={(e) => {
          try {
            e.currentTarget.showPicker();
          } catch {} // 지원하지 않으면 달력 아이콘으로 연다
        }}
        {...props}
      />
      <span className={value ? undefined : "nodate"} aria-hidden="true">
        {value ? L.dateText(...value.split("-")) : L.dateEmpty}
      </span>
    </span>
  );
}
