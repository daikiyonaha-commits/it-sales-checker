/* IT営業 知識・理解度チェッカー v2
   画面：ホーム / 利用ガイド / 出題 / 結果 / 解説 / 用語集 / 履歴 / 概要
   回答・履歴はこの端末のブラウザ（localStorage）にだけ保存する。 */
(() => {
'use strict';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const app = $('#app'), nav = $('#bottomNav');
const KEY = 'itSalesCheckerV2', HIST = 'itSalesCheckerHistoryV2', MAX_HISTORY = 30;

/* ---------- 保存（使えない環境でも止まらないように） ---------- */
const store = {
  get(k, fallback) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 保存できなくても続行 */ } },
  remove(k) { try { localStorage.removeItem(k); } catch (e) {} }
};

/* ---------- 分野 ---------- */
const BANK = window.QUESTIONS;
const byId = new Map(BANK.map(q => [q.id, q]));
const ofTrack = key => BANK.filter(q => q.track === key);

const TRACKS = {
  BASIC:  { name: '要員提案の基本', badge: 'やさしい版', desc: '技術の基本・経歴の読み方・契約とお金・面談の進め方', combinable: false },
  COMMON: { name: '共通', desc: 'IT基礎・クラウド・ネットワーク・開発・セキュリティ・営業の基本', combinable: false },
  SI:     { name: 'システムインテグレーション', desc: 'RFP・契約と見積・要件と設計・プロジェクト管理', combinable: true },
  SES:    { name: 'IT人材・技術支援', desc: '契約と法令・商流と単価・人材提案・事業の考え方', combinable: true },
  SAAS:   { name: 'SaaSビジネス', desc: 'SaaSの指標・収益性・導入とCS・営業体制', combinable: true },
  ALL:    { name: '全分野ランダム', desc: `全${BANK.length}問を毎回ちがう順番で出題`, combinable: false }
};
const LEVELS = { '知識': 1, '構造理解': 2, '営業実践': 3 };

const fresh = () => ({ version: 5, view: 'home', track: null, scope: 'combined', index: 0, answers: {}, started: null, order: null, resultId: null });
let state = store.get(KEY, null);
if (!state || state.version !== 5) state = fresh();
const save = () => store.set(KEY, state);
const history = () => store.get(HIST, []);

function setQuestions() {
  const t = state.track;
  if (t === 'ALL') return BANK;
  if (t === 'BASIC' || t === 'COMMON') return ofTrack(t);
  return state.scope === 'specialist' ? ofTrack(t) : [...ofTrack('COMMON'), ...ofTrack(t)];
}
function questions() {
  if (!state.order) return setQuestions();
  return state.order.map(id => byId.get(id)).filter(Boolean);
}
const answeredCount = () => Object.keys(state.answers).filter(id => byId.has(id)).length;
const inProgress = () => !!(state.started && state.track);

