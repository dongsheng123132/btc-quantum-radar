import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { parseTargetInput } from '../public/core/btc-address.mjs';
import { createEsploraClient } from '../public/core/esplora.mjs';
import { inspectBitcoinTarget } from '../public/core/exposure-engine.mjs';

const P2PKH = '1BgGZ9tcN4rm9KBzDn7KprQz87SZ26SAMH';
const P2TR = 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0';
const P2WPKH = 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4';
const NESTED_P2WPKH = '3JvL6Ymt8MVWiCNHC7oWU6nLeHNJKLZGLN';
const MULTISIG_P2WSH = 'bc1qnwvyc7aw8m7acw3lpgs0lqdlaz0drls8luf72cs5nmn9f0kcghdse7d78q';
const PUBKEY = '0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798';
const OTHER_PUBKEY = '02c6047f9441ed7d6d3045406e95c07cd85c778e4b8cef3ca7abac09b95c709ee5';
const TXID = 'a1'.repeat(32);
const SPENDING_TXID = 'b2'.repeat(32);
const RATE_LIMIT = Object.assign(new Error('test rate limit'), { code: 'RATE_LIMITED', status: 429 });

function stats(funded = 0, spent = 0) {
  return { funded_txo_sum: funded * 10_000, funded_txo_count: funded, spent_txo_sum: spent * 10_000, spent_txo_count: spent };
}

function addressClient({ chain = stats(), mempool = stats(), utxos = [], transactions = [] } = {}) {
  return {
    getAddress: async () => ({ chain_stats: chain, mempool_stats: mempool }),
    getAddressUtxos: async () => utxos,
    getAddressTxs: async () => transactions,
  };
}

function spend(address, fields, confirmed = true) {
  return {
    txid: SPENDING_TXID, status: { confirmed, block_height: confirmed ? 123 : undefined },
    vin: [{ txid: TXID, vout: 0, prevout: { scriptpubkey: parseTargetInput(address).scriptPubKeyHex }, ...fields }],
  };
}

test('格式无效、密钥、助记词和测试网在任何客户端调用之前拒绝', async () => {
  let calls = 0;
  const client = new Proxy({}, { get() { calls++; throw new Error('network method accessed'); } });
  for (const input of ['xprvredacted', 'ff'.repeat(32), Array(12).fill('word').join(' '), 'tb1example', '?']) {
    assert.equal((await inspectBitcoinTarget(input, { client })).ok, false);
  }
  assert.equal(calls, 0);
});

test('P2PK outpoint 结构性暴露、当前金额与未花费状态', async () => {
  const client = {
    getTx: async id => {
      assert.equal(id, TXID);
      return { txid: id, status: { confirmed: true }, vout: [{ value: 5_000_000_000, scriptpubkey: `21${PUBKEY}ac` }] };
    },
    getTxOutspends: async () => [{ spent: false }],
  };
  const report = await inspectBitcoinTarget(`${TXID}:0`, { client });
  assert.equal(report.verdict, 'exposed');
  assert.equal(report.exposure.exposureType, 'structural_p2pk');
  assert.deepEqual(report.exposure.exposedPubkeys, [PUBKEY]);
  assert.equal(report.target.spent, false);
  assert.equal(report.balance.totalSats, 5_000_000_000);
  assert.equal((await inspectBitcoinTarget(`${TXID}:1`, { client })).errorCode, 'OUTPOINT_NOT_FOUND');
});

test('已花费的 Taproot outpoint 仍暴露，并正确显示 mempool 余额变动', async () => {
  const client = {
    getTx: async () => ({ txid: TXID, status: { confirmed: true }, vout: [{ value: 321, scriptpubkey: parseTargetInput(P2TR).scriptPubKeyHex }] }),
    getTxOutspends: async () => [{ spent: true, txid: SPENDING_TXID, status: { confirmed: false } }],
  };
  const report = await inspectBitcoinTarget(`${TXID}:0`, { client });
  assert.equal(report.target.spent, true);
  assert.equal(report.target.valueSats, 321);
  assert.equal(report.balance.confirmedSats, 321);
  assert.equal(report.balance.mempoolDeltaSats, -321);
  assert.equal(report.balance.totalSats, 0);
  assert.equal(report.exposure.exposureType, 'structural_p2tr');
});

test('Taproot 地址即使没有交易、余额遭到限流仍有结构暴露', async () => {
  const empty = await inspectBitcoinTarget(P2TR, { client: addressClient() });
  assert.equal(empty.verdict, 'exposed');
  assert.equal(empty.balance.totalSats, 0);
  assert.deepEqual(empty.exposure.exposedPubkeys, [PUBKEY.slice(2)]);
  const client = addressClient();
  client.getAddress = async () => { throw RATE_LIMIT; };
  const restricted = await inspectBitcoinTarget(P2TR, { client });
  assert.equal(restricted.verdict, 'exposed');
  assert.equal(restricted.balance.totalSats, null);
  assert.equal(restricted.coverage.rateLimited, true);
});

