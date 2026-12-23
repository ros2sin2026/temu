// 도표 위에 마우스를 올리면 바로 뜨는 설명 상자. 첫 줄(상품명)은 굵게.
let box;
function hide() {
  if (box) box.hidden = true;
}
function place(x, y) {
  const { width, height } = box.getBoundingClientRect();
  const left = x + 14 + width > innerWidth - 8 ? x - width - 14 : x + 14;
  const top = y + 14 + height > innerHeight - 8 ? y - height - 14 : y + 14;
  box.style.left = Math.max(8, left) + "px";
  box.style.top = Math.max(8, top) + "px";
}
function show(text, x, y) {
  if (!box) {
    box = document.createElement("div");
    box.id = "tip";
    box.setAttribute("aria-hidden", "true");
    document.body.append(box);
    addEventListener("scroll", hide, true);
    addEventListener("click", hide, true);
  }
  const [first, ...rest] = text.split("\n");
  const b = document.createElement("b");
  b.textContent = first;
  box.replaceChildren(b, rest.length ? "\n" + rest.join("\n") : "");
  box.hidden = false;
  place(x, y);
}
// 마우스와 키보드(Tab) 모두에서 같은 설명이 보이게 한다
export const tipProps = (text) => ({
  "aria-label": text,
  onMouseEnter: (e) => show(text, e.clientX, e.clientY),
  onMouseMove: (e) => box && !box.hidden && place(e.clientX, e.clientY),
  onMouseLeave: hide,
  onFocus: (e) => {
    if (!e.currentTarget.matches(":focus-visible")) return;
    const r = e.currentTarget.getBoundingClientRect();
    show(text, r.left + 60, r.bottom - 10);
  },
  onBlur: hide,
});
