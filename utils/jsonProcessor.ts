import { jsonrepair } from 'jsonrepair';
import { JSONPath } from 'jsonpath-plus';

export type Language = 'typescript' | 'go' | 'python';
type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export const parseJson = (input: string): JsonValue => JSON.parse(input) as JsonValue;
export function repairJson(input: string): string { return JSON.stringify(JSON.parse(jsonrepair(input)), null, 2); }
export function formatJson(input: string): string { return JSON.stringify(parseJson(input), null, 2); }

export type JsonLineKind = 'open' | 'close' | 'string' | 'number' | 'boolean' | 'null';
/**
 * 格式化 JSON 中的一行。
 * - `text`：整行文本（含缩进、键、值与逗号）
 * - `key`：对象成员的键；数组元素与根节点为 null
 * - `path`：该行节点的 JSONPath；闭合行无节点，为空字符串
 * - `node`：该行起始的节点；闭合行为 undefined
 */
export type JsonLine = { text: string; kind: JsonLineKind; key: string | null; path: string; node: unknown };

const joinPath = (path: string, key: string) => /^[A-Za-z_]\w*$/.test(key) ? `${path}.${key}` : `${path}[${JSON.stringify(key)}]`;
const lineKind = (v: unknown): JsonLineKind => v === null ? 'null' : typeof v === 'object' ? 'open' : (typeof v as 'string' | 'number' | 'boolean');

