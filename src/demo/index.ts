import { installRecordApi, enableRecordLayout } from './record-api';

export function isDemoRecordMode(): boolean {
  return new URLSearchParams(window.location.search).has('demo');
}

export function initDemoRecordMode(): void {
  enableRecordLayout();
  installRecordApi();
}
