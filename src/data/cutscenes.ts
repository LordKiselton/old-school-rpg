/**
 * Cutscene data — ordered "comic panels" (image + typed caption). Played via
 * the `pendingCutscene` seam: `playCutscene(id)` sets it, the CutsceneOverlay
 * renders CUTSCENES[id], and on finish/skip `dismissCutscene()` clears it.
 * Reusable for any beat (intro, quest-complete, region-enter, …).
 *
 * Captions are the RU source of truth (narrator voice — see lore-direction);
 * EN can overlay later via i18n. Images live under /cutscenes/<id>/; a missing
 * image degrades gracefully (dark frame + caption still plays).
 */
export interface CutsceneShot {
  /** Public path to the panel image (16:9). May not exist yet → dark frame. */
  image: string;
  /** Narrator caption, typed out beneath the image. */
  caption: string;
}

export interface Cutscene {
  id: string;
  shots: CutsceneShot[];
}

export const CUTSCENES: Record<string, Cutscene> = {
  intro: {
    id: 'intro',
    shots: [
      {
        image: '/cutscenes/intro/shot-1.png',
        caption:
          'В каждом краю есть Контора, что нанимает тех, кого не жалко, на дела, до которых ' +
          'никому нет дела. Дело было пустяковое: осмотреть заброшенную башню колдуна и составить ' +
          'опись — по бумагам он мёртв уже сто лет. Откликнулись четверо: не герои, просто те, у ' +
          'кого кончились варианты получше. Так и собрались — не судьбой, а пустыми кошельками.',
      },
      {
        image: '/cutscenes/intro/shot-2.png',
        caption:
          'Бумаги, как водится, врали. Дверь закрылась сама, и башня вздохнула — так вздыхают не ' +
          'пустые дома. Колдун был очень даже жив — насколько это слово к нему применимо, — и очень ' +
          'не любил беспорядок. «Грязь,» — сказал он, разглядывая их. «Дышите, кровоточите, ' +
          'наследили. Что ж — наведём порядок.»',
      },
      {
        image: '/cutscenes/intro/shot-3.png',
        caption:
          'Пол ушёл из-под ног. Падение было долгим, а дно — глубоко в его владениях, где всё ' +
          'давно разложено по местам. Всё, кроме них. А что было дальше — пусть расскажут сами.',
      },
    ],
  },
};
