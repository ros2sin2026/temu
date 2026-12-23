import { eachDay } from "./salesDays";
// 서버 터미널에 진행 상황을 한 줄 남긴다(실패해도 수집은 계속)
export function note(text) {
  fetch("/api/log", {
    method: "POST",
    headers: { "X-Temu": "1", "Content-Type": "text/plain" },
    body: text,
  }).catch(() => {});
}
export const MODE = {
  download: "다운로드만",
  skc: "다운로드 + SKC 매칭",
  sku: "다운로드 + SKC·SKU 매칭",
  skcOnly: "SKC 매칭만",
  skuOnly: "SKC·SKU 매칭만",
  pkgOnly: "SKU 매칭만",
};
function send(command, wait = 140000) {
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
// known(name): 이미 包裹详情을 읽어 둔 FH 번호 목록(다시 열지 않음)
// mode: "download" 엑셀만 · "skc" 엑셀 + 목록 화면 상품·SKC · "sku" 여기에 包裹详情 SKU까지
export async function collectStores(
  progress,
  save,
  known = () => [],
  mode = "sku",
) {
  note("수집 시작 · " + MODE[mode] + " · 판매자 센터 탭 여는 중");
  const { names, tabId, current } = await send({ action: "open" });
  note("판매점 확인 · " + names.join(" / ") + " · 현재 " + current);
  if (
    names.length !== 3 ||
    new Set(names).size !== 3 ||
    names.some((n) => n.includes("半托管"))
  )
    throw Error("stores");
  // End on the original store when it is eligible.
  const targets = names.filter((n) => n !== current);
  if (names.includes(current)) targets.push(current);
  // 목록 화면(필요하면 包裹详情까지)에서 상품 정보를 읽어 저장하고 FH 번호로 짝을 확인한다
  // pkgOnly: SKU가 아직 없는 발송서의 包裹详情만 열고, 그 결과만 저장한다
  async function readDetails(name, count, pkg, data, pkgOnly = false) {
    try {
      note(
        pkg
          ? "  상품 정보 읽는 중 · 包裹详情 최대 " +
              (count - known(name).length) +
              "건 열기"
          : "  상품 정보 읽는 중 · 목록 화면(SKC)",
      );
      // 包裹详情을 하나씩 열기 때문에 넉넉히 기다린다(최대 15분)
      const details = await send(
        {
          action: "details",
          tabId,
          count,
          skip: known(name),
          pkg,
        },
        15 * 60000,
      );
      if (pkgOnly) {
        details.rows = details.rows.filter((x) => x.pkg);
        note(
          "  包裹详情에서 SKU를 새로 읽은 발송서 " + details.rows.length + "건",
        );
      }
      const r = await fetch("/api/details", {
        method: "POST",
        headers: { "X-Temu": "1", "Content-Type": "application/json" },
        body: JSON.stringify({ name, ...details }),
      });
      const saved = r.ok ? await r.json() : {};
      data.details = saved.rows || 0;
      data.wrongShop = saved.wrongShop || 0;
      // 내려받은 발송서마다 화면 행이 하나씩 있어야 한다(FH 번호 기준 1:1)
      const got = new Set(saved.fhs || []);
      data.missing = data.raw.map((x) => x[0]).filter((fh) => !got.has(fh));
      if (data.matchOnly) {
        // 매칭만: 화면에서 읽은 행 수를 목록 건수와 비교한다
        data.read = got.size;
        data.expected = count;
        note("  화면에서 읽은 발송서 " + got.size + "/" + count + "건");
        return data;
      }
      note(
        "  상품 정보 매칭 " +
          (data.raw.length - data.missing.length) +
          "/" +
          data.raw.length +
          "건" +
          (data.missing.length
            ? " · 빠짐 " + data.missing.slice(0, 5).join(", ")
            : ""),
      );
    } catch (e) {
      note("  상품 정보 읽기 실패 · " + e.message);
      data.details = 0;
      data.missing = data.raw.map((x) => x[0]);
    }
    return data;
  }
  const results = [];
  const seen = new Set();
  for (const name of targets) {
    progress(results.length + 1, name);
    note(
      results.length +
        1 +
        "/" +
        targets.length +
        " · " +
        name +
        " · 판매점 전환·내보내기 준비",
    );
    // 매칭만: 엑셀은 받지 않고 목록 화면만 읽어 이미 저장된 발송서와 FH 번호로 연결한다
    if (mode === "skcOnly" || mode === "skuOnly" || mode === "pkgOnly") {
      const info = await send({ action: "visit", tabId, target: name });
      if (seen.has(info.first)) throw Error("wrongStore");
      seen.add(info.first);
      results.push(
        await readDetails(
          name,
          info.count,
          mode !== "skcOnly",
          { name, raw: [], matchOnly: true, pkgOnly: mode === "pkgOnly" },
          mode === "pkgOnly",
        ),
      );
      continue;
    }
    const info = await send({ action: "prepare", tabId, target: name });
    if (seen.has(info.first)) throw Error("wrongStore");
    seen.add(info.first);
    const controller = new AbortController();
    try {
      const res = await fetch("/api/chrome", {
        method: "POST",
        headers: {
          "X-Temu": "1",
          "X-Temu-Store": encodeURIComponent(JSON.stringify({ name, ...info })),
        },
        signal: controller.signal,
      });
      if (!res.ok) throw Error("watch");
      note(
        "  내보내기 확인 클릭 · 첫 발송서 " +
          info.first +
          " · " +
          info.count +
          "건",
      );
      await send({ action: "confirm", tabId, info });
      const data = await res.json();
      if (data?.error) throw Error(data.error);
      if (data?.name !== name) throw Error("file");
      if (!data.unchanged) save(data); // 바뀐 것이 없으면 저장하지 않았다
      // 같은 화면의 표에서 발송서별 상품·수량을 읽어 따로 저장한다(실패해도 수집은 계속)
      if (mode === "download") {
        results.push(data);
        continue;
      }
      await readDetails(name, data.raw.length, mode === "sku", data);
      results.push(data);
    } finally {
      controller.abort();
    }
  }
  note("수집 완료 · " + results.length + "개 판매점");
  return results;
}

// 상품 기본정보: 판매점마다 상품 목록(agentseller goods/list)에서 下载查询结果로 엑셀을 받는다.
// 서버가 그 엑셀의 SKC가 이 판매점 발송서와 겹치는지 확인한 뒤에만 저장한다.
// only: 고른 판매점 이름 목록(비우면 3곳 모두). 한 곳이 실패해도 나머지는 계속한다.
export async function collectProducts(progress, only = []) {
  note("상품 정보 수집 시작 · 판매자 센터 탭 여는 중");
  const { names, tabId, current } = await send({ action: "open" });
  if (
    names.length !== 3 ||
    new Set(names).size !== 3 ||
    names.some((n) => n.includes("半托管"))
  )
    throw Error("stores");
  const targets = [...names.filter((n) => n !== current), current].filter(
    (n) => !only.length || only.includes(n),
  );
  if (!targets.length) throw Error("store");
  const results = [];
  for (const name of targets) {
    const n = results.length + 1 + "/" + targets.length;
    progress(n, name);
    note(n + " · " + name + " · 판매점 전환 → 상품 목록 열기");
    try {
      results.push(await one(name));
    } catch (e) {
      note("  " + name + " 실패 · " + e.message);
      results.push({ name, error: e.message });
    }
  }
  // 다음 발송서 수집을 위해 판매자 센터로 돌려 둔다
  await send({ action: "open" }).catch(() => {});
  note(
    "상품 정보 수집 완료 · 성공 " +
      results.filter((r) => !r.error).length +
      " / " +
      results.length,
  );
  return results;
  async function one(name) {
    const info = await send({ action: "goods", tabId, target: name }, 180000);
    note(
      "  상품 목록 " +
        (info.total ? info.total + "건 · " : "") +
        "화면 판매점명 " +
        (info.shopSeen ? "확인" : "못 찾음"),
    );
    const ag = info.agentStore || {};
    note(
      ag.ok
        ? "  agentseller 판매점 전환 확인 · " + ag.current
        : "  agentseller 판매점 전환 실패 · " +
            (ag.current ? "현재 " + ag.current : ag.error || "") +
            (ag.top ? " · 헤더: " + ag.top.slice(0, 200) : ""),
    );
    if (ag.current && ag.current !== name)
      throw Error("agentStore · " + ag.current);
    if (!info.ready) throw Error("goodsButton");
    const controller = new AbortController();
    try {
      const res = await fetch("/api/products/watch", {
        method: "POST",
        headers: {
          "X-Temu": "1",
          "X-Temu-Store": encodeURIComponent(name),
          "X-Temu-Shop-Seen": info.shopSeen ? "1" : "0",
        },
        signal: controller.signal,
      });
      // 404: 서버가 이 기능 이전 버전이면 npm start로 다시 띄워야 한다
      if (!res.ok) throw Error(res.status === 404 ? "serverOld" : "watch");
      note("  下载查询结果 클릭");
      const clicked = await send({ action: "goodsExport", tabId });
      if (clicked.dialog) note("  확인 창 · " + clicked.dialog.slice(0, 80));
      const data = await res.json();
      if (!data) throw Error("goodsTimeout");
      if (data.error) throw Error(data.error);
      return data;
    } finally {
      controller.abort();
    }
  }
}

// 매출(마케팅 데이터): 판매점마다 data-full에서 기간 선택 → 조회 → 500개 → 批量导出数据.
// period: { preset: "7"|"30"|"", start, end }  only: 고른 판매점(비우면 모두)
// period.daily: 하루씩 나눠 받는다. have(name): 이미 받아 둔 날짜(건너뜀)
export async function collectSales(
  progress,
  only = [],
  period = {},
  have = () => [],
) {
  note(
    "매출 수집 시작 · " +
      period.start +
      "~" +
      period.end +
      (period.daily ? " · 날짜별" : "") +
      " · 판매자 센터 탭 여는 중",
  );
  const { names, tabId, current } = await send({ action: "open" });
  if (
    names.length !== 3 ||
    new Set(names).size !== 3 ||
    names.some((n) => n.includes("半托管"))
  )
    throw Error("stores");
  const targets = [...names.filter((n) => n !== current), current].filter(
    (n) => !only.length || only.includes(n),
  );
  if (!targets.length) throw Error("store");
  const results = [];
  for (const name of targets) {
    const n = results.length + 1 + "/" + targets.length;
    progress(n, name);
    note(n + " · " + name + " · 판매점 전환 → 마케팅 데이터 열기");
    try {
      results.push(
        period.daily ? await byDay(name, n) : await one(name, period),
      );
    } catch (e) {
      note("  " + name + " 실패 · " + e.message);
      results.push({ name, error: e.message });
    }
  }
  await send({ action: "open" }).catch(() => {});
  note(
    "매출 수집 완료 · 성공 " +
      results.filter((r) => !r.error).length +
      " / " +
      results.length,
  );
  return results;
  async function byDay(name, n) {
    const done = new Set(have(name));
    const all = eachDay(period.start, period.end);
    const days = all.filter((d) => !done.has(d));
    if (days.length < all.length)
      note("  이미 받은 날짜 " + (all.length - days.length) + "일은 건너뜀");
    const out = {
      name,
      rows: 0,
      days: 0,
      skipped: all.length - days.length,
      empty: 0,
    };
    const failed = [];
    let open = false; // 이 판매점의 마케팅 데이터 화면이 이미 열려 있는지
    for (const d of days) {
      progress(n, name + " · " + d);
      note("  " + d);
      try {
        const got = await one(name, { preset: "", start: d, end: d }, open);
        open = true;
        if (got.none) out.empty++;
        else {
          out.days++;
          out.rows += got.rows;
        }
      } catch (e) {
        note("  " + d + " 실패 · " + e.message);
        failed.push(d);
        // 날짜가 안 먹거나 판매점이 다르면 나머지 날도 같으므로 그만둔다
        if (
          /^(salesDates|salesExtOld|salesSame|agentStore|serverOld|wrongStore)/.test(
            e.message,
          ) ||
          failed.length >= 3
        )
          throw Error(e.message);
        open = false;
      }
    }
    if (failed.length) throw Error("salesDays · " + failed.join(", "));
    return out;
  }
  async function one(name, period, again = false) {
    const info = await send(
      {
        ...period,
        action: again ? "salesPeriod" : "sales",
        tabId,
        target: name,
      },
      180000,
    );
    note(
      "  " +
        info.steps.join(" → ") +
        (info.dates?.length ? " · 기간 " + info.dates.join(" ~ ") : "") +
        (info.total ? " · " + info.total + "건" : "") +
        " · 화면 판매점명 " +
        (info.shopSeen ? "확인" : "못 찾음"),
    );
    const ag = info.agentStore || {};
    if (!again)
      note(
        ag.ok
          ? "  agentseller 판매점 전환 확인 · " + ag.current
          : "  agentseller 판매점 전환 실패 · " +
              (ag.current ? "현재 " + ag.current : ag.error || "") +
              (ag.top ? " · 헤더: " + ag.top.slice(0, 200) : ""),
      );
    if (ag.current && ag.current !== name)
      throw Error("agentStore · " + ag.current);
    if (!info.ready) throw Error("salesButton");
    if (!("verified" in info)) throw Error("salesExtOld");
    // 직접 넣은 기간은 화면에 그대로 들어갔을 때만 받는다(다른 기간 자료가 그 날짜로 저장되는 것을 막음)
    if (!period.preset && !info.verified) {
      note(
        "  화면 기간 " +
          (info.dates.join(" ~ ") || "못 찾음") +
          " · 요청 " +
          period.start +
          " ~ " +
          period.end +
          " · 입력칸 " +
          (info.inputs || []).join(" | "),
      );
      throw Error("salesDates");
    }
    // 빠른 선택(近7天 등)은 화면에 나온 실제 기간으로 기록한다
    const label =
      info.dates.length >= 2
        ? info.dates[0] + "~" + info.dates[1]
        : period.start + "~" + period.end;
    if (info.total === "0") {
      note("  이 기간에는 자료가 없음(0건)");
      if (again || period.start === period.end)
        return { name, rows: 0, none: true };
    }
    const controller = new AbortController();
    try {
      const res = await fetch("/api/sales/watch", {
        method: "POST",
        headers: {
          "X-Temu": "1",
          "X-Temu-Store": encodeURIComponent(name),
          "X-Temu-Shop-Seen": info.shopSeen ? "1" : "0",
          "X-Temu-Period": encodeURIComponent(label),
        },
        signal: controller.signal,
      });
      if (!res.ok) throw Error(res.status === 404 ? "serverOld" : "watch");
      const clicked = await send({ action: "salesExport", tabId });
      note(
        "  전체 선택 " +
          clicked.selected +
          "/" +
          clicked.rows +
          "행 → 批量导出数据 클릭" +
          (info.total && Number(info.total) > clicked.selected
            ? " · 전체 " + info.total + "건 중 이 페이지만 내보냄"
            : ""),
      );
      if (clicked.dialog) note("  확인 창 · " + clicked.dialog.slice(0, 80));
      const data = await res.json();
      if (!data) throw Error("salesTimeout");
      if (data.error) throw Error(data.error);
      return data;
    } finally {
      controller.abort();
    }
  }
}

// 재고: 내보내기가 없어 판매점마다 sku-sale-out 화면의 표를 읽어 저장한다.
export async function collectStock(progress, only = []) {
  // 예전 서버면 화면을 몇 분 읽고 나서 실패하므로 먼저 확인한다
  const probe = await fetch("/api/stock", { headers: { "X-Temu": "1" } });
  if (probe.status === 404) throw Error("serverOld");
  note("재고 수집 시작 · 판매자 센터 탭 여는 중");
  const { names, tabId, current } = await send({ action: "open" });
  if (
    names.length !== 3 ||
    new Set(names).size !== 3 ||
    names.some((n) => n.includes("半托管"))
  )
    throw Error("stores");
  const targets = [...names.filter((n) => n !== current), current].filter(
    (n) => !only.length || only.includes(n),
  );
  if (!targets.length) throw Error("store");
  const results = [];
  for (const name of targets) {
    const n = results.length + 1 + "/" + targets.length;
    progress(n, name);
    note(n + " · " + name + " · 판매점 전환 → 재고 화면 읽기");
    try {
      const { agentStore: ag = {}, ...page } = await send(
        { action: "stock", tabId, target: name },
        15 * 60000,
      );
      note(
        ag.ok
          ? "  agentseller 판매점 전환 확인 · " + ag.current
          : "  agentseller 판매점 전환 실패 · " +
              (ag.current ? "현재 " + ag.current : ag.error || "") +
              (ag.top ? " · 헤더: " + ag.top.slice(0, 200) : ""),
      );
      if (ag.current && !ag.ok) throw Error("agentStore · " + ag.current);
      const res = await fetch("/api/stock", {
        method: "POST",
        headers: { "X-Temu": "1", "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          ...page,
          storeOk: !!ag.ok || !!page.shopSeen,
        }),
      });
      if (res.status === 404) throw Error("serverOld");
      const data = await res.json();
      if (!res.ok) throw Error(data.error || "save");
      results.push(data);
    } catch (e) {
      note("  " + name + " 실패 · " + e.message);
      results.push({ name, error: e.message });
    }
  }
  await send({ action: "open" }).catch(() => {});
  note(
    "재고 수집 완료 · 성공 " +
      results.filter((r) => !r.error).length +
      " / " +
      results.length,
  );
  return results;
}
