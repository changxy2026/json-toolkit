import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { vscodeLight } from '@uiw/codemirror-theme-vscode';
import { json } from '@codemirror/lang-json';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { go } from '@codemirror/lang-go';
import { MergeView } from '@codemirror/merge';
import { EditorView } from '@codemirror/view';
import { Braces, Code2, Columns2, Copy, Download, FileJson, Minimize2, Rows2, WandSparkles, Search } from 'lucide-react';
import { escapeJson, formatJson, minifyJson, parseJson, queryJson, repairJson, toCode, toCsv, toLines, unescapeJson, type JsonLine, type Language } from '../../utils/jsonProcessor';

type Tab = 'format' | 'code' | 'diff';
const starter = '{"name":"JSON Toolkit","version":1,"features":["format","repair"],"active":true}';

const fillBelowLastLine = EditorView.domEventHandlers({
  mousedown(event, view) {
    if (event.button !== 0) return false;
    const blocks = view.viewportLineBlocks;
    const last = blocks[blocks.length - 1];
    if (!last) return false;
    const y = event.clientY - view.documentTop;
    if (y <= last.bottom) return false;
    const count = Math.max(1, Math.round((y - last.bottom) / view.defaultLineHeight));
    const end = view.state.doc.length;
    view.dispatch({
      changes: { from: end, insert: '\n'.repeat(count) },
      selection: { anchor: end + count },
      scrollIntoView: true,
    });
    return true;
  },
});
const inputExtensions = [json(), EditorView.lineWrapping, fillBelowLastLine];

async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    document.execCommand('copy');
    helper.remove();
  }
}

function saveFile(text: string, name: string, type = 'text/plain'): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** 节点值的复制文本：字符串不带引号，其余为格式化 JSON */
const nodeText = (node: unknown) => typeof node === 'string' ? node : JSON.stringify(node, null, 2);

/** 单个节点行的复制 / 下载操作，树形视图与文本视图共用 */
function NodeActions({ node, name }: { node: unknown; name: string }) {
  const file = `${(name === '$' ? 'root' : name).replace(/[^a-zA-Z0-9_-]/g, '_') || 'node'}.json`;
  return <span className="tree-actions">
    <button onClick={() => void copyText(nodeText(node))} title="复制节点值"><Copy size={12} /></button>
    <button onClick={() => saveFile(JSON.stringify(node, null, 2), file, 'application/json')} title="下载节点值为 JSON"><Download size={12} /></button>
  </span>;
}

