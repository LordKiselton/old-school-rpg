# Багровая Башня

First-person grid CRPG в духе старых dungeon crawler: партия из четырёх, пиксельный тёмный фэнтези, исследование подземелья и тактический бой. Свой рейкастер, интерфейс на React, десктоп собирается в Electron.

Делаю один: дизайн, код и выпуск.

**Статус:** демо готово и выложено в VK Play. Это демо подземелья, не полная игра.  
Страница: https://vkplay.ru/play/game/bagrovaja-bashnja-49330/  
Веб-сборка для своих прогонов: https://old-school-rpg.vercel.app

Внутреннее имя пакета — `vk-rpg`. Версия демо в `package.json` — 0.1.0.

## Запуск

```powershell
npm install
npm run dev
```

Dev-сервер открывается на `http://localhost:5173`. Если порт занят, Vite берёт следующий.

```powershell
npm run typecheck
npm run build:desktop:dir
```

Вторая команда собирает папку Windows-демо для кабинета VK Play. Подробности сборки, звука и типичных поломок: [BUILD-AND-RUN.md](BUILD-AND-RUN.md). Чеклист кабинета: [VK-PLAY-UPLOAD.md](VK-PLAY-UPLOAD.md).

## Стек

- Vite, TypeScript, React
- Рейкастер в `src/engine/raycaster.ts`
- Состояние в Zustand, `src/engine/state.ts`
- Сохранение в `localStorage`
- Симулятор баланса: `npm run sim` (`sim/balance.ts` считает ту же боевую математику, что и игра)

## Куда смотреть

Оперативный срез для продолжения работы — [SESSION-SYNC.md](SESSION-SYNC.md). Этот README только говорит, что это за игра и как она запускается.

| Файл | Зачем |
|---|---|
| [DEMO-DIRECTION.md](DEMO-DIRECTION.md) | Границы демо |
| [DEMO-ENEMY-ROSTER.md](DEMO-ENEMY-ROSTER.md) | Бестиарий демо |
| [DEMO-ENEMY-GAMEPLAY.md](DEMO-ENEMY-GAMEPLAY.md) | Бой и читаемость врагов |
| [GDD.md](GDD.md) | Замысел полной игры |
| [SYSTEM.md](SYSTEM.md) | Формулы и инварианты |
| [BACKLOG.md](BACKLOG.md) | Очередь задач |
| [PLAYTEST-ANALYTICS.md](PLAYTEST-ANALYTICS.md) | Что снимать с плейтестов |

## Для следующего захода

Сначала `SESSION-SYNC.md`, потом код. Демо и полную игру не смешивать: scope демо зафиксирован в `DEMO-DIRECTION.md`. `node_modules` в git не добавлять. Рабочая ветка репозитория — `master`.
