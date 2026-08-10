/** Shared hover state for floating item tooltips. */
import { useState } from 'react';
import type { ItemId } from '../data/items';
import { playUiHoverSfx } from '../engine/audio';

export function useItemHoverTip() {
  const [hoverId, setHoverId] = useState<ItemId | null>(null);
  const [mouse, setMouse] = useState({ x: 0, y: 0 });

  const onMouseMove = (e: { clientX: number; clientY: number }) => {
    setMouse({ x: e.clientX, y: e.clientY });
  };

  const tipHandlers = (itemId: ItemId) => ({
    className: 'is-tippable',
    onMouseEnter: (e: { clientX: number; clientY: number }) => {
      // Seed cursor pos before first mousemove (avoids tip flash at 0,0).
      setMouse({ x: e.clientX, y: e.clientY });
      setHoverId(itemId);
      playUiHoverSfx(`item:${itemId}`);
    },
    onMouseLeave: () => setHoverId(null),
  });

  return { hoverId, setHoverId, mouse, onMouseMove, tipHandlers };
}