/* ---------- 共通部品 ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const minutes = n => `${Math.round(n * 0.4)}〜${Math.round(n * 0.5)}分`;
const trackLabel = (t, scope) => {
  const tr = TRACKS[t]; if (!tr) return t;
  if (tr.combinable) return `${tr.name}（${scope === 'specialist' ? '専門のみ' : '共通＋専門'}）`;
  return tr.badge ? `${tr.name}（${tr.badge}）` : tr.name;
};
function layout(html, showNav = true, toTop = true) {
  app.innerHTML = html; nav.hidden = !showNav;
  $$('[data-nav]').forEach(b => b.classList.toggle('active', b.dataset.nav === state.view || (b.dataset.nav === 'home' && ['home', 'guide', 'result', 'review'].includes(state.view))));
  if (toTop) window.scrollTo(0, 0);
}
function sheet(html, bind) {
  const el = document.createElement('div');
  el.className = 'sheet-backdrop';
  el.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(el);
  const close = () => el.remove();
  el.addEventListener('click', e => { if (e.target === el) close(); });
  bind(el, close);
}
function resetSession(track = state.track, scope = state.scope) {
  state = { ...fresh(), track, scope };
}

/* ---------- ホーム ---------- */
function home() {
  state.view = 'home'; save();
  const resume = inProgress() && answeredCount() > 0;
  const total = resume ? questions().length : 0;
  const card = ([k, v]) => `<button class="mode ${state.track === k ? 'active' : ''} ${k === 'BASIC' ? 'mode-basic' : ''}" data-track="${k}">
      ${v.badge ? `<span class="badge">${v.badge}</span>` : ''}<strong>${v.name}</strong><small>${v.desc}</small></button>`;
  const tr = TRACKS[state.track];
  layout(`
  <section class="hero">
    <span class="stamp">PRIVATE & OFFLINE</span>
    <p class="eyebrow">IT SALES KNOWLEDGE CHECK</p>
    <h1>知識を、<br>会話できる力へ。</h1>
    <p>SIer・SES・SaaS営業のための実務シナリオ型チェッカー。用語だけでなく、仕組みの理解とお客様への対応力までふり返れます。</p>
  </section>
  ${resume ? `<section class="card resume-card">
    <h2>続きがあります</h2>
    <p>${esc(trackLabel(state.track, state.scope))}：<b>${total}問中${answeredCount()}問</b>に回答済み</p>
    <button class="primary" id="resume">続きから再開する</button>
    <button class="secondary" id="scoreNow">ここまでの回答で採点する</button>
    <button class="text-btn" id="discard">回答を消して最初から</button>
  </section>` : ''}
  <section class="card">
    <h2>分野を選ぶ</h2>
    <p class="muted">はじめての方や、要員提案を担当する方は「要員提案の基本（やさしい版）」から試すのがおすすめです。</p>
    <div class="mode-grid">${Object.entries(TRACKS).map(card).join('')}</div>
    ${tr && tr.combinable ? `<h3>出題の範囲</h3><div class="mode-grid scope-grid">
      <button class="mode ${state.scope === 'combined' ? 'active' : ''}" data-scope="combined"><strong>共通＋専門</strong><small>${ofTrack('COMMON').length + ofTrack(state.track).length}問</small></button>
      <button class="mode ${state.scope === 'specialist' ? 'active' : ''}" data-scope="specialist"><strong>専門のみ</strong><small>${ofTrack(state.track).length}問</small></button></div>` : ''}
    <button class="primary" id="start" ${!state.track ? 'disabled' : ''}>${state.track ? 'この分野ではじめる' : '分野を選んでください'}</button>
  </section>
  <section class="card"><b>この診断について</b>
    <p class="muted">回答と履歴はこの端末だけに保存され、外部には送信されません。途中でやめても、そこまでの回答で採点できます。</p>
  </section>`);

  const confirmSwitch = (apply) => {
    if (!resume) return apply();
    sheet(`<h2>分野を切り替えますか？</h2><p>今の回答（${answeredCount()}問）は消えます。先に採点しておくこともできます。</p>
      <button class="primary" data-act="score">今の回答で採点する</button>
      <button class="secondary" data-act="switch">回答を消して切り替える</button>
      <button class="text-btn" data-act="cancel">やめる</button>`, (el, close) => {
      el.querySelector('[data-act=score]').onclick = () => { close(); finish(true); };
      el.querySelector('[data-act=switch]').onclick = () => { close(); apply(); };
      el.querySelector('[data-act=cancel]').onclick = close;
    });
  };
  $$('[data-track]').forEach(b => b.onclick = () => {
    if (b.dataset.track === state.track) return;
    confirmSwitch(() => { resetSession(b.dataset.track, 'combined'); home(); });
  });
  $$('[data-scope]').forEach(b => b.onclick = () => {
    if (b.dataset.scope === state.scope) return;
    confirmSwitch(() => { resetSession(state.track, b.dataset.scope); home(); });
  });
  $('#start').onclick = () => {
    if (resume) confirmSwitch(() => { resetSession(); guide(); });
    else guide();
  };
  if (resume) {
    $('#resume').onclick = quiz;
    $('#scoreNow').onclick = () => finish(true);
    $('#discard').onclick = () => { resetSession(); home(); };
  }
}

