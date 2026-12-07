import { inspectBitcoinTarget } from './core/exposure-engine.mjs';

const $ = (sel) => document.querySelector(sel);

const formatBtc = (sats) => {
  if (typeof sats !== 'number' || Number.isNaN(sats)) return '未知';
  return `${(sats / 1e8).toFixed(8).replace(/\.?0+$/, '') || '0'} BTC`;
};

const formatInt = (n) => {
  if (typeof n !== 'number' || Number.isNaN(n)) return '—';
  return n.toLocaleString('en-US');
};

const escapeHtml = (str) =>
  String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const shortHash = (h, head = 10, tail = 8) => {
  if (!h || h.length <= head + tail + 3) return h || '—';
  return `${h.slice(0, head)}…${h.slice(-tail)}`;
};

// 1. Load Network Snapshot (Hero)
async function loadNetworkSnapshot() {
  try {
    const res = await fetch('./data/network-snapshot.json');
    if (!res.ok) return;
    const data = await res.json();
    $('#hero-exposed-btc').textContent = formatInt(data.exposedTotalBtc);
    $('#hero-exposed-pct').textContent = `${data.exposedPercent}%`;
    $('#snapshot-meta').textContent = `基准快照：${data.asOfDate} · ${data.sourceName}`;
    $('#snapshot-disclaimer').textContent = data.methodologyNote;

    const bar = $('#breakdown-bar');
    const legend = $('#breakdown-legend');
    const classMap = {
      address_reuse: 'bar-seg-reuse',
      legacy_p2pk: 'bar-seg-p2pk',
      taproot_p2tr: 'bar-seg-p2tr',
    };
    const colorMap = {
      address_reuse: '#ef4444',
      legacy_p2pk: '#f7931a',
      taproot_p2tr: '#f59e0b',
    };

    bar.innerHTML = '';
    legend.innerHTML = '';
    for (const item of data.breakdown || []) {
      const seg = document.createElement('div');
      seg.className = classMap[item.id] || 'bar-seg-p2tr';
      seg.style.width = `${item.shareOfExposedPct}%`;
      seg.title = `${item.shortLabel}: ${formatInt(item.btc)} BTC (${item.shareOfExposedPct}%)`;
      bar.appendChild(seg);

      const card = document.createElement('div');
      card.className = 'breakdown-item';
      card.innerHTML = `
        <div class="breakdown-top">
          <span><span class="swatch" style="background:${colorMap[item.id] || '#f59e0b'}"></span>${escapeHtml(item.shortLabel)}</span>
          <span class="mono">${escapeHtml(item.shareOfExposedPct)}%</span>
        </div>
        <div class="breakdown-btc">${formatInt(item.btc)} BTC</div>
        <p class="breakdown-note">${escapeHtml(item.note)}</p>
      `;
      legend.appendChild(card);
    }
  } catch (err) {
    console.warn('Failed to load network-snapshot.json', err);
  }
}

