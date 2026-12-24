import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { chromium } from "playwright";
// 실제 마케팅 데이터 화면의 统计日期 달력처럼 만든 화면: 한 칸 입력, 두 달 달력, 연도 선택 칸과 월이 따로
const html = (yearInput) => `<style>.p{position:absolute;top:60px;width:560px}.h{display:flex;height:40px;align-items:center}
.m{width:240px;display:inline-block;margin:0 15px;vertical-align:top}td{width:32px;height:24px;text-align:center}</style>
<input placeholder="请选择"><input id="d" style="width:240px" value="2026-12-18 ~ 2026-12-24">
<button id="q">查询</button><button id="out">批量导出数据</button><div class="thead"><label><input type="checkbox" id="all"></label></div><input value="500 条/页">
<div id="pop" class="p" hidden><div><button>今日</button><button>近7天</button></div><div id="cal"></div><div><button id="ok">确认</button></div></div>
<table><tbody id="rows"></tbody></table>
<script>
let view=2026*12+10, pick=[]; window.queried=null;
const iso=(t)=>new Date(t).toISOString().slice(0,10);
const icon=(id)=>'<svg class="ic" id="'+id+'" width="14" height="14"><path d="M0 0h14v14H0z"/></svg>';
function month(k,i){const y=Math.floor(k/12),m=k%12,first=Date.UTC(y,m,1),lead=(new Date(first).getUTCDay()+6)%7;let t='';
 for(let r=0;r<6;r++){t+='<tr>';for(let c=0;c<7;c++){const x=first+(r*7+c-lead)*864e5;t+='<td data-d="'+iso(x)+'"><div><span>'+new Date(x).getUTCDate()+'</span></div></td>'}t+='</tr>'}
 const year=${yearInput}?'<input style="width:60px" value="'+y+'年">':'<span>'+y+'年</span>';
 return '<div class="m"><div class="h">'+(i?'':icon('prev'))+'<div>'+year+icon('y'+i)+'</div><span>'+(m+1)+'月</span>'+(i?'<span style="margin-left:auto"></span>'+icon('next'):'')+'</div><table><thead><tr><th>一</th></tr></thead><tbody>'+t+'</tbody></table></div>'}
function draw(){cal.innerHTML=month(view,0)+month(view+1,1);
 prev.onclick=()=>{view--;setTimeout(draw,60)};next.onclick=()=>{view++;setTimeout(draw,60)};
 cal.querySelectorAll('td').forEach(e=>e.onclick=()=>{if(pick.length>1)pick=[];pick.push(e.dataset.d);draw()})}
d.onclick=()=>{pop.hidden=false;draw()};
ok.onclick=()=>{if(pick.length===2){pick.sort();d.value=pick.join(' ~ ')}pop.hidden=true};
// 표는 늦게 바뀌고, 한 번 체크한 행은 조회를 다시 해도 옛 값째로 기억한다(실제 화면의 동작)
const kept=new Map();let data=[];
const load=(period,ms)=>setTimeout(()=>{data=[1,2,3].map(i=>({id:i,v:period+'#'+i}));
 rows.innerHTML=data.map(r=>'<tr><td><label><input type="checkbox" '+(kept.has(r.id)?'checked':'')+'></label></td><td>'+r.v+'</td></tr>').join('');
 rows.querySelectorAll('input').forEach((b,i)=>b.onchange=()=>{b.checked?kept.has(data[i].id)||kept.set(data[i].id,data[i]):kept.delete(data[i].id)})},ms);
load('default',300);
q.onclick=()=>{window.queried=d.value;load(d.value,3000)};
all.onchange=()=>rows.querySelectorAll('input').forEach(b=>{if(b.checked!==all.checked){b.checked=all.checked;b.onchange()}});
out.onclick=()=>window.exported?.([...kept.values()].map(r=>r.v));
</script>`;
const source = await readFile("extension/worker.js", "utf8");
const from = source.indexOf("async function prepareSales");
const fn = source.slice(from, source.indexOf("\n}\n", from) + 2);
test("picks the exact range in the marketing data calendar", async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    await Promise.all(
      [
        ["2026-12-17", "2026-12-23", true],
        ["2026-12-01", "2026-12-10", false],
        ["2026-11-30", "2026-12-05", true],
        ["2026-08-31", "2026-08-31", true],
        ["2025-12-30", "2026-01-02", false],
      ].map(async ([start, end, yearInput]) => {
        const page = await b.newPage();
        await page.setContent(html(yearInput));
        const out = await page.evaluate(`(${fn})("A","${start}","${end}")`);
        assert.equal(out.verified, true, JSON.stringify(out.steps));
        assert.equal(
          await page.evaluate(() => window.queried),
          start + " ~ " + end,
        );
      }),
    );
    // 달력이 안 열리면 기본 기간으로 조회하지 않는다
    const page = await b.newPage();
    await page.setContent(html(true));
    await page.evaluate(() => (document.getElementById("d").onclick = null));
    const out = await page.evaluate(`(${fn})("A","2026-12-01","2026-12-02")`);
    assert.equal(out.verified, false);
    assert.equal(await page.evaluate(() => window.queried), null);
  } finally {
    await b.close();
  }
});

test("collects consecutive days without carrying over the checked rows", async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const page = await b.newPage();
    const url = "https://agentseller.temu.com/main/act/data-full";
    await page.route("https://agentseller.temu.com/**", (r) =>
      r.fulfill({ contentType: "text/html; charset=utf-8", body: html(true) }),
    );
    const exported = [];
    await page.exposeFunction("exported", (rows) => exported.push(rows));
    await page.goto(url);
    let listener;
    let loading = false;
    const tab = () => ({ id: 1, windowId: 1, url: page.url(), status: loading ? "loading" : "complete" });
    vm.runInNewContext(source, {
      setTimeout,
      Map,
      chrome: {
        runtime: { onMessage: { addListener: (f) => (listener = f) } },
        tabs: {
          get: async () => tab(),
          update: async (_, { url }) => {
            loading = true;
            page.goto(url).finally(() => (loading = false));
          },
        },
        scripting: {
          executeScript: async ({ func, args }) => [
            { result: await page.evaluate(`(${func})(...${JSON.stringify(args)})`) },
          ],
        },
      },
    });
    const run = (command) =>
      new Promise((ok) =>
        listener(
          { tabId: 1, target: "A", ...command },
          { tab: { id: 9, windowId: 1 }, origin: "http://127.0.0.1:4318" },
          ok,
        ),
      );
    for (const d of ["2026-12-01", "2026-12-02"]) {
      const info = await run({ action: "salesPeriod", start: d, end: d });
      assert.equal(info.data?.verified, true, JSON.stringify(info));
      const out = await run({ action: "salesExport" });
      assert.equal(out.data?.selected, 3, JSON.stringify(out));
    }
    assert.deepEqual(
      exported,
      ["2026-12-01", "2026-12-02"].map((d) => [1, 2, 3].map((i) => `${d} ~ ${d}#${i}`)),
    );
  } finally {
    await b.close();
  }
});
