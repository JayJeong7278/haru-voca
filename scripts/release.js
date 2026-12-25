import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
export function version() {
  const sw = readFileSync('sw.js', 'utf8');
  const files = JSON.parse(sw.match(/FILES = (\[.*?\]);/s)[1].replaceAll("'", '"')).filter((f) => f !== './');
  const hash = createHash('sha256');
  for (const f of files) hash.update(readFileSync(f));
  return { sw, hash: hash.digest('hex').slice(0, 10) };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { sw, hash } = version();
  writeFileSync('sw.js', sw.replace(/VERSION = '[^']*'/, `VERSION = '${hash}'`));
  console.log(hash);
}
