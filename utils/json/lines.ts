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
