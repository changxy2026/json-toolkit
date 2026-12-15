import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  Braces, Code2, Columns2, Copy, Download, FileJson, Filter, Minimize2, Rows2, Search, WandSparkles,
  type LucideIcon,
} from 'lucide-react';
import {
  collectCollapsiblePaths, countNodes, describeParseError, escapeJson, formatJson, minifyJson, parseJson, queryJson,
  queryJsonValue, repairJson, toCode, toCsv, unescapeJson, type Language,
} from '../../utils/json';
import { copyText } from './utils/clipboard';
import { saveFile } from './utils/download';
import { useDebouncedValue } from './hooks/useDebouncedValue';
import { useLocalStorage } from './hooks/useLocalStorage';
import { Panel } from './components/Panel';
import { Tree } from './components/Tree';
import { TextView } from './components/TextView';
import { JsonInput } from './components/JsonInput';
import { CodegenEditor } from './components/CodegenEditor';

const DiffPanel = lazy(() => import('./components/DiffPanel'));

type Tab = 'format' | 'code' | 'diff';
const starter = '{"name":"JSON Toolkit","version":1,"features":["format","repair"],"active":true}';

export default function App() {
  const [tab, setTab] = useState<Tab>('format');
  const [input, setInput] = useState(starter);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [lang, setLang] = useLocalStorage<Language>('jt-lang', 'typescript');
  const [view, setView] = useLocalStorage<'text' | 'tree'>('jt-view', 'text');
  const [stacked, setStacked] = useLocalStorage<boolean>('jt-stacked', false);
  const [left, setLeft] = useState(starter);
  const [right, setRight] = useState(starter.replace('1,', '2,'));
  const [path, setPath] = useState('');
  const [filter, setFilter] = useState('');
  const [collapsedPaths, setCollapsedPaths] = useState<ReadonlySet<string>>(() => new Set());

  // 输入防抖：停止输入后再解析，避免大文本每次按键都 parse + 序列化
  const debouncedInput = useDebouncedValue(input);
  const parsed = useMemo(() => {
    try { return parseJson(debouncedInput); } catch { return null; }
  }, [debouncedInput]);
  const formatted = useMemo(() => parsed !== null ? JSON.stringify(parsed, null, 2) : '', [parsed]);

  /** 文本视图内容：操作结果优先，否则取当前输入的格式化文本 */
  const textView = output || formatted;
  const isText = Boolean(textView) && (Boolean(output) || view === 'text');
  const fullText = textView || input;
  const splitClass = `split${stacked ? ' vertical' : ''}`;

  const [queryCount, setQueryCount] = useState<number | null>(null);
  const [queryRows, setQueryRows] = useState<unknown[]>([]);
  useEffect(() => {
    if (parsed === null) { setQueryCount(null); setQueryRows([]); return; }
    let alive = true;
    queryJsonValue(parsed, path || '$')
      .then(rows => { if (alive) { setQueryCount(rows.length); setQueryRows(rows); } })
      .catch(() => { if (alive) { setQueryCount(null); setQueryRows([]); } });
    return () => { alive = false; };
  }, [parsed, path]);
  const queryPreview = useMemo(() => {
    if (!queryRows.length) return '';
    const text = JSON.stringify(queryRows[0]);
    return text.length > 120 ? `${text.slice(0, 120)}…` : text;
  }, [queryRows]);

  const LARGE_LIMIT = 2_000_000;
  const tooLarge = input.length > LARGE_LIMIT;
  const stats = parsed !== null ? `${input.length} 字符 · ${countNodes(parsed)} 节点` : '';

  const collapsiblePaths = useMemo(() => parsed !== null ? collectCollapsiblePaths(parsed) : [], [parsed]);
  const allCollapsed = collapsiblePaths.length > 0 && collapsedPaths.size >= collapsiblePaths.length;
  const togglePath = (p: string) => setCollapsedPaths(prev => {
    const next = new Set(prev);
    if (next.has(p)) next.delete(p); else next.add(p);
    return next;
  });
  const toggleAll = () => setCollapsedPaths(allCollapsed ? new Set() : new Set(collapsiblePaths));

  const inputRef = useRef(input);
  inputRef.current = input;

  const run = (fn: () => string | Promise<string>) => {
    Promise.resolve()
      .then(fn)
      .then(out => { setOutput(out); setError(''); setMessage('已在本地完成'); })
      .catch(e => { setError(describeParseError(e, input)); setMessage(''); });
  };
  const updateInput = (v: string) => { setInput(v); setOutput(''); setError(''); setMessage(''); setCollapsedPaths(new Set()); };
  const switchTab = (id: Tab) => { setTab(id); setOutput(''); setError(''); setMessage(''); };
  const clearResult = () => { setOutput(''); setError(''); setMessage(''); };

  // Ctrl / Cmd + Enter 快速格式化
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        try {
          setOutput(formatJson(inputRef.current));
          setError('');
          setMessage('已在本地完成');
        } catch (err) {
          setError(describeParseError(err, inputRef.current));
          setMessage('');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const tabs: [Tab, string, LucideIcon][] = [
    ['format', '格式化 / 树视图', FileJson],
    ['code', '代码生成', Code2],
    ['diff', '差异对比', Columns2],
  ];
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
        </>} footer={<span className={error ? 'status-error' : 'status-ok'}>{error || (tooLarge ? '输入过大，可能卡顿' : message) || stats || '输入 JSON 后可预览结构'}</span>}>
          <JsonInput value={input} onChange={updateInput} placeholder="在此粘贴或输入 JSON" />
        </Panel>

        <Panel title="解析结果" badge={isText ? '文本' : parsed !== null ? '树视图' : '待输入'} actions={<>
          <button className="tool" onClick={() => { setView('text'); clearResult(); }}>文本视图</button>
          <button className="tool" onClick={() => { setView('tree'); clearResult(); }}>树形视图</button>
          <span className="tool filter-tool"><Filter size={12} /><input className="field" value={filter} onChange={e => setFilter(e.target.value)} placeholder="过滤字段" aria-label="过滤字段" /></span>
          {parsed !== null && collapsiblePaths.length > 0 && (
            <button className="tool" onClick={toggleAll}>{allCollapsed ? '展开' : '折叠'}</button>
          )}
          <button className="tool" onClick={() => void copyText(fullText)} title="复制全部 JSON"><Copy size={14} />复制</button>
          <button className="tool" onClick={() => saveFile(fullText, 'output.json', 'application/json')} title="下载全部 JSON"><Download size={14} />下载</button>
        </>} footer={<>
          <button className="tool" onClick={() => switchTab('code')}><Code2 size={13} />生成代码</button>
          <button className="tool" onClick={() => {
            void (async () => {
              try {
                const rows = await queryJson(input, path || '$');
                saveFile(toCsv(rows), 'data.csv', 'text/csv');
              } catch (e) { setError(describeParseError(e, input)); }
            })();
          }}><Download size={13} />JSONPath 导出 CSV</button>
          {queryCount !== null && <span className="query-count">{queryCount} 条结果</span>}
          {queryPreview && <span className="query-preview" title={queryPreview}>预览: {queryPreview}</span>}
          <span className="spacer" />
          <Search size={13} />
          <input className="field path-field" value={path} onChange={e => setPath(e.target.value)} placeholder="JSONPath，如 $.features[*]" aria-label="JSONPath 表达式" />
        </>}>
          {isText ? <TextView text={textView} collapsed={collapsedPaths} onToggle={togglePath} filter={filter} />
            : parsed !== null ? <div className="pad"><Tree value={parsed} filter={filter} collapsed={collapsedPaths} onToggle={togglePath} /></div>
              : <div className="placeholder">{view === 'text' ? '输入 JSON 后即可预览格式化文本。' : '输入 JSON 后即可预览树形结构。'}</div>}
        </Panel>
      </div>}

      {tab === 'code' && <div className={splitClass}>
        <Panel title="输入 · JSON" badge="可编辑" footer={<span>{error || message || '在此编辑 JSON，右侧生成对应模型'}</span>}>
          <JsonInput value={input} onChange={updateInput} placeholder="在此粘贴或输入 JSON" />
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
          {output ? <CodegenEditor value={output} lang={lang} />
            : <div className="placeholder">从左侧 JSON 生成强类型模型。</div>}
        </Panel>
      </div>}

      {tab === 'diff' && <Suspense fallback={<div className="placeholder">加载差异对比…</div>}>
        <DiffPanel left={left} right={right} setLeft={setLeft} setRight={setRight} stacked={stacked} />
      </Suspense>}
    </div>
  </main>;
}
