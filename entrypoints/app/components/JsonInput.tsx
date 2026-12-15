import { useMemo } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { vscodeLight } from '@uiw/codemirror-theme-vscode';
import { createInputExtensions } from '../utils/codemirror';

type JsonInputProps = {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
};

/** 输入区 CodeMirror：JSON 高亮 + 自动换行 + 末行下方点击补行 */
export function JsonInput({ value, onChange, placeholder }: JsonInputProps) {
  const extensions = useMemo(createInputExtensions, []);
  return <CodeMirror value={value} height="100%" theme={vscodeLight} extensions={extensions} placeholder={placeholder} onChange={onChange} />;
}
