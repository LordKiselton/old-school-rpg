import { useEffect, useState } from 'react';
import { useGame } from '../engine/state';
import { Toast, TOAST_MS } from './Toast';

export function QuestToast() {
  const lastQuestAt = useGame((s) => s.lastQuestAt);
  const lastQuestText = useGame((s) => s.lastQuestText);
  const lastQuestKind = useGame((s) => s.lastQuestKind);
  const scene = useGame((s) => s.scene);
  const [visibleKey, setVisibleKey] = useState<number | null>(null);

  useEffect(() => {
    if (lastQuestAt == null) return;
    setVisibleKey(lastQuestAt);
    const t = setTimeout(() => setVisibleKey(null), TOAST_MS);
    return () => clearTimeout(t);
  }, [lastQuestAt]);

  if (scene === 'combat') return null;
  if (visibleKey == null || !lastQuestText) return null;

  const variant = lastQuestKind === 'failed' ? 'quest-fail' : 'quest';
  const icon = lastQuestKind === 'completed' ? '✓' : lastQuestKind === 'failed' ? '✗' : '❖';

  return (
    <Toast variant={variant} icon={icon} k={visibleKey}>
      {lastQuestText}
    </Toast>
  );
}
