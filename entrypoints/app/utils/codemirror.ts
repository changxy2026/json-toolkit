import { json } from '@codemirror/lang-json';
import { EditorView } from '@codemirror/view';
import type { Extension } from '@codemirror/state';

/** 点击末行下方空白区时补齐空行并把光标落到末尾 */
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

/** 输入区通用扩展：JSON 语法高亮 + 自动换行 + 末行下方点击补行 */
export function createInputExtensions(): Extension[] {
  return [json(), EditorView.lineWrapping, fillBelowLastLine];
}
