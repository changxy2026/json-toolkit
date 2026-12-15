export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export const parseJson = (input: string): JsonValue => JSON.parse(input) as JsonValue;

/** 把解析错误信息补充为「第 x 行，第 y 列」，便于定位出错位置 */
export function describeParseError(e: unknown, input: string): string {
  if (!(e instanceof SyntaxError)) return e instanceof Error ? e.message : 'JSON 格式无效';
  const posMatch = /position (\d+)/.exec(e.message);
  if (!posMatch) return e.message;
  const pos = Number(posMatch[1]);
  const before = input.slice(0, pos);
  const line = before.split('\n').length;
  const col = pos - before.lastIndexOf('\n');
  return `${e.message}（第 ${line} 行，第 ${col} 列）`;
}

/** 动态加载 jsonrepair，避免进入首屏主包 */
export async function repairJson(input: string): Promise<string> {
  const { jsonrepair } = await import('jsonrepair');
  return JSON.stringify(JSON.parse(jsonrepair(input)), null, 2);
}

export function formatJson(input: string): string {
  return JSON.stringify(parseJson(input), null, 2);
}

export function minifyJson(input: string): string {
  return JSON.stringify(parseJson(input));
}

const SIMPLE_ESCAPES: Record<string, string> = {
  '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t',
};

/** 解码成对的 UTF-16 代理对；无法配对时按单字符还原 */
function decodeUnicode(hi: string, lo?: string): string {
  const high = parseInt(hi, 16);
  if (lo === undefined) return String.fromCharCode(high);
  const low = parseInt(lo, 16);
  if (high >= 0xd800 && high <= 0xdbff && low >= 0xdc00 && low <= 0xdfff) {
    return String.fromCodePoint(((high - 0xd800) << 10) + (low - 0xdc00) + 0x10000);
  }
  return String.fromCharCode(high) + String.fromCharCode(low);
}

/**
 * 去转义：优先按 JSON 字符串解析；失败时回退到正则还原常见转义，
 * 正确处理 `\uXXXX` 代理对与 `\n \t \"` 等简单转义。
 */
export function unescapeJson(input: string): string {
  try {
    const v: unknown = JSON.parse(input);
    return typeof v === 'string' ? v : JSON.stringify(v, null, 2);
  } catch {
    return input
      .replace(/\\u([\da-fA-F]{4})\\u([\da-fA-F]{4})/g, (_, h1: string, h2: string) => decodeUnicode(h1, h2))
      .replace(/\\u([\da-fA-F]{4})/g, (_, h: string) => decodeUnicode(h))
      .replace(/\\(["\\/bfnrt])/g, (_, c: string) => SIMPLE_ESCAPES[c] ?? c);
  }
}

/** 转义为 JSON 字符串字面量（结果自带首尾引号） */
export function escapeJson(input: string): string {
  return JSON.stringify(input);
}

/** 统计节点总数（对象 / 数组各计 1，再累加子孙） */
export function countNodes(v: unknown): number {
  if (v !== null && typeof v === 'object') {
    const children = Array.isArray(v) ? v : Object.values(v);
    return 1 + children.reduce((n, child) => n + countNodes(child), 0);
  }
  return 1;
}

const joinObjectPath = (path: string, key: string) =>
  /^[A-Za-z_]\w*$/.test(key) ? `${path}.${key}` : `${path}[${JSON.stringify(key)}]`;

/** 收集所有可折叠（含子成员的对象 / 数组）节点的 JSONPath */
export function collectCollapsiblePaths(v: unknown, path = '$', acc: string[] = []): string[] {
  if (v === null || typeof v !== 'object') return acc;
  const entries = Array.isArray(v)
    ? (v as unknown[]).map((x, i) => [String(i), x] as const)
    : Object.entries(v as Record<string, unknown>);
  if (!entries.length) return acc;
  acc.push(path);
  entries.forEach(([k, child]) => {
    const childPath = Array.isArray(v) ? `${path}[${k}]` : joinObjectPath(path, k);
    collectCollapsiblePaths(child, childPath, acc);
  });
  return acc;
}