// 2. Load Canary Watchlist & Events
async function loadCanaryData() {
  try {
    const [watchRes, evRes] = await Promise.all([
      fetch('./data/canary-watchlist.json'),
      fetch('./data/canary-events.json'),
    ]);
    if (watchRes.ok) {
      const watch = await watchRes.json();
      const entries = watch.entries || [];
      const totalOutpoints = entries.reduce((acc, e) => acc + (e.outpoints?.length || 0), 0);
      $('#watchlist-count-tag').textContent = `${entries.length} 标的 · ${totalOutpoints} 个 outpoint`;
      const tbody = $('#watchlist-tbody');
      tbody.innerHTML = '';
      for (const entry of entries) {
        const inspectTarget = entry.address || entry.outpoints?.[0] || '';
        const groupLabel = entry.group === 'bitcoin_puzzle' ? 'Puzzle 赏金' : '创世 P2PK';
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>
            <div><strong>${escapeHtml(entry.label)}</strong></div>
            <div class="mono muted small">${escapeHtml(shortHash(inspectTarget, 14, 8))}</div>
          </td>
          <td><span class="group-tag">${escapeHtml(groupLabel)}</span></td>
          <td class="mono">${escapeHtml(entry.approxBalanceBtc)}</td>
          <td><button type="button" class="btn-mini" data-inspect="${escapeHtml(inspectTarget)}">立即体检</button></td>
        `;
        tbody.appendChild(tr);
      }
      tbody.addEventListener('click', (ev) => {
        const btn = ev.target.closest('button[data-inspect]');
        if (!btn) return;
        const target = btn.getAttribute('data-inspect');
        $('#target-input').value = target;
        $('#inspector').scrollIntoView({ behavior: 'smooth', block: 'start' });
        runInspection(target);
      });
    }

    if (evRes.ok) {
      const state = await evRes.json();
      const cursor = state.cursor || {};
      if (cursor.height) {
        $('#canary-cursor-badge').textContent = `已扫确认块 #${formatInt(cursor.height)} · ${state.updatedAt ? state.updatedAt.slice(0, 16).replace('T', ' ') + ' UTC' : ''}`;
      } else {
        $('#canary-cursor-badge').textContent = '等待首次确认块扫描';
      }
      $('#canary-stats-line').textContent = `累计扫描 ${formatInt(state.blocksScannedTotal || 0)} 块 · 规则 ${state.ruleVersion || 'v1.0'}`;

      const list = $('#canary-events-list');
      const events = state.events || [];
      if (events.length === 0) {
        list.innerHTML = `
          <div class="empty-state">
            <strong>最新已扫描确认块内，监控清单（Puzzle #140–#160 与创世 P2PK 样本）零异动。</strong>
            <div class="small" style="margin-top:6px;">
              扫描游标：<code>${cursor.height ? '#' + cursor.height : '未初始化'}</code>
              ${cursor.blockHash ? `（<code>${escapeHtml(shortHash(cursor.blockHash, 12, 10))}</code>）` : ''}。
              定时任务由 GitHub Actions 按确认块推进，漏跑可自动补扫，支持区块重组回滚。
            </div>
          </div>
        `;
      } else {
        list.innerHTML = events
          .slice()
          .reverse()
          .map((e) => {
            const level = e.anomalyLevel || 'info';
            const explanations = (e.possibleExplanations || [])
              .map((x) => `<li>${escapeHtml(x)}</li>`)
              .join('');
            return `
              <div class="event-card level-${escapeHtml(level)}">
                <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:6px;">
                  <strong>块 #${escapeHtml(e.blockHeight)} · ${escapeHtml(e.entryLabel || e.entryId)}</strong>
                  <span class="mono small">异常等级：${escapeHtml(level)}</span>
                </div>
                <div><strong>链上事实：</strong>${escapeHtml(e.onchainFact)}</div>
                <div class="small muted" style="margin-top:4px;">
                  交易：<a href="https://mempool.space/tx/${escapeHtml(e.txid)}" target="_blank" rel="noopener noreferrer" class="mono">${escapeHtml(shortHash(e.txid, 14, 10))}</a>
                </div>
                ${explanations ? `<ul class="detail-list" style="margin-top:6px;">${explanations}</ul>` : ''}
              </div>
            `;
          })
          .join('');
      }
    }
  } catch (err) {
    console.warn('Failed to load canary data', err);
  }
}

// 3. Load Verifiable Milestones
async function loadMilestones() {
  try {
    const res = await fetch('./data/milestones.json');
    if (!res.ok) return;
    const data = await res.json();
    const list = $('#milestones-list');
    list.innerHTML = (data.items || [])
      .map(
        (m) => `
        <li class="timeline-item">
          <div class="timeline-meta">
            <span class="mono" style="color:var(--btc)">${escapeHtml(m.date)}</span>
            <span class="group-tag">${escapeHtml(m.status)}</span>
          </div>
          <div class="timeline-title">${escapeHtml(m.title)}</div>
          <p class="timeline-summary">${escapeHtml(m.summary)}</p>
        </li>
      `
      )
      .join('');
  } catch (err) {
    console.warn('Failed to load milestones.json', err);
  }
}

// 4. Address / Outpoint Inspector
let lastReportJson = null;

function setStatus(message, isError = false) {
  const el = $('#inspect-status');
  el.textContent = message;
  el.classList.remove('hidden', 'error');
  if (isError) el.classList.add('error');
}

function clearStatus() {
  $('#inspect-status').classList.add('hidden');
}

