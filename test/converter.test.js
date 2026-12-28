// 執行方式：npm test
const { test } = require('node:test');
const assert = require('node:assert');
const { s2t, t2s } = require('../converter');
const cases = require('./cases');
const s2tRules = require('../s2t-rules');
const t2sRules = require('../t2s-rules');

for (const [name, convert] of [['s2t', s2t], ['t2s', t2s]]) {
  const label = name === 's2t' ? '簡轉繁' : '繁轉簡';
  for (const [group, list] of Object.entries(cases[name])) {
    for (const [input, expected] of list) {
      test(`${label}｜${group}｜${input}`, () => assert.strictEqual(convert(input), expected));
    }
  }
}

test('句子連成一段文章時，結果和單獨轉一樣', () => {
  const groups = Object.entries(cases.s2t).filter(([group]) => !group.includes('混雜'));
  const list = groups.flatMap(([, pairs]) => pairs);
  assert.strictEqual(s2t(list.map(([input]) => input).join('\r\n')), list.map(([, expected]) => expected).join('\r\n'));
});

test('空字串、符號、英數字和 emoji 不變', () => {
  for (const text of ['', '\n', 'Hello, 123！', '「…」——🍎\r\n']) {
    assert.strictEqual(s2t(text), text);
    assert.strictEqual(t2s(text), text);
  }
});

test('規則表：每條規則都從它的字開始，而且不會改變長度', () => {
  for (const rules of [s2tRules, t2sRules]) {
    for (const [char, list] of Object.entries(rules)) {
      assert.strictEqual([...char].length, 1);
      for (const [source, to] of list) {
        assert.doesNotThrow(() => new RegExp(source, 'y'), source);
        const consumed = source.replace(/\(\?(?:<?[=!])(?:\[[^\]]*\]|\((?:[^()]|\([^()]*\))*\)|[^()[\]])*\)/g, '').split('|');
        for (const part of consumed) assert.ok(part.startsWith(char) && part.length === to.length, `${char}: ${source}`);
      }
    }
  }
});
