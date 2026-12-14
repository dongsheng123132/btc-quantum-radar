<p align="center">
  <img src="./assets/banner.png" alt="BTC Quantum Radar — Bitcoin Public-Key Quantum Exposure Inspector & Raw-Block Canary Monitor" width="100%" />
</p>

<p align="center">
  <a href="https://web3.hequbing.com/btc-quantum/"><strong>Live Web Inspector · 在线免私钥体检</strong></a> ·
  <a href="https://web3.hequbing.com/"><strong>Web3 Advisory · web3.hequbing.com</strong></a> ·
  <a href="#english-documentation"><strong>English Docs</strong></a> ·
  <a href="https://x.com/Bitplus888"><strong>X @Bitplus888</strong></a>
</p>

# BTC 量子雷达 · btc-quantum-radar

> **零 npm 依赖 · 零私钥/零签名 · 纯只读比特币链上公钥量子暴露体检与原始块金丝雀监控雷达**
>
> **作者 / 维护者**：贺去病（He Fangsheng，常驻广东深圳 · [web3.hequbing.com](https://web3.hequbing.com/)）  

本项目的官网卡片：[BTC 量子雷达](https://www.hequbing.com/#p-btc-quantum-radar)
> **配套 Apache-2.0 开源矩阵**：[Reclaim Wallet Rescue](https://github.com/dongsheng123132/reclaim-wallet-rescue)（全本地助记词与鬼城链自救）｜ [chain-audit-cli](https://github.com/dongsheng123132/chain-audit-cli)（零签名多链对账与只读取证）

---

## 核心安全红线（源码级可审计）

1. **绝不索取私钥、助记词、签名或钱包连接**：输入层在发任何网络请求前直接拦截 `xpub / ypub / zpub / tpub / xprv`、WIF 私钥、64 位疑似裸私钥与 12–24 词助记词，且错误输出绝不回显敏感输入。
2. **浏览器与本地 CLI 跑同一套零依赖代码**：纯 JS 同步 SHA-256 / RIPEMD-160 + Base58Check / Bech32 / Bech32m 本地解码（`public/core/*.mjs`），直连用户选定的公开 Esplora 只读节点（`mempool.space` / `blockstream.info`），本站无后端收集。
3. **只报客观事实、绝不假阴性报绿（`unknown ≠ 0`）**：主指标严格定义为 **「链上公钥暴露」**，区分四态：
   - **红（`exposed`）**：结构性暴露（P2PK 原始输出、Taproot `bc1p` 32 字节 x-only 输出公钥）或确认/未确认花费已揭露公钥（注明 RBF 替换无法收回已广播公钥）。
   - **黄（`caution`）**：P2SH / P2WSH 复杂脚本或部分公钥揭露。
   - **绿（`unexposed`）**：该脚本在已检查历史中未发现公钥暴露（显式声明跨脚本/跨链同密钥盲区）。
   - **灰（`insufficient_evidence`）**：历史翻页截断、上游限流（HTTP 429）或未知脚本。
4. **原始块金丝雀扫描器（零轮询、低成本）**：不轮询海量地址，而是按确认块拉取 `/block/:hash/raw` 二进制块，在内存中对 `txid:vout` 清单做 `O(1)` 匹配（监控 Bitcoin Puzzle #140–#160 与 2009 创世期 P2PK 样本），支持重组回滚与「链上事实 / 异常等级 / 可能解释」三段归因。

## 快速使用（Node 20+，无需 `npm install`）

```bash
# 1. 运行全部 27 项离线单元测试
npm test

# 2. 启动本地网页预览（默认 http://127.0.0.1:4173）
npm run serve

# 3. 本地命令行检测任意主网地址或 P2PK 输出（零私钥）
node bin/btc-quantum-check.mjs 1QKBaU6WAeycb3DbKbLBkX7vJiaS8r42Xo
node bin/btc-quantum-check.mjs 0e3e2357e806b6cdb1f70b54c3a3a17b6714ee1f0e68bebb44a74b1efd512098:0 --json

# 4. 手动扫描最新主网确认块（更新 public/data/canary-events.json）
node scripts/scan-canary.mjs --max-blocks 3
```

---

<a id="english-documentation"></a>

## English Documentation

**BTC Quantum Radar** is a zero-dependency, strictly read-only Bitcoin public-key quantum exposure inspector and confirmed raw-block canary monitor. The exact same standard ES module core (`public/core/*.mjs`) powers both the live web app at [https://web3.hequbing.com/btc-quantum/](https://web3.hequbing.com/btc-quantum/) and the local Node.js 20+ CLI.

### Why this inspector avoids common false positives / false negatives
- **Taproot (`bc1p` / P2TR)** embeds a 32-byte x-only output public key directly on-chain from creation (BIP-341) and is accurately flagged as `structural_p2tr` exposed — unlike many shallow checkers that mark Taproot "safe".
- **Legacy P2PK (`txid:vout`)** is inspected directly by raw output script rather than derived `1...` P2PKH addresses, preventing missed Satoshi-era coinbase outputs.
- **Unconfirmed mempool spends** are detected and flagged as leaked because broadcasted public keys cannot be recalled even if replaced via RBF.
- **Strict `unknown ≠ 0` guarantee**: pagination truncation or HTTP 429 rate-limiting always returns `insufficient_evidence`, never false-green.
- **Hard input guard**: locally rejects `xpub/ypub/zpub/tpub/xprv`, WIF private keys, raw 64-hex keys, and 12–24 word seed phrases before any network request, with zero echo.

### Raw-Block Canary Scanner (`/block/:hash/raw`)
Instead of hammering free APIs by polling thousands of addresses, `scripts/scan-canary.mjs` fetches each newly confirmed raw binary block (~144 reqs/day), parses SegWit and non-SegWit transactions in pure JS (`src/canary/raw-block-scanner.mjs`), matches inputs against an `O(1)` outpoint `Set`, tracks `height + blockHash + prevBlockHash` for reorg rollback, and reports events strictly in three separated fields: **On-Chain Fact**, **Anomaly Level**, and **Possible Explanations**.

### Quick Start (Node 20+, Zero `npm install`)
```bash
git clone https://github.com/dongsheng123132/btc-quantum-radar.git
cd btc-quantum-radar
npm test
node bin/btc-quantum-check.mjs 1QKBaU6WAeycb3DbKbLBkX7vJiaS8r42Xo --json
```

---

## 只读安全顾问与合规边界 / Advisory & Compliance

- **开源协议 / License**：**[Apache License 2.0](./LICENSE)**（含明确的免责、专利授权与商标保留条款）。
- **三不合规红线**：零托管不碰资金 · 零接触私钥原件 · 零兑换零法币撮合。
- **人工只读技术支持（广东深圳 / 全国及全球远程中英文）**：如需 BTC 冷存与迁移架构规划、助记词乱序自救顾问、鬼城公链撤离或正式书面委托只读链上技术协查，请访问 **[https://web3.hequbing.com/](https://web3.hequbing.com/)**（微信 `hecare888` ｜ Email `hefangsheng@gmail.com` ｜ X [@Bitplus888](https://x.com/Bitplus888) ｜ Telegram [@dsds8848](https://t.me/dsds8848)）。

<!-- xlink:related -->

## 相关项目

- [Reclaim 钱包自救](https://github.com/dongsheng123132/reclaim-wallet-rescue): 全本地运行的自有钱包自救工具：扫描本机散落的助记词碎片、恢复乱序或错词助记词、盘点多链资产并预演撤离。默认只读，报告只输出指纹。
- [chain-audit-cli](https://github.com/dongsheng123132/chain-audit-cli): 零签名、零私钥的多链对账 CLI：把公开地址或交易哈希变成带区块高度、RPC 数据源与原始响应 SHA-256 的报告。查不到就写未知，不写 0。
- [MoneySwitch 钱包](https://github.com/dongsheng123132/moneyswitch): 自托管的 Web3 云钱包：每个 agent 一把 MoneyKey，带每日/总额/单笔限额、允许主机、到期与吊销；超过阈值的人工审批，私钥始终留在服务器。

全部项目见[官网项目索引](https://www.hequbing.com/#p-btc-quantum-radar)。
