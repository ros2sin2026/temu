// 자동 싱크: 수집이 끝나면 결과를 웹에 올린다. 모든 로그인 ID가 기본으로 켜져 있고, 끈 ID만 기억한다.
export function checkOff(logins, off) {
  if (
    !Array.isArray(off) ||
    !off.every((id) => logins.some((l) => l.id === id))
  )
    throw Error("off");
  return logins.map((l) => l.id).filter((id) => off.includes(id));
}
// 이번에 올리지 않을 판매점 이름. 올릴 것이 없으면 null
// id: 방금 수집한 로그인 ID(모르면 빈 값)
export function syncPlan(logins, off, id) {
  if (off.includes(id)) return null;
  if (logins.length && logins.every((l) => off.includes(l.id))) return null;
  return logins
    .filter((l) => off.includes(l.id))
    .flatMap((l) => l.stores.map((s) => s.name));
}
// 같은 발송서 번호가 두 판매점에 있으면 계정이 뒤바뀐 수집본이 있다는 뜻이다
export function conflictsOf(accounts) {
  const owner = new Map();
  for (const a of accounts)
    for (const r of a.raw)
      owner.set(r[0], [...(owner.get(r[0]) || []), a.name]);
  return [...owner]
    .filter(([, s]) => s.length > 1)
    .map(([n, stores]) => ({ n, stores }));
}
// 자동 싱크를 끈 판매점(names)은 이 Mac의 자료 대신 웹에 있던 자료를 그대로 둔다
export function keepWeb(mine, web, names) {
  const off = new Set(names);
  const local = mine.latest?.accounts || [];
  const accounts = [
    ...local.filter((a) => !off.has(a.name)),
    ...(web.latest?.accounts || [])
      .filter((a) => off.has(a.name))
      .map((a) => {
        // 계정 번호는 다른 판매점과 어긋나지 않게 지금 번호를 쓴다
        const now = local.find((x) => x.name === a.name);
        return now ? { ...a, no: now.no, login: now.login } : a;
      }),
  ];
  const out = { latest: { accounts, conflicts: conflictsOf(accounts) } };
  for (const key of ["products", "sales", "stock", "issues"])
    out[key] = Object.fromEntries([
      ...Object.entries(mine[key] || {}).filter(([n]) => !off.has(n)),
      ...Object.entries(web[key] || {}).filter(([n]) => off.has(n)),
    ]);
  return out;
}
