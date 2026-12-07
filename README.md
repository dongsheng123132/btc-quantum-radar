# BTC 量子雷达 · btc-quantum-radar

> **零 npm 依赖 · 零私钥/零签名 · 纯只读比特币链上公钥量子暴露体检与原始块金丝雀监控雷达**
>
> 在线体验：[https://web3.hequbing.com/btc-quantum/](https://web3.hequbing.com/btc-quantum/) ｜ Web3 工具主站与只读咨询：[https://web3.hequbing.com](https://web3.hequbing.com) ｜ 配套开源工具：[reclaim-wallet-rescue](https://github.com/dongsheng123132/reclaim-wallet-rescue) · [chain-audit-cli](https://github.com/dongsheng123132/chain-audit-cli)

---

## 核心安全红线（源码级可审计）

1. **绝不索取私钥、助记词、签名或钱包连接**：输入层在发任何网络请求前直接拦截 `xpub / ypub / zpub / tpub / xprv`、WIF 私钥、64 位疑似裸私钥与 12–24 词助记词，且错误输出绝不回显敏感输入。
2. **浏览器直连公开只读节点**：网页版无后端收集，地址解析（Base58Check / Bech32 / Bech32m）与公钥哈希校验（纯 JS SHA-256 & RIPEMD-160）完全在本地执行，仅直连用户选择的 Esplora 节点（`mempool.space` 或 `blockstream.info`）。
3. **只报客观事实、绝不假阴性报绿**：主指标严格定义为 **「链上公钥暴露」**，区分四态：
   - **红（`exposed`）**：结构性暴露（P2PK 原始输出、Taproot `bc1p` 32 字节 x-only 公钥）或确认/未确认花费已揭露公钥。
   - **黄（`caution`）**：P2SH / P2WSH 复杂脚本或部分公钥揭露。
   - **绿（`unexposed`）**：该脚本在已检查历史中未发现公钥暴露（显式声明跨脚本/跨链同密钥盲区）。
   - **灰（`insufficient_evidence`）**：历史翻页截断、上游限流（HTTP 429）或未知脚本。
4. **原始块金丝雀监控（零轮询、低成本）**：不轮询海量地址，而是由 GitHub Actions 定时拉取确认块 `/block/:hash/raw` 二进制，在内存中对 `txid:vout` 清单做 `O(1)` 匹配，记录 `height + blockHash + prevBlockHash` 处理重组回滚，并按「链上事实 / 异常等级 / 可能解释」三段披露。

---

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

## 使用边界、开源协议与商标声明

- **开源协议**：本项目采用 **[Apache License 2.0](./LICENSE)** 发布（含明确的免责、责任限制、专利授权与商标保留条款）。
- **只读与非投资声明**：本工具仅报告采样时刻公开区块链节点返回的客观链上状态与公钥暴露事实，不构成投资、审计鉴证或法律意见。
- **零托管与零中介承诺**：本项目与作者**不提供**任何形式的币币兑换、撮合、OTC、托管或代客操作，亦**绝不通过任何渠道索要或留存用户的明文私钥或助记词**。
- **商标与背书限制**：依据 Apache-2.0 第 6 条，未经作者书面许可，任何第三方不得使用本项目名称、域名或作者标识暗示官方合作或背书。
- 如需面向个人或机构的**只读链上诊断、安全架构建议或正式委托技术咨询**，请访问 [https://web3.hequbing.com](https://web3.hequbing.com) 或联系 `hefangsheng@gmail.com`（微信 `hecare888`）。
