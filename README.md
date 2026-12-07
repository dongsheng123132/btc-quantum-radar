# BTC 量子雷达 · Bitcoin Quantum Exposure Radar

> **定位**：零 npm 依赖、零私钥、纯只读的比特币链上公钥量子暴露体检工具与原始块金丝雀监控雷达。
> 适用于直接部署至静态托管（如 Cloudflare Pages → `web3.hequbing.com`），同一套零依赖 ES Module 引擎同时驱动浏览器页面与本地 Node.js CLI。

---

## 核心安全红线（可由代码审计）

1. **绝不索取私钥、助记词、签名或钱包连接**：本地解码器在发任何网络请求之前，会直接拦截并拒绝 `xpub / ypub / zpub / tpub`、WIF 私钥、助记词与测试网地址。
2. **浏览器直连只读链上节点**：前端按用户所选数据源（`mempool.space` / `blockstream.info`）直连公开 Esplora 接口，本站无后端收集用户地址；按 `F12` Network 面板可直接验证。
3. **只报事实、不装预言家**：核心判定指标为 **「链上公钥暴露」**，严格区分四态：
   - **红（`exposed`）**：结构性暴露（P2PK 原始输出、Taproot `bc1p` 32 字节 x-only 输出公钥）或历史花费已揭露公钥（含未确认 Mempool 花费）。
   - **黄（`caution`）**：P2SH / P2WSH 复杂脚本或部分揭露，需结合脚本策略评估。
   - **绿（`unexposed`）**：该脚本在已检查历史中未发现公钥暴露（并显式声明跨脚本/跨链同密钥盲区）。
   - **灰（`insufficient_evidence`）**：历史翻页截断、上游限流（HTTP 429）或未知脚本——**绝不假阴性报绿**。

---

## 为什么这套架构接近 0 运维成本？

- **零外部依赖、零打包构建**：纯标准 ESM（`public/core/*.mjs`），`public/` 目录本身就是可直接发布的 Cloudflare Pages 站点。
- **金丝雀监控不轮询地址，改按确认块扫原始二进制**：
  - 传统轮询 2 万个远古地址每天需数百万次请求，免费 API 必然被打爆；
  - 本项目维护 `txid:vout`（outpoint）监控清单（`public/data/canary-watchlist.json`），由 GitHub Actions 每 10 分钟调用 `scripts/scan-canary.mjs`，每个新确认块仅拉取一次 `/block/:hash/raw` 二进制块，在内存中做 $O(1)$ `Set` 匹配，并保存 `height + blockHash + prevBlockHash` 支持区块重组回滚。

---

## 目录结构

```text
btc量子雷达/
├── public/                        # Cloudflare Pages 发布目录（零构建步骤）
│   ├── index.html                 # 单页纵览：全网大数字 → 地址体检 → 金丝雀 → 6题自测 → 里程碑防骗
│   ├── styles.css
│   ├── app.js
│   ├── core/                      # 浏览器与 Node 20+ 共用的零依赖检测引擎
│   │   ├── crypto-primitives.mjs  # 纯 JS SHA-256 / RIPEMD-160 / HASH160
│   │   ├── btc-address.mjs        # 主网 Base58Check / Bech32 / Bech32m / txid:vout 解码与安全拦截
│   │   ├── esplora.mjs            # mempool.space / Blockstream 只读客户端（含 429 回退）
│   │   └── exposure-engine.mjs    # 链上公钥暴露四态判定引擎
│   └── data/
│       ├── network-snapshot.json  # 引用 Project Eleven 公开快照的全网暴露基线
│       ├── canary-watchlist.json  # 主网核验的 Bitcoin Puzzle #140–#160 & 2009 创世 P2PK 清单
│       ├── canary-events.json     # 确认块游标与三段式归因事件流（链上事实/异常等级/可能解释）
│       └── milestones.json        # 可验证量子与 BIP-360/361 协议里程碑
├── src/canary/
│   └── raw-block-scanner.mjs      # 纯 JS 比特币原始区块二进制解析器 + 重组回滚 + 归因规则
├── bin/
│   └── btc-quantum-check.mjs      # 本地命令行自检工具
├── scripts/
│   ├── scan-canary.mjs            # 确认块金丝雀扫描器（支持 --max-blocks / --dry-run）
│   └── serve.mjs                  # 零依赖本地预览服务器
├── test/                          # Node 内置 test runner 完整单元测试
└── .github/workflows/
    └── canary-scan.yml            # GitHub Actions 每 10 分钟自动扫块工作流
```

---

## 快速上手（需 Node.js 20+）

```bash
# 1. 运行全套单元测试
npm test

# 2. 启动本地网页预览（默认 http://127.0.0.1:4173）
npm run serve

# 3. 本地命令行检测任意主网地址或 P2PK 输出（零私钥）
node bin/btc-quantum-check.mjs 1QKBaU6WAeycb3DbKbLBkX7vJiaS8r42Xo
node bin/btc-quantum-check.mjs 0e3e2357e806b6cdb1f70b54c3a3a17b6714ee1f0e68bebb44a74b1efd512098:0 --json

# 4. 手动扫描最新主网确认块（写入 public/data/canary-events.json）
node scripts/scan-canary.mjs --max-blocks 3
```

---

## 部署到 `web3.hequbing.com`（Cloudflare Pages）

1. 将本仓库推送到 GitHub 公开仓库。
2. 在 Cloudflare Pages 新建项目并绑定该仓库：
   - **Build command**：留空（无需构建）
   - **Build output directory**：`public`
3. 在 Custom domains 中绑定 `web3.hequbing.com`。
4. 在 GitHub 仓库的 Actions 中启用 `BTC Quantum Canary Raw-Block Scan`，即可每 10 分钟自动更新确认块游标并触发 Pages 增量刷新。

---

## License

MIT
