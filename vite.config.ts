import { readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** Drop art scratch folders that must never ship in dist/ (local public/ junk). */
function stripPublicScratch(): Plugin {
  return {
    name: 'strip-public-scratch',
    closeBundle() {
      const dist = join(process.cwd(), 'dist');
      const walk = (dir: string) => {
        let entries: string[] = [];
        try {
          entries = readdirSync(dir);
        } catch {
          return;
        }
        for (const name of entries) {
          const p = join(dir, name);
          let st;
          try {
            st = statSync(p);
          } catch {
            continue;
          }
          if (!st.isDirectory()) continue;
          if (name === '_candidates' || name === 'recordings') {
            rmSync(p, { recursive: true, force: true });
            continue;
          }
          walk(p);
        }
      };
      walk(dist);
    },
  };
}

export default defineConfig({
  plugins: [react(), stripPublicScratch()],
  base: './',
  build: { target: 'es2022' },
});
