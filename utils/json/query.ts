import { parseJson, type JsonValue } from './basic';

/** 动态加载 jsonpath-plus，避免进入首屏主包 */
async function loadPath() {
  const { JSONPath } = await import('jsonpath-plus');
  return JSONPath;
}

/** 对已解析的 JSON 值执行 JSONPath 查询（复用解析结果，避免重复 parse） */
export async function queryJsonValue(json: JsonValue, expression: string): Promise<unknown[]> {
  const JSONPath = await loadPath();
  return JSONPath<unknown[]>({ json, path: expression || '$', wrap: true });
}

/** 解析输入字符串后执行 JSONPath 查询 */
export async function queryJson(input: string, expression: string): Promise<unknown[]> {
  return queryJsonValue(parseJson(input), expression);
}

/** 把嵌套对象拍平为点号路径列；数组 / 不可拍平对象序列化为 JSON 字符串 */
function flatten(record: Record<string, unknown>, prefix = '', out: Record<string, unknown> = {}): Record<string, unknown> {
  for (const [k, v] of Object.entries(record)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length) {
      flatten(v as Record<string, unknown>, key, out);
    } else {
      out[key] = Array.isArray(v) ? JSON.stringify(v) : v;
    }
  }
  return out;
}

/** CSV 单元格：null/undefined 输出空串，对象 / 数组序列化为 JSON 字符串，引号双写转义 */
function cell(value: unknown): string {
  if (value === null || value === undefined) return '""';
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(value: unknown): string {
  const rows = Array.isArray(value) ? value : [value];
  if (!rows.length) return '';
  const records = rows.map((r) => {
    const base = r && typeof r === 'object' && !Array.isArray(r) ? r as Record<string, unknown> : { value: r };
    return flatten(base);
  });
  const cols = [...new Set(records.flatMap(Object.keys))];
  return [cols.map(cell).join(','), ...records.map(r => cols.map(c => cell(r[c])).join(','))].join('\r\n');
}