function renderReport(report) {
  lastReportJson = report;
  const panel = $('#inspect-result');
  panel.classList.remove('hidden');

  const v = report.verdict || 'insufficient_evidence';
  const bal = report.balance || {};
  const exp = report.exposure || {};
  const cov = report.coverage || {};
  const target = report.target || {};

  const balanceStr = bal.totalSats !== null && bal.totalSats !== undefined
    ? `${formatBtc(bal.totalSats)}${bal.isEmpty ? '（当前为空）' : ''}`
    : '未知（上游受限）';

  const utxoStr = bal.utxoCount !== null && bal.utxoCount !== undefined
    ? `${bal.utxoCount} 个 UTXO · 收款 ${bal.receiveCount ?? '—'} / 花费 ${bal.spentCount ?? '—'}`
    : '未知';

  const pubkeysHtml =
    exp.exposedPubkeys && exp.exposedPubkeys.length > 0
      ? exp.exposedPubkeys.map((pk) => `<div class="pubkey-box">${escapeHtml(pk)}</div>`).join('')
      : '<div class="muted small">已检查范围内未提取到链上明文公钥。</div>';

  const evidenceHtml =
    exp.evidenceTxs && exp.evidenceTxs.length > 0
      ? `<ul class="detail-list">${exp.evidenceTxs
          .map(
            (tx) =>
              `<li><a href="https://mempool.space/tx/${escapeHtml(tx.txid)}" target="_blank" rel="noopener noreferrer" class="mono">${escapeHtml(shortHash(tx.txid, 14, 10))}</a> ${
                tx.confirmed ? `(块 #${escapeHtml(tx.blockHeight)})` : '（未确认 Mempool）'
              } — ${escapeHtml(tx.note)}</li>`
          )
          .join('')}</ul>`
      : '<div class="muted small">无花费揭露证据交易。</div>';

  const defaultCaveats = [
    '单地址或单输出检测无法感知同一私钥是否在 P2PK、其他脚本、其他链或链下泄露。',
    '结论仅反映所选公开数据源在已扫描范围内可验证的链上历史，不构成绝对安全背书。',
  ];
  const mergedCaveats = [...(cov.caveats || []), ...defaultCaveats];
  const caveatsHtml = mergedCaveats.map((c) => `<li>${escapeHtml(c)}</li>`).join('');
  const hygieneHtml = (report.hygieneGuide || []).map((g) => `<li>${escapeHtml(g)}</li>`).join('');

  const reuseStr =
    bal.addressReusedReceive === true
      ? '是（多次收款）'
      : bal.addressReusedReceive === false
        ? '否'
        : '不适用（单输出）';

  const cliCmd = `node bin/btc-quantum-check.mjs ${target.input || ''}`;

  panel.innerHTML = `
    <div class="verdict-header verdict-${escapeHtml(v)}">
      <div>
        <span class="verdict-pill pill-${escapeHtml(v)}">${escapeHtml(report.verdictLabel)}</span>
        <h3 class="verdict-headline">${escapeHtml(report.headline)}</h3>
      </div>
      <div class="mono small muted">数据源：${escapeHtml(cov.sourceUsed || 'local')}</div>
    </div>

    <div class="result-body">
      <div class="metrics-grid">
        <div class="metric-box">
          <div class="metric-label">脚本类型</div>
          <div class="metric-value">${escapeHtml((target.scriptType || 'unknown').toUpperCase())}</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">当前余额</div>
          <div class="metric-value">${escapeHtml(balanceStr)}</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">UTXO 与收付历史</div>
          <div class="metric-value" style="font-size:0.84rem">${escapeHtml(utxoStr)}</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">收款地址复用</div>
          <div class="metric-value">${escapeHtml(reuseStr)}</div>
        </div>
      </div>

      ${
        exp.unconfirmedSpendLeak
          ? `<div class="inspect-status error" style="margin-top:0"><strong>未确认花费警报：</strong>检测到 Mempool 中存在花费交易。即便该交易后续被 RBF 替换或丢弃，已广播的公钥也无法从全网收回。</div>`
          : ''
      }

      <div class="detail-block">
        <h4>链上公钥暴露证据 &amp; BIP-360 说明</h4>
        <div class="small muted">目标脚本（scriptPubKey）：<code>${escapeHtml(target.scriptPubKeyHex || '—')}</code></div>
        <div class="small muted" style="margin-top:6px;">BIP-360 / 协议影响：${escapeHtml(exp.bip360Impact || '—')}</div>
        <div style="margin-top:10px;">
          <div class="small"><strong>已提取并核验的暴露公钥：</strong></div>
          ${pubkeysHtml}
        </div>
        <div style="margin-top:10px;">
          <div class="small"><strong>证据交易：</strong></div>
          ${evidenceHtml}
        </div>
      </div>

      <div class="two-col">
        <div class="detail-block">
          <h4>操作原则（量子卫生指南）</h4>
          <ul class="detail-list">${hygieneHtml}</ul>
        </div>
        <div class="detail-block">
          <h4>数据覆盖范围与盲区声明</h4>
          <div class="small muted" style="margin-bottom:8px;">
            已扫描交易页：<code>${escapeHtml(cov.pagesScanned ?? 0)}</code>（${escapeHtml(cov.txsScanned ?? 0)} 笔） ·
            历史截断：<code>${cov.truncated ? '是' : '否'}</code> ·
            触发限流：<code>${cov.rateLimited ? '是' : '否'}</code>
          </div>
          <ul class="detail-list">${caveatsHtml}</ul>
        </div>
      </div>

      <div class="result-footer-actions">
        <div class="small muted mono">CLI 复验：<code>${escapeHtml(cliCmd)}</code></div>
        <button id="copy-json-btn" type="button" class="btn-secondary">复制完整 JSON 报告</button>
      </div>
    </div>
  `;

  $('#copy-json-btn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(lastReportJson, null, 2));
      $('#copy-json-btn').textContent = '已复制 JSON ✓';
      setTimeout(() => {
        const b = $('#copy-json-btn');
        if (b) b.textContent = '复制完整 JSON 报告';
      }, 1800);
    } catch {
      alert('剪贴板写入受限，请直接从开发者工具复制。');
    }
  });
}

