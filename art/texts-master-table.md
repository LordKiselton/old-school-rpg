# Тексты для редактуры

Синхронизировано с текущим кодом (`cutscenes.ts`, `quests.ts`, `dialogues.ts`, `Journal.tsx`).

## Катсцены

| ID | Ключ | Текст |
|---|---|---|
| `intro` | `shot-1.caption` | Дело было пустяковое: осмотреть заброшенную башню и составить опись имущества. По бумагам старый хозяин был мёртв уже лет сто. Откликнулись четверо: не герои, а просто те, у кого закончились варианты получше. Так и собрались они в путь. |
| `intro` | `shot-2.caption` | Дверь захлопнулась за спиной приключенцев. Колдун оказался очень даже живым, насколько это слово к нему применимо. И он очень не любил гостей и беспорядок. «Грязь,» — сказал он, разглядывая их. «Дышите, шумите, наследили. Что ж — пора навести порядок.» |
| `intro` | `shot-3.caption` | Пол ушёл из-под ног приключенцев. Падение было долгим, а дно оказалось глубоко во владениях Колдуна. А что было дальше, мы скоро узнаем... |
| `demo-outro` | `shot-1.caption` | Часть испытаний позади. Приключенцы дали бой Колдуну. Потом он поднял посох, и в зале распахнулся портал. Он шагнул в марево и оставил их в самом низу своей башни. Выход еще только предстоит найти. |

## Квесты

| Квест ID | Поле | Текст |
|---|---|---|
| `echo-in-halls` | `title` | Эхо в залах |
| `echo-in-halls` | `summary` | Вы очнулись на самом дне башни. Залы вокруг определенно не пусты. Узнайте, что здесь происходит, и найдите кого-нибудь живого. |
| `echo-in-halls` | `stages[0].objective` | Узнайте, что происходит — и найдите кого-то живого. |
| `echo-in-halls` | `completionLore` | Вы встретили странного Кота. Но он похоже не агрессивен и что-то знает. |
| `cat-bargain` | `title` | Уговор с котом |
| `cat-bargain` | `summary` | Баюн обещает ключ к Чертогу Колдуна за рог Минотавра. |
| `cat-bargain` | `stages[0].objective` | Добудьте рог Минотавра в Яме. |
| `cat-bargain` | `stages[0].mapPin.label` | Минотавр |
| `cat-bargain` | `stages[1].objective` | Вернитесь к Баюну за ключом. |
| `cat-bargain` | `stages[1].lore` | Рог у нас. Кот ждёт. |
| `cat-bargain` | `stages[1].mapPin.label` | Баюн |
| `cat-bargain` | `stages[2].objective` | Откройте Чертог и свергните Багрового Колдуна. |
| `cat-bargain` | `stages[2].lore` | Ключ Баюна у нас. За дверью Багровый Колдун и его стража. |
| `cat-bargain` | `stages[2].mapPin.label` | Багровый Колдун |
| `cat-bargain` | `completionLore` | Багровый Колдун пал. Мы первые за века, кто дошёл так далеко. |
| `hidden-cache` | `title` | Тайник с ловушкой |
| `hidden-cache` | `summary` | Баюн указал на сундук в Залах Чешуйчатых. Он заперт и с ловушкой. |
| `hidden-cache` | `stages[0].objective` | Найдите и вскройте сундук с ловушкой в Залах Чешуйчатых. |
| `hidden-cache` | `stages[0].mapPin.label` | Тайник |
| `hidden-cache` | `completionLore` | Среди добычи истлевший дневник. Последняя запись обрывается: «…оно слышит мои шаги…». |
| `quiet-niche` | `title` | Шёпот в нише |
| `quiet-niche` | `summary` | В Залах Чешуйчатых есть Тихая Ниша. Баюн предупреждает: та, кто живёт там, питается кровью. |
| `quiet-niche` | `stages[0].objective` | Победите ту, что обитает в Тихой Нише. |
| `quiet-niche` | `stages[0].mapPin.label` | Тихая Ниша |
| `quiet-niche` | `completionLore` | Шёпот стих. В нише снова просто камень и пыль. |
| `sandbox-loot` | `title` | Песочница наград |
| `sandbox-loot` | `summary` | Тестовый квест комнаты испытаний. Откройте журнал (J) и наведите на награды — UI как на экране победы. |
| `sandbox-loot` | `stages[0].objective` | Откройте журнал и просмотрите награды (J). |
| `sandbox-loot` | `stages[0].mapPin.label` | Костёр |
| `sandbox-loot` | `completionLore` | Награды на месте. Можно возвращаться к настоящей башне. |

## Журнал (UI + системные записи)

