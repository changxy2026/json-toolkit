import { memo, useMemo } from 'react';
import { copyText } from '../utils/clipboard';
import { NodeActions } from './NodeActions';

const INDENT = 14;

const isPrimitive = (v: unknown) => v === null || typeof v !== 'object';

/** 判断子树内是否有键或原始值命中过滤词 */
function subtreeMatch(value: unknown, key: string, filter: string): boolean {
  if (key.toLowerCase().includes(filter)) return true;
  if (isPrimitive(value)) return typeof value === 'string' && value.toLowerCase().includes(filter);
  const entries = Array.isArray(value) ? value.map((v, i) => [String(i), v] as const) : Object.entries(value as Record<string, unknown>);
  return entries.some(([k, v]) => subtreeMatch(v, k, filter));
}

const joinObjectPath = (path: string, key: string) =>
  /^[A-Za-z_]\w*$/.test(key) ? `${path}.${key}` : `${path}[${JSON.stringify(key)}]`;

type Row = {
  node: unknown;
  name: string;
  path: string;
  depth: number;
  hasChildren: boolean;
  expanded: boolean;
  key: string;
};

/** 把可见（未被折叠、命中过滤）的树拍平成行列表，一次性渲染；滚动由面板独立滚动条负责 */
function flatten(
  value: unknown,
  name: string,
  path: string,
  depth: number,
  collapsed: ReadonlySet<string>,
  filter: string,
  acc: Row[],
): void {
  if (filter && !subtreeMatch(value, name, filter)) return;
  const isObj = !isPrimitive(value);
  const entries = isObj
    ? (Array.isArray(value) ? value.map((v, i) => [String(i), v] as const) : Object.entries(value as Record<string, unknown>))
    : [];
  const hasChildren = entries.length > 0;
  const expanded = filter ? true : !collapsed.has(path);
  acc.push({ node: value, name, path, depth, hasChildren, expanded, key: path });
  if (!hasChildren || !expanded) return;
  entries.forEach(([k, v]) => {
    const childPath = Array.isArray(value) ? `${path}[${k}]` : joinObjectPath(path, k);
    flatten(v, k, childPath, depth + 1, collapsed, filter, acc);
  });
}

type TreeProps = {
  value: unknown;
  filter?: string;
  collapsed: ReadonlySet<string>;
  onToggle: (path: string) => void;
};

export const Tree = memo(function Tree({ value, filter = '', collapsed, onToggle }: TreeProps) {
  const rows = useMemo<Row[]>(() => {
    const acc: Row[] = [];
    flatten(value, '$', '$', 0, collapsed, filter.trim().toLowerCase(), acc);
    return acc;
  }, [value, collapsed, filter]);

  return (
    <div className="tree-view">
      {rows.map(r => {
        const count = Array.isArray(r.node) ? r.node.length : r.node !== null && typeof r.node === 'object' ? Object.keys(r.node).length : 0;
        return (
          <div className="tree-line" key={r.key} style={{ paddingLeft: 8 + r.depth * INDENT }}>
            {r.hasChildren && (
              <button className="tree-toggle" onClick={() => onToggle(r.path)} title={r.expanded ? '折叠' : '展开'}>
                {r.expanded ? '⌄' : '›'}
              </button>
            )}
            <span className="tree-key" onClick={() => void copyText(r.path)} title="复制 JSONPath">{r.name}</span>
            <span>:</span>
            {isPrimitive(r.node) && <span className={r.node === null ? 'tree-null' : typeof r.node === 'number' ? 'tree-number' : typeof r.node === 'boolean' ? 'tree-bool' : 'tree-value'}>{JSON.stringify(r.node)}</span>}
            {r.hasChildren && <button className="tree-count" onClick={() => void copyText(r.path)}>{Array.isArray(r.node) ? `[${count}]` : `{${count}}`}</button>}
            <NodeActions node={r.node} name={r.name} />
          </div>
        );
      })}
    </div>
  );
});