/* ---------- 利用ガイド ---------- */
function guide() {
  state.view = 'guide'; save();
  const n = setQuestions().length;
  layout(`
  <p class="eyebrow">BEFORE YOU START</p><h1>はじめる前に</h1>
  <section class="card"><h2>${esc(trackLabel(state.track, state.scope))}</h2>
    <p>出題は<b>${n}問</b>、目安は<b>${minutes(n)}</b>です。時間制限はありません。</p></section>
  <section class="card"><h2>3つのレベルで確かめます</h2>
    <div class="guide-level"><span class="level">Lv1 知識</span><p>用語や基本の仕組みを知っているか。</p></div>
    <div class="guide-level"><span class="level">Lv2 構造理解</span><p>似たものの違いや、「なぜそうなるか」が分かっているか。</p></div>
    <div class="guide-level"><span class="level">Lv3 営業実践</span><p>お客様との会話や提案の場面で、どう動くのがよいか。</p></div>
    <p class="muted">資格試験や人事評価ではありません。次に学ぶテーマを見つけるためのセルフチェックです。</p></section>
  <section class="card"><h2>回答のしかた</h2><ol class="guide-list">
    <li>いちばん適切だと思う選択肢を1つ選びます。</li>
    <li><b>選ぶとすぐに正解と解説が出ます。</b>読んでから次の問題へ進んでください。</li>
    <li>分からなくても、今の考えで選んでみてください（一度選んだ答えは変えられません）。</li>
    <li><b>途中でやめても大丈夫。</b>「ここで終了して採点」を押すと、答えた問題だけで採点します。</li>
    <li>途中の回答はこの端末に自動で保存され、あとから続きを解けます。</li></ol></section>
  <section class="card"><h2>最後に結果を表示</h2><p>100点換算の点数と、分野別・レベル別のスコア、強みと弱みを表示します。間違えた問題だけをまとめて見直すこともできます。</p></section>
  <button class="primary" id="beginQuiz">はじめる</button>
  <button class="secondary" id="backHome">分野選びに戻る</button>`);
  $('#beginQuiz').onclick = () => {
    resetSession();
    state.started = new Date().toISOString();
    state.order = state.track === 'ALL' ? shuffle(setQuestions().map(q => q.id)) : null;
    quiz();
  };
  $('#backHome').onclick = home;
}

/* ---------- 出題（1問ごとに正解と解説を表示） ---------- */
function quiz(opts = {}) {
  const qs = questions();
  if (!qs.length) return home();
  const i = Math.max(0, Math.min(state.index, qs.length - 1)), q = qs[i], sel = state.answers[q.id];
  const answered = sel !== undefined, ok = sel === q.answer, done = answeredCount();
  const correctSoFar = qs.filter(x => state.answers[x.id] === x.answer).length;
  state.index = i; state.view = 'quiz'; save();
  const cls = n => !answered ? '' : n === q.answer ? 'is-answer' : n === sel ? 'is-chosen' : 'is-dim';
  const tag = n => !answered ? '' : n === q.answer ? '<em>正解</em>' : n === sel ? '<em class="you">あなたの回答</em>' : '';
  layout(`
  <div class="progress" aria-hidden="true"><i style="width:${(i + 1) / qs.length * 100}%"></i></div>
  <div class="qmeta"><span>${i + 1} / ${qs.length}問</span><span>正解 ${correctSoFar} / 回答 ${done}問</span></div>
  <section class="question">
    <span class="level">Lv${LEVELS[q.level]} ${q.level}</span> <span class="domain">${esc(q.domain)}</span>
    <h2>${esc(q.text)}</h2>
    <div class="answers ${answered ? 'locked' : ''}">${q.choices.map((c, n) => `<button class="answer ${cls(n)}" data-answer="${n}" ${answered ? 'disabled' : ''}><b>${'ABCD'[n]}</b><span>${esc(c)}${tag(n)}</span></button>`).join('')}</div>
    ${answered ? `<div class="feedback" id="feedback">
      <p class="verdict ${ok ? 'ok' : 'ng'}">${ok ? '○ 正解！' : `× 不正解　正解は ${'ABCD'[q.answer]}`}</p>
      ${explanation(q)}</div>` : '<p class="muted hint">選ぶと、すぐに正解と解説が表示されます。</p>'}
    <div class="actions">
      <button id="prev">${i ? '前の問題' : 'ホーム'}</button>
      <button class="next" id="next" ${answered ? '' : 'disabled'}>${i === qs.length - 1 ? '結果を見る' : '次の問題へ'}</button>
    </div>
    <button class="quit" id="quit" ${done ? '' : 'disabled'}>ここで終了して採点${done ? `（${done}問）` : ''}</button>
  </section>`, false, !opts.keepScroll);
  if (opts.keepScroll) $('#feedback')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  if (!answered) $$('[data-answer]').forEach(b => b.onclick = () => {
    state.answers[q.id] = Number(b.dataset.answer); save(); quiz({ keepScroll: true });
  });
  $('#prev').onclick = () => { if (i) { state.index--; quiz(); } else home(); };
  $('#next').onclick = () => {
    if (i === qs.length - 1) return finish(answeredCount() < qs.length);
    const k = qs.findIndex((x, n) => n > i && state.answers[x.id] === undefined);
    state.index = k < 0 ? i + 1 : Math.min(i + 1, k); quiz();
  };
  $('#quit').onclick = () => {
    const done = answeredCount(), rest = qs.length - done;
    sheet(`<h2>ここで終了して採点しますか？</h2>
      <p>回答した<b>${done}問</b>だけで採点します。${rest ? `残りの${rest}問は点数に含めません。` : ''}</p>
      <p class="muted">採点したあとも、続きから再開できます。</p>
      <button class="primary" data-act="ok">採点する</button>
      <button class="secondary" data-act="cancel">問題に戻る</button>`, (el, close) => {
      el.querySelector('[data-act=ok]').onclick = () => { close(); finish(true); };
      el.querySelector('[data-act=cancel]').onclick = close;
    });
  };
}

