/** Shared keybind help list — pause menu (and future main-menu entry). */
export function ControlsHelp() {
  return (
    <ul className="settings-keys">
      <li><span>Движение</span><span>↑↓/WS · ←→/AD · Q/E</span></li>
      <li><span>Инвентарь · Лист · Магия · Журнал</span><span>I · C · B · J</span></li>
      <li><span>Карта</span><span>M</span></li>
      <li><span>Пауза · закрыть окно</span><span>Esc</span></li>
    </ul>
  );
}
