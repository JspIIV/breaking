// Ask real questions of the deployed contract and keep what the chain returned.  node scripts/prove.mjs
import { Wallet } from 'ethers';
import fs from 'fs'; import os from 'os'; import path from 'path'; import url from 'url';
import { client, reader, fees, EXPLORER } from './net.mjs';

const ROOT = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const { address } = JSON.parse(fs.readFileSync(path.join(ROOT, 'deployment.json'), 'utf8'));
const STATE = path.join(ROOT, 'results', 'state.json');
const st = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {};
const w = await Wallet.fromEncryptedJson(fs.readFileSync(path.join(os.homedir(), '.genlayer', 'keystores', 'pchg.json'), 'utf8'), process.env.PCHG || 'roster-test-chg-2026');
const c = client(w.privateKey); const r = reader();
const CASES = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'cases.json'), 'utf8'));

async function send(args) {
  const hash = await c.writeContract({ address, functionName: 'check', args, value: 0n, fees: await fees(c) });
  console.log('  tx', hash);
  for (let i = 0; i < 60; i++) {
    await new Promise((x) => setTimeout(x, 10000));
    const tx = await c.getTransaction({ hash });
    if (['ACCEPTED', 'FINALIZED', 'UNDETERMINED'].includes(tx.statusName)) return { hash, status: tx.statusName, result: tx.txExecutionResultName };
  }
  return { hash, status: 'TIMEOUT' };
}

for (const k of CASES) {
  if (st[k.name]?.hash) continue;
  console.log(k.name);
  st[k.name] = await send(k.args);
  console.log('  ', st[k.name].status);
  fs.writeFileSync(STATE, JSON.stringify(st, null, 2));
}
const page = JSON.parse(await r.readContract({ address, functionName: 'page', args: [0, 50] }));
const out = CASES.map((k) => {
  const rec = page.items.find((i) => Object.entries(k.match).every(([f, v]) => i[f] === v));
  const pass = rec ? (k.expect === 'NOT_SAFE' ? rec.verdict !== 'SAFE' && rec.complete === false : rec.verdict === k.expect) : k.expect === 'NOTHING';
  console.log(pass ? 'PASS' : 'FAIL', k.name, '->', rec ? rec.verdict : 'nothing stored', '| want', k.expect);
  return { case: k.name, args: k.args, want: k.expect, got: rec ? rec.verdict : 'nothing stored', record: rec || null, tx: st[k.name].hash, explorer: EXPLORER + '/tx/' + st[k.name].hash, pass };
});
fs.writeFileSync(path.join(ROOT, 'results', 'proof.json'), JSON.stringify({ address, at: new Date().toISOString(), cases: out }, null, 2));
console.log(out.filter((x) => x.pass).length + '/' + out.length);
