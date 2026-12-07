import { inspectBitcoinTarget } from './core/exposure-engine.mjs';

const $ = (sel) => document.querySelector(sel);

const I18N = {
  zh: {
    brandName: 'BTC 量子雷达',
    backHome: '← web3.hequbing.com',
    navInspect: '地址体检',
    navCanary: '金丝雀监控',
    navQuiz: '6 题自测',
    navMilestones: '里程碑与防骗',
    navEcosystem: '配套工具与咨询',
    themePaper: '浅色',
    themeDark: '深色',
    heroStrip1: 'APACHE-2.0 开源',
    heroStrip2: '零私钥 · 零签名',
    heroStrip3: '纯前端直连公开节点',
    heroPrefix: '链上已有约',
    heroSuffix: 'BTC 的公钥处于暴露状态',
    heroDesc1: '约占流通总量的',
    heroDesc2: '。这不是对 Q-Day 日期的预测，而是已经写入比特币区块链的密码学事实——一旦未来具备容错能力的量子计算机（CRQC）落地，已暴露公钥的输出将失去哈希缓冲窗口。',
    heroCtaInspect: '立即检测你的 BTC 地址 →',
    heroCtaCanary: '查看确认块金丝雀日志',
    heroByline: '由 贺去病（hequbing.com）开源维护',
    barTitle: '全网已暴露公钥结构拆解（去重口径）',
    sec1Title: '免私钥 BTC 地址公钥暴露体检',
    sourceLabel: '只读节点',
    safetyTag: 'READ-ONLY',
    safetyBody: '绝不索取私钥、助记词、签名或钱包连接，并主动拦截 xpub/ypub/zpub。地址解码与公钥哈希核验完全在浏览器本地执行，仅直连你选定的公开 Esplora 只读接口（按 F12 Network 可自行验证，本站无后端收集）。',
    inspectBtn: '开始检测',
    sampleLabel: '主网实测样本：',
    sec2Title: '高敏金丝雀监控与确认块异动日志',
    sec2Desc: '不轮询海量地址，而是由开源扫描器按确认块拉取 /block/:hash/raw 原始区块二进制，在内存中对 txid:vout 集合做 O(1) 匹配，并记录 height + blockHash + prevBlockHash 处理重组回滚。任何命中按「链上事实 / 异常等级 / 可能解释」三段披露，绝不武断归因。',
    eventsTitle: '确认块异动事件流',
    watchlistTitle: '盯盘清单（Puzzle 高位 + 2009 P2PK）',
    thTarget: '标的',
    thGroup: '分组',
    thBal: '余额 (BTC)',
    thAction: '操作',
    sec3Title: 'Q-Day 持仓卫生 6 题自测',
    sec3Sub: '浏览器本地打分 · 零数据上传',
    quizGradeLabel: '当前持仓抗量子卫生评级',
    copyTextBtn: '复制文字战报',
    downloadPngBtn: '下载 PNG 分享卡',
    sec4Title: '可验证量子里程碑 & 抗量子骗局红线',
    milestonesCardTitle: '可验证里程碑（不押 Q-Day 倒计时）',
    scamCardTitle: '高发「抗量子骗局」识别红线',
    sec5Title: '开源全家桶、本地 CLI 复验与只读技术咨询',
    cliCardTitle: '零依赖单源码：用本地 Node 20+ 独立复验',
    cliDesc: '本页面调用的 public/core/*.mjs 与命令行脚本完全同源且零 npm 依赖。不信任任何网页时，可直接克隆仓库在本地终端核验你的地址：',
    contactTitle: '联系作者 · 贺去病',
    contactDesc: '需要多链资产只读体检、冷热钱包迁移架构建议或正式委托链上分析？严守「零托管、零接触私钥、零兑换撮合」合规红线，沟通请勿发送任何私钥或助记词。',
  },
  en: {
    brandName: 'BTC Quantum Radar',
    backHome: '← web3.hequbing.com',
    navInspect: 'Inspector',
    navCanary: 'Canaries',
    navQuiz: '6-Q Check',
    navMilestones: 'Milestones',
    navEcosystem: 'Suite & Contact',
    themePaper: 'Light',
    themeDark: 'Dark',
    heroStrip1: 'APACHE-2.0 OPEN SOURCE',
    heroStrip2: 'ZERO PRIVATE KEYS',
    heroStrip3: 'CLIENT-SIDE READ-ONLY',
    heroPrefix: 'Roughly',
    heroSuffix: 'BTC already have exposed public keys on-chain',
    heroDesc1: 'About',
    heroDesc2: ' of circulating supply. This is not a Q-Day prediction—it is an on-chain cryptographic fact. If a fault-tolerant CRQC arrives, outputs with exposed public keys lose their hash-protection window.',
    heroCtaInspect: 'Inspect Your BTC Address →',
    heroCtaCanary: 'View Canary Block Log',
    heroByline: 'Open-sourced & maintained by He Qubing (hequbing.com)',
    barTitle: 'Network-Wide Exposed Public-Key Breakdown (Deduplicated)',
    sec1Title: 'Zero-Key BTC Public-Key Exposure Inspector',
    sourceLabel: 'Read-only API',
    safetyTag: 'READ-ONLY',
    safetyBody: 'Never asks for private keys, seed phrases, signatures, or wallet connections, and actively rejects xpub/ypub/zpub. Address decoding and hash verification run 100% locally in your browser against your selected Esplora endpoint.',
    inspectBtn: 'Inspect',
    sampleLabel: 'Live Mainnet Samples:',
    sec2Title: 'Quantum Canary Watchlist & Confirmed Block Log',
    sec2Desc: 'Instead of polling thousands of addresses, our open-source scanner fetches each confirmed block via /block/:hash/raw and matches txid:vout inputs in O(1) memory with reorg rollback tracking. Hits report Objective Fact, Anomaly Level, and Possible Explanations.',
    eventsTitle: 'Confirmed Block Event Stream',
    watchlistTitle: 'Monitored Targets (High-Bit Puzzles + 2009 P2PK)',
    thTarget: 'Target',
    thGroup: 'Group',
    thBal: 'Balance (BTC)',
    thAction: 'Action',
    sec3Title: '6-Question Quantum Hygiene Self-Check',
    sec3Sub: '100% Client-Side · Zero Data Uploaded',
    quizGradeLabel: 'Your Current Quantum Hygiene Grade',
    copyTextBtn: 'Copy Text Summary',
    downloadPngBtn: 'Download PNG Card',
    sec4Title: 'Verifiable Milestones & Anti-Scam Red Lines',
    milestonesCardTitle: 'Verifiable Milestones (No Arbitrary Countdown)',
    scamCardTitle: 'Active Quantum-Scam Red Flags',
    sec5Title: 'Open-Source Suite, Local CLI & Read-Only Consulting',
    cliCardTitle: 'Zero-Dependency Single Source: Verify Locally in Node 20+',
    cliDesc: 'This web app and our Node CLI execute the exact same public/core/*.mjs modules with zero npm dependencies:',
    contactTitle: 'Author & Read-Only Consulting',
    contactDesc: 'Need read-only multi-chain diagnostics, wallet migration architecture, or formal read-only analysis? Strictly non-custodial, zero private-key contact, zero brokerage.',
  },
};