async function runInspection(rawInput) {
  const value = (rawInput || '').trim();
  if (!value) {
    setStatus('请输入一个比特币主网地址（1.../3.../bc1q.../bc1p...）或原始输出 txid:vout。', true);
    return;
  }

  const btn = $('#inspect-btn');
  const source = $('#source-select').value;
  btn.disabled = true;
  btn.textContent = '本地解码并查询中…';
  $('#inspect-result').classList.add('hidden');
  setStatus(`正在浏览器本地校验地址格式并直连 ${source} 只读接口…`, false);

  try {
    const report = await inspectBitcoinTarget(value, { source, fallback: true, maxTxPages: 6 });
    if (!report.ok) {
      setStatus(`已拦截 / 校验未通过 [${report.errorCode}]：${report.message}`, true);
      return;
    }
    clearStatus();
    renderReport(report);
  } catch (err) {
    setStatus(`查询失败：${err?.message || String(err)}`, true);
  } finally {
    btn.disabled = false;
    btn.textContent = '开始检测';
  }
}

function initInspector() {
  const form = $('#inspect-form');
  const input = $('#target-input');
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    runInspection(input.value);
  });

  document.querySelectorAll('.chip[data-sample]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sample = btn.getAttribute('data-sample');
      input.value = sample;
      runInspection(sample);
    });
  });

  // Support deep link ?q=<address>
  const q = new URLSearchParams(window.location.search).get('q');
  if (q) {
    input.value = q;
    runInspection(q);
  }
}

