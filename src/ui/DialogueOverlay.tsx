/**
 * Conversation panel — TESO/Disco-style: a running transcript of the exchange
 * (NPC lines + the player's chosen replies) above a list of currently-available
 * options. No portrait — the NPC is right there in the viewport behind it.
 *
 * The newest NPC line types out; options stay locked until it finishes. A click
 * anywhere in the panel finishes the typing instantly and unlocks the options.
 */
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../engine/state';
import { playSfx, startDialogueTypewriterSfx, stopDialogueTypewriterSfx } from '../engine/audio';
import { NPCS } from '../data/npcs';
import { DIALOGUES, condMet } from '../data/dialogues';
import type { ItemId } from '../data/items';
import { usePresence, OVERLAY_EXIT_MS } from './usePresence';

const TYPE_MS = 18; // per character

export function DialogueOverlay() {
  const liveDialogue = useGame((s) => s.dialogue);
  // Snapshot kept through the exit animation (so closing fades out, not snaps).
  const { shown: dialogue, phase } = usePresence(liveDialogue, OVERLAY_EXIT_MS);
  const npcs = useGame((s) => s.npcs);
  const quests = useGame((s) => s.quests);
  const flags = useGame((s) => s.worldFlags);
  const inventory = useGame((s) => s.inventory);
  const choose = useGame((s) => s.chooseDialogueOption);
  const close = useGame((s) => s.closeDialogue);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  const history = dialogue?.history ?? [];
  const lastIdx = history.length - 1;
  const lastLine = history[lastIdx];
  const typingTarget = lastLine && lastLine.speaker !== 'player' ? lastLine.text : null;

  // Typewriter state for the newest NPC line.
  const [typed, setTyped] = useState(0);
  const [done, setDone] = useState(true);

  // Restart typing whenever a new line lands (player picks → npc replies).
  useEffect(() => {
    if (typingTarget == null) {
      setDone(true);
      stopDialogueTypewriterSfx();
      return;
    }
    setTyped(0);
    setDone(false);
    startDialogueTypewriterSfx();
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setTyped(i);
      if (i >= typingTarget.length) {
        clearInterval(id);
        setDone(true);
        stopDialogueTypewriterSfx();
      }
    }, TYPE_MS);
    return () => {
      clearInterval(id);
      stopDialogueTypewriterSfx();
    };
    // Keyed on the conversation position, not the text, so identical repeated
    // lines still re-type.
  }, [dialogue?.npcId, dialogue?.nodeId, history.length, typingTarget]);

  // Keep the newest line's start at the top as it types / on new lines.
  useEffect(() => {
    const el = scrollRef.current;
    const last = el?.lastElementChild as HTMLElement | null;
    if (el && last) el.scrollTop = Math.max(0, last.offsetTop - 8);
  }, [history.length, dialogue?.nodeId, typed]);

  if (!dialogue) return null;
  const npc = npcs.find((n) => n.id === dialogue.npcId);
  if (!npc) return null;
  const def = NPCS[npc.type];
  const dlg = DIALOGUES[def.dialogueId];
  const node = dlg?.nodes[dialogue.nodeId];
  if (!node) return null;

  const ctx = {
    quests,
    flags,
    hasItem: (id: ItemId) => inventory.some((st) => st.itemId === id && st.count > 0),
  };
  const options = node.options
    .map((opt, idx) => ({ opt, idx }))
    .filter(({ opt }) => condMet(opt.cond, ctx));

  // One click finishes the in-progress line and unlocks the replies.
  const skip = () => {
    if (!done) {
      setTyped(typingTarget ? typingTarget.length : 0);
      setDone(true);
      stopDialogueTypewriterSfx();
    }
  };

  return (
    <div className={`overlay-root dialogue-root ${phase}`}>
      <div className="dialogue-panel" onClick={(e) => { e.stopPropagation(); skip(); }}>
        <div className="dialogue-name">{def.name}</div>

        <div className="dialogue-scroll" ref={scrollRef}>
          {history.map((line, i) => {
            const isPlayer = line.speaker === 'player';
            const isCurrent = i === lastIdx;
            const typing = isCurrent && !done && typingTarget != null;
            const text = typing ? typingTarget!.slice(0, typed) : line.text;
            // Past lines recede so attention rests on the current reply.
            const cls = `dialogue-line ${isPlayer ? 'player' : 'npc'}${isCurrent ? '' : ' dim'}`;
            return (
              <p key={i} className={cls}>
                {isPlayer ? '— ' : ''}{text}
                {typing && <span className="dialogue-caret">▋</span>}
              </p>
            );
          })}
        </div>

        <div className="dialogue-options">
          {!done ? (
            <div className="dialogue-hint">▾ нажмите, чтобы пропустить</div>
          ) : options.length > 0 ? (
            options.map(({ opt, idx }) => (
              <button
                key={idx}
                className={`dialogue-option${opt.check ? ' check' : ''}`}
                onClick={(e) => { e.stopPropagation(); playSfx('ui_click'); choose(idx); }}
              >
                {opt.check && (
                  <span className="dialogue-check">[{opt.check.attr.toUpperCase()} {opt.check.dc}]</span>
                )}
                {opt.text}
              </button>
            ))
          ) : (
            <button className="dialogue-option" onClick={(e) => { e.stopPropagation(); playSfx('ui_click'); close(); }}>
              Завершить разговор
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
