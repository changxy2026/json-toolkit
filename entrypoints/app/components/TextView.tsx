import { useMemo } from 'react';
import { parseJson, toLines, type JsonLine, type JsonLineKind } from '../../../utils/json';
import { copyText } from '../utils/clipboard';
import { NodeActions } from './NodeActions';

const LINE_CLASS: Record<JsonLineKind, string> = { open: 'tv-bracket', close: 'tv-bracket', string: 'tv-string', number: 'tv-number', boolean: 'tv-bool', null: 'tv-null' };

/** 用栈匹配每个 open 行对应的 close 行下标，空对象/空数组没有配对行 */
function matchPairs(lines: JsonLine[]): Map<number, number> {
  const stack: number[] = [];
  const pairs = new Map<number, number>();
  lines.forEach((line, i) => {
    if (line.kind === 'open') stack.push(i);
    else if (line.kind === 'close') {
      const open = stack.pop();
      if (open !== undefined) pairs.set(open, i);
    }
  });
  return pairs;
}

const childCount = (node: unknown): number => {
  if (Array.isArray(node)) return node.length;
  if (node !== null && typeof node === 'object') return Object.keys(node).length;
  return 0;
};

/** 过滤命中：键名或字符串值包含关键词 */
function lineMatches(line: JsonLine, filter: string): boolean {
  if (line.key !== null && line.key.toLowerCase().includes(filter)) return true;
  return typeof line.node === 'string' && line.node.toLowerCase().includes(filter);
}

type RowDesc = {
  key: string;
  gutter: number;
  indent: number;
  collapsible: boolean;
  isCollapsed: boolean;
  path: string;
  keyLabel: string | null;
  value: string;
  valueClass: string;
  trailingComma: boolean;
  name: string;
  node: unknown;
  isArray: boolean;
  count: number;
};

type TextViewProps = {
  text: string;
  collapsed: ReadonlySet<string>;
  onToggle: (path: string) => void;
  filter?: string;
};

/** 文本视图：一次性渲染全部可见行，对象 / 数组可折叠，支持字段过滤；滚动由面板独立滚动条负责 */
export function TextView({ text, collapsed, onToggle, filter = '' }: TextViewProps) {
  const lines = useMemo<JsonLine[] | null>(() => {
    try {
      const value: unknown = parseJson(text);
      // 只有标准的两空格缩进格式才能与节点一一对应（例如压缩后的单行文本不行）
      return JSON.stringify(value, null, 2) === text ? toLines(value) : null;
    } catch { return null; }
  }, [text]);
  const pairs = useMemo(() => (lines ? matchPairs(lines) : new Map<number, number>()), [lines]);

  const rows = useMemo<RowDesc[]>(() => {
    if (!lines) return [];
    const filterLower = filter.trim().toLowerCase();
    const hidden = new Set<number>();
    const out: RowDesc[] = [];
    lines.forEach((line, i) => {
      if (hidden.has(i)) return;
      const closeIdx = pairs.get(i);
      const collapsible = line.kind === 'open' && closeIdx !== undefined;
      const isCollapsed = collapsible && collapsed.has(line.path);
      if (isCollapsed) {
        for (let j = i + 1; j <= closeIdx!; j++) hidden.add(j);
      }
      if (filterLower && !lineMatches(line, filterLower)) return;

      const trimmed = line.text.trimStart();
      const indent = line.text.length - trimmed.length;
      const body = trimmed.replace(/,$/, '');
      const keyPart = line.key !== null ? `${JSON.stringify(line.key)}: ` : '';
      const rawValue = body.slice(keyPart.length);
      const name = line.key ?? (i === 0 ? 'root' : `item-${(line.path.match(/\[(\d+)\]$/) ?? [])[1] ?? i}`);
      const isArray = Array.isArray(line.node);
      out.push({
        key: line.path || `line-${i}`,
        gutter: i + 1,
        indent,
        collapsible,
        isCollapsed,
        path: line.path,
        keyLabel: line.key,
        value: isCollapsed ? (isArray ? '[ … ]' : '{ … }') : rawValue,
        valueClass: LINE_CLASS[line.kind],
        trailingComma: trimmed !== body,
        name,
        node: line.node,
        isArray,
        count: childCount(line.node),
      });
    });
    return out;
  }, [lines, pairs, collapsed, filter]);

  if (!lines) return <pre className="text-raw">{text}</pre>;

  return (
    <div className="text-view">
      {rows.map(r => (
        <div className="text-row" key={r.key}>
          <span className="text-gutter">{r.gutter}</span>
          <span className="text-code">
            {' '.repeat(r.indent)}
            {r.collapsible && (
              <button className="tv-toggle" onClick={() => onToggle(r.path)} title={r.isCollapsed ? '展开' : '折叠'}>
                {r.isCollapsed ? '›' : '⌄'}
              </button>
            )}
            {r.keyLabel !== null && <span className="tv-key" onClick={() => void copyText(r.path)} title="复制 JSONPath">{JSON.stringify(r.keyLabel)}</span>}
            {r.keyLabel !== null && <span className="tv-punct">: </span>}
            <span className={r.valueClass}>{r.value}</span>
            {r.isCollapsed && <span className="tv-muted">{r.count} 项</span>}
            {r.trailingComma && <span className="tv-punct">,</span>}
          </span>
          {r.node !== undefined && <NodeActions node={r.node} name={r.name} />}
        </div>
      ))}
    </div>
  );
}
