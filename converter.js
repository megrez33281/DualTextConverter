// converter.js
// 繁簡轉換核心。不依賴 Electron，可以單獨測試。
const OpenCC = require('opencc-js');
const s2tRules = require('./s2t-rules');
const t2sRules = require('./t2s-rules');

// 'tw' 只轉字、不轉換兩岸用詞
const openccS2T = OpenCC.Converter({ from: 'cn', to: 'tw' });
const openccT2S = OpenCC.Converter({ from: 'tw', to: 'cn' });

// OpenCC 轉完後仍要統一的異體字
const s2tVariants = {
  '纔': '才',
  '羣': '群',
  '麪': '麵',
  '茍': '苟',
  '莪': '我',
  '甯': '寧',
  '実': '實',
  '満': '滿',
  '裏': '裡',
  '着': '著',
};
const variantPattern = new RegExp(`[${Object.keys(s2tVariants).join('')}]`, 'g');
// 「干淨」是只轉了一半的「乾淨」，OpenCC 認不出來，一起補上
const unifyVariants = (text) => text
  .replace(variantPattern, (char) => s2tVariants[char])
  .replace(/干(?=淨)/g, '乾');

function compileRules(rules) {
  const compiled = new Map();
  for (const [char, list] of Object.entries(rules)) {
    compiled.set(char, list.map(([source, to]) => [new RegExp(source, 'my'), to]));
  }
  return compiled;
}

// 依原文 source 的前後文，修正 OpenCC 的結果 converted
function applyRules(compiled, source, converted) {
  if (source.length !== converted.length) return converted; // 位置對不上時不動
  const out = converted.split('');
  for (let i = 0; i < source.length; i++) {
    const list = compiled.get(source[i]);
    if (!list) continue;
    for (const [regex, to] of list) {
      regex.lastIndex = i;
      if (regex.test(source)) {
        for (let k = 0; k < to.length; k++) out[i + k] = to[k];
      }
    }
  }
  return out.join('');
}

const s2tCompiled = compileRules(s2tRules);
const t2sCompiled = compileRules(t2sRules);

// 逐行處理：前後文不跨行，長篇小說也不會一次吃太多記憶體
const byLine = (convertLine) => (text) => text.split('\n').map(convertLine).join('\n');

const convertT2SLine = (line) => applyRules(t2sCompiled, line, openccT2S(line));
const convertS2TLine = (line) => applyRules(s2tCompiled, line, unifyVariants(openccS2T(line)));

// ── 原文已經是繁體，或繁簡混雜 ──

// 繁體本來就有的字。看到它們不能判斷原文是簡體（例：只有、干涉、皇后、公里）
const SHARED_CHARS = new Set('伙里栖岩干托斗游郁采云征于准尸丑几吁后划台范霉朴凶占余么辟据仆岳栗腌佣厘夸熏幺丰咸恒涌膻抬蜡腊叶价杰冢夫姜沈胡曲谷升才志致舍症秋万虫痴布咽挨困秘唇床娘溪背梁克象哄糊挂杆雇吃泄污灶皂泛注卷回凄只面松系制周表折别借愈扎喂冲出了向合同家當局御恤愿戚拐旋板杠杯欲沾淀漓烟特率累芸苔蒙蔑术迹郡酸');

const kindCache = new Map();
// 'T' 只在繁體出現，'S' 只在簡體出現，'' 兩邊都有
function charKind(char) {
  let kind = kindCache.get(char);
  if (kind === undefined) {
    if (convertT2SLine(char) !== char) kind = 'T';
    else if (!SHARED_CHARS.has(char) && unifyVariants(openccS2T(char)) !== char) kind = 'S';
    else kind = '';
    kindCache.set(char, kind);
  }
  return kind;
}

function countKinds(text) {
  let traditional = 0;
  let simplified = 0;
  for (const char of text) {
    if (char < '\u3400') continue;
    const kind = charKind(char);
    if (kind === 'T') traditional++;
    else if (kind === 'S') simplified++;
  }
  return { traditional, simplified };
}

function convertMixedLine(line, documentIsTraditional) {
  const { traditional, simplified } = countKinds(line);
  if (traditional === 0 && (simplified > 0 || !documentIsTraditional)) return convertS2TLine(line);

  const lineIsTraditional = traditional === simplified ? documentIsTraditional : traditional > simplified;
  if (lineIsTraditional && simplified === 0) return unifyVariants(line);

  // 先統一成簡體再轉，詞才對得起來；原文已是繁體的字保留原樣
  const normalized = Array.from(line, (char) => (charKind(char) === 'T' ? convertT2SLine(char) : char)).join('');
  const converted = convertS2TLine(normalized);
  if (converted.length !== line.length) return convertS2TLine(line);
  let out = '';
  for (let i = 0; i < line.length; i++) {
    const kind = charKind(line[i]);
    const keep = kind === 'T' || (kind === '' && lineIsTraditional);
    out += keep ? line[i] : converted[i];
  }
  return unifyVariants(out);
}

function simplifiedToTraditional(text) {
  const { traditional, simplified } = countKinds(text);
  const documentIsTraditional = traditional > simplified;
  return byLine((line) => convertMixedLine(line, documentIsTraditional))(text);
}

const traditionalToSimplified = byLine(convertT2SLine);

module.exports = { s2t: simplifiedToTraditional, t2s: traditionalToSimplified };
