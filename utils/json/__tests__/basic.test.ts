import { describe, it, expect } from 'vitest';
import { countNodes, collectCollapsiblePaths, describeParseError, unescapeJson } from '../basic';

describe('unescapeJson', () => {
  it('解码 UTF-16 代理对 emoji', () => {
    expect(unescapeJson('\\uD83D\\uDE00')).toBe('😀');
  });

  it('还原常见简单转义', () => {
    expect(unescapeJson('line\\nbreak\\ttab\\"quote')).toBe('line\nbreak\ttab"quote');
  });

  it('合法 JSON 字符串直接返回原值', () => {
    expect(unescapeJson('"hello"')).toBe('hello');
  });
});

describe('countNodes', () => {
  it('统计对象、数组与叶子节点', () => {
    expect(countNodes({ a: [1, 2] })).toBe(4);
    expect(countNodes('x')).toBe(1);
    expect(countNodes(null)).toBe(1);
  });
});

describe('collectCollapsiblePaths', () => {
  it('只收集含子成员的对象 / 数组路径', () => {
    expect(collectCollapsiblePaths({ a: [1, 2], b: 1 })).toEqual(['$', '$.a']);
  });
});

describe('describeParseError', () => {
  it('保留原始错误信息', () => {
    try {
      JSON.parse('{"a":}');
      expect.unreachable();
    } catch (e) {
      expect(describeParseError(e, '{"a":}')).toContain('Unexpected token');
    }
  });
});
