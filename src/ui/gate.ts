/** 차단기 그림. 걸린 줄이 있으면 내려오고 없으면 올라간다. 장식이라 화면 낭독기에는 숨긴다 */
export function gate(down: boolean): SVGElement {
  const stripe = down ? '#d8412f' : '#1f8a5b';
  const stripes = [74, 106, 138, 170].map((x) => `<path d="M${x} 67.5h16l-8 13h-16z" fill="${stripe}"/>`).join('');
  const box = document.createElement('div');
  box.innerHTML = `<svg class="gate ${down ? 'is-down' : 'is-up'}" viewBox="0 ${down ? 40 : -66} 230 ${down ? 120 : 226}" aria-hidden="true">
    <path d="M8 155h214" stroke="#1d2126" stroke-width="3" stroke-linecap="round"/>
    <g transform="translate(124 0)"><rect y="92" width="50" height="62" rx="6" fill="#fff" stroke="#1d2126" stroke-width="3"/><path d="M11 108h28M11 120h28M11 132h18" stroke="#c3c9cf" stroke-width="4" stroke-linecap="round"/>${down ? '<path d="M11 120h28" stroke="#d8412f" stroke-width="4" stroke-linecap="round"/>' : ''}</g>
    <rect x="28" y="54" width="36" height="101" rx="8" fill="#f2b92f" stroke="#1d2126" stroke-width="3"/>
    <g class="arm"><rect x="46" y="66" width="150" height="16" rx="8" fill="#fff" stroke="#1d2126" stroke-width="3"/>${stripes}</g>
    <circle cx="46" cy="74" r="7" fill="#1d2126"/></svg>`;
  return box.firstElementChild as SVGElement;
}
