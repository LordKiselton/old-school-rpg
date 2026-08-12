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
          'Дело было пустяковое: осмотреть заброшенную башню и составить опись имущества. ' +
          'По бумагам старый хозяин был мёртв уже лет сто. Откликнулись четверо: не герои, ' +
          'а просто те, у кого закончились варианты получше. Так и собрались они в путь.',
      },
      {
        image: '/cutscenes/intro/shot-2.png',
        caption:
          'Дверь захлопнулась за спиной приключенцев. Колдун оказался очень даже живым, насколько ' +
          'это слово к нему применимо. И он очень не любил гостей и беспорядок. «Грязь,» — сказал ' +
          'он, разглядывая их. «Дышите, шумите, наследили. Что ж — пора навести порядок.»',
      },
      {
        image: '/cutscenes/intro/shot-3.png',
        caption:
          'Пол ушёл из-под ног приключенцев. Падение было долгим, а дно оказалось глубоко во ' +
          'владениях Колдуна. Там и началась их настоящая битва за выход.',
      },
    ],
  },
  'demo-outro': {
    id: 'demo-outro',
    shots: [
      {
        image: '/cutscenes/demo-outro/shot-2.png',
        caption:
          'Часть испытаний позади. Приключенцы дали бой Колдуну. Потом он поднял посох, и в зале ' +
          'распахнулся портал. Он шагнул в марево и оставил их в самом низу своей башни. Выход ' +
          'еще только предстоит найти.',
      },
    ],
  },
};
