import { useEffect, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { vscodeLight } from '@uiw/codemirror-theme-vscode';
import type { Extension } from '@codemirror/state';
import type { Language } from '../../../utils/json';

/** 代码生成结果编辑器：按所选语言动态加载语法包，避免首屏打入 go/python 等语言扩展 */
async function loadLanguage(lang: Language): Promise<Extension> {
  if (lang === 'typescript') {
    const { javascript } = await import('@codemirror/lang-javascript');
    return javascript({ typescript: true });
  }
  if (lang === 'python') {
    const { python } = await import('@codemirror/lang-python');
    return python();
  }
  const { go } = await import('@codemirror/lang-go');
  return go();
}

export function CodegenEditor({ value, lang }: { value: string; lang: Language }) {
  const [extensions, setExtensions] = useState<Extension[]>([]);
  useEffect(() => {
    let alive = true;
    void loadLanguage(lang).then(ext => { if (alive) setExtensions([ext]); });
    return () => { alive = false; };
  }, [lang]);
  return <CodeMirror value={value} height="100%" theme={vscodeLight} extensions={extensions} editable={false} />;
}
