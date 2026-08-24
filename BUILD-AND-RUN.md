# Сборка, запуск и runtime-механики

Шпаргалка для dev, Vercel и desktop (VK Play). Обновлять при изменении boot/audio/electron pipeline.

---

## Команды

| Задача | Команда |
|---|---|
| Dev-сервер (браузер) | `npm run dev` → http://localhost:5173 |
| Проверка типов | `npm run typecheck` |
| Web production | `npm run build` → папка `dist/` |
| **Desktop demo (Windows dir)** | `npm run build:desktop:dir` → `release/win-unpacked/` |
| Desktop installer (не используем для VK) | `npm run build:desktop` |

**Запуск desktop-сборки:** `release/win-unpacked/Bagrovaya Bashnya Demo.exe`

**VK Play upload:** пошаговый чеклист — **[VK-PLAY-UPLOAD.md](./VK-PLAY-UPLOAD.md)**. Uploader берёт папку `release/win-unpacked/`, не один exe.

Desktop-сборка **включает телеметрию** (POST на Vercel/Neon). Web `npm run build` — нет, пока `PLAYTEST_TELEMETRY_ON` false.

---

## Версии и идентификаторы

- npm `version` в `package.json` — **0.1.0** (demo desktop)
- `productName`: Bagrovaya Bashnya Demo
- `appId`: `com.crimson-tower.demo`
- Electron main: `electron/main.cjs`
- Вывод сборки: `release/` (в `.gitignore`, не коммитить)

---

## Boot-последовательность (меню)

```
main.tsx → BootApp → [экран загрузки] → App → StartMenu
```

1. **Чёрная завеса** — быстрый fade-out (~380 ms), класс `.boot-curtain`.
2. **LoadingChrome** — прогресс-бар, фон как у меню (`MenuKeyArt` + scrim).
3. **Параллельная загрузка:**
   - `preloadBootAudio()` — manifest + все привязанные audio (батчи по 8)
   - `loadAllAssets()` — прогрев PNG (boot-набор + фон)
4. **Fade-out загрузки** (~400 ms) → `startBootMusic()` → `<App />`.

Файлы: `src/BootApp.tsx`, `src/ui/LoadingChrome.tsx`, `src/engine/audio.ts` (`preloadBootAudio`).

---

## Пути к ассетам (критично для Electron)

Игра хранит пути как `/sprites/...`, `/audio/...`, `/ui/...`.

| Среда | Как резолвится |
|---|---|
| Vercel / dev server | `/foo` → корень сайта, OK |
| Electron `file://` | `/foo` → **корень диска**, ломается |

**Решение:** `src/engine/asset-url.ts` — `withPublicBase()` / `assetUrl()` превращают `/path` → `./path` (Vite `base: './'`).

**Правило:** любой `<img src>`, `fetch`, `new Audio()` для public-ассетов — через `assetUrl()` или `resolvePlayPath()` в audio.

**Vite build:** `vite.config.ts` → `stripPublicScratch` удаляет из `dist/` scratch-папки и orphan WAV.

---

## Аудио

### Схема (авг 2026)

- **Музыка:** один looping `HTMLAudioElement` на трек, crossfade в `setMusic()`.
- **SFX:** на каждый вызов — **новый** `new Audio(url)` (проверенная схема до 23.08).
- **Warm:** один скрытый элемент на URL только для подсказки декодеру (`sfxWarm` Map).
- **Manifest:** `public/audio/manifest.json` — канонические пути и громкости; грузится в `preloadBootAudio()`, не в фоне при старте модуля.
- **Не использовать:** SFX-пулы с `readyState` gate и отсечкой canplay по таймеру — ломали Electron.

### Браузер vs desktop

| | Desktop (Electron) | Браузер (Vercel) |
|---|---|---|
| Preload на loading screen | ✅ | ✅ — меньше задержка первого SFX |
| Музыка без клика | ✅ `autoplayPolicy: 'no-user-gesture-required'` | ⚠️ autoplay policy — может понадобиться первый клик |
| SFX после preload | ✅ | ✅ после первого gesture (Esc/клик) |
| Пути `./audio/...` | ✅ | ✅ с `base: './'` |

