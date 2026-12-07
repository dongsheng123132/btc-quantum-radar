import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { applyBlockWithReorgCheck, parseRawBlock, scanBlockAgainstWatchlist } from '../src/canary/raw-block-scanner.mjs';

const PREVIOUS = '0123456789abcdef'.repeat(4);
const WATCHED_TXID = 'fedcba9876543210'.repeat(4);
const P2PKH = '76a914' + '33'.repeat(20) + '88ac';
const P2WPKH = '0014' + '22'.repeat(20);
const ZERO = '00'.repeat(32);

function digest(bytes) {
  return createHash('sha256').update(createHash('sha256').update(bytes).digest()).digest();
}

function txid(bytes) {
  return digest(bytes).reverse().toString('hex');
}

function uint32(value) {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32LE(value);
  return bytes;
}

function compactSize(value) {
  if (value < 253) return Buffer.from([value]);
  const bytes = Buffer.alloc(3);
  bytes[0] = 0xfd;
  bytes.writeUInt16LE(value, 1);
  return bytes;
}

function vector(bytes) {
  return Buffer.concat([compactSize(bytes.length), bytes]);
}

function fixtureTx({ previous = WATCHED_TXID, vout = 7, script = P2WPKH, scriptSig = '', witness = null } = {}) {
  const value = Buffer.alloc(8);
  value.writeBigUInt64LE(50_000n);
  const inputOutput = Buffer.concat([
    Buffer.from([1]), Buffer.from(previous, 'hex').reverse(), uint32(vout), vector(Buffer.from(scriptSig, 'hex')), uint32(0xfffffffe),
    Buffer.from([1]), value, vector(Buffer.from(script, 'hex')),
  ]);
  const version = uint32(2);
  const locktime = uint32(32);
  const legacy = Buffer.concat([version, inputOutput, locktime]);
  const raw = witness ? Buffer.concat([
    version, Buffer.from([0, 1]), inputOutput, compactSize(witness.length), ...witness.map(item => vector(Buffer.from(item, 'hex'))), locktime,
  ]) : legacy;
  return { raw, txid: txid(legacy) };
}

function fixtureBlock(previous, txs, nonce = 1) {
  let hashes = txs.map(tx => Buffer.from(tx.txid, 'hex').reverse());
  while (hashes.length > 1) {
    if (hashes.length % 2) hashes.push(hashes.at(-1));
    const parents = [];
    for (let i = 0; i < hashes.length; i += 2) parents.push(digest(Buffer.concat(hashes.slice(i, i + 2))));
    hashes = parents;
  }
  const header = Buffer.concat([
    uint32(4), Buffer.from(previous, 'hex').reverse(), hashes[0], uint32(1_800_000_000), uint32(0x1d00ffff), uint32(nonce),
  ]);
  const raw = Buffer.concat([header, compactSize(txs.length), ...txs.map(tx => tx.raw)]);
  return { raw, hash: txid(header) };
}

test('解析 genesis 真实原始块，并独立核对区块 hash、coinbase txid 与输出', () => {
  const genesis = Buffer.from(
    '01000000' + ZERO +
    '3ba3edfd7a7b12b27ac72c3e67768f617fc81bc3888a51323a9fb8aa4b1e5e4a' +
    '29ab5f49ffff001d1dac2b7c' +
    '010100000001' + ZERO + 'ffffffff4d04ffff001d010445' +
    Buffer.from('The Times 03/Jan/2009 Chancellor on brink of second bailout for banks').toString('hex') +
    'ffffffff0100f2052a01000000434104678afdb0fe5548271967f1a67130b7105cd6a828e03909a67962e0ea1f61deb6' +
    '49f6bc3f4cef38c4f35504e51ec112de5c384df7ba0b8d578a4c702b6bf11d5fac00000000',
    'hex',
  );
  const block = parseRawBlock(genesis, 0);
  assert.equal(block.blockHash, '000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f');
  assert.equal(block.prevBlockHash, ZERO);
  assert.equal(block.transactions[0].txid, '4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b');
  assert.equal(block.transactions[0].vout[0].scriptType, 'p2pk');
  assert.equal(block.transactions[0].vout[0].valueSats, 5_000_000_000);
});

