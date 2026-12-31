export const I18N = {
  ko: {
    title: "Temu 판매 관리",
    // 웹 화면에서 수집할 때(확장 프로그램 → 관리자 Mac의 로컬 앱)
    bridge: {
      off: "연결 안 됨",
      needed:
        "수집용 Mac의 Chrome에서 확장 프로그램(1.11.0 이상)과 로컬 앱이 연결돼 있어야 합니다.",
      title: "아직 이 화면에서 수집할 수 없습니다",
      checking: "로컬 앱을 확인하는 중입니다.",
      extension:
        "수집용 Mac의 Chrome으로 접속했는지 확인하세요. chrome://extensions에서 Temu 발송서 수집을 새로고침해 1.11.0 이상이 되면 이 탭도 새로고침하세요.",
      offline:
        "이 컴퓨터에서 로컬 앱이 꺼져 있습니다. 프로젝트 폴더에서 npm start를 실행한 뒤 이 화면으로 돌아오세요.",
      login:
        "이 컴퓨터의 로컬 앱에도 admin으로 로그인해야 합니다. 로그인한 뒤 이 화면으로 돌아오세요.",
      goLogin: "로컬 앱에 로그인",
      syncFailed: (e) =>
        "이 Mac에는 저장했지만 웹에 올리지 못했습니다. 수집 관리의 지금 싱크를 눌러 다시 올리세요. (" +
        e +
        ")",
    },
    dateEmpty: "연도. 월. 일.",
    dateText: (y, m, d) => y + ". " + m + ". " + d + ".",
    sections: {
      dashboard: "대시보드",
      orders: "발주 관리",
      inventory: "재고 관리",
      products: "상품 관리",
      sales: "매출 분석",
      issues: "반품·품질 관리",
      collection: "발주 수집",
      collectGoods: "상품 수집",
      collectSales: "매출 수집",
      collectStock: "재고 수집",
      collectBatch: "일괄 수집",
      collectStats: "수집 통계",
      collectGroup: "수집 관리",
      admin: "관리자 센터",
      accounts: "계정 보기",
      export: "엑셀 다운로드",
      noViews: "볼 수 있는 메뉴가 없습니다. 관리자에게 권한을 요청하세요.",
    },
    goodsAt: "최근 저장",
    goodsFile: "파일",
    goodsNone: "아직 없음",
    goodsNotes: [
      "판매점마다 판매자 센터에서 판매점을 바꾼 뒤 상품 목록(agentseller.temu.com/goods/list)에서 下载查询结果를 눌러 엑셀을 받습니다.",
      "받은 엑셀의 SKC가 그 판매점 발송서와 겹치는지 확인한 뒤에만 저장합니다. 이전 파일과 같으면 다시 저장하지 않습니다.",
      "계정 이름을 누르면 그 계정의 상품 관리로 갑니다. 엑셀을 직접 올리려면 판매점 줄의 상품 엑셀 올리기를 누르세요.",
    ],
    stockV: {
      stateLabel: "재고 상황",
      state: { urgent: "긴급", other: "기타", good: "양호" },
      stateCap: {
        urgent: "3일 이하 · 재고 0",
        other: "3일 초과~7일",
        good: "7일 초과",
      },
      collecting: "재고 수집 중…",
      hint: "판매점마다 재고 화면(sku-sale-out)의 표를 끝까지 읽어 저장합니다. 상품이 많으면 몇 분 걸립니다.",
      needsExt: "확장 프로그램(1.9.0 이상)이 연결돼 있어야 쓸 수 있습니다.",
      collected: (list) =>
        "재고 수집 완료 · " +
        list
          .map(
            (d) =>
              `${d.name} ${d.rows}행` +
              (d.total ? ` (화면 표시 ${d.total}건)` : ""),
          )
          .join(" · "),
      read: "읽은 행",
      none: "아직 재고 자료가 없습니다.",
      how: "수집 관리 → 재고 수집에서 판매점을 골라 수집하세요.",
      go: "재고 수집으로 가기",
      rowsN: (n) => `${n}행`,
      unit: "행",
      search: "상품명 · SKC · SKU · 옵션 검색",
      product: "상품",
      stock: "재고",
      today: "오늘 판매",
      sales7: "7일 판매",
      sales30: "30일 판매",
      days: "판매 가능 일수",
      chartBy: "도표 기준",
      pending: "발송 대기 발주",
      skuCount: "SKU 수",
      noPending: "발송 대기 발주 없는 SKU",
      dayN: (n) => `${n}일`,
      bandTitle: "판매 가능 일수별 SKU 수",
      bandCap: "누르면 그 구간의 SKU만 봅니다.",
      d1: "1일 이하",
      d3: "1일 초과~3일",
      d7: "3일 초과~7일",
      more: "7일 초과",
      jointTitle: (n) => `재고 · 판매 · 발송 대기 함께 보기 · SKU ${n}개`,
      jointCap:
        "막대마다 단위가 달라 길이를 따로 잽니다. 머리글을 누르면 그 기준으로 정렬합니다. SKU를 누르면 아래 표에서 펼쳐집니다.",
      coverTitle: "수집 범위",
      coverCap:
        "판매 중 SKU 가운데 이 재고 화면에 나온 수입니다. 나머지 SKU의 재고는 여기에 없습니다.",
      rawNote:
        "행을 누르면 판매자 화면에서 읽은 모든 칸이 원문 그대로 펼쳐집니다.",
      notes: [
        "이 화면에는 엑셀 내보내기가 없어 표를 직접 읽습니다(agentseller.temu.com 의 sku-sale-out).",
        "표 안의 SKC·SKU 번호가 그 판매점 것인지 확인한 뒤에만 저장합니다.",
        "수집하는 동안 판매자 센터 탭을 조작하지 마세요.",
      ],
    },
    salesV: {
      none: "아직 매출 자료가 없습니다.",
      how: "수집 관리 → 매출 수집에서 기간을 고르고 수집하세요. 마케팅 데이터(活动商品明细)를 SPU별로 보여 줍니다.",
      go: "매출 수집으로 가기",
      period: "기간",
      rowsN: (n) => `${n}개 SPU`,
      amount: "활동 거래액",
      qty: "활동 판매량",
      uv: "총 방문자",
      clickUv: "클릭 방문자",
      payUv: "결제 방문자",
      ctr: "클릭 전환율",
      cvr: "결제 전환율",
      dayCharts: "날짜별 거래액 · 판매량 · 방문자 · 결제 방문자",
      byDay: "날짜별",
      date: "날짜",
      daySum: (n) => `합계 (${n}일)`,
      noDailyHow:
        "지금까지 받은 매출 엑셀은 기간 합계라 날짜로 나눌 수 없습니다. 매출 수집에서 '매일 데이터로 수집'을 체크하고 받으면 여기에 날짜별 도표와 표가 나옵니다.",
      dayMode: (n) => `${n}일 수집됨`,
      allDays: "전체",
      clearDay: (d) => `${d} 하루만 보는 중 · 기간 전체 보기`,
      noneInTerm: "이 기간에 수집한 날짜가 없습니다.",
      noDaily: "날짜별로 보려면 하루씩 나눠 받은 자료가 필요합니다.",
      gotDays: (n) => `${n}일 자료`,
      dayTitle: (m) => `날짜별 ${m}`,
      dayCap:
        "막대를 누르면 아래 카드·도표·표가 모두 그날 자료로 바뀝니다. 다시 누르면 고른 기간 전체로 돌아갑니다.",
      notYet: "미수집",
      partNote: "* 아직 받지 않은 계정이 있는 날짜입니다.",
      chartBy: "도표 기준",
      noBars: "이 기준으로 보여 줄 자료가 없습니다.",
      mixedCur:
        "통화가 서로 다른 계정이 섞여 있어 거래액을 비교할 수 없습니다.",
      pairTitle: (n) => `거래액 · 판매량 · 방문자 함께 보기 · 상품 ${n}개`,
      pairCap:
        "막대마다 단위가 달라 길이를 따로 잽니다. 머리글을 누르면 그 기준으로 정렬합니다. 상품을 누르면 상품 정보가 열립니다.",
      sortBy: "정렬",
      topBy: "상위 5개 기준",
      kind: "도표 모양",
      bar: "가로 막대",
      col: "수직 막대",
      colCap:
        "단위가 서로 달라, 색마다 그 지표의 가장 큰 값을 가득 찬 높이로 잡았습니다. 같은 색끼리 비교하세요. 옆으로 스크롤하면 모두 보입니다.",
      pie: "원형",
      pieCap: (m) =>
        `${m} 상위 5개 상품과 나머지의 비중입니다. 세 원에서 같은 색은 같은 상품입니다.`,
      restN: (n) => `나머지 ${n}개`,
      perUnit: "개당 거래액",
      funnelTitle: "방문에서 결제까지",
      funnelCap:
        "상품별 방문자를 더한 값이라 같은 사람이 여러 번 셀 수 있습니다.",
      stepRate: "다음 단계로",
      byAccount: (m) => `계정별 ${m}`,
      product: "상품",
      unit: "개",
      search: "상품명 · SPU · SKC 검색",
      cur: { CNY: "위안", USD: "달러", EUR: "유로", KRW: "원" },
      spuHint: "눌러서 상품 관리의 상품 정보 보기",
      spuTitle: "상품 정보",
      spuFrom: "상품 관리",
      spuNone:
        "상품 관리에 이 SPU의 상품 정보가 없습니다. 수집 관리 → 상품 수집에서 이 판매점의 상품 정보를 받아 오세요.",
      spuSales: "매출",
      skcN: (n) => `SKC ${n}개`,
      skuN: (n) => `SKU ${n}개`,
      close: "닫기",
      notes: [
        "하루씩 받은 자료를 고른 기간만큼 더해 보여 줍니다. 기간 합계로 받은 파일은 쓰지 않습니다. 여러 날의 방문자는 날마다 더한 값이라 같은 사람이 여러 번 셀 수 있습니다.",
        "활동 거래액은 마케팅 데이터 원본의 통화(¥, 위안)입니다.",
        "SPU ID를 누르면 상품 관리의 상품 정보(SKC·SKU·신고가)를 팝업으로 보여 줍니다.",
        "상품명은 상품 기본정보와 SPU ID로 맞춘 제목을 쓰고, 없으면 마케팅 데이터의 商品信息를 씁니다.",
        "합계 결제 전환율은 결제 방문자 합 ÷ 총 방문자 합입니다.",
      ],
    },
    login: {
      title: "Temu 로그인 ID",
      hint: "새 ID로 판매자 센터에 로그인한 Chrome에서 ID를 적고 판매점을 읽어 확인한 뒤 등록하세요. 비밀번호는 받지 않습니다. 수집은 지금 Chrome에 로그인된 ID의 판매점만 합니다.",
      id: "로그인 ID",
      read: "현재 로그인된 판매점 읽기",
      reading: "판매점 읽는 중… 로그인 화면이 나오면 로그인하세요(최대 4분)",
      found: (id, n) => `${id}(으)로 등록할 판매점 ${n}개가 맞는지 확인하세요.`,
      save: "등록",
      cancel: "취소",
      saved: (id) => `로그인 ID ${id} 등록 완료`,
      survey: "새 화면 구조 읽기",
      surveyHint:
        "반품·이상·검사결과·품질 화면의 구조를 읽어 이 Mac에만 저장합니다(약 2~3분).",
      surveying: (n) => `화면 구조 읽는 중 · ${n}`,
      surveyed: (failed) =>
        failed
          ? `화면 구조 저장 완료 · 열지 못한 화면 ${failed}개`
          : "화면 구조 저장 완료",
      errors: {
        loginNew:
          "등록되지 않은 로그인입니다. 발주 수집 화면의 'Temu 로그인 ID'에서 먼저 등록하세요.",
        loginChanged:
          "이 로그인 ID의 판매점 목록이 등록된 것과 다릅니다. 판매점이 바뀌었다면 'Temu 로그인 ID'에서 같은 ID로 다시 등록하세요.",
        loginUsed:
          "이미 다른 로그인 ID에 등록된 판매점이 있습니다. 지금 Chrome에 로그인된 ID를 확인하세요.",
        loginWrong:
          "지금 Chrome에 로그인된 ID가 이 계정의 ID가 아니라서 수집하지 않았습니다. 이 계정의 ID로 판매자 센터에 로그인한 뒤 다시 수집하세요.",
        loginOther:
          "이 ID에 등록된 판매점과 하나도 겹치지 않습니다. 지금 Chrome에 로그인된 ID를 확인하세요.",
        loginId: "로그인 ID를 확인하세요.",
        loginWait:
          "4분 안에 로그인되지 않아 멈췄습니다. 판매자 센터에 로그인한 뒤 다시 누르세요.",
        semi: "이 ID의 판매점이 모두 半托管이라 등록할 판매점이 없습니다. 지금은 半托管 판매점을 수집하지 않습니다.",
        otherLogin:
          "지금 로그인된 ID의 판매점이 아니라 건너뛰었습니다. 해당 ID로 로그인한 뒤 수집하세요.",
        menu: "판매자 센터에서 판매점 전환 메뉴를 찾지 못했습니다. 로그인 상태를 확인하세요.",
        stores: "판매점 목록을 읽지 못했습니다.",
        page: "발송서 목록을 열지 못했습니다. 판매자 센터 로그인을 확인하세요.",
        path: "확장 프로그램이 이전 버전입니다. chrome://extensions에서 새로고침(1.19.1)하세요.",
        serverOld:
          "서버가 이전 버전입니다. 터미널에서 Ctrl+C 후 npm start로 다시 띄워 주세요.",
      },
    },
    pages: {
      label: "페이지 수",
      info: (n) =>
        n === 1
          ? "1페이지만 · 판매점마다 최대 100건"
          : `1~${n}페이지 · 판매점마다 최대 ${n * 100}건`,
      failed: ({ page, error }) =>
        `${page}페이지부터 받지 못했습니다. 앞 페이지는 저장돼 있습니다. (` +
        ({
          pager: "다음 페이지 버튼을 찾지 못했습니다",
          pageSame: "페이지가 넘어가지 않았습니다",
          pageDialog: "앞 페이지의 내보내기 창이 닫히지 않았습니다",
          action: "확장 프로그램을 1.15.0으로 새로고침하세요",
          "Unexpected row count": "받은 엑셀이 화면의 페이지와 달랐습니다",
        }[error] || error) +
        ")",
    },
    stats: {
      numbers: {
        title: "판매점별 수치 비교",
        form: "도표 형태",
        forms: { pie: "원형", bar: "막대", line: "선형" },
        share: "비중",
        charts: {
          sku: ["상품 수", "SKU 기준", "등록한 달까지 누적 SKU"],
          shipments: ["발주 수", "받은 발송서", "생성일별 발송서"],
          stock: ["재고 수", "창고 내 가용 재고", "수집한 날의 가용 재고"],
          qtyDay: ["판매 수량", "하루 평균", "날짜별"],
          amountDay: ["매출액", "하루 평균", "날짜별"],
          uvDay: ["방문자 수", "하루 평균", "날짜별"],
        },
        columns: [
          "SPU",
          "SKC",
          "SKU",
          "발송서",
          "받은 날",
          "판매 수량",
          "매출액",
          "방문자",
          "SKU",
          "수량",
        ],
        dayCount: (n) => `${n}일`,
        over: (n) => `매출을 받은 ${n}일의 평균`,
        none: "없음",
        total: "합계",
        note: "매출은 하루씩 받은 날만 더한 활동(마케팅) 매출입니다. 받은 날 수가 판매점마다 달라 원형과 막대는 하루 평균으로 비교합니다. 선형은 날짜별 값이고, 받지 않은 날은 선이 끊깁니다. 재고는 재고 수집 화면에 나온 SKU만의 수량이며 전체 상품의 재고가 아닙니다.",
      },
      coverage: "계정별 데이터 현황",
      history: "전체 수집 내역",
      kinds: {
        orders: "발주",
        details: "SKC·SKU 매칭",
        goods: "상품",
        sales: "매출",
        stock: "재고",
      },
      kind: "종류",
      period: "데이터 기간",
      basis: {
        orders: "생성일",
        goods: "등록일",
        sales: "판매일",
        stock: "수집일",
      },
      from: "시작일",
      to: "마지막 날",
      amount: "자료",
      detail: "상세",
      lastAt: "최근 수집",
      times: "횟수",
      check: "확인할 점",
      none: "수집 안 함",
      noMatch: "상품 매칭 필요",
      shipments: (n) => `발송서 ${n}건`,
      linked: (n) => `상품 매칭 ${n}건`,
      days: (n) => `${n}일치`,
      missing: (n) => `${n}일 빠짐`,
      totalsOnly: "기간 합계만 있음",
      sku: (n) => `SKU ${n}개`,
      skc: (n) => `SKC ${n}개`,
      ago: (n) => (n ? `${n}일 전` : "오늘"),
      note: "발주 기간은 받은 발송서의 생성일 범위입니다. 그 사이의 발송서를 모두 받았다는 뜻은 아닙니다. 매출은 하루씩 받은 날짜 기준이며, 빠진 날짜는 처음 받은 날부터 어제까지 셉니다. 상품은 가장 최근 엑셀에 든 상품의 등록일 범위이고, 재고는 가장 최근에 화면을 읽은 날의 자료입니다.",
      allStores: "모든 판매점",
      empty: "조건에 맞는 수집 내역이 없습니다.",
      loading: "수집 내역을 읽는 중…",
      failed:
        "수집 내역을 읽지 못했습니다. 로컬 앱의 admin 로그인을 확인하세요.",
      broken: "읽지 못함",
      more: (n) => `더 보기 (${n}건 남음)`,
    },
    autoSync: {
      title: "자동 싱크 (수집 후 웹에 올리기)",
      all: "전체 계정",
      now: "지금 싱크",
      nowHint: "수집하지 않고 체크한 계정의 자료를 바로 웹에 올립니다.",
      hint: "수집이 끝나면 체크한 계정의 자료를 웹에 자동으로 올립니다. 체크를 푼 계정은 웹에 있던 자료가 그대로 남습니다.",
      setup:
        "웹 주소가 없어 자동 싱크를 쓸 수 없습니다. .env에 CLOUD_URL을 적고 로컬 앱을 다시 시작하세요.",
      saveFailed: (e) => "자동 싱크 설정을 저장하지 못했습니다. (" + e + ")",
      status: {
        running: () => "웹에 올리는 중…",
        done: (at) =>
          at + " 웹에 올림 · 웹 화면에는 1분쯤 뒤에 보일 수 있습니다.",
        skipped: (at) =>
          at + " 수집 · 자동 싱크가 꺼진 계정이라 웹에 올리지 않았습니다.",
        failed: () => "웹에 올리지 못했습니다. 위의 안내를 확인하세요.",
      },
    },
    issue: {
      kind: "종류",
      tab: "탭",
      kinds: {
        returns: "반품",
        exceptions: "이상",
        qc: "검사결과",
        quality: "품질",
      },
      collect: {
        returns: "반품 수집",
        exceptions: "이상 수집",
        qc: "검사결과 수집",
        quality: "품질 수집",
      },
      tabs: {
        抽检不合格: "불합격",
        抽检完成: "합격(검사 완료)",
        "品质分＜60": "60점 미만",
        "60≤品质分＜70": "60~70점",
        "70≤品质分＜90": "70~90점",
        "90≤品质分≤100": "90점 이상",
      },
      cols: {
        退货包裹号: "반품 포장번호",
        运单号: "운송장 번호",
        退货子仓: "반품 창고",
        退货子仓地址: "반품 창고 주소",
        状态: "상태",
        "退货数量(件)": "반품 수량",
        退货方式: "반품 방식",
        快递支付方式: "택배비 지불",
        物流商: "물류사",
        打包完成时间: "포장 완료",
        出库时间: "출고 시간",
        备货单号: "발주 번호",
        异常类型: "이상 유형",
        差异件数: "차이 수량",
        一级类目名称: "대분류",
        末级类目名称: "소분류",
        反馈时间: "접수 시간",
        对接运营: "담당 운영자",
        凭证: "증빙",
        仓端处理方式: "창고 처리 방식",
        商品信息: "상품 정보",
        "SKU 信息": "SKU 정보",
        最新抽检时间: "최근 검사 시간",
        品质分: "품질 점수",
        售后问题: "A/S 문제",
        负向评价类型: "부정 평가 유형",
        建议优化方案: "개선 제안",
        品质售后率: "품질 A/S율",
        品质售后次数: "품질 A/S 수",
        尺码售后率: "사이즈 A/S율",
        尺码售后次数: "사이즈 A/S 수",
        评价数: "평가 수",
        评价均分: "평균 평점",
        合身情况: "착용감",
        负向评价关键词: "부정 평가 키워드",
      },
      collecting: (what) => `${what} 수집 중…`,
      collected: (list) =>
        "수집 완료 · " + list.map((d) => `${d.name} ${d.rows}행`).join(" · "),
      none: "아직 수집한 자료가 없습니다.",
      go: "일괄 수집으로 가기",
      zero: "이 조건의 자료가 0건입니다.",
      search: "표 안의 글자 검색",
      an: {
        list: "수집한 목록",
        bandPick: "목록에서 볼 점수 구간",
        result: "결과",
        allBands: "전체",
        notYet: "수집 안 함",
        short: (tab, n, total) =>
          `${tab} 화면의 ${total.toLocaleString("ko-KR")}건 가운데 ${n.toLocaleString("ko-KR")}건만 수집했습니다.`,
        noFail:
          "불합격을 아직 수집하지 않아 분석을 보여 줄 수 없습니다. 일괄 수집에서 불합격을 체크해 수집하세요.",
        topOf: (n, all) => `${all}개 가운데 많은 순서로 ${n}개`,
        more: (n) => `${n}개 모두 보기`,
        less: "10개만 보기",
        gapNote: "* 표시한 날은 아직 수집하지 않았습니다.",
        time: {
          day: (what) => `날짜별 ${what}`,
          month: (what) => `월별 ${what}`,
        },
        packs: "포장 수",
        qty: "반품 수량",
        warehouses: "반품 창고 수",
        warehouse: "반품 창고",
        waiting: "출고 전",
        waitingNote: "상태가 출고 완료가 아닌 포장",
        carrier: "주 물류사",
        exceptions: "이상 건수",
        orders: "관련 발주 수",
        types: "이상 유형 수",
        type: "이상 유형",
        handling: "창고 처리 방식",
        fails: "불합격 건수",
        failProducts: "불합격 상품 수",
        failOrders: "불합격 발주 수",
        repeat: "반복 불합격 상품",
        repeatNote: "2건 이상 불합격한 상품",
        recent: "최근 30일 불합격",
        recentNote: "수집한 날 기준",
        undated: (n) => `검사 시간이 없는 ${n}건 제외`,
        skus: "SKU 수",
        product: "상품",
        products: "상품 수",
        category: "카테고리",
        share: "비중",
        last: "최근 날짜",
        lastCheck: "최근 검사일",
        band: "구간",
        state: "상황",
        score: "평균 점수",
        cases: "품질 A/S 수",
        rate: "상품별 A/S율 평균",
        stars: "평균 평점",
        problem: "가장 많은 문제",
        bands: {
          urgent: "품질 나쁨 · 판매 제한 위험 높음",
          warn: "품질 낮음 · 빨리 개선 필요",
          other: "보통 · 평가와 A/S 확인",
          good: "좋음 · 계속 유지",
        },
        reviews: "평가 수",
        pieBy: "원형 도표로 볼 값",
        pies: {
          count: "상품 수",
          cases: "품질 A/S 수",
          reviews: "평가 수",
          issues: "주요 문제 횟수",
        },
        pieNote:
          "평균 점수, A/S율, 평점은 구간끼리 더할 수 없어 아래 표에서만 보여 줍니다.",
        byBand: "점수 구간별 상품 수",
        bandCap: "구간을 누르면 아래 문제와 목록이 그 구간만 남습니다.",
        byProblem: "주요 품질 문제",
        problemCap: "상품마다 화면에 나온 주요 문제의 횟수 합",
        byStore: "판매점별 건수",
        byWarehouse: "창고별 반품 수량",
        byCarrier: "물류사별 반품 수량",
        byType: "이상 유형별 건수",
        byCategory: "카테고리별 건수",
        byProduct: "상품별 불합격 건수",
        rowsCap: "단위: 건",
        qtyCap: "단위: 개",
        packedCap: "포장 완료일 기준",
        reportedCap: "접수일 기준",
        checkedCap: "최근 검사일 기준",
        facts: {
          returns: "반품 상황 분석표",
          exceptions: "이상 상황 분석표",
          qc: "불합격 상황 분석표",
          quality: "품질 구간별 상황 분석표",
          stores: "판매점별 구간 상품 수",
        },
        factsCap: {
          returns: "창고별 · 반품 수량이 많은 순서",
          exceptions: "이상 유형별 · 건수가 많은 순서",
          qc: "상품별 · 불합격이 많은 순서. 2건 이상은 빨간색입니다.",
          quality: "평균 평점은 평가 수를 반영한 값입니다.",
          stores: "단위: 개",
        },
        values: {
          "入库异常/实物不符/混码/错款":
            "실물 불일치 / 사이즈 섞임 / 다른 상품",
          "入库异常/商品原因/商品内包装破损": "상품 원인 / 내부 포장 파손",
          退货: "반품",
          沙发替换零件: "소파 교체 부품",
          庭院家具椅垫: "야외 가구 방석",
          床垫: "매트리스",
          薄床垫: "얇은 매트리스",
          椅垫: "의자 방석",
          "Damaged or unusable goods": "파손·사용 불가",
          "Item description discrepancy": "상품 설명과 다름",
          "Damage during transit (outer packaging intact)":
            "배송 중 파손(겉포장 정상)",
          "Undersized or too short": "크기가 작거나 짧음",
          "Oversized or too long": "크기가 크거나 긺",
          "Some items missing/damaged": "일부 누락·파손",
        },
      },
      errors: {
        issueDates: "화면에 기간이 들어가지 않아 저장하지 않았습니다.",
        issueTab: "탭이 바뀐 것을 확인하지 못해 저장하지 않았습니다.",
        issueTabs: "탭별 자료가 서로 맞지 않아 저장하지 않았습니다.",
        issueShort: "저장했지만 화면에 표시된 건수보다 적게 읽었습니다.",
        issueStore: "화면의 판매점이 달라 저장하지 않았습니다.",
      },
    },
    batch: {
      what: "수집할 항목",
      stores: "판매점",
      mode: "발주 수집 방식",
      go: (k, n) => `선택한 ${k}개 항목 일괄 수집 · 판매점 ${n}개`,
      running: "일괄 수집 중…",
      hint: "체크한 항목을 위에서부터 차례로 수집합니다. 하나가 실패해도 다음 항목을 계속합니다. 매출은 기간 합계 하나만 받고, 매일 데이터로 수집을 켜면 하루씩 받으며 이미 받은 날짜는 건너뜁니다. 수집 중에는 판매자 센터 탭을 건드리지 마세요.",
      range: "기간은 1일 이상 31일 이하로 고르세요.",
      state: {
        wait: "대기",
        run: "수집 중",
        ok: "완료",
        bad: "확인 필요",
        skip: "실행 안 함",
        none: "수집 내역 없음",
      },
      recent: "최근 수집 내역",
      savedAt: (at) => `저장된 최근 자료 · ${at}`,
    },
    orderErrors: {
      "Unexpected row count":
        "받은 엑셀이 화면에 보이는 쪽과 달라 저장하지 않았습니다",
    },
    salesC: {
      period: "기간",
      lastN: (n) => `최근 ${n}일`,
      custom: "직접 선택",
      from: "시작일",
      to: "종료일",
      daily: "매일 데이터로 수집 (하루씩 나눠 받기)",
      dailyHint:
        "기간을 하루씩 나눠 따로 받습니다. 매출 엑셀에는 날짜가 없어 이렇게 받아야 날짜별로 볼 수 있습니다.",
      dailyInfo: (n) =>
        `하루씩 최대 ${n}번 내려받습니다. 이미 받은 날짜는 건너뜁니다.`,
      dailyMax: "날짜별 수집은 한 번에 31일까지 할 수 있습니다.",
      dailyDays: "날짜별 수집일",
      totalInfo:
        "기간 합계 엑셀 하나만 받습니다. 이 자료는 매출 분석에 나오지 않습니다. 매출 분석에서 보려면 위 칸을 체크하세요.",
      gapTitle: (n) => `빠진 날짜 ${n}일`,
      gapN: (n) => `${n}일`,
      gapGo: (n) => `빠진 날짜만 수집 (${n}번 내려받기)`,
      gapNone: (a, b) => `${a} ~ ${b} · 매일 데이터가 모두 있습니다.`,
      rows: "행 수",
      times: "수집 횟수",
      collecting: "매출 수집 중…",
      collectAll: (n) => `${n}개 판매점 모두 수집`,
      collectSome: (n) => `선택한 ${n}개 판매점 수집`,
      hint: "판매점마다 마케팅 데이터에서 기간을 넣고 조회한 뒤 500개씩 보기로 바꾸고 批量导出数据를 눌러 엑셀을 받습니다.",
      collected: (list) =>
        "매출 수집 완료 · " +
        list
          .map((d) =>
            d.days == null
              ? `${d.name} ${d.rows}행`
              : `${d.name} ${d.days}일 받음` +
                (d.skipped ? `, ${d.skipped}일은 이미 있음` : "") +
                (d.empty ? `, ${d.empty}일은 자료 없음` : ""),
          )
          .join(" · "),
      notes: [
        "판매점마다 판매자 센터에서 판매점을 바꾼 뒤 마케팅 데이터(agentseller.temu.com/main/act/data-full)를 엽니다.",
        "기간 입력 → 조회 → 한 페이지 500개 → 批量导出数据 순서로 누릅니다. 받은 엑셀은 collections/로그인 ID/sales에 기간과 함께 저장합니다.",
        "엑셀 안의 SKC·SKU 번호가 그 판매점 것인지 확인한 뒤에만 저장합니다. 다른 판매점 번호가 더 많으면 저장하지 않습니다.",
        "매출 엑셀은 고른 기간의 합계이고 날짜 열이 없습니다. 날짜별로 보려면 '매일 데이터로 수집'을 체크하세요.",
      ],
    },
    soon: "준비 중",
    pick: "엑셀 파일 선택",
    hint: "계정마다 Temu에서 받은 发货单 엑셀(.xlsx)을 한꺼번에 선택하거나 여기로 끌어다 놓으세요. 파일은 이 브라우저 안에서만 읽습니다.",
    dateTitle: "생성일별 발송서",
    dateCap: "막대를 누르면 그 날짜의 발송서만 봅니다.",
    cityTitle: "도시별 입고 창고",
    cityCap: "옅은 막대는 전체, 진한 막대는 현재 필터에 맞는 건수입니다.",
    typeTitle: "창고 유형",
    search: "발송서·WB 번호 · 송장번호 · 창고명 · 상품 검색",
    reset: "필터 초기화",
    thS: "상태",
    thN: "발송서 번호",
    thC: "생성 시각",
    thW: "입고 창고",
    thT: "유형",
    thTr: "송장번호",
    checkAll: "보이는 발송서 모두 선택",
    exportBtn: (n) => "엑셀 다운로드" + (n ? ` (${n}건)` : ""),
    exportHint: "표 맨 앞 칸에서 발송서를 체크하세요.",
    exportFailed: "엑셀을 만들지 못했습니다.",
    exportName: (day, n) => `발주관리_${day}_${n}건.xlsx`,
    exportCols: [
      "상태",
      "계정",
      "판매점",
      "발송서 번호",
      "备货单号(WB)",
      "상품",
      "옵션",
      "SKC ID",
      "SKU ID",
      "수량",
      "생성 시각",
      "입고 창고",
      "유형",
      "송장번호",
      "택배사(추정)",
    ],
    thWb: "备货单号(WB)",
    thPd: "상품",
    prodPageTag: "화면",
    prodPage:
      "상품 기본정보에 없어 판매자 화면에서 읽은 이름입니다. 상품 관리에서 이 계정의 상품 엑셀을 올리면 맞춰집니다.",
    prodSheet: "상품 기본정보 엑셀과 맞춘 단계(SKU · SKC · SPU)",
    thSkc: "SKC ID",
    thSku: "SKU ID",
    thQ: "수량",
    prodUnknown: "상품명 미확인",
    thCg: "택배사(추정)",
    note1:
      "원본의 发货时间 열은 전 행이 같은 값으로 내려와 내보내기 시각으로 보고 표에서 뺐습니다.",
    note2:
      "택배사는 송장번호 형태로 추정한 값이며, 추정할 수 없는 건은 비워 두었습니다.",
    note3:
      "상태 카드와 도표의 막대는 모두 필터입니다. 여러 개를 함께 고를 수 있고, 다시 누르면 풀립니다.",
    note4:
      "송장번호 옆 숫자는 같은 송장으로 묶인 발송서 건수입니다. 송장번호를 누르면 묶음만 볼 수 있습니다.",
    note5:
      "발송서 번호가 같은 행은 첫 행만 남기고 뺍니다. 뺀 건수는 맨 위 파일 정보에 표시됩니다.",
    note7:
      "상품·수량은 수집할 때 발송서 목록 화면에서 읽어 FH 번호로 짝지은 값입니다. 상품명은 상품 기본정보(SKC ID)가 있으면 그 이름을 씁니다. 상품 칸에 마우스를 올리면 화면에서 읽은 원문이 보입니다.",
    all: "전체",
    fold: "접기",
    unfold: "펼치기",
    thA: "계정",
    acctName: "계정 이름",
    acctDel: "이 계정 삭제",
    sampleTag: " (예시)",
    acctN: (n) => `계정 ${n}개 통합`,
    files: (n) => `외 ${n - 1}개 수집본 누적`,
    lastAt: (at, n) => `최근 수집 ${at}` + (n ? ` · ${n}회 누적` : ""),
    collectBtn: {
      download: "다운로드만",
      skc: "다운로드 + SKC 매칭",
      sku: "다운로드 + SKC·SKU 매칭",
      skcOnly: "SKC 매칭만",
      skuOnly: "SKC·SKU 매칭만",
      pkgOnly: "SKU 매칭만",
    },
    pkgMatched: (list) =>
      `${list.length}개 판매점 SKU 매칭 완료 · 包裹详情에서 SKU를 새로 읽은 발송서 ${list.reduce((n, d) => n + (d.read || 0), 0)}건` +
      " · 이미 SKU가 있는 발송서는 건너뛰었습니다.",
    matchedOnly: (list) =>
      `${list.length}개 판매점 매칭 완료 · 화면에서 읽은 발송서 ${list.reduce((n, d) => n + (d.read || 0), 0)}/${list.reduce((n, d) => n + (d.expected || 0), 0)}건` +
      (list.some((d) => d.wrongShop)
        ? ` · 店铺名称가 다른 행 ${list.reduce((n, d) => n + (d.wrongShop || 0), 0)}건 제외`
        : "") +
      " · 저장된 발송서와 연결된 건수는 수집 관리의 계정 줄에서 확인하세요.",
    collectHint: {
      download: "발송서 엑셀만 내려받습니다. 가장 빠릅니다.",
      skc: "엑셀을 받은 뒤 목록 화면에서 상품명·SKC·수량을 읽어 FH 번호로 매칭합니다.",
      sku: "SKC 매칭에 더해 발송서마다 包裹详情을 열어 SKU까지 읽습니다. 처음에는 판매점당 1~2분 더 걸립니다.",
      skcOnly:
        "엑셀은 받지 않고 목록 화면에서 상품명·SKC·수량만 읽어, 이미 저장된 발송서와 FH 번호로 연결합니다.",
      skuOnly:
        "엑셀은 받지 않고 목록 화면과 包裹详情에서 SKC·SKU를 읽어, 이미 저장된 발송서와 FH 번호로 연결합니다.",
      pkgOnly:
        "엑셀도 목록 화면 정보도 다시 저장하지 않고, SKU가 아직 없는 발송서의 包裹详情만 열어 SKU를 채웁니다.",
    },
    collectNeedsExt: "확장 프로그램(자동 수집)이 연결돼 있어야 쓸 수 있습니다.",
    linked: (a, b) => `상품 정보 매칭 ${a}/${b}건`,
    collected: (list) => {
      const same = list.filter((d) => d.unchanged).length,
        sum = (k) => list.reduce((n, d) => n + (d[k] || 0), 0);
      return (
        `${list.length}개 판매점 수집 완료${list.some((d) => d.pages > 1) ? ` · 받은 발송서 ${list.reduce((n, d) => n + d.raw.length, 0)}건` : ""} · 신규 ${sum("added")}건 · 상태 변경 ${sum("changed")}건` +
        (same ? ` · 변경 없음 ${same}곳(저장 안 함)` : "") +
        (list.some((d) => d.missing)
          ? ` · 상품 정보 매칭 ${list.reduce((n, d) => n + d.raw.length - (d.missing?.length || 0), 0)}/${list.reduce((n, d) => n + d.raw.length, 0)}건`
          : "") +
        (list.some((d) => d.wrongShop)
          ? ` · 店铺名称가 다른 행 ${list.reduce((n, d) => n + (d.wrongShop || 0), 0)}건 제외`
          : "") +
        (list.some((d) => d.missing?.length)
          ? ` · 매칭 안 된 발송서: ${list
              .flatMap((d) => d.missing || [])
              .slice(0, 3)
              .join(", ")}`
          : "")
      );
    },
    hist: {
      title: "수집 내역",
      none: "아직 수집 내역이 없습니다.",
      at: "수집 일시",
      rows: "받은 건수",
      added: "신규",
      changed: "상태 변경",
      total: "누적",
      file: "파일",
      note: "신규는 이전 수집본에 없던 발송서, 상태 변경은 이전보다 상태가 바뀐 발송서 수입니다. 첫 수집은 모두 신규로 셉니다. 시각은 한국 시간입니다.",
    },
    note6:
      "파일 하나가 계정 하나로 들어갑니다. 같은 이름의 파일을 다시 넣으면 그 계정의 데이터만 새 파일로 바뀝니다. 계정을 고르면 이름을 바꾸거나 삭제할 수 있고, 예시 데이터는 첫 파일을 넣으면 사라집니다.",
    unit: "건",
    normal: "일반",
    none: "없음",
    sum: "합계",
    noneDay: "해당 없음",
    file: "파일",
    created: "생성일",
    noLoaded: "아직 불러온 파일이 없습니다.",
    days: {
      range: "생성일 범위",
      from: "시작일",
      to: "종료일",
      all: "전체",
      today: "오늘",
      yesterday: "어제",
      d7: "최근 7일",
      d30: "최근 30일",
      view: "표 보기",
      byOrder: "발송서별",
      byDay: "날짜별",
      day: "생성일",
      count: "발송서",
      qty: "상품 수량",
      sum: (n) => `합계 · ${n}일`,
      missing: (n) =>
        `* 상품 수량을 아직 모르는 발송서 ${n}건은 수량에 들어 있지 않습니다.`,
    },
    dow: ["일", "월", "화", "수", "목", "금", "토"],
    totalN: (n) => `총 ${n}건`,
    dup: (n) => `중복 ${n}건 제외`,
    ym: (y, m) => `${y}년 ${m}월`,
    tipBar: (cur, all) => `현재 ${cur}건 / 전체 ${all}건`,
    share: (n) => `같은 송장의 발송서 ${n}건`,
    noMatch: "조건에 맞는 발송서가 없습니다. 필터를 줄여 보세요.",
    noFile: "위에서 엑셀 파일을 선택하면 발송서가 여기에 표시됩니다.",
    errNoHead:
      "发货单号 열을 찾지 못했습니다. Temu 发货单 목록 파일이 맞는지 확인해 주세요.",
    errMissing: "필요한 열이 없습니다: ",
    errNoRows: "데이터 행이 없습니다.",
    errLib:
      "엑셀 읽기 모듈을 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 페이지를 새로 고쳐 주세요.",
    errRead: "파일을 읽지 못했습니다. 다시 선택해 주세요.",
    alias: (no) => "계정" + no,
    bell: {
      title: "재고 부족 알림",
      unread: (n) => `안 읽은 알림 ${n}개`,
      count: (n) => `SKU ${n}개`,
      left: (stock, days) =>
        [
          stock != null && `재고 ${stock}개`,
          days != null && `판매 가능 ${days}일`,
        ]
          .filter(Boolean)
          .join(" · "),
      none: "재고가 부족한 상품이 없습니다.",
    },
    acctPick: {
      title: "계정 선택",
      all: "전체 합쳐 보기",
      other: "미등록 자료",
      stores: (n) => `판매점 ${n}개`,
      only: (name) => `${name}만 보기`,
      merge: (name) => `${name} 합쳐 보기`,
      hint: "이름을 누르면 그 계정만, 체크하면 합쳐서 봅니다.",
    },
    prod: {
      upload: "상품 엑셀 올리기",
      collect: "상품 정보 수집",
      collectAll: (n) => `${n}개 판매점 모두 수집`,
      collectSome: (n) => `선택한 ${n}개 판매점 수집`,
      collectOne: "이 판매점만 수집",
      pickAll: "모두 선택",
      collecting: "상품 정보 수집 중…",
      collectHint:
        "지금 로그인된 ID의 판매점을 차례로 바꿔 가며 상품 목록(agentseller goods/list)에서 下载查询结果로 엑셀을 받아 저장합니다.",
      collectNeedsExt:
        "확장 프로그램(1.6.0 이상)이 연결돼 있어야 쓸 수 있습니다.",
      collected: (list) =>
        `상품 정보 수집 완료 · ` +
        list
          .map(
            (d) =>
              `${d.name} SKU ${d.items?.length || 0}개` +
              (d.unchanged ? "(변경 없음)" : ""),
          )
          .join(" · "),
      collectFailed: (e) =>
        /^wrongStore/.test(e)
          ? "저장 안 함 · 다른 판매점의 상품 엑셀로 보입니다. agentseller 화면의 판매점을 확인하세요. (" +
            e +
            ")"
          : /^unverified/.test(e)
            ? "저장 안 함 · 이 판매점 상품인지 확인할 수 없습니다. 먼저 발송서 SKC 매칭을 한 번 하면 확인할 수 있습니다. (" +
              e +
              ")"
            : /^agentStore/.test(e)
              ? "agentseller 화면에서 이 판매점으로 바꾸지 못했습니다. (" +
                e +
                ")"
              : e === "stockEmpty"
                ? "재고 화면에서 읽은 행이 없어 저장하지 않았습니다. 그 화면에 자료가 보이는지 확인해 주세요."
                : e === "serverOld"
                  ? "서버가 이 기능 이전 버전입니다. 터미널에서 Ctrl+C 후 npm start로 다시 띄워 주세요."
                  : /^salesDates/.test(e)
                    ? "마케팅 데이터 화면에 요청한 날짜가 들어가지 않아 받지 않았습니다. 터미널의 '화면 기간' 줄을 알려 주세요."
                    : /^salesSame/.test(e)
                      ? "다른 기간과 내용이 똑같은 엑셀이라 저장하지 않았습니다. 날짜가 바뀌지 않은 채 받은 것으로 보입니다. (" +
                        e +
                        ")"
                      : /^salesDays/.test(e)
                        ? "일부 날짜를 받지 못했습니다. 다시 수집하면 빠진 날짜만 받습니다. (" +
                          e +
                          ")"
                        : e === "salesExtOld"
                          ? "확장 프로그램이 이전 버전입니다. chrome://extensions에서 새로고침(1.10.0)한 뒤 앱 탭도 새로고침해 주세요."
                          : e === "salesSelectAll" || e === "salesNoneSelected"
                            ? "마케팅 데이터 표에서 전체 선택 체크박스를 찾지 못했거나 선택된 행이 없어 내보내지 않았습니다. 그 기간에 자료가 있는지 확인해 주세요. (" +
                              e +
                              ")"
                            : e === "salesEmpty"
                              ? "받은 매출 엑셀이 머리글만 있고 자료가 0행이라 저장하지 않았습니다. 그 기간에 활동 매출이 없거나, 기간·조회가 적용되지 않았을 수 있습니다."
                              : e === "salesTimeout"
                                ? "5분 안에 매출 엑셀이 Downloads에 생기지 않았습니다. 批量导出数据가 바로 받아지지 않고 다운로드 목록으로 가는지 확인해 주세요."
                                : e === "salesButton"
                                  ? "마케팅 데이터 화면에서 批量导出数据 버튼을 찾지 못했습니다."
                                  : e === "agentLogin"
                                    ? "상품 목록을 열지 못했습니다. Chrome에서 agentseller.temu.com에 한 번 로그인해 주세요."
                                    : e === "goodsTimeout"
                                      ? "3분 안에 상품 엑셀이 Downloads에 생기지 않았습니다."
                                      : "상품 정보 수집 중단. 완료한 판매점은 저장돼 있습니다. (" +
                                        e +
                                        ")",
      pickAccount:
        "상품 엑셀은 수집 관리 → 상품 수집에서 판매점 줄의 버튼으로 올리세요.",
      none: (a) => `${a}의 상품 정보가 아직 없습니다.`,
      noneAll: "불러온 상품 정보가 없습니다.",
      how: "수집 관리 → 상품 수집에서 자동으로 수집하거나 상품 엑셀을 올리세요.",
      go: "상품 수집으로 가기",
      uploadHint:
        "판매자 센터에서 내보낸 商品基础信息.xlsx를 이 판매점의 상품 정보로 저장합니다.",
      summary: (g, n) => `상품 ${g}개 · SKU ${n}개`,
      unit: "개",
      search: "상품명 · SPU · SKC · SKU · 货号 · 옵션 검색",
      title: "상품",
      cat: "카테고리",
      no: "货号",
      opts: "SKU",
      view: "보기 방식",
      byskc: "상품(SKC)별",
      bysku: "SKU별",
      more: (n) => `외 ${n}개`,
      price: "신고가(CNY)",
      status: "상품 상태",
      dateTitle: (u) => `등록일별 상품 수 (${u})`,
      dateSum: (n) => `합계 ${n}개`,
      dateUnit: "도표 단위",
      month: "월별",
      day: "일별",
      dateCapMonth:
        "막대를 누르면 그 달에 등록한 상품만 봅니다. 고른 상태·카테고리·검색이 함께 적용됩니다.",
      dateCapDay:
        "가장 최근 등록일까지 31일입니다. 월별에서 달을 고른 뒤 일별을 누르면 그 달을 봅니다.",
      dateCapIn: (m) =>
        `${m}의 일별 등록 수입니다. 막대를 누르면 그날 등록한 상품만 봅니다.`,
      dateClear: (d) => `등록일 ${d} 해제 ✕`,
      created: "등록일",
      opt1: "옵션 1",
      opt2: "옵션 2",
      skuNo: "SKU 货号",
      priceSt: "신고가 상태",
      saved: (f) => `상품 정보 저장 완료 · ${f}`,
      failed:
        "상품 엑셀을 저장하지 못했습니다. 商品基础信息 파일인지 확인하세요.",
      notes: [
        "상품(SKC)별 보기는 1행이 SKC 하나이고, 행을 누르면 SKU별 옵션과 신고가가 펼쳐집니다. SKU별 보기는 SPU·SKC·SKU ID를 SKU 하나당 한 줄로 보여 줍니다.",
        "상태 카드는 필터입니다. 숫자는 상품(SKC) 수, 옆 숫자는 SKU 수입니다.",
        "판매 종료는 원본의 已下架/已终止입니다. 신고가는 원본 申报价格이며 판매가가 아닙니다.",
      ],
    },
    errParse: "엑셀 파일로 읽을 수 없습니다.",
  },
  zh: {
    title: "Temu 销售管理",
    bridge: {
      off: "未连接",
      needed:
        "需要在采集用 Mac 的 Chrome 中连接扩展程序（1.11.0 以上）和本机应用。",
      title: "暂时无法在此页面采集",
      checking: "正在检查本机应用。",
      extension:
        "请确认使用的是采集用 Mac 的 Chrome。在 chrome://extensions 中刷新 Temu 扩展程序至 1.11.0 以上，然后刷新此页面。",
      offline:
        "本机应用未启动。请在项目文件夹中运行 npm start，然后返回此页面。",
      login: "还需要在本机应用中以 admin 登录。登录后请返回此页面。",
      goLogin: "登录本机应用",
      syncFailed: (e) =>
        "已保存到此 Mac，但未能上传到网页版。请在采集管理中点击“立即同步”重试。(" +
        e +
        ")",
    },
    dateEmpty: "年/月/日",
    dateText: (y, m, d) => y + "/" + m + "/" + d,
    sections: {
      dashboard: "综合数据",
      orders: "发货单管理",
      inventory: "库存管理",
      products: "商品管理",
      sales: "销售分析",
      issues: "退货·品质管理",
      collection: "发货单采集",
      collectGoods: "商品采集",
      collectSales: "销售采集",
      collectStock: "库存采集",
      collectBatch: "批量采集",
      collectStats: "采集统计",
      collectGroup: "采集管理",
      admin: "管理中心",
      accounts: "查看店铺",
      export: "下载 Excel",
      noViews: "没有可查看的菜单，请联系管理员开通权限。",
    },
    goodsAt: "最近保存",
    goodsFile: "文件",
    goodsNone: "暂无",
    goodsNotes: [
      "每家店铺先在卖家中心切换店铺，再在商品列表（agentseller.temu.com/goods/list）点击下载查询结果。",
      "只有表格中的 SKC 与该店铺发货单相符时才保存；与上次相同则不重复保存。",
      "点击账号名称可进入该账号的商品管理。",
    ],
    stockV: {
      stateLabel: "库存状况",
      state: { urgent: "紧急", other: "其他", good: "良好" },
      stateCap: {
        urgent: "3 天以内 · 库存 0",
        other: "3~7 天",
        good: "超过 7 天",
      },
      collecting: "正在采集库存…",
      hint: "逐店读取库存页面（sku-sale-out）的完整表格并保存，商品较多时需要几分钟。",
      needsExt: "需要连接扩展程序（1.9.0 以上）。",
      collected: (list) =>
        "库存采集完成 · " +
        list.map((d) => `${d.name} ${d.rows} 行`).join(" · "),
      read: "读取行数",
      none: "暂无库存数据。",
      how: "请在采集管理 → 库存采集中选择店铺并采集。",
      go: "前往库存采集",
      rowsN: (n) => `${n} 行`,
      unit: " 行",
      search: "商品名 · SKC · SKU · 规格 搜索",
      product: "商品",
      stock: "库存",
      today: "今日销量",
      sales7: "近7天销量",
      sales30: "近30天销量",
      days: "可售天数",
      chartBy: "图表指标",
      pending: "待发货备货单",
      skuCount: "SKU 数",
      noPending: "无待发货备货单的 SKU",
      dayN: (n) => `${n} 天`,
      bandTitle: "按可售天数的 SKU 数",
      bandCap: "点击只看该区间的 SKU。",
      d1: "1 天以内",
      d3: "1~3 天",
      d7: "3~7 天",
      more: "7 天以上",
      jointTitle: (n) => `库存 · 销量 · 待发货对比 · SKU ${n} 个`,
      jointCap:
        "各列单位不同，条形长度分别计算。点击表头可排序，点击 SKU 可在下方表格展开。",
      coverTitle: "采集范围",
      coverCap: "在售 SKU 中出现在该库存页面的数量，其余 SKU 的库存不在此处。",
      rawNote: "点击行可展开从卖家页面读取的全部原文。",
      notes: [
        "该页面没有导出功能，因此直接读取表格。",
        "确认表格中的 SKC·SKU 属于该店铺后才保存。",
        "采集期间请不要操作卖家中心标签页。",
      ],
    },
    salesV: {
      none: "暂无销售数据。",
      how: "请在采集管理 → 销售采集中选择时间并采集。按 SPU 显示营销数据（活动商品明细）。",
      go: "前往销售采集",
      period: "时间",
      rowsN: (n) => `${n} 个 SPU`,
      amount: "活动成交额",
      qty: "活动销量",
      uv: "总访客数",
      clickUv: "点击访客数",
      payUv: "支付访客数",
      ctr: "访客点击转化率",
      cvr: "访客支付转化率",
      dayCharts: "每日成交额 · 销量 · 访客 · 支付访客",
      byDay: "按日期",
      date: "日期",
      daySum: (n) => `合计（${n} 天）`,
      noDailyHow:
        "目前下载的销售表格是整个时间段的合计，无法按日期拆分。在销售采集中勾选“按天采集每日数据”后，这里会显示每天的图表和表格。",
      dayMode: (n) => `已采集 ${n} 天`,
      allDays: "全部",
      clearDay: (d) => `仅显示 ${d} · 返回整个时间段`,
      noneInTerm: "该时间段内没有已采集的日期。",
      noDaily: "按日期查看需要逐日采集的数据。",
      gotDays: (n) => `${n} 天数据`,
      dayTitle: (m) => `每日${m}`,
      dayCap:
        "点击柱形，下方卡片、图表和表格都会切换为当天数据，再次点击恢复全部日期。",
      notYet: "未采集",
      partNote: "* 该日期仍有账号未采集。",
      chartBy: "图表指标",
      noBars: "该指标暂无数据。",
      mixedCur: "所选账号币种不同，无法比较成交额。",
      pairTitle: (n) => `成交额 · 销量 · 访客对比 · 商品 ${n} 个`,
      pairCap:
        "各列单位不同，条形长度分别计算。点击表头可排序，点击商品可查看商品信息。",
      sortBy: "排序",
      topBy: "前 5 名依据",
      kind: "图表类型",
      bar: "条形图",
      col: "柱形图",
      colCap:
        "单位不同，每种颜色以该指标最大值为满格，请在同色之间比较。横向滚动可查看全部。",
      pie: "饼图",
      pieCap: (m) =>
        `${m}前 5 名商品与其余商品的占比。三个图中相同颜色为同一商品。`,
      restN: (n) => `其余 ${n} 个`,
      perUnit: "单件成交额",
      funnelTitle: "从访问到支付",
      funnelCap: "按商品访客数相加，同一访客可能重复计算。",
      stepRate: "转化",
      byAccount: (m) => `各账号${m}`,
      product: "商品",
      unit: " 个",
      search: "商品名 · SPU · SKC 搜索",
      cur: { CNY: "元", USD: "美元", EUR: "欧元", KRW: "韩元" },
      spuHint: "点击查看商品管理中的商品信息",
      spuTitle: "商品信息",
      spuFrom: "商品管理",
      spuNone:
        "商品管理中没有该 SPU 的商品信息。请在采集管理 → 商品采集中获取该店铺的商品信息。",
      spuSales: "销售",
      skcN: (n) => `${n} 个 SKC`,
      skuN: (n) => `${n} 个 SKU`,
      close: "关闭",
      notes: [
        "将逐日采集的数据按所选时间段相加显示，不使用整段合计文件。",
        "活动成交额为营销数据原始币种（¥，元）。",
        "点击 SPU ID 可弹窗查看商品管理中的商品信息（SKC·SKU·申报价格）。",
      ],
    },
    login: {
      title: "Temu 登录账号",
      hint: "请在已用新账号登录卖家中心的 Chrome 中输入账号，读取并核对店铺后登记。无需密码。采集仅限当前 Chrome 登录账号的店铺。",
      id: "登录账号",
      read: "读取当前登录的店铺",
      reading: "正在读取店铺… 如出现登录页面请登录（最多 4 分钟）",
      found: (id, n) => `请核对要登记到 ${id} 的 ${n} 家店铺。`,
      save: "登记",
      cancel: "取消",
      saved: (id) => `登录账号 ${id} 已登记`,
      survey: "读取新页面结构",
      surveyHint:
        "读取退货、异常、质检、品质页面的结构，仅保存在本机（约 2~3 分钟）。",
      surveying: (n) => `正在读取页面结构 · ${n}`,
      surveyed: (failed) =>
        failed ? `页面结构已保存 · ${failed} 个页面未能打开` : "页面结构已保存",
      errors: {
        loginNew:
          "该登录账号尚未登记，请先在发货单采集页面的“Temu 登录账号”中登记。",
        loginChanged:
          "店铺列表与登记的不一致。如店铺有变动，请用同一账号重新登记。",
        loginWrong:
          "当前 Chrome 登录的不是此账号，未开始采集。请用此账号登录卖家中心后重试。",
        loginUsed:
          "有店铺已登记在其他登录账号下，请确认当前 Chrome 登录的账号。",
        loginOther:
          "与该账号已登记的店铺完全不同，请确认当前 Chrome 登录的账号。",
        loginId: "请检查登录账号。",
        loginWait: "4 分钟内未登录，已停止。请登录卖家中心后重试。",
        semi: "该账号的店铺均为半托管，没有可登记的店铺。目前不采集半托管店铺。",
        otherLogin: "不是当前登录账号的店铺，已跳过。请登录对应账号后采集。",
        menu: "未找到切换店铺菜单，请检查登录状态。",
        stores: "无法读取店铺列表。",
        page: "无法打开发货单列表，请检查卖家中心登录状态。",
        path: "扩展程序版本过旧，请在 chrome://extensions 中重新加载（1.19.1）。",
        serverOld: "服务器版本过旧，请按 Ctrl+C 后重新运行 npm start。",
      },
    },
    pages: {
      label: "页数",
      info: (n) =>
        n === 1
          ? "仅第 1 页 · 每家店铺最多 100 条"
          : `第 1~${n} 页 · 每家店铺最多 ${n * 100} 条`,
      failed: ({ page, error }) =>
        `从第 ${page} 页起未能采集，之前的页已保存。（` +
        ({
          pager: "未找到下一页按钮",
          pageSame: "页面未翻页",
          pageDialog: "上一页的导出窗口未关闭",
          action: "请将扩展程序更新至 1.15.0",
          "Unexpected row count": "下载的表格与当前页不一致",
        }[error] || error) +
        "）",
    },
    stats: {
      numbers: {
        title: "各店铺数据对比",
        form: "图表形式",
        forms: { pie: "饼图", bar: "柱状", line: "折线" },
        share: "占比",
        charts: {
          sku: ["商品数", "按 SKU", "截至创建月累计 SKU"],
          shipments: ["发货单数", "已采集的发货单", "按创建日"],
          stock: ["库存数", "仓内可用库存", "采集当天的可用库存"],
          qtyDay: ["销量", "日均", "按日"],
          amountDay: ["销售额", "日均", "按日"],
          uvDay: ["访客数", "日均", "按日"],
        },
        columns: [
          "SPU",
          "SKC",
          "SKU",
          "发货单",
          "采集天数",
          "销量",
          "销售额",
          "访客",
          "SKU",
          "数量",
        ],
        dayCount: (n) => `${n} 天`,
        over: (n) => `已采集 ${n} 天的平均`,
        none: "无",
        total: "合计",
        note: "销售为按日采集的活动（营销）销售合计。各店铺采集天数不同，饼图和柱状按日均比较。折线为每日数值，未采集的日期会断开。库存仅为库存采集页面中显示的 SKU 数量，不是全部商品的库存。",
      },
      coverage: "各账号数据情况",
      history: "全部采集记录",
      kinds: {
        orders: "发货单",
        details: "SKC·SKU 匹配",
        goods: "商品",
        sales: "销售",
        stock: "库存",
      },
      kind: "类型",
      period: "数据日期",
      basis: {
        orders: "创建日",
        goods: "上架创建日",
        sales: "销售日",
        stock: "采集日",
      },
      from: "开始日",
      to: "最后日",
      amount: "数据",
      detail: "详情",
      lastAt: "最近采集",
      times: "次数",
      check: "待确认",
      none: "未采集",
      noMatch: "需匹配商品",
      shipments: (n) => `发货单 ${n} 单`,
      linked: (n) => `已匹配商品 ${n} 单`,
      days: (n) => `共 ${n} 天`,
      missing: (n) => `缺少 ${n} 天`,
      totalsOnly: "仅有时间段合计",
      sku: (n) => `SKU ${n} 个`,
      skc: (n) => `SKC ${n} 个`,
      ago: (n) => (n ? `${n} 天前` : "今天"),
      note: "发货单日期为已采集发货单的创建日期范围，不代表期间的发货单已全部采集。销售按每日数据计算，缺少的日期从首次采集日算到昨天。商品为最近一次表格中商品的创建日期范围，库存为最近一次读取页面当天的数据。",
      allStores: "全部店铺",
      empty: "没有符合条件的采集记录。",
      loading: "正在读取采集记录…",
      failed: "无法读取采集记录，请检查本机应用的 admin 登录。",
      broken: "无法读取",
      more: (n) => `显示更多（剩余 ${n} 条）`,
    },
    autoSync: {
      title: "自动同步（采集后上传到网页版）",
      all: "全部账号",
      now: "立即同步",
      nowHint: "不采集，直接上传勾选账号的数据。",
      hint: "采集完成后自动上传勾选账号的数据。未勾选的账号在网页版保留原有数据。",
      setup:
        "未设置网页版地址，无法自动同步。请在 .env 中填写 CLOUD_URL 并重启本地应用。",
      saveFailed: (e) => "自动同步设置保存失败。(" + e + ")",
      status: {
        running: () => "正在上传到网页版…",
        done: (at) => at + " 已上传 · 网页版约 1 分钟后显示。",
        skipped: (at) => at + " 已采集 · 该账号未开启自动同步，未上传。",
        failed: () => "上传失败，请查看上方提示。",
      },
    },
    issue: {
      kind: "类别",
      tab: "标签",
      kinds: {
        returns: "退货",
        exceptions: "异常",
        qc: "抽检结果",
        quality: "品质",
      },
      collect: {
        returns: "退货采集",
        exceptions: "异常采集",
        qc: "抽检结果采集",
        quality: "品质采集",
      },
      tabs: {},
      cols: {},
      collecting: (what) => `正在采集${what}…`,
      collected: (list) =>
        "采集完成 · " + list.map((d) => `${d.name} ${d.rows} 行`).join(" · "),
      none: "暂无采集数据。",
      go: "前往批量采集",
      zero: "该条件下为 0 条。",
      search: "搜索表格内容",
      an: {
        list: "采集明细",
        bandPick: "明细显示的分数区间",
        result: "结果",
        allBands: "全部",
        notYet: "未采集",
        short: (tab, n, total) =>
          `${tab}：页面共 ${total} 条，仅采集 ${n} 条。`,
        noFail: "尚未采集抽检不合格，无法显示分析。请在批量采集中勾选。",
        topOf: (n, all) => `共 ${all} 项，显示前 ${n} 项`,
        more: (n) => `查看全部 ${n} 项`,
        less: "仅显示 10 项",
        gapNote: "* 该日期尚未采集。",
        time: { day: (what) => `每日${what}`, month: (what) => `每月${what}` },
        packs: "包裹数",
        qty: "退货数量",
        warehouses: "退货子仓数",
        warehouse: "退货子仓",
        waiting: "未出库",
        waitingNote: "状态不是已出库的包裹",
        carrier: "主要物流商",
        exceptions: "异常条数",
        orders: "相关备货单数",
        types: "异常类型数",
        type: "异常类型",
        handling: "仓端处理方式",
        fails: "不合格条数",
        failProducts: "不合格商品数",
        failOrders: "不合格备货单数",
        repeat: "多次不合格商品",
        repeatNote: "不合格 2 条及以上",
        recent: "近 30 天不合格",
        recentNote: "以采集日为准",
        undated: (n) => `不含无抽检时间的 ${n} 条`,
        skus: "SKU 数",
        product: "商品",
        products: "商品数",
        category: "类目",
        share: "占比",
        last: "最近日期",
        lastCheck: "最近抽检日",
        band: "区间",
        state: "情况",
        score: "平均品质分",
        cases: "品质售后次数",
        rate: "商品售后率均值",
        stars: "平均评分",
        problem: "最多的问题",
        bands: {
          urgent: "品质差，限售风险高",
          warn: "品质较差，请尽快优化",
          other: "品质一般，请关注评价和售后",
          good: "请继续提高品质",
        },
        reviews: "评价数",
        pieBy: "饼图指标",
        pies: {
          count: "商品数",
          cases: "品质售后次数",
          reviews: "评价数",
          issues: "主要问题次数",
        },
        pieNote: "平均分、售后率和评分不能相加，仅在下表显示。",
        byBand: "各品质分区间商品数",
        bandCap: "点击区间可筛选下方问题和明细。",
        byProblem: "主要品质问题",
        problemCap: "页面所示各商品主要问题次数合计",
        byStore: "各店铺条数",
        byWarehouse: "各子仓退货数量",
        byCarrier: "各物流商退货数量",
        byType: "各异常类型条数",
        byCategory: "各类目条数",
        byProduct: "各商品不合格条数",
        rowsCap: "单位：条",
        qtyCap: "单位：件",
        packedCap: "按打包完成日",
        reportedCap: "按反馈日",
        checkedCap: "按最新抽检日",
        facts: {
          returns: "退货情况分析表",
          exceptions: "异常情况分析表",
          qc: "不合格情况分析表",
          quality: "品质区间情况分析表",
          stores: "各店铺区间商品数",
        },
        factsCap: {
          returns: "按子仓，退货数量从多到少",
          exceptions: "按异常类型，条数从多到少",
          qc: "按商品，不合格从多到少。2 条及以上标红。",
          quality: "平均评分按评价数加权。",
          stores: "单位：个",
        },
        values: {},
      },
      errors: {
        issueDates: "页面未能设置日期，未保存。",
        issueTab: "未能确认标签已切换，未保存。",
        issueTabs: "各标签数据不一致，未保存。",
        issueShort: "已保存，但读取数量少于页面显示数量。",
        issueStore: "页面店铺不一致，未保存。",
      },
    },
    batch: {
      what: "采集项目",
      stores: "店铺",
      mode: "发货单采集方式",
      go: (k, n) => `批量采集所选 ${k} 项 · ${n} 家店铺`,
      running: "批量采集中…",
      hint: "按顺序采集勾选的项目，某一项失败时仍会继续下一项。销售默认只下载整个时间段的合计；勾选按天采集后逐日下载，已采集的日期会跳过。采集期间请勿操作卖家中心标签页。",
      range: "日期范围须为 1 至 31 天。",
      state: {
        wait: "等待",
        run: "采集中",
        ok: "完成",
        bad: "请确认",
        skip: "未执行",
        none: "暂无采集记录",
      },
      recent: "最近采集记录",
      savedAt: (at) => `已保存的最新数据 · ${at}`,
    },
    orderErrors: {
      "Unexpected row count": "下载的表格与当前页不一致，未保存",
    },
    salesC: {
      period: "时间",
      lastN: (n) => `近 ${n} 天`,
      custom: "自定义",
      from: "开始日期",
      to: "结束日期",
      daily: "按天采集每日数据",
      dailyHint:
        "将时间段拆成每天分别下载。销售表格中没有日期列，需这样采集才能按日期查看。",
      dailyInfo: (n) => `最多下载 ${n} 次，已采集的日期会跳过。`,
      dailyMax: "逐日采集一次最多 31 天。",
      dailyDays: "已采集天数",
      totalInfo:
        "只下载一份整段合计，不会显示在销售分析中。如需在销售分析中查看，请勾选上方选项。",
      gapTitle: (n) => `缺少 ${n} 天`,
      gapN: (n) => `${n} 天`,
      gapGo: (n) => `只采集缺少的日期（下载 ${n} 次）`,
      gapNone: (a, b) => `${a} ~ ${b} · 每日数据已齐全。`,
      rows: "行数",
      times: "采集次数",
      collecting: "正在采集销售数据…",
      collectAll: (n) => `采集全部 ${n} 家店铺`,
      collectSome: (n) => `采集所选 ${n} 家店铺`,
      hint: "每家店铺在营销数据中选择时间、查询、每页 500 条后点击批量导出数据。",
      collected: (list) =>
        "销售数据采集完成 · " +
        list.map((d) => `${d.name} ${d.rows} 行`).join(" · "),
      notes: [
        "每家店铺先在卖家中心切换店铺，再打开营销数据（agentseller.temu.com/main/act/data-full）。",
        "依次：输入时间 → 查询 → 每页 500 条 → 批量导出数据。表格保存在 collections/登录账号/sales。",
        "确认表格中的 SKC·SKU 属于该店铺后才保存。",
      ],
    },
    soon: "开发中",
    pick: "选择 Excel 文件",
    hint: "可一次选择各账号从 Temu 下载的发货单 Excel（.xlsx），或拖放到此处。文件仅在本浏览器内读取。",
    dateTitle: "按创建日期",
    dateCap: "点击柱形，只看该日期的发货单。",
    cityTitle: "按城市（收货仓库）",
    cityCap: "浅色条为全部，深色条为符合当前筛选的数量。",
    typeTitle: "仓库类型",
    search: "搜索发货单号 · 物流单号 · 仓库名",
    reset: "重置筛选",
    thS: "状态",
    thN: "发货单号",
    thC: "创建时间",
    thW: "收货仓库",
    thT: "类型",
    thTr: "物流单号",
    checkAll: "全选当前显示的发货单",
    exportBtn: (n) => "下载 Excel" + (n ? `（${n} 单）` : ""),
    exportHint: "请在表格最前列勾选发货单。",
    exportFailed: "无法生成 Excel。",
    exportName: (day, n) => `发货单_${day}_${n}单.xlsx`,
    exportCols: [
      "状态",
      "账号",
      "店铺",
      "发货单号",
      "备货单号(WB)",
      "商品",
      "规格",
      "SKC ID",
      "SKU ID",
      "数量",
      "创建时间",
      "收货仓库",
      "类型",
      "运单号",
      "快递公司(推测)",
    ],
    thWb: "备货单号(WB)",
    thPd: "商品",
    prodPageTag: "页面",
    prodPage:
      "商品基础信息中没有，显示的是从卖家页面读取的名称。上传该账号的商品表格后即可匹配。",
    prodSheet: "与商品基础信息匹配的层级（SKU · SKC · SPU）",
    thSkc: "SKC ID",
    thSku: "SKU ID",
    thQ: "数量",
    prodUnknown: "未识别商品名",
    thCg: "快递公司（推测）",
    note1: "原文件“发货时间”一列所有行的值相同，视为导出时间，未在表中显示。",
    note2: "快递公司根据物流单号的格式推测，无法推测的留空。",
    note3: "状态卡片和图表中的条形都是筛选器，可以多选，再次点击即可取消。",
    note4:
      "物流单号旁的数字是共用同一物流单号的发货单数量，点击物流单号可只看该组。",
    note5: "发货单号相同的行只保留第一行，去除的数量显示在顶部的文件信息中。",
    note7:
      "商品和数量是采集时从发货单列表页面读取并按 FH 单号匹配的。如有商品基础信息（SKC ID），使用其中的商品名。",
    all: "全部",
    fold: "收起",
    unfold: "展开",
    thA: "账号",
    acctName: "账号名称",
    acctDel: "删除此账号",
    sampleTag: "（示例）",
    acctN: (n) => `合并 ${n} 个账号`,
    files: (n) => `等 ${n} 次采集累计`,
    lastAt: (at, n) => `最近采集 ${at}` + (n ? ` · 累计 ${n} 次` : ""),
    collectBtn: {
      download: "仅下载",
      skc: "下载 + SKC 匹配",
      sku: "下载 + SKC·SKU 匹配",
      skcOnly: "仅 SKC 匹配",
      skuOnly: "仅 SKC·SKU 匹配",
      pkgOnly: "仅 SKU 匹配",
    },
    pkgMatched: (list) =>
      `${list.length} 家店铺 SKU 匹配完成 · 从包裹详情新读取 SKU 的发货单 ${list.reduce((n, d) => n + (d.read || 0), 0)} 单 · 已有 SKU 的发货单已跳过。`,
    matchedOnly: (list) =>
      `${list.length} 家店铺匹配完成 · 页面读取发货单 ${list.reduce((n, d) => n + (d.read || 0), 0)}/${list.reduce((n, d) => n + (d.expected || 0), 0)} 单`,
    collectHint: {
      download: "只下载发货单 Excel，最快。",
      skc: "下载后从列表页读取商品名·SKC·数量，按 FH 单号匹配。",
      sku: "在 SKC 匹配基础上逐个打开包裹详情读取 SKU，首次每家店铺多需 1~2 分钟。",
      skcOnly:
        "不下载 Excel，只从列表页读取商品名·SKC·数量，按 FH 单号关联已保存的发货单。",
      skuOnly:
        "不下载 Excel，从列表页和包裹详情读取 SKC·SKU，按 FH 单号关联已保存的发货单。",
      pkgOnly:
        "不下载 Excel，也不重新保存列表信息，只为还没有 SKU 的发货单打开包裹详情补充 SKU。",
    },
    collectNeedsExt: "需要连接扩展程序（自动采集）才能使用。",
    linked: (a, b) => `商品信息匹配 ${a}/${b} 单`,
    collected: (list) => {
      const same = list.filter((d) => d.unchanged).length,
        sum = (k) => list.reduce((n, d) => n + (d[k] || 0), 0);
      return (
        `${list.length} 家店铺采集完成${list.some((d) => d.pages > 1) ? ` · 共 ${list.reduce((n, d) => n + d.raw.length, 0)} 单` : ""} · 新增 ${sum("added")} 单 · 状态变化 ${sum("changed")} 单` +
        (same ? ` · ${same} 家无变化（未保存）` : "") +
        (list.some((d) => d.missing)
          ? ` · 商品信息匹配 ${list.reduce((n, d) => n + d.raw.length - (d.missing?.length || 0), 0)}/${list.reduce((n, d) => n + d.raw.length, 0)} 单`
          : "")
      );
    },
    hist: {
      title: "采集记录",
      none: "暂无采集记录。",
      at: "采集时间",
      rows: "获取条数",
      added: "新增",
      changed: "状态变化",
      total: "累计",
      file: "文件",
      note: "新增为之前没有的发货单，状态变化为状态有更新的发货单。首次采集全部计为新增。时间为韩国时间。",
    },
    note6:
      "一个文件对应一个账号。再次添加同名文件时，只替换该账号的数据。选中账号后可以改名或删除；添加第一个文件后示例数据会消失。",
    unit: "单",
    normal: "普通",
    none: "无",
    sum: "合计",
    noneDay: "无数据",
    file: "文件",
    created: "创建日期",
    noLoaded: "尚未载入文件。",
    days: {
      range: "创建日期范围",
      from: "开始日期",
      to: "结束日期",
      all: "全部",
      today: "今天",
      yesterday: "昨天",
      d7: "近 7 天",
      d30: "近 30 天",
      view: "表格视图",
      byOrder: "按发货单",
      byDay: "按日期",
      day: "创建日期",
      count: "发货单",
      qty: "商品数量",
      sum: (n) => `合计 · ${n} 天`,
      missing: (n) => `* 有 ${n} 张发货单的商品数量未知，未计入。`,
    },
    dow: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
    totalN: (n) => `共 ${n} 单`,
    dup: (n) => `已去除重复 ${n} 单`,
    ym: (y, m) => `${y}年${m}月`,
    tipBar: (cur, all) => `当前 ${cur} 单 / 全部 ${all} 单`,
    share: (n) => `同一物流单号的发货单 ${n} 单`,
    noMatch: "没有符合条件的发货单，请减少筛选条件。",
    noFile: "在上方选择 Excel 文件后，发货单会显示在这里。",
    errNoHead: "未找到“发货单号”列，请确认是否为 Temu 发货单列表文件。",
    errMissing: "缺少必要的列：",
    errNoRows: "没有数据行。",
    errLib: "无法加载 Excel 读取模块，请检查网络连接后刷新页面。",
    errRead: "无法读取文件，请重新选择。",
    alias: (no) => "账号" + no,
    bell: {
      title: "库存不足提醒",
      unread: (n) => `${n} 条未读通知`,
      count: (n) => `${n} 个 SKU`,
      left: (stock, days) =>
        [stock != null && `库存 ${stock}`, days != null && `可售 ${days} 天`]
          .filter(Boolean)
          .join(" · "),
      none: "暂无库存不足的商品。",
    },
    acctPick: {
      title: "选择账号",
      all: "全部合并",
      other: "未登记数据",
      stores: (n) => `${n} 家店铺`,
      only: (name) => `只看 ${name}`,
      merge: (name) => `合并查看 ${name}`,
      hint: "点击名称只看该账号，勾选可合并查看。",
    },
    prod: {
      upload: "上传商品 Excel",
      collect: "采集商品信息",
      collectAll: (n) => `采集全部 ${n} 家店铺`,
      collectSome: (n) => `采集所选 ${n} 家店铺`,
      collectOne: "仅采集此店铺",
      pickAll: "全选",
      collecting: "正在采集商品信息…",
      collectHint:
        "依次切换当前登录账号的店铺，在商品列表（agentseller goods/list）点击下载查询结果并保存。",
      collectNeedsExt: "需要连接扩展程序（1.6.0 以上）。",
      collected: (list) =>
        "商品信息采集完成 · " +
        list
          .map(
            (d) =>
              `${d.name} SKU ${d.items?.length || 0} 个` +
              (d.unchanged ? "（无变化）" : ""),
          )
          .join(" · "),
      collectFailed: (e) =>
        /^(wrongStore|unverified)/.test(e)
          ? "未保存 · 无法确认是该店铺的商品表格。(" + e + ")"
          : e === "agentLogin"
            ? "无法打开商品列表，请先在 Chrome 中登录 agentseller.temu.com。"
            : e === "goodsTimeout"
              ? "3 分钟内 Downloads 中没有出现商品表格。"
              : "商品信息采集停止，已完成的店铺已保存。(" + e + ")",
      pickAccount:
        "请在采集管理 → 商品采集中，用对应店铺行的按钮上传商品 Excel。",
      none: (a) => `${a} 暂无商品信息。`,
      noneAll: "尚未加载商品信息。",
      how: "请在采集管理 → 商品采集中自动采集或上传商品 Excel。",
      go: "前往商品采集",
      uploadHint:
        "将从卖家中心导出的 商品基础信息.xlsx 保存为该店铺的商品信息。",
      summary: (g, n) => `商品 ${g} 个 · SKU ${n} 个`,
      unit: " 个",
      search: "搜索商品标题 · SPU · SKC · SKU · 货号 · 规格",
      title: "商品",
      cat: "类目",
      no: "货号",
      opts: "SKU",
      view: "查看方式",
      byskc: "按商品(SKC)",
      bysku: "按 SKU",
      more: (n) => `等 ${n + 1} 个`,
      price: "申报价格(CNY)",
      status: "商品状态",
      dateTitle: (u) => `按创建日期的商品数 (${u})`,
      dateSum: (n) => `合计 ${n} 个`,
      dateUnit: "图表单位",
      month: "按月",
      day: "按日",
      dateCapMonth:
        "点击柱形只看该月创建的商品，同时应用所选状态、类目和搜索。",
      dateCapDay:
        "截至最近创建日期的 31 天。先在按月中选择月份再切换按日可查看该月。",
      dateCapIn: (m) => `${m} 每日创建数，点击柱形只看当天创建的商品。`,
      dateClear: (d) => `取消日期 ${d} ✕`,
      created: "创建时间",
      opt1: "规格 1",
      opt2: "规格 2",
      skuNo: "SKU 货号",
      priceSt: "申报价格状态",
      saved: (f) => `商品信息已保存 · ${f}`,
      failed: "无法保存商品 Excel，请确认是否为 商品基础信息 文件。",
      notes: [
        "每行是一个 SKC（颜色/规格组合），点击可展开各 SKU 的规格和申报价格。",
        "状态卡片可用于筛选。数字为商品(SKC)数，旁边为 SKU 数。",
      ],
    },
    errParse: "无法作为 Excel 文件读取。",
  },
};
