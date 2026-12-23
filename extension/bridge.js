if (location.origin === "http://127.0.0.1:4318") {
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
