import { existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { mapEditorApi } from './tools/vite-map-editor-plugin';
import { soundToolApi } from './tools/vite-sound-tool-plugin';

const SCRATCH_DIRS = new Set(['_candidates', '_backup-pre-unify', '_inbox', 'recordings', 'Первичка']);

/** Drop scratch folders and orphan blobs that must never ship in dist/. */
function stripPublicScratch(): Plugin {
  return {
    name: 'strip-public-scratch',
    closeBundle() {
      const dist = join(process.cwd(), 'dist');
      if (!existsSync(dist)) return;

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
          if (st.isDirectory()) {
            if (SCRATCH_DIRS.has(name)) {
              rmSync(p, { recursive: true, force: true });
              continue;
            }
            walk(p);
          }
        }
      };
      walk(dist);

      for (const rel of [
        'audio/music/mus_menu.wav',
        'audio/sfx/sfx_melee_swing.wav',
      ]) {
        try {
          rmSync(join(dist, rel), { force: true });
        } catch {
          /* ignore */
        }
      }
    },
  };
}

const isProdBuild = process.env.NODE_ENV === 'production';

export default defineConfig({
  plugins: [
    react(),
    ...(isProdBuild ? [] : [mapEditorApi(), soundToolApi()]),
    stripPublicScratch(),
  ],
  base: './',
  build: { target: 'es2022' },
  // Inbox WAVs are often locked by Explorer/OneDrive; watching them crashes Vite (EBUSY).
  server: {
    watch: {
      ignored: ['**/public/audio/_inbox/**'],
    },
  },
});