/* ---------- 採点 ---------- */
function calc(qs, answers) {
  const rows = qs.filter(q => answers[q.id] !== undefined).map(q => ({ id: q.id, chosen: answers[q.id], ok: answers[q.id] === q.answer }));
  const group = key => {
    const g = {};
    rows.forEach(r => { const k = byId.get(r.id)[key]; g[k] ??= { n: 0, ok: 0 }; g[k].n++; if (r.ok) g[k].ok++; });
    return Object.entries(g).map(([name, v]) => ({ name, ...v, score: Math.round(v.ok / v.n * 100) }));
  };
  const ok = rows.filter(r => r.ok).length;
  return { rows, correct: ok, answered: rows.length, total: qs.length, score: rows.length ? Math.round(ok / rows.length * 100) : 0,
    domains: group('domain'), levels: group('level').sort((a, b) => LEVELS[a.name] - LEVELS[b.name]) };
}
function finish(partial) {
  const qs = questions(), r = calc(qs, state.answers);
  if (!r.answered) return quiz();
  const record = { id: Date.now(), date: new Date().toISOString(), track: state.track, scope: state.scope, partial: r.answered < r.total, ...r };
  store.set(HIST, [record, ...history()].slice(0, MAX_HISTORY));
  if (record.partial) state.resultId = record.id;              // 途中採点：続きを残す
  else { const t = state.track, s = state.scope; state = { ...fresh(), track: t, scope: s, resultId: record.id }; }
  result(record);
}

/* ---------- 結果 ---------- */
const band = s => s >= 85 ? 'お客様との技術・事業の会話をリードできる水準'
  : s >= 70 ? '基礎は安定。弱いところを補えば、提案の質がさらに上がる水準'
  : s >= 50 ? '知識はある。仕組みの理解と実践へのつなげ方に伸びしろあり'
  : 'まずは基本の用語と全体の流れを固めたい水準';
const bars = arr => arr.map(x => `<div class="bar-row"><div class="bar-head"><span>${esc(x.name)}</span><span>${x.score}%<small>（${x.ok}/${x.n}問）</small></span></div><div class="bar"><i style="width:${x.score}%"></i></div></div>`).join('');

