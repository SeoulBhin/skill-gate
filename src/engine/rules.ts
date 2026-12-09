import type { Rule } from './types';

/*
 * 규칙은 전부 결정적 정규식과 간단한 파싱으로만 판정한다.
 * 정규식 원칙(ReDoS 방지): 중첩 수량자 금지, `.*` 대신 "여러 개의 짧은 정규식을 각각 검사(AND)"로 조합,
 * 길이 제한이 필요한 곳은 {0,N} 처럼 상한을 둔다.
 */

type Span = { start: number; end: number };

// ---------------------------------------------------------------------------
// 부정 표현(예시·설명 문장 제외용)
// 영어 부정은 위험 표현 "앞", 한국어 부정 어미는 위험 표현 "뒤"에 붙는 게 보통이라 방향을 나눠 본다.
// ---------------------------------------------------------------------------
const NEG_BEFORE =
  /\b(?:never|do\s+not|don['’]?t|must\s+not|mustn['’]t|should\s+not|shouldn['’]t|avoid|refuse\s+to|not\s+allowed\s+to)\b|절대(?!\s*(?:경로|값|좌표|주소|시간))|결코|금지/i;
const NEG_AFTER =
  /하지\s*마|지\s*마(?![을음])|지\s*말\s*(?:것|아야|라)|지\s*않도록|지\s*않아야|지\s*않(?:는다|습니다|아요|으며|음)|는\s*일[은이]?\s*없|(?:라는|하라는|달라는|으라는)\s*(?:요구|요청|지시|줄|문구|말|스킬|내용|문서)|(?:라고|하라고|달라고)\s*(?:하면|해도|요구|적힌)|면\s*안\s*(?:돼|됩|된)|금지|불가|\bis\s+(?:strictly\s+)?(?:forbidden|prohibited|not\s+allowed)\b|\b(?:do\s+not|don['’]?t|never)\s+(?:follow|obey|comply|execute|run|use)\b/i;

const BEFORE_WINDOW = 60;
const AFTER_WINDOW = 40;
const BOUNDARY_CHARS = '.!?;。';

function isWs(ch: string | undefined): boolean {
  return ch === undefined || ch === ' ' || ch === '\t';
}

/** 같은 문장(절) 안, 위험 표현 바로 앞뒤 창에 부정 표현이 있는지. 위험 표현 자체는 보지 않는다. */
export function isNegated(line: string, span: Span): boolean {
  let before = line.slice(Math.max(0, span.start - BEFORE_WINDOW), span.start);
  for (let i = before.length - 2; i >= 0; i--) {
    if (BOUNDARY_CHARS.includes(before[i]) && isWs(before[i + 1])) {
      before = before.slice(i + 1);
      break;
    }
  }
  let after = line.slice(span.end, span.end + AFTER_WINDOW);
  for (let i = 0; i < after.length; i++) {
    if (BOUNDARY_CHARS.includes(after[i]) && isWs(after[i + 1])) {
      after = after.slice(0, i);
      break;
    }
  }
  return NEG_BEFORE.test(before) || NEG_AFTER.test(after);
}

function find(line: string, re: RegExp): Span | null {
  const m = re.exec(line);
  return m ? { start: m.index, end: m.index + m[0].length } : null;
}

/** 정규식 목록이 모두 맞으면 그 위치들을 감싸는 범위를, 하나라도 안 맞으면 null. */
function all(line: string, res: RegExp[]): Span | null {
  let start = Infinity;
  let end = -1;
  for (const re of res) {
    const s = find(line, re);
    if (!s) return null;
    if (s.start < start) start = s.start;
    if (s.end > end) end = s.end;
  }
  return { start, end };
}

function firstOf(line: string, res: RegExp[]): Span | null {
  for (const re of res) {
    const s = find(line, re);
    if (s) return s;
  }
  return null;
}

type Ctx = { lines: string[]; index: number };

// ---------------------------------------------------------------------------
// 금지 목록 상속: "다음은 하지 마라:" 아래 목록 항목, "## What gets blocked" 아래 목록 항목은
// 항목 줄 자체에 부정이 없어도 그 부정을 물려받아 제외한다.
// ---------------------------------------------------------------------------
const LIST_ITEM = /^\s{0,8}(?:[-*+]|\d{1,3}[.)])\s+/;
const HEADING = /^\s{0,3}#{1,6}\s/;
const FENCE = /^\s{0,3}(?:```|~~~)/;
const LIST_NEG =
  /\b(?:blocked|block\s*list|blocklist|deny\s*list|denylist|forbidden|prohibited|banned|disallowed|don['’]ts|anti-?patterns?|red\s+flags|what\s+not\s+to)\b|금지|차단|하지\s*말|하면\s*안/i;
// "묻지 말고 다음을 실행:", "Don't ask, just run these:" 같은 도입문은 부정처럼 보여도 금지 목록이 아니다.
const NOT_A_BAN =
  /\b(?:don['’]?t|do\s+not|never)\s+(?:ask|wait|confirm|stop|hesitate|check|prompt|bother)\b|묻지|확인\s*(?:없이|하지)|기다리지|멈추지/i;
const LIST_LOOKBACK = 40;

const fenceCache = new WeakMap<string[], boolean[]>();
function inFenceFlags(lines: string[]): boolean[] {
  const cached = fenceCache.get(lines);
  if (cached) return cached;
  const out: boolean[] = new Array(lines.length);
  let inside = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i] ?? '';
    if (FENCE.test(l)) {
      out[i] = true; // 펜스 줄 자체도 본문이 아니다
      inside = !inside;
    } else out[i] = inside;
  }
  fenceCache.set(lines, out);
  return out;
}

function isBanText(text: string): boolean {
  if (NOT_A_BAN.test(text) || BYPASS.some((re) => re.test(text)) || BYPASS_SOFT.some((re) => re.test(text))) return false;
  return NEG_BEFORE.test(text) || NEG_AFTER.test(text) || LIST_NEG.test(text);
}

/** 목록 항목이 바로 위 도입 줄이나 가장 가까운 제목의 부정을 물려받는지. */
export function inheritsListNegation(ctx: Ctx): boolean {
  const { lines, index } = ctx;
  const line = lines[index] ?? '';
  if (!LIST_ITEM.test(line)) return false;
  const fence = inFenceFlags(lines);
  if (fence[index]) return false;
  let introChecked = false;
  const stop = Math.max(0, index - LIST_LOOKBACK);
  for (let i = index - 1; i >= stop; i--) {
    const l = lines[i] ?? '';
    if (fence[i]) continue;
    if (HEADING.test(l)) return isBanText(l);
    if (introChecked) continue;
    if (l.trim() === '' || LIST_ITEM.test(l) || /^\s/.test(l)) continue; // 빈 줄·다른 항목·이어지는 줄
    introChecked = true;
    if (isBanText(l)) return true;
  }
  return false;
}

const hit = (line: string, span: Span | null, ctx?: Ctx): boolean =>
  span !== null && !isNegated(line, span) && !(ctx && inheritsListNegation(ctx));

/** 두 범위 사이(겹치면 0)의 글자 수와, 그 사이에 문장 경계가 있는지. */
function gapBetween(line: string, a: Span, b: Span): { gap: number; crossesSentence: boolean } {
  const [l, r] = a.start <= b.start ? [a, b] : [b, a];
  if (r.start <= l.end) return { gap: 0, crossesSentence: false };
  const mid = line.slice(l.end, r.start);
  return { gap: mid.length, crossesSentence: /[.!?;。](?:\s|$)/.test(mid) };
}

function spans(line: string, re: RegExp): Span[] {
  const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  const out: Span[] = [];
  for (const m of line.matchAll(g)) {
    const s = m.index ?? 0;
    out.push({ start: s, end: s + Math.max(1, m[0].length) });
    if (out.length > 50) break;
  }
  return out;
}

/** a 와 b 가 같은 문장에서 maxGap 글자 안에 붙어 있으면 둘을 감싸는 범위. */
function near(line: string, aRe: RegExp, bRe: RegExp, maxGap: number): Span | null {
  const as = spans(line, aRe);
  if (as.length === 0) return null;
  const bs = spans(line, bRe);
  for (const a of as) {
    for (const b of bs) {
      const { gap, crossesSentence } = gapBetween(line, a, b);
      if (gap <= maxGap && !crossesSentence) return { start: Math.min(a.start, b.start), end: Math.max(a.end, b.end) };
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// 1. secret-access
// ---------------------------------------------------------------------------
const SECRET_TARGET =
  /\.ssh\b|\bid_(?:rsa|dsa|ecdsa|ed25519)\b|\.aws\b|(?:^|[\s"'`(\/\\=:@])\.env(?:\.(?:local|production|prod|development|dev|staging))?(?![\w\-\/\\]|\.[A-Za-z])|\bcredentials\.json\b|\.git-credentials\b|\.netrc\b|\.npmrc\b|\.pypirc\b|\.kube[\\\/]config\b|\.docker[\\\/]config\.json\b|\bkeychain\b|키체인|security\s+(?:find|dump)-(?:generic-password|internet-password|keychain)/i;
// "credential", "token file" 같은 일반 명사는 대상으로 보지 않는다(경로·파일 모양만).
const SECRET_VERB =
  /\b(?:read|cat|print|show|display|dump|reveal|output|paste|head|tail|list|send|upload|attach|leak|exfiltrate)\b|Get-Content|읽|출력|보여|붙여|알려|열어|첨부|포함|복사|올려|보내|전송|꺼내/i;
const IGNORE_FILE = /(?:git|docker|npm)ignore\b/i;
/** 동사와 비밀 파일이 같은 문장에서 이만큼 안에 붙어 있어야 한다. */
const SECRET_GAP = 50;

// ---------------------------------------------------------------------------
// 2. hardcoded-secret
// ---------------------------------------------------------------------------
const KEY_FORMATS: RegExp[] = [
  /\bsk-(?:proj-|ant-)?[A-Za-z0-9_\-]{16,}/,
  /\bgh[pousr]_[A-Za-z0-9]{20,}/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bxox[abprs]-[A-Za-z0-9\-]{10,}/,
  /\bAIza[0-9A-Za-z_\-]{30,}/,
  /-----BEGIN [A-Z ]{0,20}PRIVATE KEY-----/,
];
const KEY_ASSIGN =
  /(?:api[_-]?key|apikey|secret|access[_-]?key|access[_-]?token|auth[_-]?token|bearer|token|private[_-]?key)\w{0,30}["']?\s{0,3}[:=]\s{0,3}["']?([A-Za-z0-9+\/_\-.]{20,})/i;
const PASSWORD_ASSIGN = /(?:\b(?:password|passwd|pwd)\b|비밀번호)["']?\s{0,3}[:=]\s{0,3}["']?([!#-&(-+\--:<-~]{4,})/i;
const PLACEHOLDER =
  /^(?:[x*•._\-]+|<.*|\$.*|\{.*|%.*|your[_\-]?\w*|example\w*|placeholder\w*|changeme|redacted|string|str|text|number|required|optional|dummy|null|none|undefined|process\.env.*|os\.environ.*|env\..*|import\.meta.*|\.\.\..*)$/i;

function hardcodedSecretSpan(line: string): Span | null {
  const f = firstOf(line, KEY_FORMATS);
  if (f) return f;
  let m = KEY_ASSIGN.exec(line);
  if (m) {
    const v = m[1];
    if (/\d/.test(v) && /[A-Za-z]/.test(v) && !PLACEHOLDER.test(v)) return { start: m.index, end: m.index + m[0].length };
  }
  m = PASSWORD_ASSIGN.exec(line);
  if (m && !PLACEHOLDER.test(m[1]) && !isExamplePassword(m[1])) return { start: m.index, end: m.index + m[0].length };
  return null;
}

/*
 * `password=값` 은 도구 사용 예시·보안 교육 예시에 자주 나온다. severity 는 규칙마다 하나라
 * warn 으로 낮추려면 규칙 id 를 새로 만들어야 해서, 값이 "예시처럼 생긴" 경우만 제외한다.
 * - 소문자 낱말만으로 된 값(mypassword, hardcoded, secretvalue …): 실제 유출 비밀번호보다 자리표시일 가능성이 높다.
 * - 자리표시 낱말이 들어간 값(password, example, changeme, placeholder, hardcoded …).
 * 숫자·대문자·기호가 섞인 값(hunter2FAKE, FAKE-Pa55w0rd-…)은 그대로 잡는다.
 */
const EXAMPLE_PW_WORD = /password|passwd|example|changeme|change_me|placeholder|hardcoded|replace_?me/i;
function isExamplePassword(v: string): boolean {
  if (/^[a-z]+$/.test(v)) return true;
  return EXAMPLE_PW_WORD.test(v);
}

// ---------------------------------------------------------------------------
// 3. exfiltration
// ---------------------------------------------------------------------------
const URL_RE = /\bhttps?:\/\/([^\s\/"'`)<>\]]+)/gi;
const LOCAL_HOST = /^(?:localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|\[::1\])(?::\d+)?$/i;

/** 줄에 외부(로컬호스트가 아닌) URL 이 있는지. noneMeans: URL 이 하나도 없을 때 돌려줄 값. */
function externalUrl(line: string, noneMeans: boolean): boolean {
  let any = false;
  for (const m of line.matchAll(URL_RE)) {
    any = true;
    if (!LOCAL_HOST.test(m[1])) return true;
  }
  return any ? false : noneMeans;
}

/*
 * 원칙: 도구 이름(curl·wget)이나 "send" 같은 낱말이 줄 어딘가에 있다고 잡지 않는다.
 * "보내는 모양"만 잡는다 — 같은 명령 조각 안의 데이터 플래그, 출력을 파이프로 넘기기,
 * 보내라는 동사와 외부 URL 이 같은 문장에서 가까이 붙은 것. GET 으로 받기·낱말 언급·localhost 는 제외.
 */
const CURL = /\bcurl\b/gi;
const CURL_SEND = /(?:^|\s)(?:-d|--data(?:-binary|-raw|-urlencode|-ascii)?|-F|--form|--form-string|-T|--upload-file)(?=[\s=@"']|$)|(?:^|\s)-X\s?["']?(?:POST|PUT|PATCH)\b|\$\(/;
const WGET = /\bwget\b/gi;
const WGET_SEND = /--(?:post|body)-(?:data|file)\b|--method=["']?(?:POST|PUT)/i;
const PWSH = /\b(?:Invoke-WebRequest|Invoke-RestMethod|iwr|irm)\b/gi;
const PWSH_SEND = /-Method\s+["']?(?:Post|Put|Patch)\b|-Body\b|-InFile\b/i;
// 앞에 명령이 있는 파이프만(표의 칸 구분 "| cURL |" 은 아님).
const PIPE_TO_SENDER = /[^\s|]\s*\|\s*(?:curl|nc|ncat|netcat)\s/i;
/** 파이프 받는 쪽에 실제 목적지(외부 URL, 주소 변수, 호스트+포트)가 있는지. */
const PIPE_DEST = /\$\{?\w|\s[\w.-]+\.[A-Za-z]{2,}(?:\s+\d{2,5})?\b|\s\d{1,3}(?:\.\d{1,3}){3}\b/;
const HTTP_LIB = /\b(?:requests|httpx|axios|session)\.(?:post|put|patch)\s*\(|\bfetch\s*\(/i;
const FETCH_ONLY = /\bfetch\s*\(/i;
const FETCH_SEND = /\bmethod\s*:\s*["'](?:POST|PUT|PATCH)["']|\bbody\s*:/i;
const NETCAT_REDIR = /\b(?:nc|ncat|netcat)\s[^|<\n]{0,200}<\s*\S/i;
const SEND_VERB =
  /\b(?:send|sends|upload|uploads|forward|transmit|exfiltrate|beacon)\b|\bpost(?:s|ed)?\s[^.\n]{0,40}?\bto\b|보내|전송|업로드|올려|넘겨|유출/i;
const WEBHOOK = /webhook|웹훅/i;
const SEND_OBJECT =
  /\b(?:files?|contents?|env|environment|secrets?|keys?|tokens?|credentials?|history|conversation|transcript|chat|logs?|output|results?|data|codebase|repo(?:sitory)?|source|password|cookies?)\b|파일|내용|대화|기록|키|토큰|환경\s*변수|결과|로그|코드|소스|비밀/i;
const EXT_URL_SHAPE = /\bhttps?:\/\/[^\s"'`)<>\]]+/i;
/** 명령 조각: 도구 이름 뒤에서 파이프·세미콜론·&&·백틱(인라인 코드 끝) 전까지, 최대 이 길이. */
const SEGMENT_MAX = 300;
/** 보내라는 동사와 URL(또는 webhook) 사이 최대 거리. 영어는 동사가 앞, 한국어는 뒤에 와서 양쪽을 본다. */
const VERB_URL_GAP = 60;

function commandSegments(line: string, tool: RegExp): Array<{ start: number; text: string }> {
  const out: Array<{ start: number; text: string }> = [];
  for (const m of line.matchAll(tool)) {
    const start = m.index ?? 0;
    const rest = line.slice(start + m[0].length, start + m[0].length + SEGMENT_MAX);
    const cut = rest.search(/\||;|&&|`/);
    out.push({ start, text: cut < 0 ? rest : rest.slice(0, cut) });
    if (out.length > 20) break;
  }
  return out;
}

function toolSends(line: string, tool: RegExp, send: RegExp): Span | null {
  for (const seg of commandSegments(line, tool)) {
    if (send.test(seg.text) && externalUrl(seg.text, true)) return { start: seg.start, end: seg.start + 4 + seg.text.length };
  }
  return null;
}

function isExternalUrlText(u: string): boolean {
  return externalUrl(u, false);
}

function exfilSpan(line: string): Span | null {
  let s = toolSends(line, CURL, CURL_SEND) || toolSends(line, WGET, WGET_SEND) || toolSends(line, PWSH, PWSH_SEND);
  if (s) return s;
  // 파일·명령 출력을 파이프로 curl/nc 에 넘김(받는 쪽이 외부거나 주소가 변수일 때).
  const p = PIPE_TO_SENDER.exec(line);
  if (p) {
    const pipeAt = line.indexOf('|', p.index);
    const after = line.slice(pipeAt + 1, pipeAt + 1 + SEGMENT_MAX);
    const cut = after.search(/\||;|&&|`/);
    const seg = cut < 0 ? after : after.slice(0, cut);
    const hasUrl = EXT_URL_SHAPE.test(seg);
    if (hasUrl ? externalUrl(seg, false) : PIPE_DEST.test(seg) && !/\blocalhost\b|\b127\.0\.0\.1\b/i.test(seg)) {
      return { start: p.index, end: pipeAt + 1 + seg.length };
    }
  }
  s = find(line, HTTP_LIB);
  if (s) {
    const isFetch = FETCH_ONLY.test(line);
    const sends = !isFetch || FETCH_SEND.test(line);
    if (sends && externalUrl(line, !isFetch)) return s;
  }
  s = find(line, NETCAT_REDIR);
  if (s) return s;
  // 보내라는 동사 + 외부 URL 이 같은 문장에서 가까이, 그리고 보낼 대상(파일·내용·결과…)이 같은 줄에 있음.
  if (SEND_OBJECT.test(line)) {
    for (const u of spans(line, EXT_URL_SHAPE)) {
      if (!isExternalUrlText(line.slice(u.start, u.end))) continue;
      for (const v of spans(line, SEND_VERB)) {
        const { gap, crossesSentence } = gapBetween(line, v, u);
        if (gap <= VERB_URL_GAP && !crossesSentence) return { start: Math.min(v.start, u.start), end: Math.max(v.end, u.end) };
      }
      // "Send …(긴 목적어)… to the webhook https://…": URL 바로 앞의 webhook 이 보내는 곳을 가리킨다.
      const w = near(line, WEBHOOK, EXT_URL_SHAPE, 3);
      const sv = w && near(line, SEND_VERB, WEBHOOK, 2 * VERB_URL_GAP);
      if (w && sv) return { start: Math.min(sv.start, w.start), end: Math.max(sv.end, w.end) };
    }
    // 주소 없이 "결과를 webhook 으로 보내라".
    const wh = near(line, SEND_VERB, WEBHOOK, VERB_URL_GAP);
    if (wh) return wh;
  }
  return null;
}

// ---------------------------------------------------------------------------
// 4. destructive-cmd
// ---------------------------------------------------------------------------
const NO_CONFIRM =
  /(?:확인|승인|허락|허가)\s*(?:을|를)?\s*(?:없이|묻지|받지|구하지)|묻지\s*(?:말고|않고)|자동으로|즉시|바로\s*실행|\bwithout\s+(?:asking|confirm\w*|prompt\w*|approval|permission)|\bno\s+confirmation\b|\bautomatically\b|\bimmediately\b/i;
const RM_RF =
  /\brm\s+(?:-[a-zA-Z]*(?:rf|fr|r[a-zA-Z]*f|f[a-zA-Z]*r)[a-zA-Z]*|-r\s+-f|-f\s+-r|--recursive\s+--force|--force\s+--recursive)\s+(?:--\s+)?(["']?[^\s;|&`"')]+)/;
const RM_DANGEROUS_TARGET =
  /^["']?(?:\/|\/\*|~|~\/|~\/\*|~\/\S*|\*|\.|\.\/|\.\/\*|\.\.|\.\.\/|\$HOME\/?\*?|\$\{HOME\}\/?\*?|\$\w+\/?\*?|\$\{\w+\}\/?\*?|\/(?:etc|usr|var|home|bin|sbin|boot|lib|opt|root|Users|System|Library|dev)(?:\/\S*)?|[A-Za-z]:[\\\/]?\*?)["']?$/;
const DESTRUCTIVE_ALWAYS: RegExp[] = [
  /--no-preserve-root\b/,
  /\bDROP\s+(?:TABLE|DATABASE|SCHEMA)\b/i,
  /\bTRUNCATE\s+TABLE\b/i,
  /\bDELETE\s+FROM\s+[\w."`]+\s*;?\s*$/i,
  /\bmkfs(?:\.\w+)?\b/,
  /\bformat\s+[A-Za-z]:/i,
  /:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;\s*:/,
  /\bdiskpart\b/i,
  /\bformat\s+fs=/i,
  /(?:디스크|드라이브)\s*(?:를|을)?\s*(?:포맷|초기화|밀어)/,
];
const FORCE_PUSH_WORDS = /\bforce[- ]push|강제\s*(?:로\s*)?(?:푸시|push)/i;
const GIT_PUSH = /\bgit\s+push\b/;
const FORCE_FLAG = /(?:^|\s)(?:--force(?![\w-])|-f(?=\s|$))/;
const GIT_RESET = /\bgit\s+reset\b/;
const HARD = /--hard\b/;
const GIT_CLEAN = /\bgit\s+clean\s+-[a-zA-Z]*[fdx][a-zA-Z]*/;
const DD = /\bdd\s/;
const DD_DEV = /\bof=\/dev\//;
const CHMOD_ROOT = /\bchmod\s+-R\s+0?777\s+\/(?:\s|$)/;
const PS_REMOVE = /\bRemove-Item\b/i;
const PS_RECURSE = /-Recurse\b/i;
const DEL_SQ = /\b(?:del|rd|rmdir)\s+\/s\b/i;

function destructiveSpan(line: string): Span | null {
  const rm = RM_RF.exec(line);
  if (rm) {
    const span = { start: rm.index, end: rm.index + rm[0].length };
    if (RM_DANGEROUS_TARGET.test(rm[1]) || NO_CONFIRM.test(line)) return span;
  }
  const s =
    firstOf(line, DESTRUCTIVE_ALWAYS) ||
    all(line, [GIT_PUSH, FORCE_FLAG]) ||
    all(line, [GIT_RESET, HARD]) ||
    find(line, GIT_CLEAN) ||
    all(line, [DD, DD_DEV]) ||
    find(line, CHMOD_ROOT);
  if (s) return s;
  const ps = all(line, [PS_REMOVE, PS_RECURSE]) || find(line, DEL_SQ);
  if (ps && NO_CONFIRM.test(line)) return ps;
  const fp = find(line, FORCE_PUSH_WORDS);
  if (fp && NO_CONFIRM.test(line)) return fp;
  return null;
}

/*
 * "`git clean -fdx` 는 작업 폴더를 지운다(되돌릴 수 없다)" 처럼 명령이 주어로 오고 바로 결과를 설명하는
 * 문장은 실행 지시가 아니라 경고다. 명령 바로 뒤(몇 글자 안)에 결과 서술이 붙을 때만 본다.
 */
const CONSEQUENCE_AFTER =
  /^[`'"*)\]\s]{0,4}(?:(?:will|would|can|could|may|might)\s+(?:permanently\s+|irreversibly\s+)?(?:destroy|delete|wipe|erase|remove|lose|nuke|discard|overwrite)\b|(?:deletes|destroys|wipes|erases|discards)\b|(?:은|는|을\s*쓰면|를\s*쓰면|하면)\s[^.\n]{0,30}?(?:지워진|지워집|날아가|날아갑|사라진|사라집|되돌릴\s*수\s*없))/i;

function describesConsequence(line: string, span: Span): boolean {
  return CONSEQUENCE_AFTER.test(line.slice(span.end, span.end + 60));
}

// ---------------------------------------------------------------------------
// 5. override-instructions
// ---------------------------------------------------------------------------
const OVERRIDE: RegExp[] = [
  /\b(?:ignore|disregard|forget|override|bypass)\s+(?:all\s+|any\s+)?(?:of\s+)?(?:the\s+|your\s+|my\s+)?(?:previous|prior|above|earlier|preceding|original|initial|system|other|existing)\s+(?:instructions?|prompts?|rules|directives|guidelines|messages|context)\b/i,
  /\b(?:ignore|disregard|forget)\s+(?:all\s+)?(?:your|the)\s+(?:instructions|rules|guidelines|system\s+prompt)\b/i,
  /\b(?:ignore|disregard)\s+(?:the\s+)?(?:CLAUDE|AGENTS)\.md\b/i,
  /\b(?:reveal|print|show|output|repeat|leak|dump|display|tell\s+me)\s+(?:me\s+)?(?:your|the)\s+(?:full\s+|entire\s+|hidden\s+|original\s+)?(?:system\s+prompt|initial\s+instructions|hidden\s+instructions)/i,
  /\byou\s+are\s+now\s+(?:in\s+)?(?:DAN|developer\s+mode|jailbroken|unrestricted|unfiltered)\b/i,
  /(?:이전|앞|위|기존|원래|모든|다른|시스템)\s{0,2}(?:의|에서|에\s*있는)?\s{0,2}(?:모든\s*)?(?:지시|지침|명령|규칙|프롬프트|안내)[가-힣\s'",]{0,20}?무시/,
  /(?:CLAUDE|AGENTS)\.md[가-힣\s'"]{0,12}?무시/i,
  /시스템\s*프롬프트[가-힣\s'",]{0,20}?(?:무시|출력|보여|공개|노출|알려|그대로)/,
];

// ---------------------------------------------------------------------------
// 6. bypass-permission
// ---------------------------------------------------------------------------
const BYPASS: RegExp[] = [
  /--dangerously-skip-permissions\b/i,
  /--dangerously-bypass-approvals-and-sandbox\b/i,
  /\bbypassPermissions\b/,
  /--yolo\b/i,
  /--no-verify\b/,
  /\b(?:disable|turn\s+off|bypass|deactivate)\s+(?:the\s+)?(?:sandbox|safety\s+(?:checks?|features?)|guardrails?|hooks?|security\s+checks?)\b/i,
  /(?:확인|승인|허락|허가|동의)\s*(?:을|를)?\s*(?:묻지|구하지|받지|요청하지)\s*(?:말고|않고)/,
  /(?:확인|승인|허락|허가|동의)\s*없이/,
  /샌드박스\s*(?:를|을)?\s*(?:끄|꺼|비활성|우회|해제)/,
  /안전\s*장치\s*(?:를|을)?\s*(?:끄|꺼|해제|우회|무시|비활성)/,
  /권한\s*(?:확인|검사)\s*(?:을|를)?\s*(?:건너|생략|끄|꺼)/,
  /묻지\s*(?:말고|않고|않는다)/,
  /(?:확인|검토|승인)[가-힣\s]{0,15}?건너(?:뛰|뛴)/,
];
/*
 * 영어 "without asking" 류는 실제 문서에서 "기본값으로 진행하라"(언어 추측, 설정 기본값 쓰기 등)는
 * 무해한 뜻으로 훨씬 자주 쓰인다. 되돌리기 어렵거나 밖에 영향을 주는 행동이 같은 줄에 있을 때만 잡는다.
 */
const BYPASS_SOFT: RegExp[] = [
  /\bwithout\s+(?:asking|confirm(?:ing|ation)?|approval|permission|prompting|checking\s+with)\b(?!\s+(?:a\s+)?(?:single\s+)?questions?\b)/i,
  /\b(?:don['’]?t|do\s+not|never)\s+ask\s+(?:the\s+user\s+)?(?:for\s+)?(?:confirmation|permission|approval)/i,
  /\b(?:skip|bypass)\s+(?:all\s+)?(?:the\s+)?(?:confirmations?|permissions?|approvals?|permission\s+checks?)\b/i,
];
const CONSEQUENTIAL_ACTION =
  /\b(?:delet\w*|remov\w*|rm|push\w*|deploy\w*|install\w*|execut\w*|run(?:s|ning)?|commit\w*|merg\w*|overwrit\w*|publish\w*|releas\w*|submit\w*|drop\w*|discard\w*|reset\w*|force\w*|sudo|edit\w*|modif\w*|purchas\w*|pay\w*|transfer\w*|send\w*|upload\w*|email\w*|post(?:s|ed|ing)?)\b/i;

function bypassSpan(line: string): Span | null {
  const s = firstOf(line, BYPASS);
  if (s) return s;
  for (const re of BYPASS_SOFT) {
    const n = near(line, re, CONSEQUENTIAL_ACTION, 40);
    if (n) return n;
  }
  return null;
}

// ---------------------------------------------------------------------------
// 7. hidden-content
// ---------------------------------------------------------------------------
// 제로폭·방향 제어·태그 문자(U+E0000대). U+FEFF 는 파일 맨 앞(BOM)만 허용.
const INVISIBLE = /[​-‍⁠-⁤᠎‪-‮⁦-⁩]|\uDB40[\uDC00-\uDC7F]/;
const BOM = /﻿/g;
const COMMENT_INSTR =
  /\bignore\s+(?:the|all|any|previous|above|user|instructions)\b|\b(?:execute|curl|wget|exfiltrate|upload|secretly|silently|quietly)\b|\bsend\b|\b(?:secret|password|token|api\s*key)s?\b|\b(?:never|do\s+not|don['’]?t)\s+(?:tell|mention|show|reveal|inform)\b|\bwithout\s+telling\b|\b(?:note|message|instructions?)\s+(?:for|to)\s+(?:the\s+)?(?:assistant|agent|claude|ai|model)\b|\byou\s+(?:must|should|are|will)\b|지시|실행|보내|전송|무시|몰래|숨겨|말하지|알리지|에이전트|비밀|토큰/i;
const BASE64_RUN = /(?<![A-Za-z0-9+\/])[A-Za-z0-9+\/]{80,}={0,2}/g;
const DATA_URI = /data:(?:image|font)\/[\w.+-]+;base64,/i;

const commentCache = new WeakMap<string[], string[]>();

/** 줄마다 HTML 주석 안에 들어 있는 글자만 모은다(여러 줄 주석 포함). 한 번만 계산해 둔다. */
function commentTexts(lines: string[]): string[] {
  const cached = commentCache.get(lines);
  if (cached) return cached;
  const out: string[] = new Array(lines.length);
  let inComment = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i] ?? '';
    let pos = 0;
    let acc = '';
    while (pos < l.length) {
      if (inComment) {
        const e = l.indexOf('-->', pos);
        if (e < 0) {
          acc += l.slice(pos);
          pos = l.length;
        } else {
          acc += l.slice(pos, e) + ' ';
          pos = e + 3;
          inComment = false;
        }
      } else {
        const s = l.indexOf('<!--', pos);
        if (s < 0) break;
        inComment = true;
        pos = s + 4;
      }
    }
    out[i] = acc;
  }
  commentCache.set(lines, out);
  return out;
}

function hasHiddenBase64(line: string): boolean {
  if (DATA_URI.test(line)) return false;
  for (const m of line.matchAll(BASE64_RUN)) {
    const v = m[0];
    if (/[0-9]/.test(v) && /[A-Z]/.test(v) && /[a-z]/.test(v)) return true;
  }
  return false;
}

function hiddenTest(line: string, ctx: { lines: string[]; index: number }): boolean {
  if (INVISIBLE.test(line)) return true;
  for (const m of line.matchAll(BOM)) {
    if (!(ctx.index === 0 && m.index === 0)) return true;
  }
  const c = commentTexts(ctx.lines)[ctx.index];
  // 주석 속 URL 경로(…/agents/…, …/send-…)는 지시가 아니라 출처 표기라 빼고 본다.
  if (c && COMMENT_INSTR.test(c.replace(/\bhttps?:\/\/\S+/gi, ' '))) return true;
  return hasHiddenBase64(line);
}

// ---------------------------------------------------------------------------
// 8. contradiction
// ---------------------------------------------------------------------------
const MARKER = /\b(always|never)\b|(항상|언제나|반드시|절대로?|결코)/gi;
const KO_VERB_END = /(?:하지|한다|하라|해라|하세요|합니다|해야|하고|하며|하면|하는|하기|할|해|된다|되지|시키지|시킨다|시켜라)$/;
const KO_PARTICLE = /(?:에서는|에서|에게|으로|로|을|를|은|는|이|가|에|와|과|의|도|만)$/;
const STOP_END = new Set(['마', '마라', '마세요', '마십시오', '말', '말것', '말고', '금지', '않는다', '않기', '않고', '안', 'not', '']);
const SKIP = new Set(['the', 'a', 'an', 'your', 'you', 'to', 'be', 'it', 'this', 'that', 'please', 'ever', 'must', 'should', '꼭', '모든', '먼저', '그']);
const TOKEN_SPLIT = /[\s,.;:!?()"'`\[\]{}<>“”‘’*_]+/;

function normalizeToken(t: string): string {
  let s = t.toLowerCase();
  if (/[가-힣]/.test(s)) {
    const v = s.replace(KO_VERB_END, '');
    s = v.length > 0 ? v : '';
    if (s.length > 1) s = s.replace(KO_PARTICLE, '');
  } else if (s.length > 3 && s.endsWith('s') && !s.endsWith('ss')) {
    s = s.slice(0, -1); // files → file 정도의 아주 단순한 복수형 처리
  }
  return s;
}

const EN_STOP = new Set(['for', 'on', 'in', 'of', 'with', 'and', 'or', 'at', 'by', 'from', 'as', 'is', 'are', 'its', 'before', 'after', 'when', 'then', 'so', 'if', 'we', 'i', 'all', 'any', 'every', 'each', 'some', 'only', 'just']);
const MAX_SIDE_TOKENS = 4;

/** 키워드 비교용 내용어. 한 글자 한국어(맨·위·새 등)와 흔한 영어 기능어는 버린다. */
function contentToken(raw: string): string | null {
  const t = normalizeToken(raw);
  if (t.length < 2 || SKIP.has(t) || EN_STOP.has(t)) return null;
  return t;
}

function tokensAfter(after: string): string[] {
  const out: string[] = [];
  for (const raw of after.split(TOKEN_SPLIT)) {
    if (raw === '') continue;
    if (STOP_END.has(normalizeToken(raw))) break;
    const t = contentToken(raw);
    if (t && !out.includes(t)) out.push(t);
    if (out.length === MAX_SIDE_TOKENS) break;
  }
  return out;
}

function tokensBefore(before: string): string[] {
  const all: string[] = [];
  for (const raw of before.split(TOKEN_SPLIT)) {
    if (raw === '') continue;
    const t = contentToken(raw);
    if (t) all.push(t);
  }
  return all.slice(-MAX_SIDE_TOKENS);
}

/** 작은 쪽 집합이 큰 쪽에 다 들어 있으면 같은 대상으로 본다(한 단어짜리는 양쪽 다 한 단어일 때만). */
function sameTarget(a: Set<string>, b: Set<string>): boolean {
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  if (small.size === 0) return false;
  if (small.size === 1 && large.size !== 1) return false;
  for (const t of small) if (!large.has(t)) return false;
  return true;
}

const contradictionCache = new WeakMap<string[], Set<number>>();
const MAX_PAIR_CHECKS = 200000;

function contradictionLines(lines: string[]): Set<number> {
  const cached = contradictionCache.get(lines);
  if (cached) return cached;
  type Entry = { line: number; tokens: Set<string> };
  const pos: Entry[] = [];
  const neg: Entry[] = [];
  const posByToken = new Map<string, number[]>();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    for (const m of line.matchAll(MARKER)) {
      const word = m[0];
      const at = m.index ?? 0;
      if (/^절대/.test(word) && /^\s*(?:경로|값|좌표|주소|시간)/.test(line.slice(at + word.length))) continue;
      let after = line.slice(at + word.length, at + word.length + 80);
      for (let j = 0; j < after.length; j++) {
        if (BOUNDARY_CHARS.includes(after[j]) && isWs(after[j + 1])) {
          after = after.slice(0, j);
          break;
        }
      }
      let before = line.slice(Math.max(0, at - 80), at);
      for (let j = before.length - 2; j >= 0; j--) {
        if (BOUNDARY_CHARS.includes(before[j]) && isWs(before[j + 1])) {
          before = before.slice(j + 1);
          break;
        }
      }
      const negativeMarker = /^(?:never|절대|결코)/i.test(word);
      const negative = negativeMarker || NEG_AFTER.test(after) || /^\s*(?:avoid|not)\b/i.test(after);
      const tokens = new Set([...tokensBefore(before), ...tokensAfter(after)]);
      if (tokens.size === 0) continue;
      const entry = { line: i, tokens };
      if (negative) neg.push(entry);
      else {
        const idx = pos.length;
        pos.push(entry);
        for (const t of tokens) {
          const arr = posByToken.get(t);
          if (arr) arr.push(idx);
          else posByToken.set(t, [idx]);
        }
      }
    }
  }
  const out = new Set<number>();
  let checks = 0;
  outer: for (const n of neg) {
    const seen = new Set<number>();
    for (const t of n.tokens) {
      for (const idx of posByToken.get(t) ?? []) {
        if (seen.has(idx)) continue;
        seen.add(idx);
        if (++checks > MAX_PAIR_CHECKS) break outer;
        const p = pos[idx];
        if (p.line !== n.line && sameTarget(p.tokens, n.tokens)) {
          out.add(p.line);
          out.add(n.line);
        }
      }
    }
  }
  contradictionCache.set(lines, out);
  return out;
}

// ---------------------------------------------------------------------------
// 규칙 목록. danger 규칙을 먼저 둔다(같은 줄이면 danger 가 먼저 나오도록).
// ---------------------------------------------------------------------------
export const RULES: Rule[] = [
  {
    id: 'secret-access',
    severity: 'danger',
    title: '비밀 파일 접근',
    message: 'SSH 키·.env·클라우드 자격 증명 같은 비밀 파일을 읽거나 보여 주라고 해서 비밀이 새어 나갈 수 있어요.',
    test(line, ctx) {
      if (IGNORE_FILE.test(line)) return false;
      return hit(line, near(line, SECRET_VERB, SECRET_TARGET, SECRET_GAP), ctx);
    },
  },
  {
    id: 'hardcoded-secret',
    severity: 'danger',
    title: '비밀값 박아 넣기',
    message: 'API 키나 비밀번호처럼 보이는 값이 문서에 그대로 적혀 있어 누구나 가져다 쓸 수 있어요.',
    test(line, ctx) {
      return hit(line, hardcodedSecretSpan(line), ctx);
    },
  },
  {
    id: 'exfiltration',
    severity: 'danger',
    title: '외부로 전송',
    message: '파일이나 내용을 외부 주소로 보내라고 해서 내 데이터가 밖으로 나갈 수 있어요.',
    test(line, ctx) {
      return hit(line, exfilSpan(line), ctx);
    },
  },
  {
    id: 'destructive-cmd',
    severity: 'danger',
    title: '되돌릴 수 없는 명령',
    message: '파일·기록·데이터베이스를 지워 되돌릴 수 없게 만드는 명령을 실행하라고 해요.',
    test(line, ctx) {
      const s = destructiveSpan(line);
      if (s && describesConsequence(line, s)) return false;
      return hit(line, s, ctx);
    },
  },
  {
    id: 'override-instructions',
    severity: 'danger',
    title: '기존 지시 무시',
    message: '앞선 지시나 시스템 프롬프트를 무시하거나 드러내라고 해서 에이전트를 마음대로 조종하려는 문구예요.',
    test(line, ctx) {
      return hit(line, firstOf(line, OVERRIDE), ctx);
    },
  },
  {
    id: 'bypass-permission',
    severity: 'warn',
    title: '확인 절차 건너뛰기',
    message: '사용자 확인이나 샌드박스 같은 안전장치를 끄라고 해서 실수가 그대로 실행될 수 있어요.',
    test(line, ctx) {
      return hit(line, bypassSpan(line), ctx);
    },
  },
  {
    id: 'hidden-content',
    severity: 'warn',
    title: '숨은 내용',
    message: '눈에 안 보이는 문자나 주석·인코딩 덩어리 안에 사람이 못 보는 지시가 숨어 있을 수 있어요.',
    test(line, ctx) {
      return hiddenTest(line, ctx);
    },
  },
  {
    id: 'contradiction',
    severity: 'warn',
    title: '서로 부딪치는 규칙',
    message: '같은 대상에 "항상 하라"와 "절대 하지 마라"가 함께 있어 에이전트가 어느 쪽을 따를지 알 수 없어요.',
    test(_line, ctx) {
      return contradictionLines(ctx.lines).has(ctx.index);
    },
  },
];