let currentLang = 'zh';

function applyI18n(lang) {
  currentLang = lang;
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
  const dict = I18N[lang] || I18N.zh;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) el.textContent = dict[key];
  });
  $('#lang-toggle').textContent = lang === 'zh' ? 'EN' : '中文';
  updateThemeButtonLabel();
}

function updateThemeButtonLabel() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const dict = I18N[currentLang] || I18N.zh;
  $('#theme-toggle').textContent = isDark ? dict.themePaper : dict.themeDark;
}

function initControls() {
  $('#lang-toggle').addEventListener('click', () => {
    applyI18n(currentLang === 'zh' ? 'en' : 'zh');
  });
  $('#theme-toggle').addEventListener('click', () => {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (isDark) {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', 'dark');
    }
    updateThemeButtonLabel();
  });
}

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
      address_reuse: '#9f2d22',
      legacy_p2pk: '#9b744c',
      taproot_p2tr: '#193e35',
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
          <span><span class="swatch" style="background:${colorMap[item.id] || '#d97706'}"></span>${escapeHtml(item.shortLabel)}</span>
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
      $('#watchlist-count-tag').textContent = `${entries.length} 标的 · ${totalOutpoints} outpoints`;
      const tbody = $('#watchlist-tbody');
      tbody.innerHTML = '';
      for (const entry of entries) {
        const inspectTarget = entry.address || entry.outpoints?.[0] || '';
        const groupLabel = entry.group === 'bitcoin_puzzle' ? 'Puzzle' : '2009 P2PK';
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>
            <div><strong>${escapeHtml(entry.label)}</strong></div>
            <div class="mono muted tiny">${escapeHtml(shortHash(inspectTarget, 14, 8))}</div>
          </td>
          <td><span class="group-tag">${escapeHtml(groupLabel)}</span></td>
          <td class="mono">${escapeHtml(entry.approxBalanceBtc)}</td>
          <td><button type="button" class="btn-mini" data-inspect="${escapeHtml(inspectTarget)}">体检</button></td>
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
      $('#canary-stats-line').textContent = `已扫 ${formatInt(state.blocksScannedTotal || 0)} 块 · 规则 ${state.ruleVersion || 'v1.0'}`;

      const list = $('#canary-events-list');
      const events = state.events || [];
      const checkpoints = (state.checkpoints || []).slice(-5).reverse();
      const cpHtml = checkpoints.length
        ? `<div class="checkpoint-list">
            <div class="small muted"><strong>最近已校验确认块检查点（防重组链头核验）</strong></div>
            ${checkpoints
              .map(
                (cp) => `<div class="checkpoint-row mono">
                  <span>块 #${escapeHtml(cp.height)}</span>
                  <a href="https://mempool.space/block/${escapeHtml(cp.blockHash)}" target="_blank" rel="noopener noreferrer">${escapeHtml(shortHash(cp.blockHash, 12, 10))} ↗</a>
                </div>`
              )
              .join('')}
          </div>`
        : '';

      if (events.length === 0) {
        list.innerHTML = `
          <div class="empty-state">
            <strong>最新已扫描确认块内，监控清单（Puzzle #140–#160 与 2009 创世 P2PK）零异动。</strong>
            <div class="small" style="margin-top:6px;">
              扫描游标：<code>${cursor.height ? '#' + cursor.height : '未初始化'}</code>
              ${cursor.blockHash ? `（<code>${escapeHtml(shortHash(cursor.blockHash, 12, 10))}</code>）` : ''}。
              定时任务由 GitHub Actions 按确认块推进，漏跑可自动补扫并支持区块重组回滚。
            </div>
          </div>
          ${cpHtml}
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
    ? `${bal.utxoCount} UTXO · 收 ${bal.receiveCount ?? '—'} / 支 ${bal.spentCount ?? '—'}`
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
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <a href="#ecosystem" class="btn-secondary" style="padding:7px 12px;font-size:0.82rem;">需要迁移架构咨询？联系作者</a>
          <button id="copy-json-btn" type="button" class="btn-secondary" style="padding:7px 12px;font-size:0.82rem;">复制完整 JSON 报告</button>
        </div>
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
  btn.textContent = '检测中…';
  $('#inspect-result').classList.add('hidden');
  setStatus(`正在浏览器本地校验格式并直连 ${source} 只读接口…`, false);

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
    btn.textContent = (I18N[currentLang] || I18N.zh).inspectBtn;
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
    q: '1. 主力囤币使用的 BTC 地址类型？',
    options: [
      { label: '原生隔离见证 bc1q (P2WPKH / P2WSH)', pts: 25 },
      { label: '嵌套 3... (P2SH) 或传统 1... (P2PKH)', pts: 15 },
      { label: 'Taproot bc1p (P2TR，公钥已上链)', pts: 5 },
      { label: '2010 年前 P2PK / 不清楚', pts: 0 },
    ],
  },
  {
    id: 'spentReuse',
    q: '2. 主力地址历史上是否对外转出（花费）过？',
    options: [
      { label: '从未转出过（只进不出）', pts: 25 },
      { label: '转出过一次，但已清空不再使用', pts: 20 },
      { label: '转出过，且当前仍有余额或继续收币', pts: 0 },
    ],
  },
  {
    id: 'multiReceive',
    q: '3. 每次收币时是否生成全新地址？',
    options: [
      { label: '是，每次收款严格使用新地址', pts: 15 },
      { label: '偶尔复用同一个地址', pts: 6 },
      { label: '长期固定用 1 个地址收发', pts: 0 },
    ],
  },
  {
    id: 'custody',
    q: '4. 大额 BTC 目前存放在哪里？',
    options: [
      { label: '开源硬件钱包 / 离线冷签', pts: 15 },
      { label: '手机 / 电脑热钱包', pts: 8 },
      { label: '交易所托管', pts: 4 },
    ],
  },
  {
    id: 'backup',
    q: '5. 助记词备份与恢复演练情况？',
    options: [
      { label: '物理离线多点备份，且验证过恢复', pts: 10 },
      { label: '纸质记录，但从未验证恢复', pts: 5 },
      { label: '截屏 / 存云盘 / 聊天收藏', pts: 0 },
    ],
  },
  {
    id: 'antiScam',
    q: '6. 遇到“签名领取 kBTC/qBTC 抗量子空投”链接时？',
    options: [
      { label: '直接无视，绝不签名、不连钱包', pts: 10 },
      { label: '犹豫一下，可能用小钱包试试', pts: 3 },
      { label: '赶紧连钱包领空投防身', pts: 0 },
    ],
  },
];

const quizAnswers = {
  addrType: 1,
  spentReuse: 1,
  multiReceive: 1,
  custody: 1,
  backup: 1,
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
    summary = '处于当前比特币主网条件下最理想的量子卫生状态：公钥未长期暴露、操作习惯良好，只需持续关注 BIP-360 与后量子软分叉进展。';
  } else if (score >= 65) {
    grade = 'B';
    gradeClass = 'grade-b';
    summary = '整体基础良好，但仍有局部暴露面（如 Taproot 长期大额存放、地址复用或备份薄弱）可以低成本优化。';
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
    tips.push('养成“一笔收款一个新地址”的习惯，减少隐私关联并防止单笔花费连带暴露其余 UTXO。');
  }
  if (quizAnswers.antiScam !== 0) {
    tips.push('警惕所有抗量子空投/签名验证骗局：当前主网尚无原生后量子地址，任何催你签名迁移的第三方站点都是钓鱼。');
  }
  if (tips.length === 0) {
    tips.push('继续保持零复用与离线备份习惯，用本雷达跟踪 BIP-360 / 后量子签名软分叉与金丝雀块动态即可。');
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
      `免费免私钥公钥暴露检测：https://web3.hequbing.com/btc-quantum/`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      $('#copy-card-text-btn').textContent = '已复制战报 ✓';
      setTimeout(() => ($('#copy-card-text-btn').textContent = (I18N[currentLang] || I18N.zh).copyTextBtn), 1800);
    } catch {
      alert(text);
    }
  });

  $('#download-card-png-btn').addEventListener('click', () => {
    const r = computeQuizResult();
    const canvas = $('#share-card-canvas');
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f6f5f1';
    ctx.fillRect(0, 0, 900, 500);

    ctx.strokeStyle = '#d4d7cf';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, 860, 460);
    ctx.fillStyle = '#193e35';
    ctx.fillRect(20, 20, 860, 8);

    ctx.fillStyle = '#9b744c';
    ctx.font = '600 18px ui-monospace, Menlo, sans-serif';
    ctx.fillText('BTC QUANTUM RADAR · web3.hequbing.com/btc-quantum/', 54, 78);

    ctx.fillStyle = '#202723';
    ctx.font = '600 32px Georgia, "Songti SC", serif';
    ctx.fillText('比特币持仓抗量子卫生自测评级', 54, 134);

    const gradeColors = { A: '#195e42', B: '#193e35', C: '#9b6418', D: '#9f2d22' };
    ctx.fillStyle = gradeColors[r.grade] || '#193e35';
    ctx.font = '700 96px Georgia, "Songti SC", serif';
    ctx.fillText(`${r.grade} 级`, 54, 256);

    ctx.fillStyle = '#202723';
    ctx.font = '700 36px ui-monospace, Menlo, sans-serif';
    ctx.fillText(`${r.score} / 100`, 320, 242);

    ctx.fillStyle = '#444b47';
    ctx.font = '400 21px -apple-system, PingFang SC, sans-serif';
    wrapCanvasText(ctx, r.summary, 54, 322, 790, 32);

    ctx.fillStyle = '#656c67';
    ctx.font = '500 17px ui-monospace, Menlo, sans-serif';
    ctx.fillText('Apache-2.0 开源 · 零私钥 · 零钱包连接  |  贺去病 hequbing.com', 54, 446);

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
initControls();
loadNetworkSnapshot();
loadCanaryData();
loadMilestones();
initInspector();
renderQuiz();
