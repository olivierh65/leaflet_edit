/**
 * leaflet-styleeditor boundary for a single map. Mounts the control once
 * (without addControl) and exposes enable/disable + layer resolution.
 */
export function createStyleEditorAdapter({ lmap, leaflet }) {
  function available() {
    const L = leaflet.getL();
    return !!(L && L.control && typeof L.control.styleEditor === "function");
  }

  function ensure(onChanged) {
    if (!available()) {
      return null;
    }
    try {
      const le = lmap.leafletEdit = lmap.leafletEdit || {};
      if (!le.styleEditor) {
        const L = leaflet.getL();
        const ctl = L.control.styleEditor({ showTooltip: false });
        ctl.options.map = lmap;
        if (typeof ctl.createUi === "function") {
          ctl.createUi();
        }
        le.styleEditor = ctl;
        if (typeof onChanged === "function") {
          lmap.on("styleeditor:changed", onChanged);
        }
      }
      return le.styleEditor;
    }
    catch (err) {
      return null;
    }
  }

  function isEnabled() {
    try {
      const ctl = lmap.leafletEdit && lmap.leafletEdit.styleEditor;
      return !!(ctl && typeof ctl.isEnabled === "function" && ctl.isEnabled());
    }
    catch (err) {
      return false;
    }
  }

  function enable(layer) {
    const ctl = ensure();
    if (!ctl || typeof ctl.enable !== "function") {
      return false;
    }
    try {
      ctl.enable(layer);
      return true;
    }
    catch (err) {
      return false;
    }
  }

  function disable() {
    try {
      const ctl = lmap.leafletEdit && lmap.leafletEdit.styleEditor;
      if (ctl && typeof ctl.disable === "function") {
        ctl.disable();
      }
      return true;
    }
    catch (err) {
      return false;
    }
  }

  function stamp(layer) {
    try {
      const L = leaflet.getL();
      if (L && typeof L.stamp === "function") {
        return L.stamp(layer);
      }
    }
    catch (err) {}
    return layer ? layer._leaflet_id : null;
  }

  return { available, ensure, isEnabled, enable, disable, stamp };
}
