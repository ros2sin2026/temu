const home = "https://seller.kuajingmaihuo.com/";
const shipping = home + "main/order-manager/shipping-list";
const loginPage = home + "login";
const openTries = 100; // 화면이 열리기를 기다리는 횟수(0.4초마다, 40초)
const loginTries = 600; // 사용자가 로그인하기를 기다리는 횟수(0.4초마다, 4분)
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// 상품 목록(下载查询结果로 상품 기본정보 엑셀을 받는 곳)
const agent = "https://agentseller.temu.com/";
const goodsList = agent + "goods/list";
// 매출(마케팅 데이터): 기간 선택 → 조회 → 500개씩 → 批量导出数据
const salesPage = agent + "main/act/data-full";
// 재고·7일 판매량: 내보내기가 없어 화면의 표를 읽는다
const stockPage = agent + "stock/fully-mgt/sale-manage/board/sku-sale-out";
const agentPages = { goods: goodsList, sales: salesPage, stock: stockPage };

// 화면 위쪽(헤더)에 보이는 글자: agentseller 판매점 메뉴 구조를 확인하는 데 쓴다
function topBar() {
  const seen = new Set();
  return [...document.querySelectorAll("body *")]
    .filter((e) => {
      const r = e.getBoundingClientRect();
      return (
        r.top >= 0 &&
        r.bottom <= 80 &&
        r.width > 0 &&
        e.children.length === 0 &&
        (e.innerText || "").trim()
      );
    })
    .map((e) => e.innerText.trim())
    .filter((t) => !seen.has(t) && seen.add(t))
    .slice(0, 30)
    .join(" | ");
}
// agentseller 인증 화면의 "商家中心" 입구만 누른다(로그인·권한 동의는 누르지 않는다)
function enterAgent() {
  const el = [...document.querySelectorAll("a,button,span,div")]
    .reverse()
    .find(
      (e) =>
        e.getClientRects().length &&
        e.children.length <= 1 &&
        /^商家中心\s*[>›]?$/.test((e.innerText || "").trim()),
    );
  if (!el)
    return { clicked: false, text: document.body.innerText.slice(0, 300) };
  el.click();
  return { clicked: true };
}
// 상품 목록이 뜰 때까지 기다리고, 화면에 판매점 이름이 보이는지 확인한다
async function readGoods(target) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const visible = (e) =>
    e.getClientRects().length && getComputedStyle(e).visibility !== "hidden";
  const button = () =>
    [...document.querySelectorAll("button,a,span")]
      .reverse()
      .find((e) => visible(e) && (e.innerText || "").trim() === "下载查询结果");
  for (let i = 0; i < 80 && !button(); i++) await sleep(250);
  // 표 내용이 채워질 시간을 조금 더 준다
  for (let i = 0; i < 40 && !/\d{8,}/.test(document.body.innerText); i++)
    await sleep(250);
  const text = document.body.innerText;
  return {
    ready: !!button(),
    shopSeen: text.includes(target),
    total: (text.match(/共\s*(\d+)\s*条/) || [])[1] || "",
    head: text.slice(0, 600),
  };
}
// 마케팅 데이터 화면: 기간을 넣고 조회한 뒤 한 페이지 500개로 맞춘다.
// 统计日期는 "시작 ~ 종료"가 한 칸에 든 달력이다. 近7天 등은 오늘을 포함해 앱의 기간과 다르므로 쓰지 않고
// 늘 시작일과 종료일을 달력에서 직접 누른다. start/end: YYYY-MM-DD
// periodOnly: 다른 화면(반품·이상)에서 기간을 넣고 조회하는 데까지만 쓴다
async function prepareSales(target, start, end, periodOnly = false) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const visible = (e) =>
    e.getClientRects().length && getComputedStyle(e).visibility !== "hidden";
  const byText = (re, sel = "button,a,span,div,li,label") =>
    [...document.querySelectorAll(sel)]
      .reverse()
      .find(
        (e) =>
          visible(e) &&
          e.children.length <= 1 &&
          re.test((e.innerText || "").trim()),
      );
  const datesIn = (e) =>
    (e?.value.match(/\d{4}[-/]\d\d[-/]\d\d/g) || []).map((d) =>
      d.replace(/\//g, "-"),
    );
  // 날짜 두 개가 한 칸에 든 입력칸(统计日期)
  const dateInput = () =>
    [...document.querySelectorAll("input")].find(
      (e) => visible(e) && datesIn(e).length === 2,
    );
  const readDates = () => datesIn(dateInput());
  const applied = () => {
    const d = readDates();
    return d[0] === start && d[1] === end;
  };
  const press = (e) => {
    for (const type of ["mousedown", "mouseup", "click"])
      e.dispatchEvent(
        new MouseEvent(type, { bubbles: true, cancelable: true, view: window }),
      );
  };
  const dayCells = (box) =>
    [...box.querySelectorAll("td")].filter(
      (e) => visible(e) && /^\d{1,2}$/.test(e.innerText.trim()),
    );
  // 열린 달력: 날짜 칸과 确认 버튼을 함께 담은 가장 작은 상자
  function panel() {
    for (const ok of [...document.querySelectorAll("button")].reverse()) {
      if (!visible(ok) || !/^(确认|确定)$/.test(ok.innerText.trim())) continue;
      let box = ok.parentElement;
      while (box && box !== document.body && dayCells(box).length < 28)
        box = box.parentElement;
      if (box && box !== document.body) return { box, ok };
    }
  }
  // 달마다 { at: 연*12+월, cells }. 연도 선택 칸과 월 글자가 따로 있어 표 위쪽의 위치로 짝을 찾는다
  function months(box) {
    const words = [...box.querySelectorAll("*")]
      .filter((e) => visible(e) && !e.closest("td"))
      .map((e) => ({
        text: (e.tagName === "INPUT"
          ? e.value
          : [...e.childNodes]
              .filter((n) => n.nodeType === 3)
              .map((n) => n.data)
              .join("")
        ).trim(),
        r: e.getBoundingClientRect(),
      }))
      .filter((w) => w.text);
    const tables = new Map();
    for (const c of dayCells(box)) {
      const t = c.closest("table");
      tables.set(t, [...(tables.get(t) || []), c]);
    }
    return [...tables.values()]
      .filter((cells) => cells.length >= 28)
      .map((cells) => {
        const rects = cells.map((c) => c.getBoundingClientRect());
        const left = Math.min(...rects.map((r) => r.left));
        const right = Math.max(...rects.map((r) => r.right));
        const top = Math.min(...rects.map((r) => r.top));
        const above = words.filter(({ r }) => {
          const x = (r.left + r.right) / 2;
          return x >= left && x <= right && r.bottom <= top + 2;
        });
        const year = above.find((w) =>
          /^\d{4}\s*年?($|\s*\d{1,2}\s*月$)/.test(w.text),
        );
        const month = above.find((w) => /(^|年)\s*\d{1,2}\s*月$/.test(w.text));
        return {
          at:
            year && month
              ? Number(year.text.slice(0, 4)) * 12 +
                Number(/(\d{1,2})\s*月$/.exec(month.text)[1])
              : 0,
          cells,
          left,
          right,
          head: month?.r,
        };
      })
      .sort((a, b) => a.left - b.left);
  }
  // 달력 머리글 줄의 맨 왼쪽(이전 달) 또는 맨 오른쪽(다음 달) 화살표
  function arrow(box, list, back) {
    const row = (list[0].head.top + list[0].head.bottom) / 2;
    const icons = [...box.querySelectorAll("svg,i,button,[class*='icon' i]")]
      .filter((e) => visible(e) && !e.closest("td"))
      .map((e) => ({ e, r: e.getBoundingClientRect() }))
      .filter(
        ({ r }) => r.width < 60 && Math.abs((r.top + r.bottom) / 2 - row) < 15,
      )
      .sort((a, b) => a.r.left - b.r.left || a.r.width - b.r.width);
    const hit = back ? icons[0] : icons.at(-1);
    if (!hit) return null;
    // 연도 선택 칸의 화살표를 잘못 누르지 않도록 달력 양 끝에 있는 것만 쓴다
    const x = (hit.r.left + hit.r.right) / 2;
    const near = back ? x < list[0].left + 40 : x > list.at(-1).right - 40;
    return near ? hit.e : null;
  }
  async function pickDay(day) {
    const [y, m, d] = day.split("-").map(Number);
    const want = y * 12 + m;
    for (let i = 0; i < 60; i++) {
      const open = panel();
      if (!open) return "no calendar";
      const list = months(open.box);
      if (!list.length || list.some((k) => !k.at)) return "no month";
      const hit = list.find((k) => k.at === want);
      if (hit) {
        const same = hit.cells.filter((e) => Number(e.innerText.trim()) === d);
        const cell = d <= 15 ? same[0] : same.at(-1); // 앞뒤 달의 같은 숫자 제외
        if (!cell) return "no day";
        if (
          cell.getAttribute("aria-disabled") === "true" ||
          /disabled/i.test(
            cell.className + (cell.firstElementChild?.className || ""),
          )
        )
          return "disabled";
        let leaf = cell;
        while (leaf.firstElementChild) leaf = leaf.firstElementChild;
        press(leaf);
        await sleep(400);
        return "ok";
      }
      const button = arrow(open.box, list, list[0].at > want);
      if (!button) return "no arrow";
      const old = list.map((k) => k.at).join();
      press(button);
      for (let k = 0; k < 12; k++) {
        await sleep(100);
        const now = panel();
        if (
          now &&
          months(now.box)
            .map((q) => q.at)
            .join() !== old
        )
          break;
      }
      const now = panel();
      if (
        now &&
        months(now.box)
          .map((q) => q.at)
          .join() === old
      )
        return "month stuck";
    }
    return "month not found";
  }
  // 표의 글자. 불러오는 중이면 ""
  const tableText = () => {
    const busy = [
      ...document.querySelectorAll('[class*="spin" i],[class*="loading" i]'),
    ].some((e) => visible(e) && e.getBoundingClientRect().height > 10);
    if (busy) return "";
    return [...document.querySelectorAll("tbody")]
      .filter((t) => visible(t) && !panel()?.box.contains(t))
      .map((t) => t.innerText)
      .join("\n");
  };
  // 표가 old와 달라지고(최대 limit) 더 바뀌지 않을 때까지 기다린다
  async function settle(old, limit) {
    const until = Date.now() + limit;
    let last = null;
    let still = 0;
    while (Date.now() < until && still < 4) {
      await sleep(250);
      const now = tableText();
      still = now && now !== old && now === last ? still + 1 : 0;
      last = now;
    }
    return still >= 4;
  }
  const out = { steps: [] };
  for (
    let i = 0;
    i < 80 && !(periodOnly ? dateInput() : byText(/^批量导出数据$/));
    i++
  )
    await sleep(250);
  out.ready = !!byText(/^批量导出数据$/);
  // 처음 열 때 불러오는 기본 기간 자료가 조회 결과보다 늦게 오지 않게 먼저 기다린다
  await settle(null, 8000);
  // 1) 기간
  out.inputs = [...document.querySelectorAll("input")]
    .filter(visible)
    .slice(0, 12)
    .map((e) => e.placeholder || e.value);
  if (!dateInput()) out.steps.push("no date input");
  else if (applied()) out.steps.push("dates already");
  else {
    if (!panel()) {
      dateInput().focus();
      press(dateInput());
      for (let i = 0; i < 20 && !panel(); i++) await sleep(150);
    }
    for (const day of [start, end]) {
      const did = await pickDay(day);
      out.steps.push("calendar " + day + " " + did);
      if (did !== "ok") break;
    }
    const open = panel();
    if (open) press(open.ok);
    for (let i = 0; i < 12 && !applied(); i++) await sleep(150);
  }
  await sleep(400);
  // 2) 조회(기간이 안 들어갔으면 하지 않는다. 호출한 쪽에서 멈춘다)
  const query = applied() && byText(/^(查询|搜索)$/, "button");
  if (query) {
    const old = tableText();
    query.click();
    await sleep(1000);
    out.steps.push(
      (await settle(old, 12000)) ? "query" : "query(표가 바뀌지 않음)",
    );
  }
  if (periodOnly) {
    out.value = dateInput()?.value || "";
    out.verified = applied() && !!query;
    // 달력이 안 먹었을 때 원인을 볼 수 있게 남긴다
    if (!out.verified)
      out.calendar = (panel()?.box.outerHTML || "").slice(0, 8000);
    return out;
  }
  // 3) 한 페이지 500개
  const has500 = () =>
    byText(/^500\s*条\/页$/, "span,div,li") ||
    [...document.querySelectorAll("input")].some(
      (e) => visible(e) && /^500/.test(e.value),
    );
  if (!has500()) {
    const picker = [
      ...document.querySelectorAll(
        '[class*="pagination" i] [class*="select" i],[class*="Pagination" i] [class*="Select" i]',
      ),
    ].find(visible);
    if (picker) {
      picker.click();
      await sleep(500);
      const opt = byText(/^500(\s*条\/页)?$/, "[role=option],li,span,div");
      if (opt) {
        opt.click();
        out.steps.push("page 500");
        await sleep(1500);
        await settle(null, 10000);
      } else out.steps.push("no 500 option");
    } else out.steps.push("no page picker");
  } else out.steps.push("page 500 already");
  const text = document.body.innerText;
  out.shopSeen = text.includes(target);
  out.total = (text.match(/共有?\s*(\d+)\s*条/) || [])[1] || "";
  out.dates = readDates().slice(0, 2);
  out.verified = applied();
  out.head = text.slice(0, 500);
  return out;
}
// 재고 화면의 표를 읽는다: 합쳐진 칸(rowspan)을 풀고, 스크롤하며 모으고, 다음 페이지로 넘어간다.
// 형식을 미리 알 수 없으므로 머리글과 칸의 글자를 그대로 돌려준다.
// mayEmpty: 0건일 수 있는 화면이면 暂无数据가 3초 이어질 때 그만 기다린다
async function scrapeStock(target, mayEmpty = false) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const visible = (e) =>
    e.getClientRects().length && getComputedStyle(e).visibility !== "hidden";
  const clean = (t) =>
    (t || "")
      .replace(/[ \t\u00a0]+/g, " ")
      .replace(/\s*\n\s*/g, "\n")
      .trim();
  // 합쳐진 칸을 풀어 각 행이 같은 열 수를 갖게 한다
  const grid = (trs) => {
    const out = [];
    const carry = [];
    for (const tr of trs) {
      const line = [];
      let c = 0;
      const fill = () => {
        while (carry[c]?.left > 0) {
          line[c] = carry[c].text;
          carry[c].left--;
          c++;
        }
      };
      for (const cell of tr.children) {
        fill();
        const text = clean(cell.innerText);
        for (let k = 0; k < (cell.colSpan || 1); k++) {
          line[c] = text;
          if (cell.rowSpan > 1) carry[c] = { left: cell.rowSpan - 1, text };
          c++;
        }
      }
      fill();
      out.push(line);
    }
    return out;
  };
  const bodyRows = (t) =>
    [...t.querySelectorAll("tbody tr")].filter(
      (tr) => tr.closest("table") === t && visible(tr) && tr.innerText.trim(),
    );
  // 번호가 든 행이 있는 표 중 열이 가장 많은 것이 본문 표
  const width = (t) => Math.max(0, ...grid(bodyRows(t)).map((r) => r.length));
  const main = () =>
    [...document.querySelectorAll("table")]
      .filter((t) => visible(t) && /\d{6,}/.test(t.tBodies[0]?.innerText || ""))
      .sort((a, b) => width(b) - width(a))[0];
  const nothing = () =>
    [...document.querySelectorAll("div,span,td,p")].some(
      (e) =>
        !e.children.length &&
        /^暂无数据$/.test((e.innerText || "").trim()) &&
        visible(e),
    );
  for (let i = 0, none = 0; i < 80 && !main() && none < 12; i++) {
    none = mayEmpty && nothing() ? none + 1 : 0;
    await sleep(250);
  }
  const total = () =>
    Number((document.body.innerText.match(/共有?\s*(\d+)\s*条/) || [])[1]) || 0;
  const pager = () =>
    [...document.querySelectorAll('[class*="pagination" i],[class*="PGT_" i]')]
      .filter(visible)
      .sort((a, b) => b.innerText.length - a.innerText.length)[0];
  const diag = { pages: [] };
  if (main()) {
    // 한 페이지 건수를 가장 큰 값으로
    const size = [
      ...(pager()?.querySelectorAll('[class*="select" i],input') || []),
    ].find(visible);
    if (size) {
      size.click();
      await sleep(600);
      const opts = [
        ...document.querySelectorAll('[role="option"],li,[class*="option" i]'),
      ].filter(
        (e) => visible(e) && /^\d{2,3}(\s*条\/页)?$/.test(e.innerText.trim()),
      );
      const best = opts.sort(
        (a, b) => parseInt(b.innerText) - parseInt(a.innerText),
      )[0];
      diag.pageSize = best?.innerText.trim() || "그대로";
      if (best) best.click();
      else document.body.click();
      await sleep(2000);
    }
  }
  // 머리글: 여러 줄이면 "위/아래"로 합친다. 본문과 열 수가 같은 것을 고른다.
  const header = (cols) => {
    const heads = [...document.querySelectorAll("table")]
      .filter((t) => visible(t) && t.tHead)
      .map((t) => grid([...t.tHead.rows]))
      .map((g) =>
        Array.from({ length: Math.max(0, ...g.map((r) => r.length)) }, (_, c) =>
          [...new Set(g.map((r) => r[c]).filter(Boolean))].join("/"),
        ),
      );
    return (
      heads.find((h) => h.length === cols) ||
      heads.sort((a, b) => b.length - a.length)[0] ||
      []
    );
  };
  const rows = new Map();
  const take = () => {
    const t = main();
    if (!t) return;
    for (const line of grid(bodyRows(t))) {
      const cells = Array.from(line, (x) => x || "");
      const key = cells.join("\u0001");
      if (/\d{6,}/.test(key)) rows.set(key, cells);
    }
  };
  // 표를 담은 스크롤 상자만 움직인다(왼쪽 메뉴 등은 건드리지 않음)
  const scrollers = () => {
    const out = [];
    for (let e = main(); e; e = e.parentElement)
      if (e.scrollHeight > e.clientHeight + 20 && e.clientHeight > 150)
        out.push(e);
    return out;
  };
  const started = Date.now();
  for (let page = 1; page <= 100; page++) {
    for (const b of scrollers()) b.scrollTop = 0;
    await sleep(400);
    for (let still = 0, n = 0; still < 3 && n < 400; n++) {
      take();
      const before = scrollers()
        .map((b) => b.scrollTop)
        .join();
      for (const b of scrollers()) b.scrollTop += b.clientHeight * 0.5;
      await sleep(250);
      const after = scrollers()
        .map((b) => b.scrollTop)
        .join();
      still = before === after ? still + 1 : 0;
    }
    take();
    diag.pages.push(rows.size);
    const next = [
      ...(pager()?.querySelectorAll('[class*="next" i]') || []),
    ].find(visible);
    const off =
      !next ||
      next.disabled ||
      next.getAttribute("aria-disabled") === "true" ||
      /disabled/i.test(String(next.className));
    if (off) {
      diag.end = next ? "마지막 페이지" : "다음 버튼 없음";
      break;
    }
    if (Date.now() - started > 8 * 60000) {
      diag.end = "시간 초과";
      break;
    }
    const old = main()?.tBodies[0]?.innerText;
    (next.querySelector("button,a") || next).click();
    let moved = false;
    for (let i = 0; i < 40 && !moved; i++) {
      await sleep(250);
      const now = main()?.tBodies[0]?.innerText;
      moved = !!now && now !== old;
    }
    if (!moved) {
      diag.end = "다음 페이지로 넘어가지 않음";
      break;
    }
    await sleep(500);
  }
  const list = [...rows.values()];
  const cols = Math.max(0, ...list.map((r) => r.length));
  const text = document.body.innerText;
  diag.tables = [...document.querySelectorAll("table")]
    .filter(visible)
    .slice(0, 6)
    .map((t) => ({
      cls: String(t.className).slice(0, 100),
      rows: bodyRows(t).length,
      cols: width(t),
    }));
  diag.pager = (pager()?.innerText || "").slice(0, 200);
  diag.sample = (main()?.tBodies[0]?.rows[0]?.outerHTML || "").slice(0, 4000);
  return {
    head: header(cols),
    rows: list,
    total: total(),
    shopSeen: text.includes(target),
    diag,
  };
}
async function exportSales() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const visible = (e) =>
    e.getClientRects().length && getComputedStyle(e).visibility !== "hidden";
  const button = [...document.querySelectorAll("button,a,span")]
    .reverse()
    .find((e) => visible(e) && (e.innerText || "").trim() === "批量导出数据");
  if (!button) throw Error("salesButton");
  // 批量导出数据는 선택한 행만 내보내므로, 먼저 표 머리의 전체 선택을 누른다
  const boxes = () =>
    [...document.querySelectorAll('input[type="checkbox"]')].filter((b) => {
      const wrap = b.closest("label,span,div") || b;
      return visible(wrap);
    });
  const headBox = () =>
    boxes().find((b) =>
      b.closest("thead,[class*='thead' i],[class*='header' i]"),
    );
  const checked = () =>
    boxes().filter(
      (b) =>
        !b.closest("thead,[class*='thead' i],[class*='header' i]") && b.checked,
    ).length;
  const rowsN = () =>
    boxes().filter(
      (b) => !b.closest("thead,[class*='thead' i],[class*='header' i]"),
    ).length;
  const all = headBox();
  if (!all) throw Error("salesSelectAll");
  if (!all.checked || checked() < rowsN()) {
    (all.closest("label") || all).click();
    for (let i = 0; i < 20 && checked() < rowsN(); i++) await sleep(150);
  }
  const selected = checked();
  if (!selected) throw Error("salesNoneSelected");
  await sleep(300);
  button.click();
  let dialog = "";
  for (let i = 0; i < 20; i++) {
    await sleep(250);
    const box = [
      ...document.querySelectorAll('[class*="modal" i],[role="dialog"]'),
    ].find((e) => visible(e) && (e.innerText || "").trim());
    if (!box) continue;
    dialog = box.innerText.trim().slice(0, 300);
    const ok = [...box.querySelectorAll("button")].find(
      (b) =>
        visible(b) &&
        /^(确认|确定|导出|下载|确认导出)$/.test(b.innerText.trim()),
    );
    if (ok) {
      ok.click();
      break;
    }
  }
  return { clicked: true, dialog, selected, rows: rowsN() };
}
async function exportGoods() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const visible = (e) =>
    e.getClientRects().length && getComputedStyle(e).visibility !== "hidden";
  const find = (label) =>
    [...document.querySelectorAll("button,a,span")]
      .reverse()
      .find((e) => visible(e) && (e.innerText || "").trim() === label);
  const button = find("下载查询结果");
  if (!button) throw Error("goodsButton");
  button.click();
  // 확인 창이 뜨면 그 안의 확인 버튼만 누른다
  let dialog = "";
  for (let i = 0; i < 16; i++) {
    await sleep(250);
    const box = [
      ...document.querySelectorAll('[class*="modal" i],[role="dialog"]'),
    ].find((e) => visible(e) && (e.innerText || "").trim());
    if (!box) continue;
    dialog = box.innerText.trim().slice(0, 300);
    const ok = [...box.querySelectorAll("button")].find(
      (b) => visible(b) && /^(确认|确定|导出|下载)$/.test(b.innerText.trim()),
    );
    if (ok) {
      ok.click();
      break;
    }
  }
  return { clicked: true, dialog };
}

