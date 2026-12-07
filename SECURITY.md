# Security Policy · 安全红线与漏洞披露

## 架构级安全边界

`btc-quantum-radar` 是**纯只读、零签名、零私钥**的比特币公钥暴露体检工具与原始区块扫描器：

1. **零私钥与零签名能力**：仓库不包含任何私钥派生、签名或交易广播代码。
2. **输入层前置拦截**：在发送任何网络请求前，本地解析器会直接拒收 `xpub / ypub / zpub / tpub / xprv`、WIF 私钥、64 位疑似裸私钥与 12–24 词助记词，且错误输出绝不回显敏感输入。
3. **浏览器直连公开只读节点**：网页版无后端数据库或地址收集接口，地址查询直接从用户浏览器发往其选定的公开 Esplora 节点（`mempool.space` 或 `blockstream.info`）。
4. **绝不假阴性报绿**：遇到历史翻页截断、上游限流（HTTP 429）或无法解析的脚本时，一律返回 `insufficient_evidence`。

## 漏洞上报

如果您发现脚本解码错误、哈希核验误判、XSS 或原始区块解析缺陷，请通过以下方式负责任披露（**请勿在任何邮件或 Issue 中附上真实私钥或助记词**）：

- Email: `hefangsheng@gmail.com`
- GitHub Security Advisory / Issue: `https://github.com/dongsheng123132/btc-quantum-radar`
