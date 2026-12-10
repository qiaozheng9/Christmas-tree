import { hashGateCode } from '../src/utils/hash.js';
import fs from 'node:fs';
import path from 'node:path';

const SALT = 'LUMIERE_DOR_WECHAT_GATE_V1';
const args = process.argv.slice(2);
const applyFlag = args.includes('--apply');
const codes = args.filter((a) => !a.startsWith('--') && a.trim().length > 0);

if (codes.length === 0) {
  console.log('用法: npm run gen-code -- <口令1> [口令2 ...] [--apply]');
  console.log('示例: npm run gen-code -- NOEL2026 --apply');
  process.exit(1);
}

const hashes = codes.map((code) => ({
  code: code.trim().toUpperCase(),
  hash: hashGateCode(code, SALT),
}));

console.log('\n已生成公众号口令哈希（不区分大小写，自动去除首尾空格）：\n');
for (const item of hashes) {
  console.log(`  口令: ${item.code}`);
  console.log(`  哈希: '${item.hash}'\n`);
}

if (applyFlag) {
  const cfgPath = path.resolve('src/config/gateConfig.js');
  const content = fs.readFileSync(cfgPath, 'utf8');
  const hashBlock = hashes.map((h) => `    '${h.hash}',`).join('\n');
  const updated = content.replace(
    /validCodeHashes:\s*\[[\s\S]*?\],/,
    `validCodeHashes: [\n${hashBlock}\n  ],`
  );
  fs.writeFileSync(cfgPath, updated, 'utf8');
  console.log(`已自动更新 ${cfgPath}，重新运行 npm run build 即可生效！`);
}