/** 把 JSON 值拆成带节点映射的格式化行，拼接后与 `JSON.stringify(value, null, 2)` 完全一致。 */
export function toLines(value: unknown, rootPath = '$'): JsonLine[] {
  type Raw = Omit<JsonLine, 'text'> & { indent: number; close: '' | ']' | '}'; comma: boolean };
  const walk = (v: unknown, indent: number, path: string, key: string | null): Raw[] => {
    const kind = lineKind(v);
    // 空对象/空数组是完整值，单独成行，不展开
    if (kind !== 'open' || !Object.keys(v as object).length) return [{ indent, close: '', comma: false, kind, path, key, node: v }];
    const isArray = Array.isArray(v);
    const entries = isArray ? (v as unknown[]).map((x, i) => [String(i), x] as const) : Object.entries(v as Record<string, unknown>);
    const lines: Raw[] = [{ indent, close: '', comma: false, kind, path, key, node: v }];
    entries.forEach(([k, child], i) => {
      const childLines = walk(child, indent + 2, isArray ? `${path}[${k}]` : joinPath(path, k), isArray ? null : k);
      const lastLine = childLines[childLines.length - 1]!;
      // 逗号落在每个成员的最后一行；最后一个成员不带逗号
      lastLine.comma = i < entries.length - 1;
      lines.push(...childLines);
    });
    lines.push({ indent, close: isArray ? ']' : '}', comma: false, kind: 'close', path: '', key: null, node: undefined });
    return lines;
  };
  const raw = walk(value, 0, rootPath, null);
  return raw.map((line) => {
    const body = line.node === undefined ? line.close
      : line.node !== null && typeof line.node === 'object' ? (Object.keys(line.node).length ? (Array.isArray(line.node) ? '[' : '{') : JSON.stringify(line.node))
        : JSON.stringify(line.node);
    const text = `${' '.repeat(line.indent)}${line.key !== null ? `${JSON.stringify(line.key)}: ` : ''}${body}${line.comma ? ',' : ''}`;
    return { text, kind: line.kind, key: line.key, path: line.path, node: line.node };
  });
}
export function minifyJson(input: string): string { return JSON.stringify(parseJson(input)); }
export function unescapeJson(input: string): string { try { const v: unknown = JSON.parse(input); return typeof v === 'string' ? v : JSON.stringify(v, null, 2); } catch { return input.replace(/\\(["\\/bfnrt])/g, '$1').replace(/\\u([\da-fA-F]{4})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16))); } }
export function escapeJson(input: string): string { return JSON.stringify(input); }

const pascal = (s: string) => {
  const out = s.replace(/(^|[^a-zA-Z0-9])([a-zA-Z0-9])/g, (_, __, c: string) => c.toUpperCase()).replace(/[^a-zA-Z0-9]/g, '') || 'Field';
  return /^\d/.test(out) ? `Field${out}` : out;
};
const PY_KEYWORDS = new Set(['False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield', 'match', 'case']);
function pythonField(key: string): { name: string; alias: boolean } {
  let name = key.replace(/[^A-Za-z0-9_]/g, '_');
  if (!name || /^\d/.test(name) || PY_KEYWORDS.has(name)) name = `_${name || 'field'}`;
  return { name, alias: name !== key };
}
function uniqueName(base: string, used: Set<string>): string {
  let name = base, i = 2;
  while (used.has(name)) name = `${base}${i++}`;
  used.add(name);
  return name;
}
function dedupeField(base: string, used: Set<string>): string {
  let name = base, i = 2;
  while (used.has(name)) name = `${base}${i++}`;
  used.add(name);
  return name;
}
const canonical = (v: JsonValue): string => {
  if (v === null) return 'null';
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (typeof v === 'object') return `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${canonical(v[k]!)}`).join(',')}}`;
  return typeof v;
};

export function toCode(input: string, lang: Language, rootName = 'Root'): string {
  const data = parseJson(input);
  const decls: string[] = [];
  const usedTypes = new Set<string>();
  const shapeCache = new Map<string, string>();
  const tick = String.fromCharCode(96);

  const primitive = (v: JsonValue): string => {
    if (v === null) return lang === 'typescript' ? 'null' : lang === 'go' ? 'any' : 'Any';
    if (typeof v === 'string') return lang === 'go' ? 'string' : lang === 'python' ? 'str' : 'string';
    if (typeof v === 'boolean') return lang === 'go' ? 'bool' : lang === 'python' ? 'bool' : 'boolean';
    return lang === 'go' ? 'float64' : lang === 'python' ? 'float' : 'number';
  };

  const typeExpr = (v: JsonValue, name: string): string => {
    if (v === null || typeof v !== 'object') return primitive(v);
    if (Array.isArray(v)) {
      if (!v.length) return lang === 'go' ? '[]any' : lang === 'python' ? 'list[Any]' : 'unknown[]';
      const parts = [...new Set(v.map(item => typeExpr(item, name)))];
      if (parts.length > 1) return lang === 'go' ? '[]any' : lang === 'python' ? 'list[Any]' : `(${parts.join(' | ')})[]`;
      const item = parts[0]!;
      return lang === 'go' ? `[]${item}` : lang === 'python' ? `list[${item}]` : `${item}[]`;
    }
    const shape = canonical(v);
    const cached = shapeCache.get(shape);
    if (cached) return cached;
    const typeName = uniqueName(pascal(name), usedTypes);
    shapeCache.set(shape, typeName);
    const fields = Object.entries(v);
    const usedFields = new Set<string>();
    const lines = fields.map(([key, child]) => {
      const childType = typeExpr(child, key);
      if (lang === 'typescript') return `  ${JSON.stringify(key)}: ${childType};`;
      if (lang === 'go') return `  ${dedupeField(pascal(key), usedFields)} ${childType} ${tick}json:${JSON.stringify(key)}${tick}`;
      const { name: ident, alias } = pythonField(key);
      const field = dedupeField(ident, usedFields);
      return `    ${field}: ${childType}${alias || field !== ident ? ` = Field(alias=${JSON.stringify(key)})` : ''}`;
    });
    if (lang === 'typescript') decls.push(`interface ${typeName} {\n${lines.join('\n')}\n}`);
    else if (lang === 'go') decls.push(fields.length ? `type ${typeName} struct {\n${lines.join('\n')}\n}` : `type ${typeName} struct {}`);
    else decls.push(`class ${typeName}(BaseModel):\n${lines.join('\n') || '    pass'}`);
    return typeName;
  };

  const rootType = typeExpr(data, rootName);
  if (!decls.length) {
    const alias = pascal(rootName);
    decls.push(lang === 'typescript' ? `type ${alias} = ${rootType};` : lang === 'go' ? `type ${alias} = ${rootType}` : `${alias} = ${rootType}`);
  }
  const header = lang === 'typescript' ? '/** Generated locally from JSON */'
    : lang === 'go' ? '// Generated locally from JSON\npackage main'
      : '# Generated locally from JSON\nfrom pydantic import BaseModel, Field\nfrom typing import Any';
  return `${header}\n\n${decls.join('\n\n')}\n`;
}

export function queryJson(input: string, expression: string): unknown[] {
  return JSONPath<unknown[]>({ json: parseJson(input), path: expression || '$', wrap: true });
}
export function toCsv(value: unknown): string {
  const rows = Array.isArray(value) ? value : [value]; if (!rows.length) return '';
  const records: Record<string, unknown>[] = rows.map((r) => r && typeof r === 'object' && !Array.isArray(r) ? r as Record<string, unknown> : { value: r });
  const cols = [...new Set(records.flatMap(Object.keys))]; const cell = (v: unknown) => `"${(typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? '')).replace(/"/g, '""')}"`;
  return [cols.map(cell).join(','), ...records.map(r => cols.map(c => cell(r[c])).join(','))].join('\r\n');
}
