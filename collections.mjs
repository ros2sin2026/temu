// 수집본 폴더: collections/<로그인 ID>/<종류>/판매점명__날짜-시각.xlsx
// 등록되지 않은 판매점의 파일은 _unregistered 아래에 둔다.
import { access, mkdir, readdir, rename, rmdir } from "node:fs/promises";
import { join } from "node:path";

export const UNREGISTERED = "_unregistered";
// 종류 -> 계정별로 나누기 전의 위치(발주는 collections 바로 아래였다)
const OLD = {
  orders: "",
  products: "products",
  details: "details",
  sales: "sales",
  stock: "stock",
  returns: "returns",
  exceptions: "exceptions",
  qc: "qc",
  quality: "quality",
};
async function entries(dir) {
  try {
    return await readdir(dir, { withFileTypes: true });
  } catch (e) {
    if (e.code === "ENOENT") return [];
    throw e;
  }
}
// 한 종류의 모든 계정 파일 [{ file, path }]. 이름순(판매점마다 시간순). 아직 옮기지 않은 예전 위치도 읽는다
export async function listFiles(base, kind) {
  const folders = (await entries(base)).filter(
    (e) => e.isDirectory() && !e.name.startsWith("."),
  );
  const found = new Map();
  for (const dir of [
    ...folders.map((e) => join(base, e.name, kind)),
    join(base, OLD[kind]),
  ])
    for (const e of await entries(dir))
      if (e.isFile() && !found.has(e.name))
        found.set(e.name, join(dir, e.name));
  return [...found]
    .map(([file, path]) => ({ file, path }))
    .sort((a, b) => (a.file < b.file ? -1 : 1));
}
const ownerOf = (logins, name) =>
  logins.find((l) => l.stores.some((s) => s.name === name))?.id || UNREGISTERED;
// 판매점 파일을 저장할 폴더. 없으면 만든다
export async function folderFor(base, logins, name, kind) {
  const dir = join(base, ownerOf(logins, name), kind);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  return dir;
}
// 파일 이름의 판매점. 이름 없이 저장한 발주 파일은 "", 앱이 만든 파일이 아니면 null
const storeOf = (file) =>
  (/^(.+)__\d{4}-\d\d-\d\d-\d{9}(?:__.+)?\.(?:xlsx|json)$/.exec(file) ||
    /^\.diag-(.+)\.json$/.exec(file))?.[1] ??
  (/^\d{4}-\d\d-\d\d-\d{9}\.xlsx$/.test(file) ? "" : null);
// 예전 위치와 _unregistered에 있는 파일을 로그인 ID 폴더로 옮긴다.
// 같은 이름이 이미 있으면 덮어쓰지 않고, 앱이 만들지 않은 파일은 건드리지 않는다
export async function organize(base, logins) {
  let moved = 0;
  const kept = [];
  for (const kind in OLD)
    for (const sub of kind === "sales" ? ["", "wrong-date"] : [""])
      for (const from of [
        join(base, OLD[kind], sub),
        join(base, UNREGISTERED, kind, sub),
      ]) {
        for (const e of await entries(from)) {
          const name = e.isFile() ? storeOf(e.name) : null;
          if (name === null) continue;
          const to = join(await folderFor(base, logins, name, kind), sub);
          if (to === from) continue;
          await mkdir(to, { recursive: true, mode: 0o700 });
          const path = join(to, e.name);
          if (
            await access(path).then(
              () => true,
              () => false,
            )
          ) {
            kept.push(join(from, e.name));
            continue;
          }
          await rename(join(from, e.name), path);
          moved++;
        }
      }
  // 비게 된 예전 폴더만 지운다(파일이 남아 있으면 지워지지 않는다)
  for (const dir of [
    "sales/wrong-date",
    "products",
    "details",
    "sales",
    "stock",
  ])
    await rmdir(join(base, dir)).catch(() => {});
  return { moved, kept };
}