test('解析混合区块，SegWit txid 不包含 marker、flag 和 witness', () => {
  const coinbase = fixtureTx({ previous: ZERO, vout: 0xffffffff, scriptSig: '0164' });
  const segwit = fixtureTx({ witness: ['', 'aa'.repeat(254)], script: P2PKH });
  const block = fixtureBlock(PREVIOUS, [coinbase, segwit]);
  const padded = Buffer.concat([Buffer.from([255]), block.raw, Buffer.from([255])]);
  const parsed = parseRawBlock(padded.subarray(1, -1), 100);
  assert.equal(parsed.blockHash, block.hash);
  assert.equal(parsed.prevBlockHash, PREVIOUS);
  assert.deepEqual(parsed.transactions.map(tx => tx.txid), [coinbase.txid, segwit.txid]);
  assert.notEqual(parsed.transactions[1].txid, txid(segwit.raw));
  assert.equal(parsed.transactions[0].segwit, false);
  assert.equal(parsed.transactions[1].segwit, true);
  assert.equal(parsed.transactions[1].vin[0].txid, WATCHED_TXID);
  assert.equal(parsed.transactions[1].vin[0].vout, 7);
  assert.deepEqual(parsed.transactions[1].vin[0].witness, ['', 'aa'.repeat(254)]);
  assert.equal(parsed.transactions[1].vout[0].scriptPubKeyHex, P2PKH);
  assert.equal(parsed.transactions[1].locktime, 32);
});

test('拒绝截断的交易、非规范 CompactSize、多余字节和未知 SegWit 标志', () => {
  const segwit = fixtureTx({ witness: ['01'] });
  const { raw } = fixtureBlock(PREVIOUS, [segwit]);
  const invalidFlag = Buffer.from(raw);
  invalidFlag[86] = 2;
  const nonCanonical = Buffer.concat([raw.subarray(0, 80), Buffer.from([253, 1, 0]), raw.subarray(81)]);
  for (const invalid of [raw.subarray(0, 79), raw.subarray(0, -2), Buffer.concat([raw, Buffer.of(0)]), invalidFlag, nonCanonical]) {
    assert.throws(() => parseRawBlock(invalid, 2), RangeError);
  }
});

test('监控命中含链上事实、等级与可能解释，并发现同块补款及其花费', () => {
  const funding = fixtureTx({ script: P2PKH });
  const spendFunding = fixtureTx({ previous: funding.txid, vout: 0, script: P2WPKH, witness: ['01'] });
  const coinbase = fixtureTx({ previous: ZERO, vout: 0xffffffff, scriptSig: '0164' });
  const block = fixtureBlock(PREVIOUS, [coinbase, funding, spendFunding]);
  const watchlist = {
    entries: [{ id: 'puzzle-1', group: 'bitcoin_puzzle', label: '谜题样本', scriptPubKeyHex: P2PKH, outpoints: [`${WATCHED_TXID}:7`] }],
  };
  const { matchedEvents } = scanBlockAgainstWatchlist(block.raw, 200, watchlist);
  assert.deepEqual(matchedEvents.map(event => event.eventType), ['spend', 'funding', 'spend']);
  const [spend, deposit, nextSpend] = matchedEvents;
  assert.equal(spend.outpoint, `${WATCHED_TXID}:7`);
  assert.match(spend.onchainFact, /谜题样本/);
  assert.match(spend.onchainFact, new RegExp(funding.txid));
  assert.equal(spend.anomalyLevel, 'info');
  assert.match(spend.possibleExplanations.join(' '), /密钥空间受限/);
  assert.deepEqual(spend.outputScriptTypes, { p2pkh: 1 });
  assert.equal(spend.blockHeight, 200);
  assert.equal(deposit.outpoint, `${funding.txid}:0`);
  assert.equal(nextSpend.outpoint, deposit.outpoint);
  assert.match(nextSpend.possibleExplanations.join(' '), /钱包迁移/);

  const nextBlock = fixtureBlock(block.hash, [coinbase, spendFunding]);
  const later = scanBlockAgainstWatchlist(nextBlock.raw, 201, watchlist, [deposit]);
  assert.equal(later.matchedEvents.length, 1);
  assert.equal(later.matchedEvents[0].outpoint, deposit.outpoint);
});

test('重组替换第一个分叉块，并移除后续孤块事件与检查点', () => {
  const initial = { cursor: { height: null, blockHash: null }, blocksScannedTotal: 0, events: [] };
  const original = { height: 10, prevBlockHash: 'a', blockHash: 'b' };
  const oldFirst = { height: 11, prevBlockHash: 'b', blockHash: 'c' };
  const oldSecond = { height: 12, prevBlockHash: 'c', blockHash: 'd' };
  const newFirst = { height: 11, prevBlockHash: 'b', blockHash: 'e' };
  const newSecond = { height: 12, prevBlockHash: 'e', blockHash: 'f' };
  const originalEvent = { blockHeight: 10, id: 'preserved' };
  let state = applyBlockWithReorgCheck(initial, original, [originalEvent]);
  state = applyBlockWithReorgCheck(state, oldFirst, [{ blockHeight: 11, id: 'orphan-1' }]);
  state = applyBlockWithReorgCheck(state, oldSecond, [{ blockHeight: 12, id: 'orphan-2' }]);
  assert.equal(applyBlockWithReorgCheck(state, oldSecond, []), state);
  assert.throws(() => applyBlockWithReorgCheck(state, { height: 13, prevBlockHash: 'f', blockHash: 'g' }, []), /链重组/);
  const newEvent = { blockHeight: 11, id: 'active' };
  const replacement = applyBlockWithReorgCheck(state, newFirst, [newEvent]);
  assert.deepEqual(replacement.events, [originalEvent, newEvent]);
  assert.deepEqual(replacement.checkpoints, [original, newFirst]);
  assert.equal(replacement.cursor.blockHash, newFirst.blockHash);
  assert.equal(replacement.blocksScannedTotal, 4);
  assert.equal(applyBlockWithReorgCheck(replacement, newSecond, []).cursor.blockHash, 'f');
  assert.equal(state.events.length, 3);
});

