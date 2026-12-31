// Temu 로그인 ID와 그 ID로 보이는 판매점. account/<로그인 ID>/account.json 하나가 로그인 하나다.
// { id, stores: [{ no: 계정 번호, name: 판매점 이름 }] }  비밀번호는 저장하지 않는다.
export const validId = (id) =>
  typeof id === "string" && /^[\w@+-][\w.@+-]{2,59}$/.test(id);

const has = (login, name) => login.stores.some((s) => s.name === name);

// 지금 Chrome에 로그인된 판매점 목록이 어느 로그인 ID 것인지 찾는다.
// 목록이 등록된 것과 똑같을 때만 수집한다(메뉴를 덜 읽었거나 다른 로그인인 경우를 막음)
export function matchLogin(logins, names) {
  const login = logins.find((l) => names.some((n) => has(l, n)));
  if (!login) throw Error("loginNew");
  if (
    names.length !== login.stores.length ||
    !names.every((n) => has(login, n))
  )
    throw Error("loginChanged");
  return login;
}

// 새 로그인 등록, 또는 판매점이 늘거나 준 로그인 갱신. 이미 쓰던 계정 번호는 그대로 둔다
export function registerLogin(logins, id, names) {
  if (!validId(id)) throw Error("loginId");
  if (!names.length || new Set(names).size !== names.length)
    throw Error("stores");
  const old = logins.find((l) => l.id === id);
  if (logins.some((l) => l !== old && names.some((n) => has(l, n))))
    throw Error("loginUsed");
  if (old && !names.some((n) => has(old, n))) throw Error("loginOther");
  let last = Math.max(0, ...logins.flatMap((l) => l.stores.map((s) => s.no)));
  return {
    id,
    stores: names
      .map((name) => ({
        no: old?.stores.find((s) => s.name === name)?.no ?? ++last,
        name,
      }))
      .sort((a, b) => a.no - b.no),
  };
}
