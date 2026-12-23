// 수집과 저장은 늘 관리자 Mac의 로컬 앱(server.mjs)이 한다.
// 로컬 앱 화면에서는 바로 요청하고, 웹 화면에서는 확장 프로그램을 거쳐 같은 요청을 보낸다.
export const CLOUD = location.hostname !== "127.0.0.1";
export const LOCAL_APP = "http://127.0.0.1:4318/";

// 확장 프로그램에 명령을 보내고 답을 기다린다
export function send(command, wait = 140000) {
  const id = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    const finish = (response) => {
      clearTimeout(timer);
      window.removeEventListener("message", receive);
      if (response?.data) resolve(response.data);
      else reject(Error(response?.error || "extension"));
    };
    function receive(e) {
      if (
        e.source === window &&
        e.origin === location.origin &&
        e.data?.type === "temu:result" &&
        e.data.id === id
      )
        finish(e.data.response);
    }
    const timer = setTimeout(() => finish(), wait);
    window.addEventListener("message", receive);
    window.postMessage({ type: "temu:stores", id, command }, location.origin);
  });
}
// 확장 프로그램 메시지에는 글자만 실을 수 있어 파일은 base64로 바꿔 보낸다
const toBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1] || "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
// fetch처럼 쓴다. 다운로드를 기다리는 요청은 머리글이 오면 먼저 돌아오고 json()에서 끝까지 기다린다.
export async function local(path, { method, headers, body, signal } = {}) {
  if (!CLOUD) return fetch(path, { method, headers, body, signal });
  const call = crypto.randomUUID();
  signal?.addEventListener("abort", () =>
    send({ action: "localAbort", call }, 5000).catch(() => {}),
  );
  const { status } = await send(
    {
      action: "local",
      call,
      path,
      method,
      headers,
      ...(body instanceof Blob ? { file: await toBase64(body) } : { body }),
    },
    30000,
  );
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () =>
      JSON.parse((await send({ action: "localBody", call }, 330000)).text),
  };
}
// 웹에서 수집할 수 있는 상태인지: offline 로컬 앱 꺼짐 · login 로그인 필요 · ready
export async function localState() {
  try {
    const res = await local("/api/me", { headers: { "X-Temu": "1" } });
    return (await res.json()).role === "admin" ? "ready" : "login";
  } catch {
    return "offline";
  }
}
