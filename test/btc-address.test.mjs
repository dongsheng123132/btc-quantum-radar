import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { extractPubkeyFromP2PKScript, parseTargetInput } from '../public/core/btc-address.mjs';
import { bytesToHex, concatBytes, hash160, hash256, hexToBytes, ripemd160, sha256 } from '../public/core/crypto-primitives.mjs';

const GENERATOR_X = '79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798';
const COMPRESSED_KEY = '02' + GENERATOR_X;
const UNCOMPRESSED_KEY = '04' + GENERATOR_X + '483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8';
const PUBKEY_HASH = '751e76e8199196d454941c45d1b3a323f1433bd6';
const ABC = new TextEncoder().encode('abc');

test('SHA-256、RIPEMD-160、HASH160 标准向量', () => {
  const empty = new Uint8Array();
  assert.equal(bytesToHex(sha256(empty)), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(bytesToHex(sha256(ABC)), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(bytesToHex(ripemd160(empty)), '9c1185a5c5e9fc54612808977ee8f548b2258d31');
  assert.equal(bytesToHex(ripemd160(ABC)), '8eb208f7e05d987a9b044a8e98c6b087f15a0bfc');
  assert.equal(bytesToHex(hash160(hexToBytes(COMPRESSED_KEY))), PUBKEY_HASH);
  assert.equal(bytesToHex(hash160(hexToBytes(UNCOMPRESSED_KEY))), '91b24bf9f5288532960ac687abb035127b1d28a5');
  assert.equal(bytesToHex(hash256(ABC)), '4f8b42c22dd3729b519ba6f68d2da7cc5b2d606d05daed5ad5128cc03e6c6358');
});

test('跨哈希分组边界，与 Node 独立实现一致', () => {
  for (const length of [55, 56, 64, 65, 119, 120, 1024]) {
    const bytes = Uint8Array.from({ length }, (_, index) => index % 255);
    for (const [algorithm, digest] of [['sha256', sha256], ['ripemd160', ripemd160]]) {
      assert.equal(bytesToHex(digest(bytes)), createHash(algorithm).update(bytes).digest('hex'));
    }
  }
  assert.equal(bytesToHex(concatBytes(hexToBytes('00FE'), hexToBytes('ab12'))), '00feab12');
  assert.throws(() => hexToBytes('a'), TypeError);
  assert.throws(() => hexToBytes('fX'), TypeError);
});

test('五类主网地址解析成精确的输出脚本', () => {
  for (const [input, scriptType, witnessVersion, scriptPubKeyHex] of [
    ['1BgGZ9tcN4rm9KBzDn7KprQz87SZ26SAMH', 'p2pkh', null, `76a914${PUBKEY_HASH}88ac`],
    ['3JvL6Ymt8MVWiCNHC7oWU6nLeHNJKLZGLN', 'p2sh', null, 'a914bcfeb728b584253d5f3f70bcb780e9ef218a68f487'],
    ['BC1QW508D6QEJXTDG4Y5R3ZARVARY0C5XW7KV8F3T4', 'p2wpkh', 0, `0014${PUBKEY_HASH}`],
    ['bc1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3qccfmv3',
      'p2wsh', 0, '00201863143c14c5166804bd19203356da136c985678cd4d27a1b8c6329604903262'],
    ['bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0', 'p2tr', 1, `5120${GENERATOR_X}`],
  ]) {
    const target = parseTargetInput(`  ${input}  `);
    assert.equal(target.ok, true, input);
    assert.equal(target.kind, 'address');
    assert.equal(target.input, input);
    assert.equal(target.address, witnessVersion === null ? input : input.toLowerCase());
    assert.equal(target.scriptType, scriptType);
    assert.equal(target.scriptPubKeyHex, scriptPubKeyHex);
    assert.equal(target.witnessVersion, witnessVersion);
  }
});

test('拒绝损坏校验和、混合大小写、错误校验常数和填充', () => {
  for (const input of [
    '1BgGZ9tcN4rm9KBzDn7KprQz87SZ26SAMX',
    '3JvL6Ymt8MVWiCNHC7oWU6nLeHNJKLZGLX',
    'bc1Qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
    'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t5',
    'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kemeawh',
    'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqh2y7hd',
    'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7v07qwwzcrf',
    'BC1QR508D6QEJXTDG4Y5R3ZARVARYV98GJ9P',
  ]) {
    assert.equal(parseTargetInput(input).ok, false, input);
  }
  assert.equal(parseTargetInput('BC1SW50QGDZ25J').errorCode, 'UNSUPPORTED_SCRIPT_TYPE');
});

function fixtureWif(version, compressed) {
  const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  const payload = Buffer.concat([Buffer.from([version]), Buffer.alloc(32, 1), Buffer.from(compressed ? [1] : [])]);
  const checksum = createHash('sha256').update(createHash('sha256').update(payload).digest()).digest().subarray(0, 4);
  let value = BigInt('0x' + Buffer.concat([payload, checksum]).toString('hex'));
  let encoded = '';
  while (value > 0n) {
    encoded = alphabet[Number(value % 58n)] + encoded;
    value /= 58n;
  }
  return encoded;
}

test('拒绝扩展公私钥、主网及测试网 WIF、裸私钥和助记词', () => {
  for (const prefix of ['xpub', 'ypub', 'zpub', 'tpub', 'upub', 'vpub', 'xprv', 'yprv', 'zprv', 'tprv']) {
    assert.equal(parseTargetInput(prefix + 'redacted').errorCode, 'REJECTED_XPUB');
  }
  for (const version of [0x80, 0xef]) {
    for (const compressed of [true, false]) {
      const wif = fixtureWif(version, compressed);
      assert.equal(parseTargetInput(wif).errorCode, 'REJECTED_PRIVATE_KEY');
      const changed = wif.slice(0, -1) + (wif.endsWith('1') ? '2' : '1');
      assert.equal(parseTargetInput(changed).errorCode, 'INVALID_INPUT');
    }
  }
  for (const count of [12, 15, 18, 21, 24]) {
    assert.equal(parseTargetInput(Array(count).fill('word').join('  \n')).errorCode, 'REJECTED_SEED_PHRASE');
  }
  assert.equal(parseTargetInput('a'.repeat(64)).errorCode, 'REJECTED_PRIVATE_KEY');
});

test('拒绝非主网地址，并区分裸十六进制输入和 outpoint', () => {
  for (const address of [
    'mipcBbFg9gMiCh81Kj8tqqdgoZub1ZJRfn', 'n2eMqTT929pb1RDNuqEnxdaLau1rxy3efi', '2N2JD6wb56AfK4tfmM6PwdVmoYk2dCKf4Br',
    'tb1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3q0sl5k7',
  ]) assert.equal(parseTargetInput(address).errorCode, 'UNSUPPORTED_NETWORK');
  const txid = 'a0'.repeat(32);
  assert.deepEqual(parseTargetInput(`${txid.toUpperCase()}:4294967295`), {
    ok: true, kind: 'outpoint', input: `${txid.toUpperCase()}:4294967295`, txid, vout: 4294967295,
  });
  for (const value of ['-1', '1.2', '4294967296', '1e2']) assert.equal(parseTargetInput(`${txid}:${value}`).ok, false);
});

test('提取有效形状的压缩和未压缩 P2PK 公钥', () => {
  assert.equal(extractPubkeyFromP2PKScript(`21${COMPRESSED_KEY}ac`), COMPRESSED_KEY);
  assert.equal(extractPubkeyFromP2PKScript(`41${UNCOMPRESSED_KEY}ac`), UNCOMPRESSED_KEY);
  assert.equal(extractPubkeyFromP2PKScript(`21${COMPRESSED_KEY}ad`), null);
  assert.equal(extractPubkeyFromP2PKScript(`21ff${GENERATOR_X}ac`), null);
});
