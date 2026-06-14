/**
 * Single toast queue for all event notifications. Watches the store's
 * last-*-At timestamps and pushes a toast when any fires; renders a stack of
 * up to 3 (newest at the bottom, older pushed up). Suppressed during combat
 * (the haul modal carries those rewards).
 */
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../engine/state';
import { Toast, TOAST_MS, type ToastVariant } from './Toast';

interface QItem { id: number; variant: ToastVariant; icon: string; text: string }
let _id = 1;
const MAX_VISIBLE = 3;

export function ToastHost() {
  const lootAt = useGame((s) => s.lastLootAt);
  const lootSummary = useGame((s) => s.lastLootSummary);
  const restAt = useGame((s) => s.lastRestAt);
  const lvlAt = useGame((s) => s.lastLevelUpAt);
  const lvlName = useGame((s) => s.lastLevelUpName);
  const lvlLevel = useGame((s) => s.lastLevelUpLevel);
  const questAt = useGame((s) => s.lastQuestAt);
  const questText = useGame((s) => s.lastQuestText);
  const questKind = useGame((s) => s.lastQuestKind);

  const [queue, setQueue] = useState<QItem[]>([]);
  const seen = useRef({ loot: 0, rest: 0, lvl: 0, quest: 0 });

  const enqueue = (variant: ToastVariant, icon: string, text: string) => {
    if (useGame.getState().scene === 'combat') return;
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
    }
  }, [restAt]);

  useEffect(() => {
    if (lvlAt && lvlAt !== seen.current.lvl) {
      seen.current.lvl = lvlAt;
      if (lvlName) enqueue('levelup', '★', `${lvlName} получает уровень ${lvlLevel}!`);
    }
  }, [lvlAt]);

  useEffect(() => {
    if (questAt && questAt !== seen.current.quest) {
      seen.current.quest = questAt;
      if (questText) {
        const variant: ToastVariant = questKind === 'failed' ? 'quest-fail' : 'quest';
        const icon = questKind === 'completed' ? '✓' : questKind === 'failed' ? '✗' : '❖';
        enqueue(variant, icon, questText);
      }
    }
  }, [questAt]);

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