test('扫块 CLI 首扫三块，分叉后原子更新，dry-run 与失败均保留原文件', t => {
  const sandbox = mkdtempSync(join(tmpdir(), 'btc-canary-test-'));
  t.after(() => rmSync(sandbox, { recursive: true, force: true }));
  for (const directory of ['scripts', 'public/core', 'public/data', 'src/canary']) {
    mkdirSync(join(sandbox, directory), { recursive: true });
  }
  for (const file of [
    'scripts/scan-canary.mjs', 'src/canary/raw-block-scanner.mjs',
    'public/core/esplora.mjs', 'public/core/crypto-primitives.mjs', 'public/core/btc-address.mjs',
  ]) {
    cpSync(new URL('../' + file, import.meta.url), join(sandbox, file));
  }

  const statePath = join(sandbox, 'public/data/canary-events.json');
  const reader = () => readFileSync(statePath, 'utf8');
  writeFileSync(statePath, JSON.stringify({ cursor: { height: null }, events: [] }));
  writeFileSync(join(sandbox, 'public/data/canary-watchlist.json'), JSON.stringify({
    entries: [{ id: 'test', outpoints: [`${WATCHED_TXID}:7`] }],
  }));

  const coinbase = fixtureTx({ previous: ZERO, vout: 0xffffffff, scriptSig: '0164' });
  const spend = fixtureTx();
  const shared = fixtureBlock(PREVIOUS, [coinbase]);
  const oldBlock = fixtureBlock(shared.hash, [coinbase, spend]);
  const oldTip = fixtureBlock(oldBlock.hash, [coinbase]);
  const newBlock = fixtureBlock(shared.hash, [coinbase], 2);
  const newTip = fixtureBlock(newBlock.hash, [coinbase, spend], 2);

  function run(blocks, args, corruptHash) {
    const byHeight = Object.fromEntries(blocks.map((block, i) => [100 + i, block.hash]));
    const byHash = Object.fromEntries(blocks.map(block => [block.hash, block.raw.toString('base64')]));
    const mocks = String.raw`
      const byHeight = ${JSON.stringify(byHeight)};
      const byHash = ${JSON.stringify(byHash)};
      globalThis.fetch = async url => {
        const path = new URL(url).pathname;
        if (path.endsWith('/tip/height')) return new Response('102');
        const height = path.match(/block-height\/(\d+)$/);
        if (height) return new Response(byHeight[height[1]] ?? '', { status: byHeight[height[1]] ? 200 : 404 });
        const hash = path.split('/').at(-2);
        const raw = hash === ${JSON.stringify(corruptHash)} ? 'AA==' : byHash[hash];
        return new Response(Buffer.from(raw, 'base64'));
      };
    `;
    return spawnSync(process.execPath, [
      '--import', 'data:text/javascript,' + encodeURIComponent(mocks), 'scripts/scan-canary.mjs', ...args,
    ], { cwd: sandbox, encoding: 'utf8', timeout: 5000 });
  }

  const untouched = reader();
  const dry = run([shared, oldBlock, oldTip], ['--dry-run']);
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /试扫 3 个区块/);
  assert.equal(reader(), untouched);

  const init = run([shared, oldBlock, oldTip], []);
  assert.equal(init.status, 0, init.stderr);
  const prior = reader();
  assert.deepEqual(JSON.parse(prior).events.map(event => event.blockHeight), [101]);
  const failed = run([shared, newBlock, newTip], [], newTip.hash);
  assert.equal(failed.status, 1, failed.stderr);
  assert.equal(reader(), prior);

  const reorg = run([shared, newBlock, newTip], []);
  assert.equal(reorg.status, 0, reorg.stderr);
  assert.match(reorg.stdout, /共同祖先 #100/);
  const state = JSON.parse(reader());
  assert.equal(state.cursor.blockHash, newTip.hash);
  assert.deepEqual(state.events.map(event => event.blockHeight), [102]);
  assert.equal(state.blocksScannedTotal, 5);
  assert.deepEqual(readdirSync(join(sandbox, 'public/data')).sort(), ['canary-events.json', 'canary-watchlist.json']);
});
