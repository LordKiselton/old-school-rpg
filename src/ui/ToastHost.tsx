/**
 * Single toast queue for all event notifications. Watches the store's
 * last-*-At timestamps and pushes a toast when any fires; renders a stack of
 * up to 3 (newest at the bottom, older pushed up). Suppressed during combat
 * (the haul modal carries those rewards).
 */
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../engine/state';
import { takeDarknessToast } from '../engine/rest-respawn';
import { Toast, TOAST_MS, type ToastVariant } from './Toast';

interface QItem { id: number; variant: ToastVariant; icon: string; text: string }
let _id = 1;
const MAX_VISIBLE = 3;

export function ToastHost() {
  const lootAt = useGame((s) => s.lastLootAt);
  const lootSummary = useGame((s) => s.lastLootSummary);
  const restAt = useGame((s) => s.lastRestAt);
  const secretAt = useGame((s) => s.lastSecretAt);
  const secretSummary = useGame((s) => s.lastSecretSummary);
  const questToasts = useGame((s) => s.questToasts);

  const [queue, setQueue] = useState<QItem[]>([]);
  const seen = useRef({ loot: 0, rest: 0, quest: 0, secret: 0 });

  const enqueue = (variant: ToastVariant, icon: string, text: string) => {
    if (useGame.getState().scene === 'combat') return;
    // Chest haul modal already shows the same loot — skip duplicate toast.
    if (variant === 'loot' && useGame.getState().lootHaul) return;
    const item: QItem = { id: _id++, variant, icon, text };
    setQueue((q) => [...q, item].slice(-MAX_VISIBLE));
    setTimeout(() => setQueue((q) => q.filter((t) => t.id !== item.id)), TOAST_MS);
  };

  useEffect(() => {
    if (lootAt && lootAt !== seen.current.loot) {
      seen.current.loot = lootAt;
      if (lootSummary) enqueue('loot', '✦', `Найдено: ${lootSummary}`);
    }
  }, [lootAt]);

  useEffect(() => {
    if (restAt && restAt !== seen.current.rest) {
      seen.current.rest = restAt;
      enqueue('rest', '☾', 'Партия отдохнула. Игра сохранена.');
      // Design Contract v1: one-shot warning that this map's packs returned.
      if (takeDarknessToast()) {
        enqueue('rest', '☠', 'Пока вы спали, тьма вернула тварей в эти залы.');
      }
    }
  }, [restAt]);

  useEffect(() => {
    if (secretAt && secretAt !== seen.current.secret) {
      seen.current.secret = secretAt;
      if (secretSummary) enqueue('rest', '⌂', secretSummary);
    }
  }, [secretAt, secretSummary]);

  useEffect(() => {
    for (const qt of questToasts) {
      if (qt.id <= seen.current.quest) continue;
      seen.current.quest = qt.id;
      const variant: ToastVariant = qt.kind === 'failed' ? 'quest-fail' : 'quest';
      const icon = qt.kind === 'completed' ? '✓' : qt.kind === 'failed' ? '✗' : '❖';
      enqueue(variant, icon, qt.text);
    }
  }, [questToasts]);

  if (queue.length === 0) return null;
  return (
    <div className="toast-host">
      {queue.map((t) => (
        <Toast key={t.id} variant={t.variant} icon={t.icon} k={t.id}>
          {t.text}
        </Toast>
      ))}
    </div>
  );
}