function result(rec) {
  if (!rec) { rec = history().find(x => x.id === state.resultId) || history()[0]; if (!rec) return historyView(); }
  state.view = 'result'; state.resultId = rec.id; save();
  const ranked = [...rec.domains].sort((a, b) => b.score - a.score || b.n - a.n);
  const strong = ranked[0], weak = ranked.at(-1);
  const study = ranked.filter(x => x.score < 70).slice(-3).reverse();
  const nextTopics = (study.length ? study : [weak]).map(x => {
    const miss = rec.rows.find(r => !r.ok && byId.get(r.id)?.domain === x.name);
    return `<li><b>${esc(x.name)}</b>（${x.score}%）：${esc(miss ? byId.get(miss.id).learn : 'この分野の解説をひととおり読み直す')}</li>`;
  }).join('');
  const few = rec.answered < 10;
  const canResume = rec.partial && inProgress() && state.resultId === rec.id && state.track === rec.track;
  layout(`
  <p class="eyebrow">RESULT・${esc(trackLabel(rec.track, rec.scope))}</p>
  <section class="card">
    ${rec.partial ? `<p class="partial-badge">途中で採点：全${rec.total}問中 ${rec.answered}問に回答</p>` : ''}
    <div class="score-ring" style="--score:${rec.score}"><strong>${rec.score}<small>/100</small></strong></div>
    <p class="score-sub">${rec.answered}問中 ${rec.correct}問 正解</p>
    <h2 class="band">${band(rec.score)}</h2>
    <p class="muted center">${new Date(rec.date).toLocaleString('ja-JP')}</p>
    ${few ? `<p class="note">回答数が少ないため、点数は参考値です。もう少し解くと、強み・弱みがはっきりします。</p>` : ''}
  </section>
  ${ranked.length > 1 ? `<section class="card insight"><h2>ふり返り</h2>
    <p><b>${esc(strong.name)}</b>が強みです。<b>${esc(weak.name)}</b>は伸びしろがあります。${weak.score < 50 ? 'まずは解説で基本を整理すると安心です。' : '間違えた問題の解説を読み、自分の言葉でお客様に説明する練習がおすすめです。'}</p>
    <h3>次に学ぶテーマ</h3><ul>${nextTopics}</ul></section>` : ''}
  <section class="card"><h2>分野別</h2>${bars(ranked)}</section>
  <section class="card"><h2>レベル別</h2>${bars(rec.levels)}</section>
  <button class="primary" id="review">解説を見直す（間違えた問題から）</button>
  ${canResume ? `<button class="secondary" id="continue">残り${rec.total - rec.answered}問の続きを解く</button>` : ''}
  <button class="secondary" id="again">別の分野ではじめる</button>`);
  $('#review').onclick = () => review(rec);
  if (canResume) $('#continue').onclick = () => { const qs = questions(); const k = qs.findIndex(q => state.answers[q.id] === undefined); state.index = k < 0 ? 0 : k; quiz(); };
  $('#again').onclick = () => { if (rec.partial && inProgress()) { state.view = 'home'; home(); } else { state = fresh(); home(); } };
}