function Panel({ title, badge, actions, children, footer }: { title: string; badge?: string; actions?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return <section className="panel">
    <div className="panel-head">
      <span className="panel-title">{title}</span>
      {badge && <span className="panel-badge">{badge}</span>}
      <div className="panel-actions">{actions}</div>
    </div>
    <div className="panel-body">{children}</div>
    {footer && <div className="panel-foot">{footer}</div>}
  </section>;
}

function Tree({ value, name = '$', path = '', depth = 0 }: { value: unknown; name?: string; path?: string; depth?: number }): ReactNode {
  const [open, setOpen] = useState(depth < 2);
  const isObj = value !== null && typeof value === 'object';
  const entries = isObj ? (Array.isArray(value) ? value.map((v, i) => [String(i), v] as const) : Object.entries(value as Record<string, unknown>)) : [];
  const p = path ? (Array.isArray(value) ? `${path}[${name}]` : `${path}.${name}`) : name;
  return <div className="tree-node" style={{ border: depth === 0 ? 'none' : undefined }}>
    <div className="tree-line">
      {isObj && <button onClick={() => setOpen(!open)}>{open ? '⌄' : '›'}</button>}
      <span className="tree-key" onClick={() => void copyText(p)} title="复制 JSONPath">{name}</span>
      <span>:</span>
      {!isObj && <span className={value === null ? 'tree-null' : typeof value === 'number' ? 'tree-number' : typeof value === 'boolean' ? 'tree-bool' : 'tree-value'}>{JSON.stringify(value)}</span>}
      {isObj && <button className="tree-count" onClick={() => void copyText(p)}>{Array.isArray(value) ? `[${entries.length}]` : `{${entries.length}}`}</button>}
      <NodeActions node={value} name={name} />
    </div>
    {isObj && open && entries.map(([k, v]) => <Tree key={`${p}.${k}`} value={v} name={k} path={p} depth={depth + 1} />)}
  </div>;
}

const LINE_CLASS: Record<JsonLine['kind'], string> = { open: 'tv-bracket', close: 'tv-bracket', string: 'tv-string', number: 'tv-number', boolean: 'tv-bool', null: 'tv-null' };

/** 文本视图：逐行显示格式化 JSON，每一行节点悬停可复制 / 下载 */
function TextView({ text }: { text: string }) {
  const lines = useMemo<JsonLine[] | null>(() => {
    try {
      const value: unknown = JSON.parse(text);
      // 只有标准的两空格缩进格式才能与节点一一对应（例如压缩后的单行文本不行）
      return JSON.stringify(value, null, 2) === text ? toLines(value) : null;
    } catch { return null; }
  }, [text]);
  if (!lines) return <pre className="text-raw">{text}</pre>;
  return <div className="text-view">{lines.map((line, i) => {
    const trimmed = line.text.trimStart();
    const indent = line.text.length - trimmed.length;
    const body = trimmed.replace(/,$/, '');
    const keyPart = line.key !== null ? `${JSON.stringify(line.key)}: ` : '';
    const value = body.slice(keyPart.length);
    const name = line.key ?? (i === 0 ? 'root' : `item-${(line.path.match(/\[(\d+)\]$/) ?? [])[1] ?? i}`);
    return <div className="text-row" key={i}>
      <span className="text-gutter">{i + 1}</span>
      <span className="text-code">
        {' '.repeat(indent)}
        {line.key !== null && <span className="tv-key" onClick={() => void copyText(line.path)} title="复制 JSONPath">{JSON.stringify(line.key)}</span>}
        {line.key !== null && <span className="tv-punct">: </span>}
        <span className={LINE_CLASS[line.kind]}>{value}</span>
        {trimmed !== body && <span className="tv-punct">,</span>}
      </span>
      {line.node !== undefined && <NodeActions node={line.node} name={name} />}
    </div>;
  })}</div>;
}

export default function App() {
  const [tab, setTab] = useState<Tab>('format'), [input, setInput] = useState(starter), [output, setOutput] = useState(''), [error, setError] = useState(''), [message, setMessage] = useState('');
  const [lang, setLang] = useState<Language>('typescript');
  const [stacked, setStacked] = useState(false);
  const [left, setLeft] = useState(starter), [right, setRight] = useState(starter.replace('1,', '2,')), [path, setPath] = useState('');
  const splitClass = `split${stacked ? ' vertical' : ''}`;

  const run = (fn: () => string) => { try { setOutput(fn()); setError(''); setMessage('已在本地完成'); } catch (e) { setError(e instanceof Error ? e.message : 'JSON 格式无效'); setMessage(''); } };
  const updateInput = (v: string) => { setInput(v); setOutput(''); setError(''); setMessage(''); };
  const switchTab = (id: Tab) => { setTab(id); setOutput(''); setError(''); setMessage(''); };
  const parsed = useMemo(() => { try { return parseJson(input); } catch { return null; } }, [input]);
  const tabs: [Tab, string, typeof FileJson][] = [['format', '格式化 / 树视图', FileJson], ['code', '代码生成', Code2], ['diff', '差异对比', Columns2]];
  const langLabel = lang === 'typescript' ? 'TypeScript 接口' : lang === 'go' ? 'Go 结构体' : 'Python Pydantic 模型';

  return <main className="app-shell">
    <header className="app-header">
      <div className="logo"><Braces size={18} /></div>
      <div className="brand"><div>JSON Toolkit</div></div>
      <button className="layout-btn" title={stacked ? '切换为左右布局' : '切换为上下布局'} aria-label={stacked ? '切换为左右布局' : '切换为上下布局'} onClick={() => setStacked(v => !v)}>
        {stacked ? <Columns2 size={16} /> : <Rows2 size={16} />}
      </button>
    </header>

    <nav className="tabs">
      {tabs.map(([id, label, Icon]) => <button key={id} onClick={() => switchTab(id)} className={`tab ${tab === id ? 'active' : ''}`}>
        <Icon size={14} />{label}
      </button>)}
    </nav>

    <div className="workspace">
      {tab === 'format' && <div className={splitClass}>
        <Panel title="输入 · JSON" badge="可编辑" actions={<>
          <button className="tool" onClick={() => run(() => formatJson(input))}><WandSparkles size={14} />格式化</button>
          <button className="tool" onClick={() => run(() => repairJson(input))}><Braces size={14} />修复</button>
          <button className="tool" onClick={() => run(() => minifyJson(input))}><Minimize2 size={14} />压缩</button>
          <button className="tool" onClick={() => updateInput(unescapeJson(input))}>去转义</button>
          <button className="tool" onClick={() => updateInput(escapeJson(input))}>加转义</button>
        </>} footer={<>
          <span className={error ? 'status-error' : 'status-ok'}>{error || message || '输入 JSON 后可预览结构'}</span>
        </>}>
          <CodeMirror value={input} height="100%" theme={vscodeLight} extensions={inputExtensions} placeholder="在此粘贴或输入 JSON" onChange={updateInput} />
        </Panel>
        <Panel title="解析结果" badge={output ? '文本' : parsed !== null ? '树视图' : '待输入'} actions={<>
          <button className="tool" onClick={() => run(() => formatJson(input))}>文本视图</button>
          <button className="tool" onClick={() => { setOutput(''); setError(''); setMessage(''); }}>树形视图</button>
          <button className="tool" onClick={() => void copyText(output)} title="复制全部 JSON"><Copy size={14} />复制</button>
          <button className="tool" onClick={() => saveFile(output, 'output.json', 'application/json')} title="下载全部 JSON"><Download size={14} />下载</button>
        </>} footer={<>
          <button className="tool" onClick={() => switchTab('code')}><Code2 size={13} />生成代码</button>
          <button className="tool" onClick={() => { try { const csv = toCsv(queryJson(input, path || '$')); saveFile(csv, 'data.csv', 'text/csv'); } catch (e) { setError(String(e)); } }}><Download size={13} />JSONPath 导出 CSV</button>
          <span className="spacer" />
          <Search size={13} />
          <input className="field path-field" value={path} onChange={e => setPath(e.target.value)} placeholder="JSONPath，如 $.features[*]" aria-label="JSONPath 表达式" />
        </>}>
          {output ? <TextView text={output} />
            : parsed !== null ? <div className="pad"><Tree value={parsed} /></div>
              : <div className="placeholder">输入 JSON 后即可预览树形结构。</div>}
        </Panel>
      </div>}

      {tab === 'code' && <div className={splitClass}>
        <Panel title="输入 · JSON" badge="可编辑" footer={<span>{error || message || '在此编辑 JSON，右侧生成对应模型'}</span>}>
          <CodeMirror value={input} height="100%" theme={vscodeLight} extensions={inputExtensions} placeholder="在此粘贴或输入 JSON" onChange={updateInput} />
        </Panel>
        <Panel title="生成代码" badge={langLabel} actions={<>
          <select className="field" value={lang} onChange={e => setLang(e.target.value as Language)}>
            <option value="typescript">TypeScript 接口</option>
            <option value="go">Go 结构体</option>
            <option value="python">Python Pydantic 模型</option>
          </select>
          <button className="primary" onClick={() => run(() => toCode(input, lang))}>生成代码</button>
          <button className="tool" onClick={() => void copyText(output)}><Copy size={14} />复制</button>
          <button className="tool" onClick={() => saveFile(output, lang === 'typescript' ? 'model.ts' : lang === 'go' ? 'model.go' : 'model.py', 'text/plain')}><Download size={14} />下载</button>
        </>} footer={<span className={error ? 'status-error' : 'status-ok'}>{error || message || '强类型模型在本地生成'}</span>}>
          {output ? <CodeMirror value={output} height="100%" theme={vscodeLight} extensions={[lang === 'typescript' ? javascript({ typescript: true }) : lang === 'python' ? python() : go()]} editable={false} />
            : <div className="placeholder">从左侧 JSON 生成强类型模型。</div>}
        </Panel>
      </div>}

      {tab === 'diff' && <DiffPanel left={left} right={right} setLeft={setLeft} setRight={setRight} stacked={stacked} />}
    </div>

  </main>;
}

function DiffPanel({ left, right, setLeft, setRight, stacked }: { left: string; right: string; setLeft: (s: string) => void; setRight: (s: string) => void; stacked: boolean }) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const viewRef = useRef<MergeView | null>(null);
  useEffect(() => {
    if (!host) return;
    const sync = (set: (s: string) => void) => EditorView.updateListener.of(u => { if (u.docChanged) set(u.state.doc.toString()); });
    const view = new MergeView({
      a: { doc: left, extensions: [json(), sync(setLeft)] },
      b: { doc: right, extensions: [json(), sync(setRight)] },
      parent: host, orientation: 'a-b', highlightChanges: true, gutter: true, collapseUnchanged: { margin: 3, minSize: 4 }
    });
    viewRef.current = view;
    return () => { view.destroy(); viewRef.current = null; };
  }, [host]);
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    for (const [side, doc] of [['a', left], ['b', right]] as const) {
      const editor = view[side];
      if (editor.state.doc.toString() !== doc) editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: doc } });
    }
  }, [left, right]);
  return <div className="diff-wrap">
    <Panel title="差异对比" badge="左右视图" footer={<span>左右编辑器与下方文本框双向同步</span>}>
      <div ref={setHost} className="merge-host" />
    </Panel>
    <div className={`split split-bottom${stacked ? ' vertical' : ''}`}>
      <Panel title="左侧 JSON" badge="可编辑"><textarea className="json-area" value={left} onChange={e => setLeft(e.target.value)} aria-label="左侧 JSON" /></Panel>
      <Panel title="右侧 JSON" badge="可编辑"><textarea className="json-area" value={right} onChange={e => setRight(e.target.value)} aria-label="右侧 JSON" /></Panel>
    </div>
  </div>;
}
