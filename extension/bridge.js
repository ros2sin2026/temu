// 앱 화면(로컬 앱, 배포한 웹)과 확장 프로그램 사이에서 명령과 답을 전한다
if (
  ["http://127.0.0.1:4318", "https://temu.ros2sin2026.workers.dev"].includes(
    location.origin,
  )
) {
  window.addEventListener("message", async (e) => {
    if (e.origin !== location.origin || e.source !== window) return;
    if (e.data === "temu:ping")
      window.postMessage("temu:stores-ready", location.origin);
    if (e.data?.type !== "temu:stores") return;
    const { id, command } = e.data;
    let response;
    try {
      response = await chrome.runtime.sendMessage(command);
    } catch {}
    window.postMessage({ type: "temu:result", id, response }, location.origin);
  });
}
