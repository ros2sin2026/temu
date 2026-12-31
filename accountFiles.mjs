// 계정 폴더: account/<로그인 ID>/account.json(판매점) · sync.json(자동 싱크 { on })
// 비밀번호는 넣지 않는다. 폴더로 나누기 전의 account/<로그인 ID>.json과 .sync.json도 읽는다.
import {
  access,
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";

const exists = (path) =>
  access(path).then(
    () => true,
    () => false,
  );
async function readJson(path) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (e) {
    if (e.code === "ENOENT") return null;
    throw Error("loginFile · " + path + " · " + e.message);
  }
}
async function write(base, id, file, data) {
  const dir = join(base, id);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const path = join(dir, file);
  await writeFile(path + ".tmp", JSON.stringify(data, null, 2) + "\n", {
    mode: 0o600,
  });
  await rename(path + ".tmp", path);
}
// 등록한 로그인 [{ id, stores }], 계정 번호 순서. valid(store): 판매점 값 확인
export async function readLogins(base, valid = () => true) {
  const paths = new Map();
  for (const e of await readdir(base, { withFileTypes: true })) {
    if (e.name.startsWith(".")) continue;
    if (e.isDirectory()) {
      const path = join(base, e.name, "account.json");
      if (await exists(path)) paths.set(e.name, path);
    } else if (e.name.endsWith(".json")) {
      const id = e.name.slice(0, -5);
      if (!(await exists(join(base, id, "account.json"))))
        paths.set(id, join(base, e.name));
    }
  }
  const list = await Promise.all(
    [...paths].map(async ([id, path]) => {
      const stores = (await readJson(path))?.stores;
      if (!Array.isArray(stores) || !stores.length || !stores.every(valid))
        throw Error("loginFile · " + path + " · stores");
      return { id, stores };
    }),
  );
  const first = (l) => Math.min(...l.stores.map((s) => s.no));
  return list.sort((a, b) => first(a) - first(b));
}
export const writeLogin = (base, login) =>
  write(base, login.id, "account.json", login);
// 자동 싱크를 끈 로그인 ID. 설정 파일이 없는 계정은 켜진 상태다
export async function readOff(base, logins) {
  const old = (await readJson(join(base, ".sync.json")))?.off || [];
  const off = [];
  for (const { id } of logins) {
    const own = await readJson(join(base, id, "sync.json"));
    if (own ? own.on === false : old.includes(id)) off.push(id);
  }
  return off;
}
export async function writeOff(base, logins, off) {
  for (const { id } of logins)
    await write(base, id, "sync.json", { on: !off.includes(id) });
}
// 예전 파일을 계정 폴더로 옮긴다. 이미 폴더에 있으면 덮어쓰지 않는다
export async function organizeAccounts(base, logins) {
  let moved = 0;
  const off = await readOff(base, logins);
  for (const { id } of logins) {
    const from = join(base, id + ".json"),
      to = join(base, id, "account.json");
    if (!(await exists(from)) || (await exists(to))) continue;
    await mkdir(join(base, id), { recursive: true, mode: 0o700 });
    await rename(from, to);
    moved++;
  }
  // 공용 싱크 설정은 계정마다 나눠 적은 뒤에만 지운다
  if (await exists(join(base, ".sync.json"))) {
    await writeOff(base, logins, off);
    await rm(join(base, ".sync.json"));
  }
  return moved;
}
