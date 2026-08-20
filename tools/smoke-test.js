/* 自媒体创作工具台 - 核心逻辑冒烟测试（node 环境，DOM 用桩替代） */
const fs = require('fs');
const vm = require('vm');
const path = process.argv[2] || '自媒体创作工具台.html';
const html = fs.readFileSync(path, 'utf8');
const m = html.match(/<script>([\s\S]*?)<\/script>/);
if (!m) { console.error('FAIL: no <script> found'); process.exit(1); }
const js = m[1].replace(/\n\s*init\(\);\s*$/, '');

/* ---------- DOM 桩 ---------- */
function makeEl() {
  return {
    innerHTML: '', textContent: '', value: '', style: {}, files: [], dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {}, removeEventListener() {}, appendChild() {}, removeChild() {},
    setAttribute() {}, getAttribute() { return null; }, closest() { return makeEl(); },
    querySelector() { return makeEl(); }, querySelectorAll() { return []; },
    scrollIntoView() {}, focus() {}, select() {}, click() {},
  };
}
const __els = {};
function getEl(sel) { if (!__els[sel]) __els[sel] = makeEl(); return __els[sel]; }

globalThis.document = {
  querySelector: (s) => getEl(s),
  querySelectorAll: () => [],
  createElement: () => makeEl(),
  body: makeEl(),
  execCommand: () => true,
  addEventListener() {},
};
globalThis.window = { devicePixelRatio: 1, scrollTo() {}, addEventListener() {} };
globalThis.navigator = {};
globalThis.localStorage = {
  _d: {},
  getItem(k) { return this._d[k] || null; },
  setItem(k, v) { this._d[k] = String(v); },
  removeItem(k) { delete this._d[k]; },
};
globalThis.requestAnimationFrame = () => {}; // 跳过 canvas 绘制
globalThis.Blob = class { constructor(parts, opts) { this.parts = parts; this.opts = opts; } };
globalThis.URL = { createObjectURL: () => 'blob:fake', revokeObjectURL() {} };
globalThis.FileReader = class { readAsText() {} };

try {
  vm.runInThisContext(js, { filename: 'app.js' });
} catch (e) {
  console.error('FAIL: 脚本执行异常:', e.message);
  process.exit(1);
}

const G = globalThis;
let pass = 0, fail = 0;
function ok(cond, name) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.error('  ✗ ' + name); }
}

/* ---------- 断言 ---------- */
console.log('== 赛道知识库 ==');
const trackCount = Object.keys(G.TRACKS).length;
ok(trackCount >= 20, '内置赛道数量 >= 20（实际 ' + trackCount + '）');
const map = { '减肥': 'fitness', '读书': 'reading', '搞钱': 'finance', '拍照': 'photo', '手账': 'stationery', '汽车': 'auto', '游戏': 'game', '维权': 'law', '养生': 'health', '美食': 'food' };
Object.keys(map).forEach(q => {
  const t = G.matchTrack(q);
  ok(t && t.name === G.TRACKS[map[q]].name, 'matchTrack(' + q + ') → ' + (t ? t.name : 'null'));
});
ok(G.getTrackInfo('神秘赛道xyz').builtin === false, '未收录赛道走 GENERIC 兜底');
ok(G.getTrackInfo('减肥').builtin === true, '模糊关键词命中内置赛道');

console.log('== 第一步 账号定位 ==');
const info = G.getTrackInfo('职场成长');
G.state.track = info; G.state.trackName = info.name;
G.state.seed = G.hashStr('职场成长') + 1;
const s1 = G.buildS1(info, G.state.seed);
G.state.s1 = s1;
ok(s1.dims.length === 5, '五维评估 5 项');
ok(s1.bios.length === 3, '账号简介 3 种风格');
ok(s1.persona.indexOf('【身份定位】') >= 0, '人设文案完整');
ok(s1.crowd.age && s1.crowd.sex && s1.crowd.city, '用户画像字段完整');
ok(s1.diffs.length >= 4 && s1.pains.length >= 4, '差异化建议与痛点充足');

console.log('== 第二步 选材与素材 ==');
G.state.s2 = G.buildS2(G.state.seed * 13 + 7);
const s2 = G.state.s2;
ok(s2.topics.length === 30, '选题库 30 条（实际 ' + s2.topics.length + '）');
ok(s2.titles.length === 20, '内容标题 20 条（实际 ' + s2.titles.length + '）');
ok(s2.kws.length >= 10, '长尾关键词 ' + s2.kws.length + ' 个');
ok(s2.hot.length >= 6, '热门选题 ' + s2.hot.length + ' 个');
ok(s2.mats.length >= 4, '素材整理 ' + s2.mats.length + ' 项');
ok(s2.views.length >= 4, '核心观点 ' + s2.views.length + ' 条');

