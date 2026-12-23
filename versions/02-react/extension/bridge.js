if (location.origin === "http://127.0.0.1:4318") {
  window.addEventListener("message", async (e) => {
    if (e.origin !== location.origin || e.source !== window) return;
    if (e.data === "temu:ping")
      window.postMessage("temu:ready", location.origin);
    if (e.data === "temu:collect") {
      try {
        const result = await chrome.runtime.sendMessage("collect");
        if (result !== true) throw Error();
      } catch {
        window.postMessage("temu:failed", location.origin);
      }
    }
  });
}
