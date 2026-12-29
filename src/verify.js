// 내려받은 발송서 엑셀이 어느 판매점 것인지 기존 수집본과 대조한다.
// 발송서 번호(FH…)는 판매점 사이에 겹치지 않으므로, 겹치는 판매점이 곧 주인이다.
// known: Map<판매점명, { ids: Set<발송서 번호>, last: 가장 늦은 생성 시각 }>
// older: 같은 수집에서 1페이지를 확인하고 이어 받은 뒤 페이지. 예전 발송서라 이전 수집본과 안 겹칠 수 있다
export function verifyStore(raw, known, name, older = false) {
  const overlap = new Map();
  for (const [store, { ids }] of known) {
    const n = raw.filter((r) => ids.has(r[0])).length;
    if (n) overlap.set(store, n);
  }
  const others = [...overlap].filter(([store]) => store !== name);
  if (name) {
    if (others.length)
      throw Error(
        "wrongStore: " +
          others.map(([s, n]) => s + " " + n).join(", ") +
          " 건이 다른 판매점 수집본과 겹칩니다",
      );
    const own = known.get(name);
    const first = raw.map((r) => r[1] || "").sort()[0] || "";
    // 이전 수집본과 기간이 겹치는데 공통 발송서가 하나도 없으면 다른 판매점 파일이다
    if (older && !own)
      throw Error("wrongStore: " + name + " 1페이지 수집본이 없습니다");
    if (!older && own && !overlap.has(name) && first && first <= own.last)
      throw Error(
        "wrongStore: " + name + " 이전 수집본과 겹치는 발송서가 없습니다",
      );
    return { name, matched: overlap.get(name) || 0 };
  }
  // 판매점을 모르는 수동 내보내기: 겹치는 판매점이 하나면 그 판매점으로 본다
  if (others.length > 1)
    throw Error("wrongStore: 여러 판매점 수집본과 겹칩니다");
  return others.length
    ? { name: others[0][0], matched: others[0][1] }
    : { name: null, matched: 0 };
}