console.log('== 第三步 创作与打磨 ==');
G.state.sel = { topics: [0, 1, 2], titles: [0], views: [0, 1] };
const title = G.chosenTitle(), topic = G.chosenTopic(), views = G.chosenViews();
const script = G.buildScript(title, topic, views);
ok(script.length === 7, '文字脚本 7 个镜头');
const draftGen = G.buildDraft(title, topic, views, '');
ok(draftGen.mode === 'gen' && draftGen.paras.length >= 6, '自动生成文案稿件');
const draftRw = G.buildDraft(title, topic, views, '这是我自己的草稿内容，写了一段关于这个话题的思考，大概有二十个字以上，希望工具台帮我重写结构并润色表达。');
ok(draftRw.mode === 'rewrite', '用户文案走重构模式');
const pol = G.polishText(draftGen.paras.join('\n'));
ok(pol.text.length > 10 && pol.notes.length > 0, '一键润色产出优化点 ' + pol.notes.length + ' 条');
ok(G.buildImagePrompts(title, topic).length === 6, '配图提示词 6 张');
ok(G.buildStoryboard(title, topic, views).length === 8, '脚本分镜 8 个镜头');
ok(G.statsText('一二三四五六七八九十').indexOf('字') >= 0, '字数/口播时长统计');

console.log('== 第四步 多平台发布 ==');
ok(G.PLATFORMS.length === 8, '内置 8 大平台');
G.state.platforms = ['douyin', 'xiaohongshu', 'gzh', 'bilibili'];
G.PLATFORMS.forEach(p => {
  ok(G.adaptTitleFor(p).length > 0, 'adaptTitleFor(' + p.name + ')');
  ok(G.topicsFor(p).length >= 3, 'topicsFor(' + p.name + ')');
});
const sch = G.buildSchedule(G.PLATFORMS.filter(p => G.state.platforms.indexOf(p.id) >= 0), G.state.scheduleSeed);
ok(sch.rows && sch.rows.length >= 6, '发布排期行数 ' + (sch.rows ? sch.rows.length : 0));
ok(sch.h.indexOf('🗓️') >= 0, '排期表 HTML 正常');
const sch2 = G.buildSchedule(G.PLATFORMS.filter(p => G.state.platforms.indexOf(p.id) >= 0), G.state.scheduleSeed);
ok(JSON.stringify(sch.rows) === JSON.stringify(sch2.rows), '同一种子排期可复现（确定性）');
ok(G.scheduleText(G.PLATFORMS, sch.rows).indexOf('核心原则') >= 0, '排期复制文本含明细');

console.log('== 第五步 数据复盘 ==');
G.recs = G.DEFAULT_RECS.map(r => Object.assign({}, r));
G.$('#s5-comments').value = G.DEFAULT_COMMENTS;
G.buildReport();
ok(!!G.state.s5, 'state.s5 已写入（供导出）');
ok(G.state.s5.issues.length >= 1 || G.state.s5.goods.length >= 1, '问题诊断与亮点生成');
ok(G.state.s5.sugg.length === 5, '优化建议 5 条');
ok(G.sentiment('太实用了，收藏了') === 'pos' && G.sentiment('标题党，误导') === 'neg', '评论情感分析');

console.log('== 批量导入 ==');
G.$('#s5-import').value = '内容名称, 链接, 播放, 点赞, 评论, 转发, 收藏, 涨粉\n第一条内容, https://a.com/1, 10000, 500, 30, 20, 100, 10\n第二条内容\t https://b.com/2\t20000\t800\t50\t40\t200\t20';
const before = G.recs.length;
G.importRecs();
ok(G.recs.length === before + 2, '导入 2 条并跳过表头（' + (G.recs.length - before) + ' 条）');
ok(G.recs[G.recs.length - 1].v === 20000, '导入字段解析正确');

console.log('== 导出 Markdown ==');
ok(G.s1Md().indexOf('赛道优势') >= 0, 's1Md');
ok(G.s2Md().indexOf('选题') >= 0, 's2Md');
G.state.s3 = { title: title, topic: topic, views: views, script: script, draft: draftGen, polished: null, extra: null, extraType: '' };
ok(G.s3Md().indexOf('文案稿件') >= 0, 's3Md');
ok(G.s4Md().indexOf('定制标题') >= 0, 's4Md');
ok(G.s5Md().indexOf('互动率') >= 0, 's5Md');
const full = G.buildExportMd();
ok(full.indexOf('## 一、账号定位') >= 0 && full.indexOf('## 五、数据复盘与优化') >= 0, '全流程成果包 5 个章节齐全');

console.log('== 持久化 ==');
G.persist();
const raw = G.localStorage.getItem('mcs-studio-v2');
ok(!!raw && raw.indexOf('track') >= 0, 'persist 写入 localStorage');
G.state.track = null; G.state.s2 = null; G.recs = [];
const restored = G.restore();
ok(restored === true, 'restore 成功恢复');
ok(G.state.track && G.state.track.name === '职场成长', '恢复赛道信息');
ok(G.state.s2 && G.state.s2.topics.length === 30, '恢复选题库（确定性重建）');
ok(G.recs.length === before + 2, '恢复数据列表');

console.log('\n结果：' + pass + ' 通过，' + fail + ' 失败');
process.exit(fail ? 1 : 0);
