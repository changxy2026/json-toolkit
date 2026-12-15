import { Copy, Download } from 'lucide-react';
import { copyText } from '../utils/clipboard';
import { saveFile } from '../utils/download';

/** 节点值的复制文本：字符串不带引号，其余为格式化 JSON */
const nodeText = (node: unknown) => typeof node === 'string' ? node : JSON.stringify(node, null, 2);

/** 单个节点行的复制 / 下载操作，树形视图与文本视图共用 */
export function NodeActions({ node, name }: { node: unknown; name: string }) {
  const file = `${(name === '$' ? 'root' : name).replace(/[^a-zA-Z0-9_-]/g, '_') || 'node'}.json`;
  return <span className="tree-actions">
    <button onClick={() => void copyText(nodeText(node))} title="复制节点值"><Copy size={12} /></button>
    <button onClick={() => saveFile(JSON.stringify(node, null, 2), file, 'application/json')} title="下载节点值为 JSON"><Download size={12} /></button>
  </span>;
}
