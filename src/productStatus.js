// 商品基础信息의 상태 값 (엑셀 모듈 없이 화면에서 쓰도록 분리)
export const PRODUCT_STATUS = {
  在售中: ["ON_SALE", "판매 중"],
  未发布到站点: ["UNPUBLISHED", "미게시"],
  "已下架/已终止": ["ENDED", "판매 종료"],
};
export const PRODUCT_ORDER = ["ON_SALE", "UNPUBLISHED", "ENDED"];
export const PRICE_STATUS = {
  已生效: "확정",
  待卖家确认: "확인 대기",
  已作废: "폐기",
};
