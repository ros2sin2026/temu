#!/usr/bin/env python3
"""Temu 发货单(발송서) 엑셀 -> 프런트 분류용 JSON + 정리된 엑셀.

사용법:  python3 temu_normalize.py <원본.xlsx> [출력폴더]
출력:    <이름>.normalized.json, <이름>.정리.xlsx  (원본은 수정하지 않음)
"""
import collections
import json
import re
import sys
from pathlib import Path

import openpyxl
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

COLS = {
    "发货单号": "shipmentNo",
    "发货单创建时间": "createdAt",
    "发货时间": "shippedAt",
    "发货单状态": "statusRaw",
    "发货方式": "shipMethodRaw",
    "物流单号": "trackingNo",
    "收货仓库": "warehouseRaw",
}

# 원문 -> (코드, 한글, 진행순서, 진행중 여부)
STATUS = {
    "待装箱发货": ("TO_PACK", "포장·발송 대기", 1, True),
    "待仓库收货": ("IN_TRANSIT", "창고 입고 대기", 2, True),
    "已收货": ("RECEIVED", "입고 완료", 3, False),
    "已取消": ("CANCELLED", "취소", 9, False),
}
SHIP_METHOD = {"在线物流下单": ("ONLINE_LOGISTICS", "온라인 물류 접수")}
WH_TYPE = {"大件": ("BULKY", "대형"), "前置备货": ("PRE_STOCK", "전진 비축"), None: ("NORMAL", "일반")}
CITY_KO = {
    "肇庆": "자오칭", "南海": "난하이", "顺德": "순더", "高明": "가오밍", "三水": "싼수이",
    "东莞": "둥관", "增城": "쩡청", "江门": "장먼", "清远": "칭위안",
}
# 송장번호 형태 -> (그룹코드, 택배사 추정). 추정이 불확실하면 None.
CARRIER_RULES = [
    (r"^KY\d+$", "KY", "跨越速运"),
    (r"^DPK\d+$", "DPK", "德邦快递"),
    (r"^77\d{13}$", "77x15", "申通快递"),
    (r"^S\d{11}$", "S+11", None),
    (r"^800\d{9}$", "800x12", None),
]
STATUS_FILL = {"TO_PACK": "FFF2CC", "IN_TRANSIT": "DDEBF7", "RECEIVED": "E2EFDA", "CANCELLED": "EDEDED"}


def parse_warehouse(raw):
    m = re.match(r"^(.*?)(\d+)号子仓(?:（(.+?)）)?$", raw)
    if not m:
        return {"city": None, "cityKo": None, "park": None, "subNo": None,
                "typeCode": "UNKNOWN", "typeKo": "미분류"}
    name, sub_no, wtype = m.group(1), int(m.group(2)), m.group(3)
    city = next((c for c in CITY_KO if name.startswith(c)), None)
    code, ko = WH_TYPE.get(wtype, ("OTHER", wtype))
    return {"city": city, "cityKo": CITY_KO.get(city), "park": name, "subNo": sub_no,
            "typeCode": code, "typeKo": ko}


def carrier_of(tracking):
    if not tracking:
        return None, None
    for pat, group, guess in CARRIER_RULES:
        if re.match(pat, tracking):
            return group, guess
    return "OTHER", None


def load(path):
    ws = openpyxl.load_workbook(path, read_only=True).active
    rows = ws.iter_rows(values_only=True)
    header = [str(h).strip() if h is not None else "" for h in next(rows)]
    missing = [c for c in COLS if c not in header]
    if missing:
        sys.exit(f"필수 열이 없습니다: {missing} (파일 열: {header})")
    idx = {COLS[h]: i for i, h in enumerate(header) if h in COLS}
    out = []
    for r in rows:
        if not any(r):
            continue
        out.append({k: (str(r[i]).strip() if r[i] not in (None, "") else None) for k, i in idx.items()})
    return out


def normalize(raw_rows):
    track_count = collections.Counter(r["trackingNo"] for r in raw_rows if r["trackingNo"])
    unknown = collections.Counter()
    records = []
    for r in raw_rows:
        st = STATUS.get(r["statusRaw"])
        if not st:
            unknown[f"status:{r['statusRaw']}"] += 1
            st = ("UNKNOWN", r["statusRaw"], 0, True)
        sm = SHIP_METHOD.get(r["shipMethodRaw"]) if r["shipMethodRaw"] else ("NONE", "미지정")
        if not sm:
            unknown[f"shipMethod:{r['shipMethodRaw']}"] += 1
            sm = ("OTHER", r["shipMethodRaw"])
        wh = parse_warehouse(r["warehouseRaw"] or "")
        if wh["typeCode"] == "UNKNOWN" or wh["city"] is None:
            unknown[f"warehouse:{r['warehouseRaw']}"] += 1
        group, guess = carrier_of(r["trackingNo"])
        created = (r["createdAt"] or "").replace(" ", "T") or None
        records.append({
            "shipmentNo": r["shipmentNo"],
            "createdAt": created,
            "createdDate": created[:10] if created else None,
            "exportedShippedAt": (r["shippedAt"] or "").replace(" ", "T") or None,
            "status": {"code": st[0], "ko": st[1], "raw": r["statusRaw"], "order": st[2], "active": st[3]},
            "shipMethod": {"code": sm[0], "ko": sm[1], "raw": r["shipMethodRaw"]},
            "tracking": {
                "no": r["trackingNo"],
                "carrierGroup": group,
                "carrierGuess": guess,
                "sharedCount": track_count.get(r["trackingNo"], 0),
            },
            "warehouse": {"raw": r["warehouseRaw"], **wh},
        })
    records.sort(key=lambda x: (x["status"]["order"], x["createdAt"] or ""))
    return records, unknown