// 5. 6-Question Q-Day Readiness Self-Test
const QUIZ_QUESTIONS = [
  {
    id: 'addrType',
    q: '1. 你主力囤币使用的 BTC 地址类型是？',
    options: [
      { label: '原生隔离见证 bc1q (P2WPKH / P2WSH)', pts: 25 },
      { label: '嵌套隔离见证 3... (P2SH) 或传统 1... (P2PKH)', pts: 15 },
      { label: 'Taproot bc1p (P2TR，公钥已上链)', pts: 5 },
      { label: '2010 年前的远古 P2PK / 不清楚', pts: 0 },
    ],
  },
  {
    id: 'spentReuse',
    q: '2. 这个主力地址历史上是否对外转出（花费）过？',
    options: [
      { label: '从未转出过（只进不出）', pts: 25 },
      { label: '转出过一次，但转完后已清空不再使用', pts: 20 },
      { label: '转出过，且当前仍有余额或继续往里转币', pts: 0 },
    ],
  },
  {
    id: 'multiReceive',
    q: '3. 每次收币时，你的钱包是否会生成全新地址？',
    options: [
      { label: '是，每次收款严格使用全新地址', pts: 15 },
      { label: '偶尔复用同一个地址方便记忆', pts: 6 },
      { label: '长期只用 1 个固定地址收发', pts: 0 },
    ],
  },
  {
    id: 'custody',
    q: '4. 你的大额 BTC 目前存放在哪里？',
    options: [
      { label: '开源硬件钱包 / 离线冷签（助记词未触网）', pts: 15 },
      { label: '手机/电脑热钱包', pts: 8 },
      { label: '交易所托管（无法自控 UTXO 与迁移节奏）', pts: 4 },
    ],
  },
  {
    id: 'backup',
    q: '5. 助记词备份与恢复演练情况？',
    options: [
      { label: '物理离线多点备份，且验证过恢复流程', pts: 10 },
      { label: '纸质记录，但从未验证恢复', pts: 5 },
      { label: '截屏/存云盘/微信收藏', pts: 0 },
    ],
  },
  {
    id: 'antiScam',
    q: '6. 如果明天收到“签名领取 kBTC/qBTC 抗量子空投”链接，你会？',
    options: [
      { label: '直接无视，绝不签名、不连钱包、不交助记词', pts: 10 },
      { label: '犹豫一下，可能用小钱包试试', pts: 3 },
      { label: '赶紧连钱包领空投防身', pts: 0 },
    ],
  },
];

const quizAnswers = {
  addrType: 0,
  spentReuse: 0,
  multiReceive: 0,
  custody: 0,
  backup: 0,
  antiScam: 0,
};

function computeQuizResult() {
  let score = 0;
  for (const q of QUIZ_QUESTIONS) {
    score += q.options[quizAnswers[q.id]].pts;
  }
  let grade = 'D';
  let gradeClass = 'grade-d';
  let summary = '当前存在明显的公钥长期暴露或操作风险，建议优先处理地址复用与钓鱼防线。';
  if (score >= 85) {
    grade = 'A';
    gradeClass = 'grade-a';
    summary = '你的持仓处于当前比特币主网条件下最理想的“量子卫生”状态：公钥未长期暴露、操作习惯良好，只需持续关注 BIP-360 与后量子软分叉进展。';
  } else if (score >= 65) {
    grade = 'B';
    gradeClass = 'grade-b';
    summary = '整体基础不错，但仍有局部暴露面（如 Taproot 长期大额存放、地址复用或备份薄弱）可以低成本优化。';
  } else if (score >= 45) {
    grade = 'C';
    gradeClass = 'grade-c';
    summary = '存在较明显的公钥暴露或托管短板。建议用上方免私钥工具核查核心地址，并逐步切换为不复用的全新 P2WPKH 冷存地址。';
  }

  const tips = [];
  if (quizAnswers.addrType === 2) {
    tips.push('Taproot (bc1p) 输出本身包含 32 字节 x-only 公钥，大额长期囤币建议关注 BIP-360 或优先用未花费 P2WPKH。');
  }
  if (quizAnswers.spentReuse === 2) {
    tips.push('已花费过且仍留有余额的地址公钥已永久留在链上：可在可信钱包生成全新未花费 P2WPKH 地址进行一次性整理迁移。');
  }
  if (quizAnswers.multiReceive !== 0) {
    tips.push('养成“一笔收款一个新地址”的习惯，不仅能降低隐私关联，也能防止未来某笔花费连带暴露其余 UTXO。');
  }
  if (quizAnswers.antiScam !== 0) {
    tips.push('警惕所有抗量子空投/签名验证骗局：当前主网尚无原生后量子地址，任何催你签名迁移的第三方站点都是钓鱼。');
  }
  if (tips.length === 0) {
    tips.push('继续保持零复用、离线备份习惯，用本雷达跟踪 BIP-360 / 后量子签名软分叉与金丝雀块动态即可。');
  }

  return { score, grade, gradeClass, summary, tips };
}

