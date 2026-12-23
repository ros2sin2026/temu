import { homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { copyFile } from "node:fs/promises";
import { createServer } from "node:http";
import { readFile, mkdir, rename, rm, readdir } from "node:fs/promises";
import { launch, openShipping, exportList } from "./browser.mjs";
import { parseExcel } from "./src/workbook.js";
import { I18N } from "./src/i18n.js";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const port = 4318,
  host = "127.0.0.1",
  origin = "http://" + host + ":" + port;
const folder = "collections";
const dev = process.argv.includes("--dev");
const vite =
  dev &&
  (await import("vite").then((v) =>
    v.createServer({
      server: {
        middlewareMode: true,
        cors: false,
        watch: { ignored: ["**/collections/**"] },
      },
    }),
  ));
let busy = false;
async function latest() {
  const files = await readdir(folder);
  const file = files
    .filter((f) => /^\d{4}-\d\d-\d\d-\d{9}\.xlsx$/.test(f))
    .sort()
    .pop();
  const path = file ? folder + "/" + file : "2026-12-15.xlsx";
  try {
    return { file: file || path, ...parseExcel(await readFile(path), I18N.ko) };
  } catch (e) {
    if (e.code === "ENOENT") return null;
    throw e;
  }
}
async function save(tmp) {
  const data = parseExcel(await readFile(tmp), I18N.ko);
  if (data.raw.length + data.dup !== 100) throw Error("Unexpected row count");
  const file =
    new Date(Date.now() + 9 * 3600000)
      .toISOString()
      .slice(0, 23)
      .replace("T", "-")
      .replace(/[:.]/g, "") + ".xlsx";
  await rename(tmp, folder + "/" + file);
  return { file, ...data };
}
async function watchChrome(res) {
  const dir = join(homedir(), "Downloads");
  const before = new Set(await readdir(dir));
  const tmp = folder + "/.download";
  res.writeHead(200, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  });
  res.flushHeaders();
  try {
    for (let i = 0; i < 240 && !res.destroyed; i++) {
      await delay(500);
      const name = (await readdir(dir, { withFileTypes: true })).find(
        (e) =>
          e.isFile() &&
          !before.has(e.name) &&
          /^\d{4}-\d{2}-\d{2}( \(\d+\))?\.xlsx$/.test(e.name),
      );
      if (name) {
        await copyFile(join(dir, name.name), tmp);
        return res.end(JSON.stringify(await save(tmp)));
      }
    }
    res.end("null");
  } catch {
    res.end("null");
  } finally {
    await rm(tmp, { force: true });
  }
}
async function collect() {
  const ctx = await launch();
  const tmp = folder + "/.download";
  try {
    const target = await openShipping(ctx);
    const download = await exportList(target);
    await download.saveAs(tmp);
    return await save(tmp);
  } finally {
    await ctx.close().catch(() => {});
    await rm(tmp, { force: true });
  }
}
await mkdir(folder, { recursive: true, mode: 0o700 });
createServer(async (req, res) => {
  const path = req.url.split("?")[0];
  const reply = (status, data) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  };
  if (req.headers.host !== host + ":" + port) return reply(403, {});
  try {
    if (path.startsWith("/api/")) {
      if (
        req.headers["x-temu"] !== "1" ||
        (req.headers.origin && req.headers.origin !== origin)
      )
        return reply(403, {});
      if (path === "/api/latest" && req.method === "GET")
        return reply(200, await latest());
      if (
        ["/api/collect", "/api/chrome"].includes(path) &&
        req.method === "POST" &&
        req.headers.origin === origin
      ) {
        if (busy) return reply(409, {});
        busy = true;
        try {
          if (path === "/api/chrome") return await watchChrome(res);
          return reply(200, await collect());
        } finally {
          busy = false;
        }
      }
      return reply(404, {});
    }
    if (path === "/temu.html") {
      res.writeHead(302, { Location: "/" });
      return res.end();
    }
    if (vite) return vite.middlewares(req, res);
    const asset = path === "/" ? "/index.html" : path;
    if (!/^\/(index\.html|assets\/[\w-]+\.(js|css))$/.test(asset))
      return reply(404, {});
    const body = await readFile("dist" + asset);
    res.setHeader(
      "Content-Type",
      asset.endsWith(".js")
        ? "text/javascript"
        : asset.endsWith(".css")
          ? "text/css"
          : "text/html; charset=utf-8",
    );
    res.end(body);
  } catch (e) {
    console.error(e.message.split("\n")[0]);
    reply(500, {});
  }
}).listen(port, host, () => console.log(origin));