test('未花费的地址使用限定历史文案，并单列收款复用', async () => {
  for (const address of [P2PKH, P2WPKH, NESTED_P2WPKH, MULTISIG_P2WSH]) {
    const client = addressClient({ chain: stats(2), utxos: [{}, {}] });
    client.getAddressTxs = async () => assert.fail('无需扫描没有花费的历史');
    const report = await inspectBitcoinTarget(address, { client });
    assert.equal(report.verdict, 'unexposed');
    assert.equal(report.headline, '该脚本的已检查历史中未发现公钥暴露');
    assert.equal(report.balance.addressReusedReceive, true);
    assert.equal(report.exposure.exposureType, 'none_observed');
    assert.equal(report.coverage.pagesScanned, 0);
  }
});

test('确认 P2PKH 花费解析 PUSHDATA，并校验公钥 HASH160 与 prevout', async () => {
  const correct = spend(P2PKH, { scriptsig: `01aa4c21${PUBKEY}` });
  const incorrectKey = spend(P2PKH, { scriptsig: `01aa21${OTHER_PUBKEY}` });
  const mismatchedPrevout = spend(P2WPKH, { scriptsig: `01aa21${PUBKEY}` });
  const malformedPush = spend(P2PKH, { scriptsig: `01aa4d2200${PUBKEY}` });
  for (const [index, tx] of [incorrectKey, mismatchedPrevout, malformedPush].entries()) tx.txid = String(index).repeat(64);
  const client = addressClient({ chain: stats(2, 1), transactions: [incorrectKey, mismatchedPrevout, malformedPush, correct] });
  const report = await inspectBitcoinTarget(P2PKH, { client });
  assert.equal(report.verdict, 'exposed');
  assert.equal(report.exposure.exposureType, 'spend_revealed');
  assert.deepEqual(report.exposure.exposedPubkeys, [PUBKEY]);
  assert.deepEqual(report.exposure.evidenceTxs.map(tx => tx.txid), [SPENDING_TXID]);
  assert.equal(report.balance.totalSats, 10_000);
});

test('mempool 花费揭露公钥并说明 RBF 影响', async () => {
  const transactions = [spend(P2PKH, { scriptsig: `01aa21${PUBKEY}` }, false)];
  const client = addressClient({ chain: stats(1), mempool: stats(0, 1), transactions });
  const report = await inspectBitcoinTarget(P2PKH, { client });
  assert.equal(report.verdict, 'exposed');
  assert.equal(report.exposure.exposureType, 'mempool_spend_revealed');
  assert.equal(report.exposure.unconfirmedSpendLeak, true);
  assert.match(report.coverage.caveats.join(' '), /RBF/);
  assert.equal(report.balance.confirmedSats, 10_000);
  assert.equal(report.balance.mempoolDeltaSats, -10_000);
});

test('确认 P2WPKH 花费、P2SH 嵌套 P2WPKH 和 P2WSH 多签脚本', async () => {
  const redeem = parseTargetInput(P2WPKH).scriptPubKeyHex;
  const multisig = `5221${PUBKEY}21${OTHER_PUBKEY}52ae`;
  for (const [address, fields, verdict, pubkeys] of [
    [P2WPKH, { witness: ['aa', PUBKEY] }, 'exposed', [PUBKEY]],
    [NESTED_P2WPKH, { scriptsig: `16${redeem}`, witness: ['aa', PUBKEY] }, 'exposed', [PUBKEY]],
    [MULTISIG_P2WSH, { witness: ['', 'aa', 'bb', multisig] }, 'caution', [PUBKEY, OTHER_PUBKEY]],
    [NESTED_P2WPKH, { scriptsig: '16' + '0014' + 'ff'.repeat(20), witness: ['aa', PUBKEY] }, 'insufficient_evidence', []],
    [MULTISIG_P2WSH, { witness: ['', 'aa', multisig + '00'] }, 'insufficient_evidence', []],
  ]) {
    const report = await inspectBitcoinTarget(address, {
      client: addressClient({ chain: stats(1, 1), transactions: [spend(address, fields)] }),
    });
    assert.equal(report.verdict, verdict);
    assert.deepEqual(report.exposure.exposedPubkeys, pubkeys);
  }
});

