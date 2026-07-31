import { resolveCellTilePreview } from '../editor/cell-tile-preview';

interface MapEditorCellPreviewProps {
  glyph: string;
  mapId: string;
  size?: number;
}

/** Mini in-game style tile: floor/wall textures + prop/enemy sprite. */
export function MapEditorCellPreview({ glyph, mapId, size = 80 }: MapEditorCellPreviewProps) {
  const vis = resolveCellTilePreview(glyph, mapId);

  return (
    <div
      className="map-editor-cell-preview"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <img className="map-editor-cell-preview-layer map-editor-cell-preview-floor" src={vis.floorUrl} alt="" />
      {vis.wallUrl && (
        <img className="map-editor-cell-preview-layer map-editor-cell-preview-wall" src={vis.wallUrl} alt="" />
      )}
      {vis.overlayUrl && (
        <img
          className={`map-editor-cell-preview-layer map-editor-cell-preview-overlay${vis.wallUrl ? ' is-wall-mounted' : ' is-sprite'}`}
          src={vis.overlayUrl}
          alt=""
          style={{
            transform: vis.spriteScale ? `scale(${vis.spriteScale})` : undefined,
            bottom: vis.spriteFeet !== undefined ? `${vis.spriteFeet * 100}%` : undefined,
          }}
        />
      )}
    </div>
  );
}