| Источник | Ключ | Текст |
|---|---|---|
| `src/ui/Journal.tsx` | `TYPE_LABEL.main` | Основной |
| `src/ui/Journal.tsx` | `TYPE_LABEL.side` | Побочный |
| `src/ui/Journal.tsx` | `quest-reward-label` | Награда |
| `src/ui/Journal.tsx` | `xp-label` | Опыт |
| `src/ui/Journal.tsx` | `gold-label` | Золото |
| `src/ui/Journal.tsx` | `journal-empty` | Журнал пуст. Приключения впереди. |
| `src/ui/Journal.tsx` | `section-active` | Активные |
| `src/ui/Journal.tsx` | `track-title.on` | Перестать отслеживать |
| `src/ui/Journal.tsx` | `track-title.off` | Отслеживать на экране |
| `src/ui/Journal.tsx` | `track-btn.on` | ★ Отслеживается |
| `src/ui/Journal.tsx` | `track-btn.off` | ☆ Отслеживать |
| `src/ui/Journal.tsx` | `section-completed` | Выполнено |
| `src/ui/Journal.tsx` | `section-failed` | Провалено |
| `src/engine/state.ts` | `log.minotaur-horn` | Вы добыли рог минотавра. |
| `src/engine/state.ts` | `log.crimson-slain` | Багровый колдун пал. |
| `src/engine/state.ts` | `log.victory` | Победа. |
| `src/engine/state.ts` | `log.party-wipe` | Партия пала. |
| `src/engine/state.ts` | `toast.sandbox-loot.started` | Новый квест: Песочница наград |
| `src/engine/state.ts` | `toast.quest-started` | Новый квест: {название квеста} |
| `src/engine/state.ts` | `toast.quest-completed` | Квест выполнен: {название квеста} |
| `src/engine/state.ts` | `toast.quest-failed` | Квест провален: {название квеста} |

## Диалоги — Баюн (`bayun`)

### Точки входа

| Условие | Узел |
|---|---|
| `crimson-slain` + активен `cat-bargain` | `reward` |
| `crimson-slain` + выполнен `cat-bargain` | `after-demo` |
| `minotaur-slain` + активен `cat-bargain` + нет `cat-gave-key` + есть `minotaur-horn` | `give-key` |
| активен `cat-bargain` + есть `cat-gave-key` | `remind-crimson` |
| активен `cat-bargain` | `hub` |
| выполнен `cat-bargain` | `after-demo` |
| активен `echo-in-halls` | `stranger-found` |
| есть `met-bayun` + `cat-bargain` не начат | `bargain-pitch` |
| иначе | `bargain-pitch` |

### Реплики NPC

| Узел | Speaker | Текст |
|---|---|---|
| `stranger-found` | npc | Мрр. Живые. В этих залах это почти нарушение этикета… Вы спустились, вернее вас сбросили. Я — Баюн. Знаю такие байки, что даже эти стены стараются их забыть. Вы ищете выход, и Баюн тоже. Но сначала отдохните. Возьмите это: пригодится в пути. |
| `stranger-lore` | npc | Кот, который все помнит. Старый кот.. Башня всегда была обитаема. Колдун наверху не любит суету и гостей. Он «наводит порядок» — сбрасывает неугодных вниз. Вы не первые здесь. Но редкие доходят до меня... Остальные… останки в катакомбах расскажут больше, чем я. |
| `bargain-pitch` | npc | Есть дверь в Чертог Колдуна. Ключ кот даст. Но не даром. В северных казематах есть Яма; там Минотавр. Принесите его рог и путь откроется. На юге Залы Чешуйчатых. Исследуйте их в поисках добычи. |
| `accept` | npc | Северная дверь ведет в Казематы, там есть Яма. Одолейте Минотавра и принесите коту его рог. На юге Залы Чешуйчатых: там тайник и Тихая Ниша. |
| `hub` | npc | Ну? Рога у вас пока нет. Или хотите послушать байки? |
| `remind-horn` | npc | Идите на север в казематы, там найдите Яму. Минотавр, его рог, потом обратно к коту. На юге Залы Чешуйчатых, там вас ждет добыча. |
| `sides-menu` | npc | Это место полно тайн. Слушайте. |
| `side-cache` | npc | В Залах Чешуйчатых есть сундук. Замок с ловушкой. Обезвредьте и добыча ваша. |
| `side-cache-remind` | npc | Сундук всё ещё в Залах Чешуйчатых. Опасный. |
| `side-cache-done` | npc | Тайник пуст. Хорошо: больше сундук никого не убьет. |
| `side-niche` | npc | Ещё в Залах Чешуйчатых есть Тихая Ниша. Там шепчет она. Бейте наверняка, она питается кровью. |
| `side-niche-remind` | npc | Ниша ждёт. |
| `side-niche-done` | npc | Тишина. Редко так бывает в Залах Чешуйчатых. |
| `about-self` | npc | Кот Баюн. Помню байки, имена и обещания. |
| `give-key` | npc | Рог у вас. Кот держит слово. Ключ от Чертога Колдуна ваш. Перед дверью костёр, отдохните хорошо. |
| `remind-crimson` | npc | Ключ у вас. Чертог Колдуна за клыкастой дверью на востоке. |
| `reward` | npc | Багровый Колдун пал. Это еще не все. Но вы первые, кто дошёл так далеко. Возьмите плату. Отдыхайте. |
| `after-demo` | npc | Спите у костра. Следующие этажи скоро откроются. |

