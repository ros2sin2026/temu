import React from "react";
import { MultiChart } from "./MultiChart";

const int = (n) => (n || 0).toLocaleString("ko-KR");

// 매출 분석: 상품별 거래액·판매량·방문자
export function SalesPairs({ S, rows, multi, accountName, money, onPick }) {
  const cur = rows[0]?.cur;
  const mixed = new Set(rows.map((r) => r.cur)).size > 1;
  return (
    <MultiChart
      {...{ S, rows, onPick }}
      title={S.pairTitle}
      metrics={[
        { key: "amount", label: S.amount, show: (v) => money(v, cur) },
        { key: "qty", label: S.qty, show: int },
        { key: "uv", label: S.uv, show: int },
      ]}
      idOf={(r) => r.a + r.spu}
      nameOf={(r) => r.spu}
      idLabel="SPU ID"
      aboutOf={(r) => [
        r.title,
        "SPU " + r.spu,
        multi && accountName(r.a),
        ...r.info,
      ]}
      extra={{
        label: S.perUnit,
        text: (r) => (r.qty ? money(r.amount / r.qty, r.cur) : "–"),
      }}
      blocked={mixed ? S.mixedCur : ""}
    />
  );
}