// 판매점을 읽지 못했을 때 화면 구조를 남긴다: 오른쪽 위 메뉴 근처의 글자와 위치만 읽는다
function menuShape() {
  const box = (e) => {
    const r = e.getBoundingClientRect();
    return [r.left, r.top, r.width, r.height].map(Math.round);
  };
  const shown = [...document.querySelectorAll("body *")].filter(
    (e) =>
      e.getClientRects().length &&
      getComputedStyle(e).visibility !== "hidden" &&
      ![...e.children].some((c) => (c.innerText || "").trim()) &&
      (e.innerText || "").trim(),
  );
  const line = (e) => [e.tagName, e.innerText.trim().slice(0, 60), ...box(e)];
  return {
    path: location.pathname,
    size: [innerWidth, innerHeight],
    lang: document.documentElement.lang,
    head: shown
      .filter((e) => box(e)[1] < 85)
      .slice(0, 40)
      .map(line),
    right: shown
      .filter((e) => box(e)[0] > innerWidth * 0.5 && box(e)[1] < 700)
      .slice(0, 80)
      .map(line),
    dialogs: [...document.querySelectorAll('[role="dialog"]')]
      .filter((e) => e.getClientRects().length)
      .map((e) => e.innerText.slice(0, 200)),
  };
}
let lastShape = null;
// 실패는 { error }로 돌려준다(페이지 안에서 던진 오류는 밖으로 전해지지 않는다)
// Runs in the seller page. Use the current-login badge to find peer store rows.
async function storeMenu(action, target) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const visible = (e) =>
    e.getClientRects().length && getComputedStyle(e).visibility !== "hidden";
  const text = (e) => e.innerText?.replace(/\s+/g, " ").trim() || "";
  function find(re) {
    return [
      ...document.querySelectorAll(
        "span,div,p,b,li,button,a,small,label,strong",
      ),
    ]
      .reverse()
      .find((e) => visible(e) && re.test(text(e)));
  }
  // 판매점이 하나뿐인 ID는 메뉴가 열려도 切换店铺가 없다. 이때는 오른쪽 위 "N 人关注" 바로 위의
  // 이름을 읽고, 열린 메뉴 안에도 똑같은 이름이 있을 때만 판매점으로 본다
  function single() {
    // 열린 메뉴 안에도 "N 人关注"가 있으므로 화면 맨 위의 것만 쓴다
    const fans = [...document.querySelectorAll("span,div,p")]
      .reverse()
      .filter((e) => visible(e) && /^\d+\s*人关注$/.test(text(e)))
      .map((e) => e.getBoundingClientRect())
      .find((r) => r.top < 85);
    if (!fans) return null;
    const leaves = [...document.querySelectorAll("body *")].filter(
      (e) => visible(e) && !e.children.length && text(e),
    );
    const above = leaves.filter((e) => {
      const r = e.getBoundingClientRect();
      return (
        Math.abs(r.left - fans.left) < 4 &&
        r.top < fans.top &&
        fans.top - r.bottom < 10
      );
    });
    const name = above.length === 1 ? text(above[0]) : "";
    const again = leaves.some(
      (e) => text(e) === name && e.getBoundingClientRect().top >= 85,
    );
    return name && again ? name : null;
  }
  let opened = 0; // 切换店铺 없이 메뉴가 열려 있던 횟수
  for (let i = 0; i < 50; i++) {
    if (location.pathname.startsWith("/login")) return { error: "menu" };
    if (find(/^切换店铺$/)) break;
    // 늦게 그려지는 切换店铺를 3초 기다려 본 뒤에 하나뿐인 ID로 본다
    if (find(/^退出登录$/)) {
      if (++opened >= 12) break;
      await sleep(250);
      continue; // 열린 메뉴를 다시 눌러 닫지 않는다
    }
    const header =
      find(/^\d+\s*人关注$/) || document.elementFromPoint(innerWidth - 65, 30);
    if (
      i % 12 === 0 &&
      header &&
      header.getBoundingClientRect().top < 85 &&
      header.getBoundingClientRect().left > innerWidth * 0.6
    )
      header.click();
    await sleep(250);
  }
  if (!find(/^切换店铺$/)) {
    const name = find(/^退出登录$/) && single();
    if (!name) return { error: "menu" };
    if (action === "switch" && target !== name) return { error: "store" };
    document.elementFromPoint(innerWidth - 65, 30)?.click();
    return { names: [name], current: name };
  }
  const badge = find(/^当前登录$/);
  if (!badge || !find(/^切换店铺$/)) return { error: "menu" };
  let rows = [];
  let few = []; // 판매점이 1~2개뿐인 로그인: 줄 너비까지 같은 것만 판매점으로 본다
  for (
    let node = badge;
    node && node !== document.body;
    node = node.parentElement
  ) {
    const rect = node.getBoundingClientRect();
    if (rect.width < 220 || rect.height < 30 || rect.height > 100) continue;
    const peers = [...node.parentElement.children].filter(
      (e) =>
        visible(e) &&
        text(e) &&
        Math.abs(e.getBoundingClientRect().height - rect.height) < 10,
    );
    if (peers.length >= 3 && peers.length <= 30) {
      rows = peers;
      break;
    }
    const wide = peers.filter(
      (e) => Math.abs(e.getBoundingClientRect().width - rect.width) < 10,
    );
    if (wide.length > few.length) few = wide;
  }
  if (!rows.length) rows = few;
  const seen = rows.map(text).join(" / ").slice(0, 200);
  const shops = rows
    .map((el) => ({
      el,
      semi: /半\s*托\s*管/.test(text(el)),
      current: text(el).includes("当前登录"),
      name: text(el)
        .replace(/当前登录|半\s*托\s*管/g, "")
        .trim(),
    }))
    .filter((s) => !s.semi);
  if (rows.length && !shops.length) return { error: "semi · " + seen };
  if (
    !shops.length ||
    shops.some((s) => !s.name) ||
    new Set(shops.map((s) => s.name)).size !== shops.length
  )
    return { error: "stores · " + seen };
  const current = shops.find((s) => s.current)?.name;
  const names = shops.map((s) => s.name);
  if (action === "switch") {
    const shop = shops.find((s) => s.name === target);
    if (!shop) return { error: "store" };
    if (!shop.current) {
      setTimeout(() => shop.el.click(), 80);
      return { switching: true };
    }
  }
  document.elementFromPoint(innerWidth - 65, 30)?.click();
  if (find(/^切换店铺$/)) document.body.click();
  return { names, current };
}
// exportIt=false: 목록만 100건으로 맞추고 내보내기는 누르지 않는다(매칭만 할 때)
// page: 2 이상이면 지금 열린 목록에서 다음 페이지로 한 장 넘긴다. 더 없으면 { end: true }
async function prepareExport(exportIt = true, page = 1) {
  const visible = (e) =>
    e.getClientRects().length && getComputedStyle(e).visibility !== "hidden";
  const find = (sel, label) =>
    [...document.querySelectorAll(sel)]
      .reverse()
      .find((e) => visible(e) && e.innerText?.trim() === label);
  async function until(fn) {
    for (let i = 0; i < 60; i++) {
      const val = fn();
      if (val) return val;
      await new Promise((r) => setTimeout(r, 250));
    }
    throw Error("list");
  }
  const first = () => document.body.innerText.match(/FH\d{8,}/)?.[0];
  const total = () =>
    Number(document.body.innerText.match(/共有?\s*(\d+)\s*条(?!数据)/)?.[1]) ||
    0;
  const asking = () =>
    document.body.innerText.match(/共\s*(\d+)\s*条数据[，,]\s*确认导出/)?.[1];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  if (page > 1) {
    if (total() && total() <= (page - 1) * 100) return { end: true };
    // 앞 페이지의 내보내기 창이 남아 있으면 닫는다
    for (let i = 0; i < 10; i++) {
      const modal = [
        ...document.querySelectorAll('[class*="modal" i],[role="dialog"]'),
      ].find((e) => visible(e) && /导出|确认/.test(e.innerText || ""));
      if (!modal && !asking()) break;
      const close = [
        ...(modal?.querySelectorAll(
          '[class*="close" i],[aria-label*="关闭"]',
        ) || []),
      ].find(visible);
      if (close) close.click();
      else
        document.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
        );
      await sleep(400);
    }
    if (asking()) return { error: "pageDialog" };
    // 표를 맨 위로 올려 첫 발송서가 바뀌는지로 페이지가 넘어갔는지 본다
    const top = async () => {
      window.scrollTo(0, 0);
      for (const b of document.querySelectorAll("*"))
        if (b.scrollTop && b.clientHeight > 200) b.scrollTop = 0;
      await sleep(400);
    };
    await top();
    const old = first();
    const pager = [
      ...document.querySelectorAll('[class*="pagination" i],[class*="PGT_" i]'),
    ]
      .filter(visible)
      .sort((a, b) => b.innerText.length - a.innerText.length)[0];
    const inPager = (sel) =>
      [...(pager?.querySelectorAll(sel) || [])].filter(visible);
    // 페이지 번호를 먼저 누르고, 번호가 안 보이면 다음 버튼을 누른다
    const number = inPager("li,button,a,span,div").find(
      (e) => (e.innerText || "").trim() === String(page),
    );
    const next =
      number ||
      inPager('[class*="next" i],[data-testid*="next" i]')[0] ||
      [
        ...document.querySelectorAll('[title="下一页"],[aria-label="下一页"]'),
      ].find(visible);
    const html = (pager?.outerHTML || "").slice(0, 8000);
    if (!next) return { error: "pager", pager: html };
    if (
      next.disabled ||
      next.getAttribute("aria-disabled") === "true" ||
      /disabled/i.test(String(next.className))
    )
      return { end: true };
    (next.querySelector("button,a") || next).click();
    let moved = false;
    for (let i = 0; i < 60 && !moved; i++) {
      await sleep(250);
      moved = !!first() && first() !== old;
    }
    if (!moved) return { error: "pageSame", pager: html };
    await sleep(800);
    await top();
  } else {
    (await until(() => find("[role=tab],span,div,li,button", "全部"))).click();
    await until(() => find("button", "导出列表数据"));
    await until(first);
  }
  // 이 페이지에 있어야 할 건수(마지막 페이지는 100건보다 적다)
  const expected = () =>
    Math.min((total() || page * 100) - (page - 1) * 100, 100);
  if (
    page === 1 &&
    !find("span,div", "100") &&
    ![...document.querySelectorAll("input")].some(
      (e) => visible(e) && e.value === "100",
    )
  ) {
    const picker = [
      ...document.querySelectorAll(
        '[class*="pagination" i] [class*="select" i]',
      ),
    ].find(visible);
    if (picker) {
      picker.click();
      (await until(() => find("[role=option],li,span,div", "100"))).click();
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  if (!exportIt) return { first: first(), count: expected() };
  find("button", "导出列表数据").click();
  const count = Number(await until(asking));
  if (!first() || count !== expected()) return { error: "count · " + count };
  return { first: first(), count };
}
// Runs in the seller page. 발송서 행마다 화면에 보이는 상품·수량 정보를 원문 그대로 읽는다.
async function scrapeRows(expect, skip = [], withPkg = true) {
  const clean = (t) =>
    (t || "")
      .replace(/[ \t\u00a0]+/g, " ")
      .replace(/\n\s*\n+/g, "\n")
      .trim();
  const FH = /FH\d{8,}/g;
  const own = (e) => new Set(e.innerText?.match(FH) || []);
  const cellsOf = (tr) => [...tr.cells].map((c) => clean(c.innerText));
  const rows = new Map();
  const holders = new Map(); // FH -> 그 발송서의 화면 요소(包裹详情 링크를 찾는 데 씀)
  const skipped = new Set(skip); // 이미 包裹详情을 읽어 둔 발송서
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const visible = (e) =>
    e.getClientRects().length && getComputedStyle(e).visibility !== "hidden";
  // 오른쪽에서 열리는 상세 창: 화면 오른쪽 끝에 붙은 높은 패널
  const diag = { steps: [] };
  const describe = (e) => {
    const r = e.getBoundingClientRect();
    return {
      tag: e.tagName,
      cls: String(e.className || "").slice(0, 120),
      role: e.getAttribute("role") || "",
      pos: getComputedStyle(e).position,
      rect: [r.left, r.top, r.width, r.height].map(Math.round),
      text: (e.innerText || "").trim().slice(0, 300),
    };
  };
  async function openPackage(fh) {
    const link = holders
      .get(fh)
      ?.flatMap((h) => [...h.querySelectorAll("a,button,span,div")])
      .find(
        (e) =>
          visible(e) &&
          e.children.length <= 1 &&
          /^包裹详情/.test((e.innerText || "").trim()),
      );
    if (!diag.link)
      diag.link = link ? link.outerHTML.slice(0, 400) : "not found";
    if (!link) return "";
    await closeDrawers(); // 앞 행의 창이 남아 있으면 화면이 잠긴다
    // 이 행의 备货单号(WB…): 창이 이 행의 것인지 확인하는 데 쓴다
    const wb = (rows.get(fh)?.text.match(/WB\d{6,}/) || [])[0];
    link.click();
    let panel;
    for (let i = 0; i < 30 && !panel; i++) {
      await sleep(200);
      panel = drawers().find((d) => {
        const t = d.innerText || "";
        return /SKU ID/.test(t) && (!wb || t.includes(wb));
      });
    }
    if (!diag.panel) diag.panel = panel ? describe(panel) : "not found";
    if (!panel) {
      diag.misses = (diag.misses || 0) + 1;
      await closeDrawers();
      return "";
    }
    await sleep(250); // 표 나머지가 채워질 시간
    // 표 칸 구분(탭)은 살려 둔다: SKU ID / 属性集 / 实际发货数 를 나누는 데 쓴다
    const text = (panel.innerText || "")
      .replace(/[ \u00a0]+/g, " ")
      .replace(/\n\s*\n+/g, "\n")
      .trim()
      .slice(0, 6000);
    await closeDrawers();
    return text;
  }
  // 包裹详情 창: 오른쪽에서 나오는 Drawer (실제 화면: Drawer_content / drawer-body)
  const drawers = () =>
    [
      ...document.querySelectorAll(
        '[class*="Drawer_content"],[class*="drawer-body" i],[class*="drawer-content" i]',
      ),
    ].filter((d) => visible(d) && /包裹详情/.test(d.innerText || ""));
  const openWrappers = () =>
    [
      ...document.querySelectorAll(
        '[class*="Drawer_outerWrapper"][class*="Drawer_visible"],[class*="drawer-open" i]',
      ),
    ].filter(visible);
  async function closeDrawers() {
    for (let i = 0; i < 20 && openWrappers().length + drawers().length; i++) {
      const box = openWrappers()[0] || drawers()[0];
      const close = [
        ...box.querySelectorAll(
          '[class*="Drawer_close"],[class*="close" i],[aria-label*="close" i],[aria-label*="关闭"]',
        ),
      ].find(visible);
      const mask = box.querySelector(
        '[class*="Drawer_mask"],[class*="mask" i]',
      );
      if (close) close.click();
      else if (mask && visible(mask)) mask.click();
      else
        document.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
        );
      await sleep(250);
    }
    if (openWrappers().length + drawers().length)
      diag.stuck = (diag.stuck || 0) + 1;
  }
  const findLeaves = () =>
    [...document.querySelectorAll("body *")].filter(
      (e) =>
        e.children.length === 0 &&
        e.getClientRects().length &&
        /^FH\d{8,}$/.test((e.innerText || "").trim()),
    );
  const take = (leaf) => {
    const fh = leaf.innerText.trim();
    if (rows.has(fh)) return;
    const tr = leaf.closest("tr");
    const item = { fh, cells: [], extra: [], text: "", imgs: [] };
    if (tr) {
      // 고정 열 때문에 표가 여러 개로 나뉜 경우 같은 순번의 행을 모두 모은다
      const table = tr.closest("table");
      const body = tr.parentElement;
      const index = [...body.children].indexOf(tr);
      let wrap = table.parentElement;
      for (let i = 0; i < 6 && wrap.querySelectorAll("table").length < 2; i++)
        wrap = wrap.parentElement || wrap;
      let span = 0;
      for (
        let next = tr.nextElementSibling;
        next && !own(next).size && span < 40;
        next = next.nextElementSibling
      )
        span++;
      const parts = [...wrap.querySelectorAll("table")]
        .map((t) => t.tBodies[0]?.children[index])
        .filter(Boolean);
      holders.set(fh, parts.length ? parts : [tr]);
      for (const part of parts.length ? parts : [tr]) {
        item.cells.push(...cellsOf(part));
        item.imgs.push(
          ...[...part.querySelectorAll("img")].map((i) => i.src).slice(0, 3),
        );
        // 한 발송서의 SKU가 아래 행들로 이어지면 붙인다.
        // 몇 줄인지는 발송서 번호가 있는 표에서 다음 발송서까지 세어 정한다.
        let next = part.nextElementSibling;
        for (let k = 0; k < span && next; k++, next = next.nextElementSibling)
          item.extra.push(cellsOf(next));
      }
      item.text = clean(item.cells.join("\n"));
    } else {
      let node = leaf;
      while (
        node.parentElement &&
        node.parentElement !== document.body &&
        own(node.parentElement).size < 2
      )
        node = node.parentElement;
      holders.set(fh, [node]);
      item.text = clean(node.innerText).slice(0, 4000);
      item.imgs = [...node.querySelectorAll("img")]
        .map((i) => i.src)
        .slice(0, 3);
    }
    rows.set(fh, item);
  };
  // 표가 보이는 행만 그리므로(가상 스크롤), 맨 위부터 내려가며 보이는 행을 계속 모은다.
  // 같은 FH 번호는 처음 읽은 한 번만 남긴다.
  const boxes = () =>
    [...document.querySelectorAll("*")].filter(
      (b) => b.scrollHeight > b.clientHeight + 20 && b.clientHeight > 200,
    );
  // 내보내기 확인 창 등이 남아 있으면 화면이 잠겨 스크롤이 안 되므로 먼저 닫는다
  for (let i = 0; i < 10; i++) {
    const modal = [
      ...document.querySelectorAll('[class*="modal" i],[role="dialog"]'),
    ].find((e) => visible(e) && /导出|确认/.test(e.innerText || ""));
    if (!modal) break;
    const close = [
      ...modal.querySelectorAll('[class*="close" i],[aria-label*="关闭"]'),
    ].find(visible);
    if (close) close.click();
    else
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    await sleep(400);
  }
  diag.start = {
    leaves: findLeaves().length,
    fhInText: new Set(document.body.innerText.match(FH) || []).size,
    trs: document.querySelectorAll("tbody tr").length,
    bodyOverflow: getComputedStyle(document.body).overflow,
    htmlOverflow: getComputedStyle(document.documentElement).overflow,
    scrollY,
    docHeight: document.documentElement.scrollHeight,
    innerHeight,
    boxes: boxes()
      .slice(0, 8)
      .map((b) => ({
        ...describe(b),
        text: "",
        sh: b.scrollHeight,
        ch: b.clientHeight,
        oy: getComputedStyle(b).overflowY,
      })),
    modals: [...document.querySelectorAll('[class*="modal" i],[role="dialog"]')]
      .filter(visible)
      .slice(0, 5)
      .map(describe),
    pager: (document.body.innerText.match(/共\s*\d+\s*条[^\n]{0,40}/) || [
      "",
    ])[0],
  };
  window.scrollTo(0, 0);
  for (const b of boxes()) b.scrollTop = 0;
  await new Promise((r) => setTimeout(r, 400));
  let still = 0;
  for (let i = 0; i < 200 && still < 4; i++) {
    findLeaves().forEach(take);
    // 새로 읽은 발송서마다 包裹详情을 열어 SKU 정보를 읽는다
    for (const [fh, item] of rows)
      if (
        withPkg &&
        !("pkg" in item) &&
        !skipped.has(fh) &&
        holders.get(fh)?.[0]?.isConnected
      )
        item.pkg = await openPackage(fh);
    if (expect && rows.size >= expect) break;
    const before = [scrollY, ...boxes().map((b) => b.scrollTop)].join();
    window.scrollBy(0, Math.round(innerHeight * 0.6));
    for (const b of boxes()) b.scrollTop += Math.round(b.clientHeight * 0.6);
    // 자체 스크롤을 쓰는 표는 마지막 행을 보이게 하거나 휠 이벤트를 받아야 움직인다
    const last = findLeaves().at(-1);
    if (last) {
      last.scrollIntoView({ block: "start" });
      last.dispatchEvent(
        new WheelEvent("wheel", {
          deltaY: innerHeight * 0.6,
          bubbles: true,
          cancelable: true,
        }),
      );
    }
    await new Promise((r) => setTimeout(r, 300));
    const after = [scrollY, ...boxes().map((b) => b.scrollTop)].join();
    const size = rows.size;
    still = before === after && size === diag.lastSize ? still + 1 : 0; // 더 내려가지 않으면 끝
    diag.lastSize = size;
    if (diag.steps.length < 30)
      diag.steps.push([scrollY, size, findLeaves().length]);
  }
  findLeaves().forEach(take);
  for (const [fh, item] of rows)
    if (
      withPkg &&
      !("pkg" in item) &&
      !skipped.has(fh) &&
      holders.get(fh)?.[0]?.isConnected
    )
      item.pkg = await openPackage(fh);
  window.scrollTo(0, 0);
  const head = [...document.querySelectorAll("thead th")]
    .map((th) => clean(th.innerText))
    .filter(Boolean);
  const api = [
    ...new Set(
      performance
        .getEntriesByType("resource")
        .map((e) => e.name.split("?")[0])
        .filter((u) => /api/i.test(u)),
    ),
  ].slice(0, 40);
  diag.end = { rows: rows.size, scrollY };
  return { head, rows: [...rows.values()], api, diag };
}
function confirmExport({ first, count }) {
  if (
    !document.body.innerText.includes(first) ||
    Number(
      document.body.innerText.match(/共\s*(\d+)\s*条数据[，,]\s*确认导出/)?.[1],
    ) !== count
  )
    throw Error("changed");
  const buttons = [...document.querySelectorAll("button")].filter(
    (e) => e.getClientRects().length && e.innerText.trim() === "确认",
  );
  if (buttons.length !== 1) throw Error("confirm");
  buttons[0].click();
  return true;
}
// 이미 열어 둔 판매자 센터 탭을 우선 쓴다: 같은 창의 탭 → 가장 최근에 본 탭 → 없으면 새 탭
// fresh: 다른 ID로 다시 로그인했을 수 있으므로 열려 있던 화면을 그대로 읽지 않고 새로 연다
// 화면 맨 위에 보이는 판매점 이름이 고른 판매점인지
async function headStore(target) {
  for (let i = 0; i < 60; i++) {
    const seen = [...document.querySelectorAll("body *")].some(
      (e) =>
        !e.children.length &&
        (e.innerText || "").replace(/\s+/g, " ").trim() === target &&
        e.getClientRects().length &&
        e.getBoundingClientRect().top < 85,
    );
    if (seen) return { ok: true };
    await new Promise((r) => setTimeout(r, 250));
  }
  return { ok: false };
}
// 이름이 label(정규식)로 시작하는 탭을 누르고 표가 바뀌어 멈출 때까지 기다린다.
// expect: 탭에 적힌 상품 수(없으면 null)
async function selectTab(label) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const visible = (e) =>
    e.getClientRects().length && getComputedStyle(e).visibility !== "hidden";
  const text = (e) => (e.innerText || "").replace(/\s+/g, " ").trim();
  const re = new RegExp(label);
  const find = () => {
    const hits = [
      ...document.querySelectorAll(
        '[role="tab"],[data-testid*="tabItem" i],[class*="TAB_tab" i],[class*="tabItem" i],[class*="tab-item" i]',
      ),
    ].filter(
      (e) => visible(e) && re.test(text(e)) && !e.closest("nav,aside,table"),
    );
    // 탭 묶음이 아니라 탭 하나: 가장 안쪽 것
    return hits.find((e) => !hits.some((x) => x !== e && e.contains(x)));
  };
  const table = () =>
    [...document.querySelectorAll("tbody")]
      .filter(visible)
      .map((t) => t.innerText)
      .join("\n");
  const busy = () =>
    [
      ...document.querySelectorAll('[class*="spin" i],[class*="loading" i]'),
    ].some((e) => visible(e) && e.getBoundingClientRect().height > 10);
  async function settle(old, limit) {
    const start = Date.now();
    for (let last = null, still = 0; Date.now() - start < limit; ) {
      await sleep(250);
      const now = table();
      still = !busy() && now === last ? still + 1 : 0;
      last = now;
      // 처음부터 골라져 있던 탭은 표가 바뀌지 않으므로 5초만 기다린다
      if (still >= 4 && (now !== old || Date.now() - start > 5000)) return;
    }
  }
  for (let i = 0; i < 80 && !find(); i++) await sleep(250);
  if (!find()) return { ok: false };
  await settle(null, 8000);
  const old = table();
  for (const type of ["mousedown", "mouseup", "click"])
    find().dispatchEvent(
      new MouseEvent(type, { bubbles: true, cancelable: true, view: window }),
    );
  await settle(old, 12000);
  // 표 아래 건수가 탭의 상품 수와 같아질 때까지 더 기다린다(표가 늦게 바뀌는 경우)
  const goods = Number(
    /商品数\s*(\d+)/.exec(text(find() || document.body))?.[1],
  );
  const total = () =>
    Number(/共有?\s*(\d+)\s*条/.exec(document.body.innerText)?.[1] || 0);
  if (goods >= 0) {
    for (let i = 0; i < 60 && total() !== goods; i++) await sleep(250);
    await settle(null, 8000);
  }
  // 앞 탭에서 넘긴 페이지가 남아 있으면 1페이지로 돌린다
  const first = [...document.querySelectorAll('[class*="PGT_pagerItem"]')].find(
    (e) => visible(e) && text(e) === "1",
  );
  if (first && !/PGT_pagerItemActive/.test(first.className)) {
    const before = table();
    first.click();
    await settle(before, 12000);
  }
  const tab = find();
  // 밑줄 탭은 골라진 표시(TAB_active)를 확인한다. 점수 구간 탭은 상품 수로 확인한다
  const line = tab?.closest('[class*="TAB_tabItem"]');
  const count = /商品数\s*(\d+)/.exec(tab ? text(tab) : "");
  return {
    ok: !!tab && (!!count || !line || /TAB_active/.test(line.className)),
    expect: count ? Number(count[1]) : null,
  };
}
async function sellerTab(windowId, fresh) {
  // 상품 수집 뒤 상품 목록에 남은 탭도 다시 쓴다(홈으로 돌려보낸다)
  const tabs = await chrome.tabs.query({
    url: [
      home + "*",
      ...[...Object.values(agentPages), surveyPages.quality].map(
        (p) => p + "*",
      ),
    ],
  });
  tabs.sort(
    (a, b) =>
      (b.windowId === windowId) - (a.windowId === windowId) ||
      (b.lastAccessed || 0) - (a.lastAccessed || 0),
  );
  const tab = tabs[0];
  if (!tab) return chrome.tabs.create({ windowId, active: true, url: home });
  await chrome.windows.update(tab.windowId, { focused: true });
  const url = tab.url?.split(/[?#]/)[0] || "";
  // 로그인 화면 등 다른 페이지면 홈으로 보내서 로그인 상태를 확인한다
  return chrome.tabs.update(tab.id, {
    active: true,
    ...(!fresh && (url === shipping || url.startsWith(home + "main/"))
      ? {}
      : { url: home }),
  });
}
// 반품·이상·검사결과·품질 화면. surveyPage는 화면이 바뀌었을 때 구조만 다시 읽는다. 탭과 날짜 조회만 누르고 다른 버튼은 누르지 않는다
const surveyPages = {
  returns: home + "wms/stock-mgt/return-order-mgt",
  exceptions: home + "wms/exception/notice",
  qc: home + "wms/qc-detail",
  quality: agent + "main/quality/dashboard",
};
// 종류마다 눌러서 읽을 탭. 이름은 화면의 글자, 정규식은 찾는 데 쓴다
const issueTabs = {
  qc: [
    ["抽检不合格", "^抽检不合格"],
    ["抽检完成", "^抽检完成"],
  ],
  // 상품 수까지 적힌 상자를 찾아야 탭이 바뀐 것을 건수로 확인할 수 있다. 뒤의 두 수는 점수 구간
  quality: [
    ["品质分＜60", "^品质分\\s*[＜<]\\s*60.*商品数\\s*\\d", 0, 60],
    ["60≤品质分＜70", "^60\\s*≤.*商品数\\s*\\d", 60, 70],
    ["70≤品质分＜90", "^70\\s*≤.*商品数\\s*\\d", 70, 90],
    ["90≤品质分≤100", "^90\\s*≤.*商品数\\s*\\d", 90, 100],
  ],
};
async function surveyPage(pickDates) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const visible = (e) =>
    e.getClientRects().length && getComputedStyle(e).visibility !== "hidden";
  const text = (e) => (e.innerText || "").replace(/\s+/g, " ").trim();
  const all = (sel, root = document) =>
    [...root.querySelectorAll(sel)].filter(visible);
  const box = (e) => {
    const r = e.getBoundingClientRect();
    return [r.left, r.top, r.width, r.height].map(Math.round);
  };
  const html = (e, n) => (e ? e.outerHTML.slice(0, n) : "");
  const press = (e) => {
    for (const type of ["mousedown", "mouseup", "click"])
      e.dispatchEvent(
        new MouseEvent(type, { bubbles: true, cancelable: true, view: window }),
      );
  };
  // 화면 글자가 1.5초 동안 그대로일 때까지(최대 limit)
  async function settle(limit = 12000) {
    const until = Date.now() + limit;
    for (let last = null, still = 0; Date.now() < until && still < 5; ) {
      await sleep(300);
      const now = document.body.innerText;
      still = now === last ? still + 1 : 0;
      last = now;
    }
  }
  // 왼쪽 메뉴가 아닌 본문의 탭
  const tabs = () => {
    const found = all(
      '[role="tab"],[data-testid*="tabItem" i],[class*="TAB_tab" i],[class*="tabItem" i],[class*="tab-item" i]',
    ).filter(
      (e) => text(e) && text(e).length < 40 && !e.closest("nav,aside,td,th"),
    );
    // 겹친 요소는 바깥 것 하나만
    return found.filter((e) => !found.some((x) => x !== e && x.contains(e)));
  };
  const read = () => ({
    tables: all("table")
      .slice(0, 8)
      .map((t) => ({
        box: box(t),
        head: [...(t.tHead?.rows || [])].map((r) => [...r.cells].map(text)),
        count: t.tBodies[0]?.rows.length || 0,
        rows: [...(t.tBodies[0]?.rows || [])]
          .filter(visible)
          .slice(0, 3)
          .map((r) =>
            [...r.cells].map((c) => (c.innerText || "").trim().slice(0, 300)),
          ),
        html: html(
          [...(t.tBodies[0]?.rows || [])].find((r) => visible(r) && text(r)),
          3000,
        ),
      })),
    total: document.body.innerText.match(/共有?\s*\d+\s*[条项][^\n]{0,30}/g),
    pager: html(all('[class*="pagination" i],[class*="PGT_" i]')[0], 3000),
    body: document.body.innerText.slice(0, 5000),
  });
  const out = { steps: [], views: [] };
  await settle(20000);
  Object.assign(out, {
    url: location.origin + location.pathname,
    title: document.title,
    size: [innerWidth, innerHeight],
    frames: all("iframe").map((f) => (f.src || "").split("?")[0]),
    tabs: tabs().map((e) => ({ text: text(e), box: box(e) })),
    tabHtml: html(tabs()[0]?.parentElement, 3000),
    inputs: all("input")
      .slice(0, 40)
      .map((e) => ({ hint: e.placeholder, value: e.value, box: box(e) })),
    buttons: [...new Set(all("button").map(text).filter(Boolean))].slice(0, 60),
    dialogs: all('[role="dialog"],[class*="modal" i]')
      .slice(0, 3)
      .map((e) => text(e).slice(0, 300)),
    // 탭을 못 찾았을 때를 위한 본문 글자와 위치
    words: all("body *")
      .filter((e) => !e.children.length && text(e) && !e.closest("table"))
      .slice(0, 200)
      .map((e) => [e.tagName, text(e).slice(0, 50), ...box(e)]),
  });
  if (/^\/(login|auth)/.test(location.pathname)) return out;
  if (pickDates) {
    const input = all("input").find(
      (e) =>
        /日期|时间|date/i.test(e.placeholder + " " + e.value) ||
        /\d{4}[-/]\d\d[-/]\d\d/.test(e.value),
    );
    if (!input) out.steps.push("날짜 칸 못 찾음");
    else {
      out.dateBox = html(input.parentElement?.parentElement, 2000);
      input.focus();
      press(input);
      await sleep(1200);
      const days = () =>
        all("td").filter(
          (e) =>
            /^\d{1,2}$/.test(text(e)) &&
            e.getAttribute("aria-disabled") !== "true" &&
            !/disabled|out/i.test(
              e.className + (e.firstElementChild?.className || ""),
            ),
        );
      out.calendar = html(
        days()[0]?.closest('[class*="picker" i],[class*="calendar" i]') ||
          days()[0]?.closest("table")?.parentElement,
        6000,
      );
      const leaf = (e) => {
        while (e?.firstElementChild) e = e.firstElementChild;
        return e;
      };
      if (days().length) {
        const month = days()[0].closest("table");
        const cells = () => days().filter((e) => e.closest("table") === month);
        press(leaf(cells()[0]));
        await sleep(500);
        const last = cells()[Math.min(6, cells().length - 1)];
        if (last) press(leaf(last));
        await sleep(500);
        const ok = all("button").find((b) => /^(确认|确定)$/.test(text(b)));
        // 달력 안의 확인 버튼만 누른다
        if (ok && ok.closest('[class*="picker" i],[class*="calendar" i]'))
          press(ok);
        await sleep(500);
        out.steps.push("고른 날짜 " + input.value);
        const query = all("button").find((b) => /^(查询|搜索)$/.test(text(b)));
        if (query) {
          query.click();
          await sleep(1000);
          await settle();
          out.steps.push("조회");
        } else out.steps.push("조회 버튼 못 찾음");
      } else out.steps.push("달력 못 찾음");
    }
  }
  out.views.push({ tab: "", ...read() });
  const names = tabs().map(text).slice(0, 10);
  for (let i = 0; i < names.length; i++) {
    const tab = tabs()[i];
    if (!tab) break;
    press(tab);
    await sleep(1000);
    await settle();
    out.views.push({
      tab: names[i],
      path: location.pathname,
      inner: tabs().map(text), // 탭 안에 또 탭이 있는지
      ...read(),
    });
  }
  out.api = [
    ...new Set(
      performance
        .getEntriesByType("resource")
        .filter((e) => /fetch|xmlhttprequest/.test(e.initiatorType))
        .map((e) => e.name.split("?")[0]),
    ),
  ].slice(-60);
  return out;
}
async function run(command, sender) {
  if (command.action === "diagnose")
    return { version: chrome.runtime.getManifest().version, shape: lastShape };
  const { action, target } = command;
  const windowId = sender.tab.windowId;
  const tab =
    action === "open"
      ? await sellerTab(windowId, command.fresh)
      : await chrome.tabs.get(command.tabId);
  if (
    tab.id === sender.tab.id ||
    (action !== "open" &&
      !tab.url?.startsWith(home) &&
      !tab.url?.startsWith(agent))
  )
    throw Error("tab");
  const tabId = tab.id;
  const inject = async (func, ...args) => {
    const [out] = await chrome.scripting.executeScript({
      target: { tabId },
      func,
      args,
    });
    if (!out?.result) throw Error(func.name);
    if (out.result.pager) lastShape = { pager: out.result.pager }; // 페이지를 못 넘긴 화면
    if ([storeMenu, prepareExport].includes(func) && out.result.error)
      throw Error(out.result.error);
    return out.result;
  };
  const path = async () => {
    const state = await chrome.tabs.get(tabId);
    return state.status === "complete" ? state.url?.split(/[?#]/)[0] : "";
  };
  let logins = 0; // 로그인 화면에서 기다린 횟수
  async function ready() {
    let moved = false;
    for (let i = 0; i < openTries; i++) {
      await wait(400);
      const p = await path();
      if (p === shipping) return;
      if (p?.startsWith(loginPage)) {
        // 사용자가 로그인할 때까지 기다리고, 끝나면 어느 화면으로 가든 목록을 다시 연다
        if (++logins > loginTries) throw Error("loginWait");
        i = -1;
        moved = false;
      } else if (!moved && p?.startsWith(home)) {
        moved = true;
        await chrome.tabs.update(tabId, { url: shipping });
      }
    }
    throw Error("page");
  }
  // 로그인이 풀린 목록은 잠깐 열렸다가 로그인 화면으로 넘어가므로, 실패하면 상태를 보고 다시 읽는다
  async function openMenu() {
    for (let failed = 0; ; ) {
      await ready();
      let reading = true;
      // 읽던 페이지가 사라지면 답이 오지 않을 수 있어 로그인 화면으로 넘어갔는지 함께 본다
      const left = async () => {
        while (reading) {
          await wait(500);
          if ((await path())?.startsWith(loginPage)) throw Error("menu");
        }
      };
      try {
        return await Promise.race([inject(storeMenu, "read", null), left()]);
      } catch (e) {
        reading = false;
        await wait(1000);
        const { url } = await chrome.tabs.get(tabId);
        if (url?.startsWith(loginPage)) continue;
        if (++failed > 1 || e.message.startsWith("semi")) throw e;
        await chrome.tabs.update(tabId, { url: shipping });
        await wait(1200);
      } finally {
        reading = false;
      }
    }
  }
  if (action === "open") {
    lastShape = null;
    try {
      if (command.fresh) await wait(1200); // 이전 화면을 다 열린 것으로 보지 않도록
      const menu = await openMenu();
      return { tabId, fresh: !!command.fresh, ...menu };
    } catch (e) {
      lastShape = await inject(menuShape).catch((x) => ({ error: x.message }));
      throw e;
    } finally {
      // 판매점 읽기: 성공하든 실패하든 결과를 볼 수 있게 앱 탭으로 돌아간다
      if (command.back) {
        await chrome.tabs.update(sender.tab.id, { active: true });
        await chrome.windows.update(windowId, { focused: true });
      }
    }
  }
  if (action === "survey") {
    const page = surveyPages[command.page];
    if (!page) throw Error("action");
    await chrome.tabs.update(tabId, { url: page });
    await wait(1500);
    let entered = 0;
    for (let i = 0; i < 60; i++) {
      await wait(500);
      const p = await path();
      if (p === page) break;
      if (p?.startsWith(loginPage)) break;
      if (p?.startsWith(agent + "auth/") && entered < 2 && i % 8 === 4) {
        entered++;
        await inject(enterAgent);
      } else if (p?.startsWith(agent) && !p.includes("/auth/") && i % 10 === 9)
        await chrome.tabs.update(tabId, { url: page });
    }
    // 다른 화면으로 넘어갔어도 어디서 막혔는지 알 수 있게 그대로 읽는다
    return inject(surveyPage, command.page === "exceptions");
  }
  // 상품 기본정보: 판매자 센터에서 판매점을 바꾼 뒤 상품 목록으로 간다
  const issue =
    action === "issue" && Object.hasOwn(surveyPages, command.page)
      ? command.page
      : "";
  // 반품·이상·검사결과·품질: 기간을 넣거나 탭을 차례로 눌러 표를 읽는다
  async function readIssue() {
    const { start, end } = command;
    const out = { sets: [], steps: [] };
    if (issue === "returns" || issue === "exceptions") {
      let got = await inject(prepareSales, target, start, end, true);
      // 종료 시각이 0시로 들어가면 마지막 날이 빠지므로 다음 날 0시까지로 다시 고른다
      if (got.verified && /[~～].*\b00:00(:00)?\s*$/.test(got.value)) {
        const next = new Date(Date.parse(end) + 86400000);
        out.steps.push(...got.steps);
        got = await inject(
          prepareSales,
          target,
          start,
          next.toISOString().slice(0, 10),
          true,
        );
      }
      out.steps.push(...got.steps);
      out.value = got.value;
      if (!got.verified) {
        lastShape = { calendar: got.calendar, value: got.value };
        throw Error("issueDates · " + (got.value || got.steps.join(" / ")));
      }
    }
    // tabs: 고른 탭만(검사결과·품질). 없으면 모든 탭
    const tabs = (issueTabs[issue] || [["", ""]]).filter(
      ([tab]) => !command.tabs || command.tabs.includes(tab),
    );
    if (!tabs.length) throw Error("issueTab");
    for (const [tab, label, from, to] of tabs) {
      let got, page;
      // 앞 탭의 표가 남은 채 읽었으면 탭을 다시 누르고 읽는다
      for (let i = 0; i < 3; i++) {
        if (label) {
          got = await inject(selectTab, label);
          if (!got.ok) throw Error("issueTab · " + tab);
        }
        page = await inject(scrapeStock, target, true);
        const col = page.head.findIndex((h) => /^品质分/.test(h));
        const stale =
          (got?.expect != null &&
            got.expect !== (page.total || page.rows.length)) ||
          (to &&
            page.rows.some((r) => {
              const score = parseFloat(r[col]);
              return score < from - 0.1 || score > to + 0.1;
            }));
        if (!stale) break;
        out.steps.push(tab + " 다시 읽기");
        await wait(2000);
      }
      const { head, rows, total, diag } = page;
      if (got?.expect != null && got.expect !== (total || rows.length))
        throw Error(
          "issueTab · " + tab + " " + (total || rows.length) + "/" + got.expect,
        );
      out.sets.push({ tab, head, rows, total, end: diag?.end || "" });
    }
    return out;
  }
  if (issue || Object.hasOwn(agentPages, action)) {
    const page = issue ? surveyPages[issue] : agentPages[action];
    if ((await path()) !== shipping) {
      await chrome.tabs.update(tabId, { url: shipping });
      await ready();
    }
    // 상품 목록 등에서 막 돌아온 화면은 메뉴가 늦게 그려지므로 몇 번 다시 시도한다
    const menu = async (act, who) => {
      for (let i = 0; ; i++) {
        try {
          return await inject(storeMenu, act, who);
        } catch (e) {
          if (i >= 3) throw e;
          await wait(2000);
          if (i === 1) {
            await chrome.tabs.update(tabId, { url: shipping });
            await ready();
          }
        }
      }
    };
    // agentseller 화면에서 판매점 바꾸기: 실패해도 멈추지 않고 결과만 알린다(서버가 SKC로 다시 확인)
    async function switchAgent(page) {
      try {
        let got = await inject(storeMenu, "switch", target);
        if (got.switching) {
          await wait(3000);
          for (let i = 0; i < 40; i++) {
            await wait(500);
            const p = await path();
            if (p === page) break;
            if (p?.startsWith(agent) && i % 10 === 5)
              await chrome.tabs.update(tabId, { url: page });
          }
          await wait(1500);
          got = await inject(storeMenu, "read", null);
        }
        return {
          ok: got.current === target,
          current: got.current,
          names: got.names,
        };
      } catch (e) {
        let top = "";
        try {
          top = await inject(topBar);
        } catch {}
        return { ok: false, error: e.message, top };
      }
    }
    let info = await menu("switch", target);
    if (info.switching) {
      await wait(2500);
      await ready();
      info = await menu("read", null);
    }
    if (info.current !== target) throw Error("wrongStore");
    await chrome.tabs.update(tabId, { url: page });
    let entered = 0;
    for (let i = 0; i < 100; i++) {
      await wait(500);
      const p = await path();
      if (p === page && !page.startsWith(agent)) {
        // 다른 판매점의 자료를 읽지 않도록 화면 위의 이름을 확인한다
        if (!(await inject(headStore, target)).ok) throw Error("issueStore");
        return { ...(await readIssue()), storeOk: true };
      }
      if (p === page) {
        // agentseller는 판매자 센터의 판매점 전환을 따라오지 않으므로 여기서도 바꾼다
        let agentStore = await switchAgent(page);
        // 화면이 늦게 떠 판매점 메뉴를 못 열었으면 화면을 새로 열고 다시 시도한다
        for (let k = 0; issue && agentStore.error && k < 2; k++) {
          await chrome.tabs.update(tabId, { url: page });
          await wait(3000);
          for (let n = 0; n < 40 && (await path()) !== page; n++)
            await wait(500);
          agentStore = await switchAgent(page);
        }
        if (issue) {
          if (!agentStore.ok)
            throw Error(
              "agentStore · " + (agentStore.current || agentStore.error || ""),
            );
          return { ...(await readIssue()), storeOk: true };
        }
        const out =
          action === "goods"
            ? await inject(readGoods, target)
            : action === "stock"
              ? // 판매점이 다르면 몇 분씩 읽지 않고 바로 알린다
                agentStore.current && !agentStore.ok
                ? {}
                : await inject(scrapeStock, target)
              : await inject(
                  prepareSales,
                  target,
                  command.start || "",
                  command.end || "",
                );
        return { ...out, agentStore };
      }
      if (p?.startsWith(agent + "auth/") && entered < 2 && i % 8 === 4) {
        entered++;
        await inject(enterAgent);
      } else if (p?.startsWith(agent) && p !== page && i % 10 === 9)
        await chrome.tabs.update(tabId, { url: page });
    }
    throw Error("agentLogin");
  }
  // 날짜별 수집의 다음 날: 표가 전날 체크한 행을 옛 값째로 기억하므로 화면을 새로 열고 조회한다
  if (action === "salesPeriod") {
    if ((await path()) !== salesPage) throw Error("tab");
    await chrome.tabs.update(tabId, { url: salesPage });
    await wait(1200);
    for (let i = 0; i < 60 && (await path()) !== salesPage; i++)
      await wait(500);
    if ((await path()) !== salesPage) throw Error("agentLogin");
    return inject(prepareSales, command.target, command.start, command.end);
  }
  if (action === "salesExport") {
    if ((await path()) !== salesPage) throw Error("tab");
    return inject(exportSales);
  }
  if (action === "goodsExport") {
    if ((await path()) !== goodsList) throw Error("tab");
    return inject(exportGoods);
  }
  if ((await path()) !== shipping) throw Error("tab");
  if (action === "confirm") return inject(confirmExport, command.info);
  if (action === "details")
    return inject(
      scrapeRows,
      command.count || 0,
      command.skip || [],
      command.pkg !== false,
    );
  // 이미 연 목록에서 다음 페이지로 넘긴다(판매점은 1페이지에서 확인했다)
  if (action === "page") lastShape = null;
  if (action === "page")
    return inject(prepareExport, command.exportIt !== false, command.page);
  if (action !== "prepare" && action !== "visit") throw Error("action");
  let info = await inject(storeMenu, "switch", target);
  if (info.switching) {
    await wait(2500);
    await ready();
    // Reload the list after a switch so previous store rows cannot be exported.
    await chrome.tabs.update(tabId, { url: shipping });
    await wait(1200);
    await ready();
    info = await inject(storeMenu, "read", null);
  } else {
    // 보고 있던 쪽이나 옛 목록이 아니라 최신 목록의 첫 쪽을 받도록 다시 연다
    await chrome.tabs.update(tabId, { url: shipping });
    await wait(1200);
    await ready();
  }
  if (info.current !== target) throw Error("wrongStore");
  return inject(prepareExport, action === "prepare");
}
// 웹 화면에서 수집할 때: 이 컴퓨터의 로컬 앱에 요청을 대신 보낸다.
// 로컬 앱에 admin으로 로그인돼 있어야 저장되고, 정해 둔 주소로만 보낸다.
const localApp = "http://127.0.0.1:4318";
const webApp = "https://temu.ros2sin2026.workers.dev";
const localPaths =
  /^\/api\/(me|latest|log|stats|accounts(\/(check|diag))?|chrome|details|sync|(products|sales)(\/watch)?|stock|issues)$/;
const calls = new Map(); // 답을 기다리는 요청
async function callLocal(command) {
  const { action, call, path, method, headers, body, file } = command;
  if (action === "localAbort") {
    calls.get(call)?.controller.abort();
    calls.delete(call);
    return { ok: true };
  }
  if (action === "localBody") {
    const { res } = calls.get(call) || {};
    if (!res) throw Error("local");
    try {
      return { text: await res.text() };
    } finally {
      calls.delete(call);
    }
  }
  if (!localPaths.test(path)) throw Error("path");
  const controller = new AbortController();
  const res = await fetch(localApp + path, {
    method: method || "GET",
    headers,
    body:
      file == null ? body : Uint8Array.from(atob(file), (c) => c.charCodeAt(0)),
    credentials: "include",
    signal: controller.signal,
  });
  calls.set(call, { res, controller });
  return { status: res.status };
}
chrome.runtime.onMessage.addListener((command, sender, reply) => {
  if (!sender.tab || ![localApp, webApp].includes(sender.origin)) return;
  const toLocal = /^local/.test(command?.action);
  if (toLocal && sender.origin !== webApp) return;
  (toLocal ? callLocal(command) : run(command, sender)).then(
    (data) => reply({ data }),
    (e) => reply({ error: e.message }),
  );
  return true;
});
