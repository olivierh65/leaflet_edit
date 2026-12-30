/**
 * Per-map execution context. Wraps Drupal.Leaflet[mapid] and exposes the
 * settings/permissions/tool filters without leaking Drupal specifics to
 * cartographic adapters and UI components.
 */
export function createMapContext({ mapid, map, settings }) {
  if (!map || !map.lMap) {
    throw new Error("[leaflet_edit][core] Carte Leaflet introuvable pour " + mapid);
  }
  const lmap = map.lMap;
  const editSettings = settings || {};
  const permissions = editSettings.permissions || {};
  const toolsEnabled = editSettings.tools_enabled || null;

  function can(action) {
    if (typeof permissions[action] === "undefined") {
      return true;
    }
    return !!permissions[action];
  }

  function toolEnabled(name) {
    if (!toolsEnabled) {
      return true;
    }
    return toolsEnabled.indexOf(name) !== -1;
  }

  function editState() {
    lmap.leafletEdit = lmap.leafletEdit || {};
    return lmap.leafletEdit;
  }

  function traces() {
    return map.leafletEditTraces || {};
  }

  function files() {
    return map.leafletEditFiles || {};
  }

  return {
    mapid,
    map,
    lmap,
    settings: editSettings,
    can,
    toolEnabled,
    editState,
    traces,
    files,
  };
}
