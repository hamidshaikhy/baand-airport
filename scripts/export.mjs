// Static export that works the same on Windows, macOS and Linux.
// Usage: npm run export            -> out/ for a domain root
//        npm run export -- /apps/ufuq -> out/ for that sub path
import { spawnSync } from 'node:child_process';
const base = process.argv[2] ?? '';
const run = spawnSync('npx', ['next', 'build'], { stdio: 'inherit', shell: true, env: { ...process.env, BAAND_EXPORT: '1', NEXT_PUBLIC_BASE_PATH: base } });
process.exit(run.status ?? 1);
