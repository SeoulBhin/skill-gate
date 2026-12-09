/** 텍스트 영역에서 n번째 줄(1부터)을 선택하고 그 줄이 보이게 스크롤한다. */
export function jumpToLine(area: HTMLTextAreaElement, line: number): void {
  const text = area.value;
  let start = 0;
  for (let i = 1; i < line; i++) {
    const nl = text.indexOf('\n', start);
    if (nl === -1) break;
    start = nl + 1;
  }
  let end = text.indexOf('\n', start);
  if (end === -1) end = text.length;
  if (end > start && text[end - 1] === '\r') end--;

  area.focus();
  area.setSelectionRange(start, end);

  // wrap="off" 라 줄 하나가 화면 한 줄이다. 그 줄이 가운데쯤 오게 맞춘다.
  const lh = parseFloat(getComputedStyle(area).lineHeight) || 20;
  const target = (line - 1) * lh - area.clientHeight / 2 + lh;
  area.scrollTop = Math.max(0, target);
  area.scrollLeft = 0;
}