def facet(records, key_fn, label_fn=None):
    c = collections.Counter()
    labels = {}
    for r in records:
        k = key_fn(r)
        c[k] += 1
        if label_fn:
            labels[k] = label_fn(r)
    return [{"value": k, **({"label": labels[k]} if label_fn else {}), "count": n} for k, n in c.most_common()]


def build(records, unknown, source):
    return {
        "meta": {
            "source": source,
            "docType": "temu_shipment_list(发货单)",
            "total": len(records),
            "createdRange": [min(r["createdAt"] for r in records), max(r["createdAt"] for r in records)],
            "notes": [
                "exportedShippedAt(发货时间)은 원본에서 전 행이 같은 값이면 실제 발송시각이 아니라 내보내기 시각일 가능성이 높음",
                "tracking.carrierGuess는 송장번호 형태로 추정한 값(null=추정 불가)",
            ],
            "unmapped": dict(unknown),
        },
        "facets": {
            "status": facet(records, lambda r: r["status"]["code"], lambda r: r["status"]["ko"]),
            "warehouseType": facet(records, lambda r: r["warehouse"]["typeCode"], lambda r: r["warehouse"]["typeKo"]),
            "city": facet(records, lambda r: r["warehouse"]["city"], lambda r: r["warehouse"]["cityKo"]),
            "warehouse": facet(records, lambda r: r["warehouse"]["raw"]),
            "carrierGroup": facet(records, lambda r: r["tracking"]["carrierGroup"], lambda r: r["tracking"]["carrierGuess"]),
            "createdDate": sorted(facet(records, lambda r: r["createdDate"]), key=lambda x: x["value"], reverse=True),
        },
        "records": records,
    }


def write_xlsx(data, path):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "발송서"
    head = ["상태", "发货单号", "생성일", "생성시각", "도시", "창고유형", "收货仓库(원문)", "物流单号",
            "택배사(추정)", "합배송 건수", "发货方式", "상태(원문)"]
    ws.append(head)
    for r in data["records"]:
        w, t = r["warehouse"], r["tracking"]
        ws.append([
            r["status"]["ko"], r["shipmentNo"], r["createdDate"], (r["createdAt"] or "")[11:],
            f"{w['city']} ({w['cityKo']})" if w["city"] else "", w["typeKo"], w["raw"], t["no"],
            t["carrierGuess"] or (t["carrierGroup"] or ""), t["sharedCount"] or None,
            r["shipMethod"]["raw"], r["status"]["raw"],
        ])
        fill = PatternFill("solid", start_color=STATUS_FILL.get(r["status"]["code"], "FFFFFF"))
        ws.cell(row=ws.max_row, column=1).fill = fill
    style_sheet(ws, [16, 18, 12, 10, 16, 12, 32, 20, 14, 11, 16, 14])

    sm = wb.create_sheet("요약")
    sm.append(["구분", "값", "표시명", "건수"])
    titles = {"status": "상태", "warehouseType": "창고유형", "city": "도시", "warehouse": "창고",
              "carrierGroup": "택배사 그룹", "createdDate": "생성일"}
    for key, title in titles.items():
        for f in data["facets"][key]:
            sm.append([title, f["value"] if f["value"] is not None else "(없음)", f.get("label") or "", f["count"]])
    style_sheet(sm, [14, 32, 18, 8])
    wb.save(path)


def style_sheet(ws, widths):
    for c in ws[1]:
        c.font = Font(bold=True, color="FFFFFF")
        c.fill = PatternFill("solid", start_color="404040")
        c.alignment = Alignment(horizontal="center")
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    src = Path(sys.argv[1])
    out_dir = Path(sys.argv[2]) if len(sys.argv) > 2 else src.parent
    out_dir.mkdir(parents=True, exist_ok=True)
    records, unknown = normalize(load(src))
    if not records:
        sys.exit("데이터 행이 없습니다.")
    data = build(records, unknown, src.name)
    jpath = out_dir / f"{src.stem}.normalized.json"
    xpath = out_dir / f"{src.stem}.정리.xlsx"
    jpath.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    write_xlsx(data, xpath)
    print(f"{len(records)}건 -> {jpath}\n{' ' * len(str(len(records)))}      {xpath}")
    for f in data["facets"]["status"]:
        print(f"  {f['label']}: {f['count']}")
    if unknown:
        print("매핑 안 된 값:", dict(unknown))


if __name__ == "__main__":
    main()