### Варианты ответа игрока

| Узел | # | Текст | Условие | → узел | Эффекты |
|---|---:|---|---|---|---|
| `stranger-found` | 1 | Кто ты и что здесь происходит? | — | `stranger-lore` | — |
| `stranger-found` | 2 | Спасибо. Что дальше? | — | `bargain-pitch` | завершить `echo-in-halls`, флаг `met-bayun` |
| `stranger-lore` | 1 | Понял. Что дальше? | — | `bargain-pitch` | завершить `echo-in-halls`, флаг `met-bayun` |
| `bargain-pitch` | 1 | Берусь. | — | `accept` | старт `cat-bargain` |
| `bargain-pitch` | 2 | Что ты ещё знаешь, Кот? | — | `sides-menu` | — |
| `bargain-pitch` | 3 | Кто ты? | — | `about-self` | — |
| `bargain-pitch` | 4 | (Отойти) | — | `end` | — |
| `accept` | 1 | Что ты ещё знаешь, Кот? | — | `sides-menu` | — |
| `accept` | 2 | Иду. | — | `end` | — |
| `hub` | 1 | Напомни про Яму. | — | `remind-horn` | — |
| `hub` | 2 | Что ты ещё знаешь, Кот? | — | `sides-menu` | — |
| `hub` | 3 | (Отойти) | — | `end` | — |
| `remind-horn` | 1 | Что ты ещё знаешь, Кот? | — | `sides-menu` | — |
| `remind-horn` | 2 | Иду. | — | `end` | — |
| `sides-menu` | 1 | Про тайник искателя. | `hidden-cache` не начат | `side-cache` | once |
| `sides-menu` | 2 | Про Тихую Нишу. | `quiet-niche` не начат | `side-niche` | once |
| `sides-menu` | 3 | Про тайник. | активен `hidden-cache` | `side-cache-remind` | — |
| `sides-menu` | 4 | Про нишу. | активен `quiet-niche` | `side-niche-remind` | — |
| `sides-menu` | 5 | Про тайник. | выполнен `hidden-cache` | `side-cache-done` | — |
| `sides-menu` | 6 | Про нишу. | выполнен `quiet-niche` | `side-niche-done` | — |
| `sides-menu` | 7 | Берусь за уговор. | `cat-bargain` не начат | `accept` | старт `cat-bargain` |
| `sides-menu` | 8 | Хватит. | — | `end` | — |
| `side-cache` | 1 | Запомню. | — | `sides-menu` | старт `hidden-cache` |
| `side-cache` | 2 | Не сейчас. | — | `sides-menu` | — |
| `side-cache-remind` | 1 | Ясно. | — | `sides-menu` | — |
| `side-cache-done` | 1 | Ага. | — | `sides-menu` | — |
| `side-niche` | 1 | Запомню. | — | `sides-menu` | старт `quiet-niche` |
| `side-niche` | 2 | Не сейчас. | — | `sides-menu` | — |
| `side-niche-remind` | 1 | Иду. | — | `sides-menu` | — |
| `side-niche-done` | 1 | Да. | — | `sides-menu` | — |
| `about-self` | 1 | К делу. | — | `bargain-pitch` | — |
| `about-self` | 2 | (Отойти) | — | `end` | — |
| `give-key` | 1 | (Отдать рог, взять ключ) | — | `end` | −`minotaur-horn`, +`monster-door-key`, флаг `cat-gave-key`, `cat-bargain` → стадия 2 |
| `remind-crimson` | 1 | Что ты ещё знаешь, Кот? | — | `sides-menu` | — |
| `remind-crimson` | 2 | Иду. | — | `end` | — |
| `reward` | 1 | Спасибо, Кот. | — | `after-demo` | завершить `cat-bargain` |
| `after-demo` | 1 | Что ты ещё знаешь, Кот? | — | `sides-menu` | — |
| `after-demo` | 2 | (Отойти) | — | `end` | — |