/* ---------- 解説 ---------- */
function explanation(q) {
  const v = q.visual;
  const visual = !v ? '' : `<div class="visual"><b>${esc(v.title)}</b>${v.flow
    ? `<div class="flow">${v.flow.map(x => `<span>${esc(x)}</span>`).join('<i>→</i>')}</div>`
    : `<div class="table-wrap"><table><thead><tr>${v.headers.map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${v.rows.map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`}</div>`;
  const terms = q.terms.map(t => window.GLOSSARY[t] ? `<dt>${esc(t)}</dt><dd>${esc(window.GLOSSARY[t].definition)}</dd>` : '').join('');
  return `<div class="rich-explanation">
    <section class="explanation-block"><h4>正解の理由</h4><p>${esc(q.why)}</p>${visual}</section>
    ${terms ? `<section class="explanation-block"><h4>用語</h4><dl>${terms}</dl></section>` : ''}
    <section class="explanation-block"><h4>実務ではこう使う</h4><p>${esc(q.use)}</p></section>
    <section class="explanation-block learn"><h4>もっと学ぶなら</h4><p>${esc(q.learn)}</p></section></div>`;
}
function review(rec) {
  state.view = 'review'; save();
  const rows = [...rec.rows].sort((a, b) => a.ok - b.ok);
  const wrong = rows.filter(r => !r.ok).length;
  const answeredIds = new Set(rec.rows.map(r => r.id));
  const setIds = rec.track === 'ALL' ? BANK.map(q => q.id) : (rec.track === 'BASIC' || rec.track === 'COMMON') ? ofTrack(rec.track).map(q => q.id)
    : rec.scope === 'specialist' ? ofTrack(rec.track).map(q => q.id) : [...ofTrack('COMMON'), ...ofTrack(rec.track)].map(q => q.id);
  const unanswered = setIds.filter(id => !answeredIds.has(id));
  const item = r => {
    const q = byId.get(r.id); if (!q) return '';
    return `<details class="review-q" ${r.ok ? '' : 'open'}><summary><span class="${r.ok ? 'correct' : 'wrong'}">${r.ok ? '○ 正解' : '× 要復習'}</span> <span class="level">${q.level}</span> <span class="domain">${esc(q.domain)}</span><h3>${esc(q.text)}</h3></summary>
      <ul class="choice-review">${q.choices.map((c, n) => `<li class="${n === q.answer ? 'is-answer' : ''} ${n === r.chosen && !r.ok ? 'is-chosen' : ''}"><b>${'ABCD'[n]}</b> ${esc(c)}${n === q.answer ? '<em>正解</em>' : ''}${n === r.chosen && !r.ok ? '<em class="you">あなたの回答</em>' : ''}</li>`).join('')}</ul>
      ${explanation(q)}</details>`;
  };
  layout(`<p class="eyebrow">REVIEW</p><h1>解説</h1>
    <p class="muted">${wrong ? `間違えた${wrong}問を先に、開いた状態で並べています。正解した問題はタップで開きます。` : '全問正解です。気になる問題をタップして解説を確認できます。'}</p>
    <section class="card">${rows.map(item).join('')}</section>
    ${unanswered.length ? `<section class="card"><button class="secondary" id="showRest">未回答の${unanswered.length}問の解説も見る</button><div id="rest"></div></section>` : ''}
    <button class="primary" id="backResult">結果に戻る</button>`);
  $('#backResult').onclick = () => result(rec);
  if (unanswered.length) $('#showRest').onclick = () => {
    $('#rest').innerHTML = unanswered.map(id => { const q = byId.get(id); return `<details class="review-q"><summary><span class="muted">未回答</span> <span class="level">${q.level}</span> <span class="domain">${esc(q.domain)}</span><h3>${esc(q.text)}</h3></summary>
      <ul class="choice-review">${q.choices.map((c, n) => `<li class="${n === q.answer ? 'is-answer' : ''}"><b>${'ABCD'[n]}</b> ${esc(c)}${n === q.answer ? '<em>正解</em>' : ''}</li>`).join('')}</ul>${explanation(q)}</details>`; }).join('');
    $('#showRest').remove();
  };
}

/* ---------- 履歴 ---------- */
function historyView() {
  state.view = 'history'; save();
  const h = history();
  layout(`<p class="eyebrow">LOCAL HISTORY</p><h1>診断の履歴</h1><p class="muted">この端末に最大${MAX_HISTORY}件まで保存されます。</p>
    ${h.length ? h.map(r => `<section class="card history-item"><div><b>${esc(trackLabel(r.track, r.scope))}</b><br><span class="hist-score">${r.score}点</span>
      <small>${new Date(r.date).toLocaleString('ja-JP')}／${r.partial ? `途中採点 ${r.answered}/${r.total}問` : `${r.total}問`}</small></div><button data-id="${r.id}">結果を見る</button></section>`).join('')
      : '<section class="card">まだ履歴がありません。</section>'}
    ${h.length ? '<button class="secondary" id="clearHistory">履歴をすべて削除</button>' : ''}`);
  $$('[data-id]').forEach(b => b.onclick = () => result(h.find(r => r.id === Number(b.dataset.id))));
  if ($('#clearHistory')) $('#clearHistory').onclick = () => sheet(`<h2>履歴をすべて削除しますか？</h2><p>この操作は元に戻せません。</p>
    <button class="primary danger" data-act="ok">削除する</button><button class="secondary" data-act="cancel">やめる</button>`, (el, close) => {
    el.querySelector('[data-act=ok]').onclick = () => { close(); store.remove(HIST); historyView(); };
    el.querySelector('[data-act=cancel]').onclick = close;
  });
}

/* ---------- 用語集 ---------- */
function glossaryView() {
  state.view = 'glossary'; save();
  const related = {};
  BANK.forEach(q => q.terms.forEach(t => (related[t] ??= []).push(q.id)));
  const items = Object.entries(window.GLOSSARY).map(([name, v]) => ({ name, ...v, qs: related[name] || [] }));
  const cats = ['すべて', ...new Set(items.map(x => x.category))];
  layout(`<p class="eyebrow">IT SALES GLOSSARY</p><h1>用語集</h1><p class="muted">診断に出てくる${items.length}語を、IT営業向けにやさしい言葉でまとめています。</p>
    <div class="glossary-tools"><label for="termSearch">用語を探す</label><input id="termSearch" type="search" placeholder="例：クラウド、契約、単価">
    <div class="category-chips">${cats.map((c, i) => `<button class="chip ${i ? '' : 'active'}" data-category="${c}">${c}</button>`).join('')}</div></div>
    <p id="termCount" class="muted"></p><div id="termList"></div>`);
  let selected = 'すべて';
  const render = () => {
    const query = $('#termSearch').value.trim().toLowerCase();
    const list = items.filter(x => (selected === 'すべて' || x.category === selected) && (!query || `${x.name} ${x.definition} ${x.category}`.toLowerCase().includes(query)));
    $('#termCount').textContent = `${list.length}語`;
    $('#termList').innerHTML = list.length ? list.map(x => `<article class="term-card"><div class="term-top"><span class="term-category">${esc(x.category)}</span><small>関連する問題 ${x.qs.length}問</small></div><h2>${esc(x.name)}</h2><p>${esc(x.definition)}</p></article>`).join('')
      : '<section class="card">見つかりませんでした。別の言葉で探してみてください。</section>';
  };
  $('#termSearch').oninput = render;
  $$('[data-category]').forEach(b => b.onclick = () => { selected = b.dataset.category; $$('[data-category]').forEach(x => x.classList.toggle('active', x === b)); render(); });
  render();
}

/* ---------- 概要 ---------- */
function about() {
  state.view = 'about'; save();
  const count = k => ofTrack(k).length;
  layout(`<p class="eyebrow">ABOUT</p><h1>このツールについて</h1>
    <section class="card"><h2>出題の構成</h2><ul class="plain">
      <li>要員提案の基本（やさしい版）：${count('BASIC')}問</li>
      <li>共通：${count('COMMON')}問</li>
      <li>システムインテグレーション：専門${count('SI')}問（共通と合わせて${count('COMMON') + count('SI')}問）</li>
      <li>IT人材・技術支援：専門${count('SES')}問（共通と合わせて${count('COMMON') + count('SES')}問）</li>
      <li>SaaSビジネス：専門${count('SAAS')}問（共通と合わせて${count('COMMON') + count('SAAS')}問）</li>
      <li>全分野ランダム：${BANK.length}問</li></ul></section>
    <section class="card"><h2>確かめる3つの力</h2><p><b>Lv1 知識</b>：用語や基本の仕組み<br><b>Lv2 構造理解</b>：違いや、なぜそうなるか<br><b>Lv3 営業実践</b>：お客様との会話や提案での動き方</p></section>
    <section class="card"><h2>プライバシー</h2><p>回答・途中経過・履歴はこのブラウザの中にだけ保存されます。外部への送信、アクセス解析、広告はありません。ブラウザのデータを消すと履歴も消えます。</p></section>
    <section class="card"><h2>注意</h2><p>自己学習の目安です。契約・法律の判断や人事評価には使えません。契約や労働者派遣に関わる実務は、最新の法令と専門家の確認を優先してください。</p></section>`);
}

/* ---------- 起動 ---------- */
const VIEWS = { home, glossary: glossaryView, history: historyView, about };
$$('[data-nav]').forEach(b => b.onclick = () => VIEWS[b.dataset.nav]());
$('#homeBtn').onclick = home;
let deferredInstall;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; $('#installBtn').hidden = false; });
$('#installBtn').onclick = async () => { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; $('#installBtn').hidden = true; };
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));

const start = { quiz: () => inProgress() ? quiz() : home(), guide: () => state.track ? guide() : home(), glossary: glossaryView, history: historyView, about, result: () => result(), review: () => result() };
(start[state.view] || home)();
})();