function renderQuiz() {
  const container = $('#quiz-questions');
  container.innerHTML = '';
  for (const q of QUIZ_QUESTIONS) {
    const item = document.createElement('div');
    item.className = 'quiz-item';
    const optsHtml = q.options
      .map(
        (opt, idx) =>
          `<button type="button" class="quiz-opt ${quizAnswers[q.id] === idx ? 'active' : ''}" data-qid="${q.id}" data-idx="${idx}">${escapeHtml(opt.label)}</button>`
      )
      .join('');
    item.innerHTML = `<div class="quiz-q">${escapeHtml(q.q)}</div><div class="quiz-opts">${optsHtml}</div>`;
    container.appendChild(item);
  }

  container.addEventListener('click', (ev) => {
    const btn = ev.target.closest('.quiz-opt');
    if (!btn) return;
    const qid = btn.getAttribute('data-qid');
    const idx = Number(btn.getAttribute('data-idx'));
    quizAnswers[qid] = idx;
    container.querySelectorAll(`.quiz-opt[data-qid="${qid}"]`).forEach((b) => {
      b.classList.toggle('active', Number(b.getAttribute('data-idx')) === idx);
    });
    updateQuizSummary();
  });

  updateQuizSummary();

  $('#copy-card-text-btn').addEventListener('click', async () => {
    const r = computeQuizResult();
    const text = [
      `【BTC 量子雷达 · 持仓卫生自测】`,
      `评级：${r.grade} 级（${r.score}/100）`,
      `结论：${r.summary}`,
      `免费免私钥公钥暴露检测：https://web3.hequbing.com`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      $('#copy-card-text-btn').textContent = '已复制战报 ✓';
      setTimeout(() => ($('#copy-card-text-btn').textContent = '复制文字战报'), 1800);
    } catch {
      alert(text);
    }
  });

  $('#download-card-png-btn').addEventListener('click', () => {
    const r = computeQuizResult();
    const canvas = $('#share-card-canvas');
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#080b10';
    ctx.fillRect(0, 0, 900, 500);

    // Subtle border & accent bar
    ctx.strokeStyle = '#202a3c';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, 860, 460);
    ctx.fillStyle = '#f7931a';
    ctx.fillRect(20, 20, 860, 6);

    ctx.fillStyle = '#93a1b5';
    ctx.font = '600 20px ui-monospace, Menlo, sans-serif';
    ctx.fillText('BTC QUANTUM RADAR · web3.hequbing.com', 54, 78);

    ctx.fillStyle = '#eef2f7';
    ctx.font = '700 34px -apple-system, PingFang SC, sans-serif';
    ctx.fillText('我的比特币持仓抗量子卫生评级', 54, 134);

    const gradeColors = { A: '#22c55e', B: '#38bdf8', C: '#f59e0b', D: '#ef4444' };
    ctx.fillStyle = gradeColors[r.grade] || '#f7931a';
    ctx.font = '800 104px ui-monospace, Menlo, sans-serif';
    ctx.fillText(`${r.grade} 级`, 54, 260);

    ctx.fillStyle = '#eef2f7';
    ctx.font = '700 36px ui-monospace, Menlo, sans-serif';
    ctx.fillText(`${r.score} / 100`, 330, 245);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '400 22px -apple-system, PingFang SC, sans-serif';
    wrapCanvasText(ctx, r.summary, 54, 326, 790, 32);

    ctx.fillStyle = '#64748b';
    ctx.font = '500 18px ui-monospace, Menlo, sans-serif';
    ctx.fillText('零私钥 · 零钱包连接 · 开源可验证  |  https://web3.hequbing.com', 54, 446);

    const link = document.createElement('a');
    link.download = `btc-quantum-radar-${r.grade}-${r.score}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  });
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight) {
  let line = '';
  let currY = y;
  for (const ch of text) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, currY);
      line = ch;
      currY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, currY);
}

function updateQuizSummary() {
  const r = computeQuizResult();
  const gradeEl = $('#quiz-grade');
  gradeEl.textContent = `${r.grade} 级`;
  gradeEl.className = `quiz-grade ${r.gradeClass}`;
  $('#quiz-score').textContent = String(r.score);
  $('#quiz-summary').textContent = r.summary;
  $('#quiz-tips').innerHTML = r.tips.map((t) => `<li>${escapeHtml(t)}</li>`).join('');
}

// Boot
loadNetworkSnapshot();
loadCanaryData();
loadMilestones();
initInspector();
renderQuiz();
