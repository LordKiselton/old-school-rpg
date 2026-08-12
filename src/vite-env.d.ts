/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_PLAYTEST_TELEMETRY?: string;
  readonly VITE_PLAYTEST_UPLOAD_URL?: string;
  readonly VITE_PLAYTEST_UPLOAD_SECRET?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