test('按最后一个确认 txid 分页，截断时返回证据不足', async () => {
  const confirmedPage = Array.from({ length: 25 }, (_, i) => ({
    txid: i.toString(16).padStart(64, '0'), status: { confirmed: true }, vin: [],
  }));
  const unconfirmed = { txid: 'ee'.repeat(32), status: { confirmed: false }, vin: [] };
  const cursors = [];
  const client = addressClient({ chain: stats(2, 1) });
  client.getAddressTxs = async (_, cursor) => {
    cursors.push(cursor);
    return cursor ? [spend(P2PKH, { scriptsig: `01aa21${PUBKEY}` })] : [...confirmedPage, unconfirmed];
  };
  const truncated = await inspectBitcoinTarget(P2PKH, { client, maxTxPages: 1 });
  assert.equal(truncated.verdict, 'insufficient_evidence');
  assert.equal(truncated.coverage.truncated, true);
  assert.equal(truncated.coverage.pagesScanned, 1);
  const complete = await inspectBitcoinTarget(P2PKH, { client, maxTxPages: 2 });
  assert.equal(complete.verdict, 'exposed');
  assert.equal(complete.coverage.txsScanned, 27);
  assert.deepEqual(cursors, [undefined, undefined, confirmedPage.at(-1).txid]);
});

test('429 限流或 UTXO 数据缺失时不返回未暴露', async () => {
  const client = addressClient({ chain: stats(1, 1) });
  client.getAddressTxs = async () => { throw RATE_LIMIT; };
  const report = await inspectBitcoinTarget(P2PKH, { client });
  assert.equal(report.verdict, 'insufficient_evidence');
  assert.equal(report.coverage.truncated, true);
  assert.equal(report.coverage.rateLimited, true);
  const incomplete = addressClient({ chain: stats(1) });
  incomplete.getAddressUtxos = async () => { throw RATE_LIMIT; };
  assert.equal((await inspectBitcoinTarget(P2PKH, { client: incomplete })).verdict, 'insufficient_evidence');
});

test('标准脚本 outpoint 只接受花费该精确输出的交易输入', async () => {
  const spending = spend(P2PKH, { scriptsig: `01aa21${PUBKEY}` });
  const client = {
    getTx: async id => id === SPENDING_TXID ? spending : {
      txid: TXID, status: { confirmed: true }, vout: [{ value: 100, scriptpubkey: parseTargetInput(P2PKH).scriptPubKeyHex, scriptpubkey_address: P2PKH }],
    },
    getTxOutspends: async () => [{ spent: true, txid: SPENDING_TXID, vin: 0, status: { confirmed: true } }],
  };
  const report = await inspectBitcoinTarget(`${TXID}:0`, { client });
  assert.equal(report.verdict, 'exposed');
  assert.equal(report.balance.totalSats, 0);
  spending.vin[0].vout = 1;
  assert.equal((await inspectBitcoinTarget(`${TXID}:0`, { client })).verdict, 'insufficient_evidence');
});

test('Esplora 在 429 时切源，保留分页路径和实际数据源', async () => {
  const urls = [];
  const client = createEsploraClient({ fetchImpl: async url => {
    urls.push(url);
    return url.startsWith('https://mempool') ? new Response('', { status: 429 }) : Response.json([]);
  } });
  assert.deepEqual(await client.getAddressTxs(P2PKH, TXID), []);
  assert.deepEqual(urls, [
    `https://mempool.space/api/address/${P2PKH}/txs/chain/${TXID}`,
    `https://blockstream.info/api/address/${P2PKH}/txs/chain/${TXID}`,
  ]);
  assert.equal(client.sourceUsed, 'blockstream');
  assert.equal(client.rateLimited, true);
});

test('Esplora 超时切源、返回原始块字节，关闭回退时抛出结构化错误', async () => {
  let signal;
  const fetchImpl = async (url, options) => {
    if (url.startsWith('https://mempool')) {
      signal = options.signal;
      return new Promise(() => {});
    }
    return new Response(Uint8Array.of(0, 1, 255));
  };
  const client = createEsploraClient({ timeoutMs: 10, fetchImpl });
  assert.deepEqual(await client.getBlockRaw(TXID), Uint8Array.of(0, 1, 255));
  assert.equal(signal.aborted, true);
  const noFallback = createEsploraClient({ fallback: false, timeoutMs: 10, fetchImpl });
  await assert.rejects(noFallback.getTipHeight(), { code: 'TIMEOUT', status: null });
  const rateLimited = createEsploraClient({ fallback: false, fetchImpl: async () => new Response('', { status: 429 }) });
  await assert.rejects(rateLimited.getTipHeight(), { code: 'RATE_LIMITED', status: 429 });
  const upstream = createEsploraClient({ fetchImpl: async () => new Response('', { status: 404 }) });
  await assert.rejects(upstream.getTx(TXID), { code: 'UPSTREAM_ERROR', status: 404 });
});

test('CLI JSON 拒绝敏感输入且不会回显输入', () => {
  const input = 'ff'.repeat(32);
  const cli = new URL('../bin/btc-quantum-check.mjs', import.meta.url);
  const result = spawnSync(process.execPath, ['bin/btc-quantum-check.mjs', input, '--json'], {
    cwd: new URL('../', cli), encoding: 'utf8',
  });
  assert.equal(result.status, 1);
  assert.equal(JSON.parse(result.stdout).errorCode, 'REJECTED_PRIVATE_KEY');
  assert.doesNotMatch(result.stdout + result.stderr, new RegExp(input));
});
