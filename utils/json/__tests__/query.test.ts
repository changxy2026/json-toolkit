import { describe, it, expect } from 'vitest';
import { toCsv } from '../query';

describe('toCsv', () => {
  it('null 输出空串，嵌套对象拍平为点号路径列', () => {
    const csv = toCsv([{ name: 'x', meta: { age: 3 }, tags: ['a'], nil: null }]);
    const [header, row] = csv.split('\r\n');
    expect(header).toContain('meta.age');
    expect(header).toContain('tags');
    expect(row).toContain('3');
    expect(row).toContain('[""a""]');
    expect(row).toMatch(/,""/);
  });

  it('空数组返回空串', () => {
    expect(toCsv([])).toBe('');
  });

  it('引号双写转义', () => {
    const csv = toCsv([{ text: 'he said "hi"' }]);
    expect(csv).toContain('"he said ""hi"""');
  });
});