Boot preload **полезен в обеих средах** — файлы декодированы до игры. В браузере музыка меню может стартовать только после user gesture; SFX на кликах работают сразу после unlock.

### Типичные баги

| Симптом | Причина | Фикс |
|---|---|---|
| Нет текстур/звука в exe | Абсолютные `/path` без `assetUrl` | `asset-url.ts` |
| Звук через 30+ сек / нет боя | SFX pool + mass warm | простой `new Audio`, boot preload |
| Тишина → залп SFX (браузер) | cold Audio без preload | boot preload + не блокировать play |
| Manifest не подхватился | fetch на `/audio/...` | `assetUrl('/audio/manifest.json')` |

Оптимизация размеров: `art/asset-optimization-backlog.md`.

---

## Телеметрия (desktop → Neon)

Игрок ничего не нажимает. События пишутся в `localStorage` и POST на
`https://old-school-rpg.vercel.app/api/playtest`.

| Сборка | Телеметрия |
|---|---|
| `npm run dev` / `npm run build` (web) | выкл (`PLAYTEST_TELEMETRY_ON = false`) |
| `npm run build:desktop:dir` | **вкл** (`VITE_PLAYTEST_TELEMETRY=true` + абсолютный URL) |

Нужно на Vercel (уже для friends playtest):

- Postgres linked
- `api/playtest.ts` задеплоен (CORS `*` для Electron `file://`)
- Если задан `PLAYTEST_UPLOAD_SECRET` — тот же секрет в `VITE_PLAYTEST_UPLOAD_SECRET` при desktop-сборке, иначе POST вернёт 401

Закрытие окна exe вызывает `__endPlaytestSession()` (~500 ms) перед выходом.

Смотреть данные: [PLAYTEST-ANALYTICS.md](./PLAYTEST-ANALYTICS.md).

---

- Prod: `loadFile('../dist/index.html')` из asar
- Dev: `VITE_DEV_SERVER_URL` + DevTools
- **fullscreen: true** по умолчанию (F11 / Alt+Enter — выход)
- `sandbox: true`, `contextIsolation: true`
- `npmRebuild: false` в electron-builder — иначе падает на native-модулях
- Иконка: `electron/icon.png` (кот / Баюн)
- Телеметрия: flush при закрытии окна

---

## Управление

- **Esc в подземелье и в бою** → настройки (если нет другого overlay)
- Esc при открытом cast/item submenu в бою → закрыть submenu (CombatHud), затем Esc → настройки
- I/C/B/J/M — overlays (работают и в бою, если нет блокирующих модалок)
- Dev-only: меню «Инструменты» скрыто при `import.meta.env.PROD`

---

## Структура файлов сборки

```
electron/main.cjs      — shell
electron/icon.png      — иконка exe / окна (кот)
package.json           — scripts + electron-builder config
vite.config.ts         — base './', strip scratch, dev-only plugins
src/BootApp.tsx        — boot gate
src/main.tsx           — render BootApp
release/win-unpacked/  — готовая папка для VK (не в git)
dist/                  — web/desktop game assets (не коммитить)
```

---

## Чеклист перед выкладкой desktop demo

1. `npm run build:desktop:dir`
2. Запустить exe из `release/win-unpacked/`
3. Loading screen → fade → меню с музыкой
4. Рекомендуемый старт → intro → dungeon → бой (SFX с первого удара)
5. Esc в бою → настройки
6. Demo-outro → возврат в меню

---

## Связанные документы

- `README.md` — общий quick start
- `DEMO-DIRECTION.md` — scope demo
- `art/asset-optimization-backlog.md` — сжатие ассетов
- `PLAYTEST-ANALYTICS.md` — телеметрия; desktop-сборка шлёт в Neon автоматически
