/**
 * Desktop package: bake telemetry ingest URL + enable collection, then electron-builder.
 */
import { spawn } from 'node:child_process';

process.env.DESKTOP = '1';
process.env.VITE_PLAYTEST_TELEMETRY = 'true';
process.env.VITE_PLAYTEST_UPLOAD_URL =
  process.env.VITE_PLAYTEST_UPLOAD_URL
  || 'https://old-school-rpg.vercel.app/api/playtest';

const extra = process.argv.slice(2);
const builderArgs = extra.length > 0 ? extra : ['--win', 'dir', '--x64'];

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: 'inherit', shell: true, env: process.env });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(' ')} exited ${code}`));
    });
  });
}

await run('npm', ['run', 'build']);
await run('npx', ['electron-builder', ...builderArgs]);
