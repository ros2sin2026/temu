import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { chromium } from "playwright";
import { checkIssue } from "./src/issueSheet.js";

// 2027-01-01에 실제 화면에서 읽은 구조로 만든 모의 화면. kind와 endTime(달력이 넣는 종료 시각)만 바꾼다
const html = (
  kind,
  endTime,
  shop,
) => `<style>.p{position:absolute;top:60px;width:560px;background:#fff}.h{display:flex;height:40px;align-items:center}
.m{width:240px;display:inline-block;margin:0 15px;vertical-align:top}.m td{width:32px;height:24px;text-align:center}li{display:inline-block;padding:4px}</style>
<div>${shop}</div><nav><div class="TAB_tabItem_1">抽检完成</div></nav>
<div id="tabs"></div>
<input placeholder="时间类型" value="反馈时间"><input id="d" style="width:340px"><button id="q"><span>查询</span></button><button onclick="document.title='BAD'">创建自提单</button>
<div id="pop" class="p" hidden><div id="cal"></div><button id="ok">确认</button></div>
<table><thead id="hd"></thead></table><table><tbody id="rows"></tbody></table><div id="none"></div>
<ul class="PGT_outerWrapper_5"><li id="tot"></li><li class="PGT_sizeChanger_5"><div class="ST_outerWrapper_5 PGT_sizeSelect_5"><input readonly value="10"></div></li><li id="nums"></li><li class="PGT_next_5" id="nx">&gt;</li></ul>
<div id="drop"></div>
<script>
const kind='${kind}';let page=1,size=10,all=[],tab=0,view=2026*12+11,pick=[];
const iso=(t)=>new Date(t).toISOString().slice(0,10);
const make=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const bands=[[50,28],[60,27],[70,23],[90,0]];
const SETS={qc:[make(85,i=>['商品 SPU ID：5054551'+i,'SKU ID：50408944'+i,'WB26122139'+i,'2026-12-26 19:16:14','查看']),make(12,i=>['商品 SPU ID：7000000'+i,'SKU ID：80000000'+i,'WB99922139'+i,'2026-12-26 19:16:14','查看'])],
 quality:bands.map(([s,n],b)=>make(n,i=>['商品\\nSPU：\\n36393346'+b+i,(s+i/10).toFixed(1)]))};
const dated=(a,b)=>make(31,i=>'2026-12-'+String(i+1).padStart(2,'0')).filter(x=>x>=a.slice(0,10)&&x+' 12:00:00'<=b).map((x,i)=>['',String(i+1),'TGXJ2612308427'+x.slice(8),'已出库',x+' 12:00:00','明细']);
const HEADS={returns:['','序号','退货包裹号','状态','打包完成时间','操作'],exceptions:['序号','备货单号','反馈时间'],qc:['商品信息','SKU 信息','备货单号','最新抽检时间','操作'],quality:['商品信息','品质分']};
hd.innerHTML='<tr>'+HEADS[kind].map(h=>'<th>'+h+'</th>').join('')+'</tr>';
function draw(){const n=Math.max(1,Math.ceil(all.length/size));rows.innerHTML=all.slice((page-1)*size,page*size).map(r=>'<tr>'+r.map(c=>'<td>'+c.replace(/\\n/g,'<br>')+'</td>').join('')+'</tr>').join('');
 none.innerHTML=all.length?'':'<div>暂无数据</div>';tot.textContent=all.length?'共有 '+all.length+' 条':'';
 nums.innerHTML=make(n,i=>'<li class="PGT_pagerItem_5 '+(i+1===page?'PGT_pagerItemActive_5':'')+'">'+(i+1)+'</li>').join('');
 [...nums.children].forEach((e,i)=>e.onclick=()=>{page=i+1;setTimeout(draw,100)});nx.className='PGT_next_5 '+(page>=n?'PGT_disabled_5':'')}
nx.onclick=()=>{if(!/disabled/.test(nx.className)){page++;setTimeout(draw,100)}};
document.querySelector('.PGT_sizeSelect_5').onclick=()=>{drop.innerHTML='<ul>'+[10,20,50].map(n=>'<li role="option">'+n+'</li>').join('')+'</ul>';[...drop.querySelectorAll('li')].forEach(e=>e.onclick=()=>{size=+e.textContent;page=1;drop.innerHTML='';draw()})};
// 탭을 바꿔도 보던 페이지 번호가 남는 가장 나쁜 경우로 시험한다
function show(i){tab=i;drawTabs();setTimeout(()=>{all=SETS[kind][i];page=Math.min(page,Math.max(1,Math.ceil(all.length/size)));draw()},kind==='quality'&&i===2?7000:700)}
function drawTabs(){const names=kind==='qc'?['抽检不合格','抽检完成']:kind==='quality'?['品质分＜60分 商品数','60≤品质分＜70分 商品数','70≤品质分＜90分 商品数','90≤品质分≤100分 商品数'].map((t,i)=>'<div class="index-module__tabItemTitle___x">'+t.replace(' 商品数','')+'</div> 商品数 <b>'+bands[i][1]+'</b> <i>(x)</i>'):[];
 tabs.innerHTML=(kind==='quality'?'<div class="TAB_tabTopOuter_5"><div class="TAB_tabItem_5 TAB_active_5">品质分析</div></div>':'')+'<div class="TAB_tabTopOuter_5">'+names.map((t,i)=>'<div class="'+(kind==='qc'?'TAB_tabItem_5 '+(i===tab?'TAB_active_5':''):'index-module__tabItem___x')+'"><div>'+t+'</div></div>').join('')+'</div>';
 [...tabs.lastChild.children].forEach((e,i)=>e.onclick=()=>show(i))}
if(SETS[kind]){tab=kind==='quality'?1:0;show(tab)}else{const [a,b]=['2026-12-26 00:00:00','2027-01-01 23:59:59'];d.value=a+' ~ '+b;setTimeout(()=>{all=kind==='exceptions'?[]:dated(a,b);draw()},300)}
const ic=(id)=>'<svg id="'+id+'" width="14" height="14"><path d="M0 0h14v14H0z"/></svg>';
function month(k,i){const y=Math.floor(k/12),m=k%12,first=Date.UTC(y,m,1),lead=(new Date(first).getUTCDay()+6)%7;let t='';
 for(let r=0;r<6;r++){t+='<tr>';for(let c=0;c<7;c++){const x=first+(r*7+c-lead)*864e5;t+='<td data-d="'+iso(x)+'"><div>'+new Date(x).getUTCDate()+'</div></td>'}t+='</tr>'}
 return '<div class="m"><div class="h">'+(i?'':ic('prev'))+'<span>'+y+'年</span><span>'+(m+1)+'月</span>'+(i?'<span style="margin-left:auto"></span>'+ic('next'):'')+'</div><table><tbody>'+t+'</tbody></table></div>'}
function drawCal(){cal.innerHTML=month(view,0)+month(view+1,1);prev.onclick=()=>{view--;setTimeout(drawCal,60)};next.onclick=()=>{view++;setTimeout(drawCal,60)};
 cal.querySelectorAll('td').forEach(e=>e.onclick=()=>{if(pick.length>1)pick=[];pick.push(e.dataset.d);drawCal()})}
d.onclick=()=>{pick=[];pop.hidden=false;drawCal()};
ok.onclick=()=>{pick.sort();d.value=pick[0]+' 00:00:00 ~ '+pick[1]+' ${endTime}';pop.hidden=true};
q.onclick=()=>{const [a,b]=d.value.split(' ~ ');setTimeout(()=>{page=1;all=kind==='exceptions'?[]:dated(a,b);draw()},400)};
</script>`;
const source = await readFile(
  process.env.WORKER || "extension/worker.js",
  "utf8",
);
const urls = {
  returns: "https://seller.kuajingmaihuo.com/wms/stock-mgt/return-order-mgt",
  exceptions: "https://seller.kuajingmaihuo.com/wms/exception/notice",
  qc: "https://seller.kuajingmaihuo.com/wms/qc-detail",
  quality: "https://agentseller.temu.com/main/quality/dashboard",
};
// 확장 프로그램의 명령 처리를 그대로 돌린다. 판매점 메뉴만 이미 바뀐 것으로 답한다
async function collect(
  b,
  kind,
  { endTime = "23:59:59", shop = "A", menuFails = 0, ...period } = {},
) {
  const page = await b.newPage();
  await page.route(/^https:/, (r) =>
    r.fulfill({
      contentType: "text/html; charset=utf-8",
      body: Object.values(urls).includes(r.request().url())
        ? html(kind, endTime, shop)
        : "home",
    }),
  );
  await page.goto(
    "https://seller.kuajingmaihuo.com/main/order-manager/shipping-list",
  );
  let listener;
  let loading = false;
  vm.runInNewContext(source, {
    setTimeout,
    Map,
    Date,
    chrome: {
      runtime: { onMessage: { addListener: (f) => (listener = f) } },
      tabs: {
        get: async () => ({
          id: 1,
          windowId: 1,
          url: page.url(),
          status: loading ? "loading" : "complete",
        }),
        update: async (_, { url }) => {
          loading = true;
          page.goto(url).finally(() => (loading = false));
        },
      },
      scripting: {
        executeScript: async ({ func, args }) => [
          {
            result:
              func.name === "storeMenu"
                ? page.url() === urls.quality && menuFails-- > 0
                  ? { error: "menu" }
                  : { names: ["A"], current: "A" }
                : await page.evaluate(`(${func})(...${JSON.stringify(args)})`),
          },
        ],
      },
    },
  });
  const out = await new Promise((ok) =>
    listener(
      { action: "issue", page: kind, tabId: 1, target: "A", ...period },
      { tab: { id: 9, windowId: 1 }, origin: "http://127.0.0.1:4318" },
      ok,
    ),
  );
  assert.equal(await page.title(), ""); // 다른 버튼은 누르지 않는다
  await page.close();
  return JSON.parse(JSON.stringify(out)); // vm 안에서 만든 배열을 보통 배열로
}
const period = { start: "2026-12-05", end: "2026-12-20" };
const cases = {
  "검사결과: 두 탭을 모든 페이지까지 읽는다": async (b) => {
    const { data, error } = await collect(b, "qc");
    assert.equal(error, undefined);
    assert.deepEqual(
      data.sets.map((s) => [s.tab, s.rows.length, s.total]),
      [
        ["抽检不合格", 85, 85],
        ["抽检完成", 12, 12],
      ],
    );
    assert.equal(data.sets[0].head[2], "备货单号");
    assert.deepEqual(checkIssue("qc", data.sets), []);
  },
  "검사결과: 고른 탭(불합격)만 읽는다": async (b) => {
    const { data, error } = await collect(b, "qc", { tabs: ["抽检不合格"] });
    assert.equal(error, undefined);
    assert.deepEqual(
      data.sets.map((s) => [s.tab, s.rows.length]),
      [["抽检不合格", 85]],
    );
  },
  "품질: 점수 구간 네 탭을 읽고, 0건인 탭도 받는다": async (b) => {
    const { data, error } = await collect(b, "quality");
    assert.equal(error, undefined);
    assert.deepEqual(
      data.sets.map((s) => s.rows.length),
      [28, 27, 23, 0],
    );
    assert.deepEqual(checkIssue("quality", data.sets), []);
  },
  "품질: 고른 구간만 읽는다": async (b) => {
    const { data, error } = await collect(b, "quality", {
      tabs: ["70≤品质分＜90"],
    });
    assert.equal(error, undefined);
    assert.deepEqual(
      data.sets.map((s) => [s.tab, s.rows.length]),
      [["70≤品质分＜90", 23]],
    );
    assert.deepEqual(checkIssue("quality", data.sets), []);
  },
  "품질: 판매점 메뉴가 늦게 떠도 다시 시도한다": async (b) => {
    const tabs = ["60≤品质分＜70"];
    const late = await collect(b, "quality", { tabs, menuFails: 1 });
    assert.equal(late.error, undefined);
    assert.equal(late.data.sets[0].rows.length, 27);
  },
  "품질: 판매점 메뉴가 끝내 안 뜨면 읽지 않는다": async (b) => {
    const { error } = await collect(b, "quality", { menuFails: 9 });
    assert.match(error, /^agentStore/);
  },
  "반품: 고른 기간을 넣고 조회한다": async (b) => {
    const { data, error } = await collect(b, "returns", period);
    assert.equal(error, undefined);
    assert.equal(data.sets[0].rows.length, 16);
    assert.equal(data.value, "2026-12-05 00:00:00 ~ 2026-12-20 23:59:59");
  },
  "반품: 종료 시각이 0시로 들어가도 마지막 날을 빠뜨리지 않는다": async (b) => {
    const { data, error } = await collect(b, "returns", {
      ...period,
      endTime: "00:00:00",
    });
    assert.equal(error, undefined);
    assert.equal(data.sets[0].rows.length, 16);
  },
  "이상: 0건도 받는다": async (b) => {
    const { data, error } = await collect(b, "exceptions", period);
    assert.equal(error, undefined);
    assert.deepEqual(
      data.sets.map((s) => [s.rows.length, s.head.length]),
      [[0, 3]],
    );
  },
  "화면의 판매점이 다르면 읽지 않는다": async (b) => {
    assert.equal((await collect(b, "qc", { shop: "B" })).error, "issueStore");
  },
};
test("반품·이상·검사결과·품질 화면 읽기", { concurrency: true }, async (t) => {
  const b = await chromium.launch({
    channel: "chrome",
    // 가로채기가 빠져도 실제 사이트에는 접속하지 못하게 한다
    args: ["--host-resolver-rules=MAP * ~NOTFOUND"],
  });
  try {
    await Promise.all(
      Object.entries(cases).map(([name, run]) => t.test(name, () => run(b))),
    );
  } finally {
    await b.close();
  }
});
