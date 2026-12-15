import { describe, it, expect } from 'vitest';
import { toCode } from '../codegen';

describe('toCode TypeScript', () => {
  it('兄弟对象缺失字段标记为可选', () => {
    const out = toCode('[{ "a": 1, "b": "x" }, { "a": 2 }]', 'typescript');
    expect(out).toMatch(/"a": number;/);
    expect(out).toMatch(/"b"\?: string;/);
  });
});

describe('toCode Python', () => {
  it('null 生成可空类型', () => {
    const out = toCode('{ "v": null }', 'python');
    expect(out).toContain('Any | None');
  });

  it('可选字段默认 None', () => {
    const out = toCode('[{ "a": 1 }, { "a": 2, "b": "x" }]', 'python');
    expect(out).toContain('b: str | None = None');
  });
});

describe('toCode Go', () => {
  it('可选字段带 omitempty 标签', () => {
    const out = toCode('[{ "a": 1 }, { "a": 2, "b": "x" }]', 'go');
    expect(out).toContain('json:"b,omitempty"');
  });
});
