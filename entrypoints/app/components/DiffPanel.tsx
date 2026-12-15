import { useEffect, useRef, useState } from 'react';
import { MergeView } from '@codemirror/merge';
import { EditorView } from '@codemirror/view';
import { json } from '@codemirror/lang-json';
import { Panel } from './Panel';

type DiffPanelProps = {
  left: string;
  right: string;
  setLeft: (s: string) => void;
  setRight: (s: string) => void;
  stacked: boolean;
};

export default function DiffPanel({ left, right, setLeft, setRight, stacked }: DiffPanelProps) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const viewRef = useRef<MergeView | null>(null);
  /** 外部同步回写期间抑制 updateListener 回弹，避免打断正在输入的选区 */
  const suppressing = useRef(false);

  useEffect(() => {
    if (!host) return;
    const sync = (set: (s: string) => void) => EditorView.updateListener.of(u => {
      if (u.docChanged && !suppressing.current) set(u.state.doc.toString());
    });
    const view = new MergeView({
      a: { doc: left, extensions: [json(), sync(setLeft)] },
      b: { doc: right, extensions: [json(), sync(setRight)] },
      parent: host,
      orientation: 'a-b',
      highlightChanges: true,
      gutter: true,
      collapseUnchanged: { margin: 3, minSize: 4 },
    });
    viewRef.current = view;
    return () => { view.destroy(); viewRef.current = null; };
    // 仅在宿主挂载时初始化一次（初始文档取闭包内的 left/right）；后续内容由下方 effect 同步
  }, [host]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    let changed = false;
    for (const [side, doc] of [['a', left], ['b', right]] as const) {
      const editor = view[side];
      if (editor.state.doc.toString() !== doc) {
        suppressing.current = true;
        editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: doc } });
        changed = true;
      }
    }
    if (changed) window.setTimeout(() => { suppressing.current = false; }, 0);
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
