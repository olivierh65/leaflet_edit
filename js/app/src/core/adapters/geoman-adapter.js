// Boutons d'édition Geoman définitivement masqués : toute l'édition
// (edit/move/cut/remove/rotate) passe par la barre métier (appels
// layer.pm programmatiques).
const GEOMAN_EDIT_BUTTONS = [
  "editMode",
  "dragMode",
  "cutPolygon",
  "removalMode",
  "rotateMode",
  "editControls",
];

// Repli quand la config ne définit pas un bouton de dessin (vieilles
// configs) : préserve le comportement visible actuel.
const GEOMAN_DRAW_FALLBACKS = {
  drawMarker: true,
  drawCircleMarker: false,
  drawPolyline: true,
  drawRectangle: false,
  drawPolygon: false,
  drawCircle: false,
  drawText: false,
  oneBlock: true,
  drawControls: true,
  customControls: true,
};

// Lit une option Geoman de façon robuste : une clé absente valait
// autrefois "activé" avec le test `== 0` (boutons fantômes), et une
// valeur désactivée vaut 0 / "0" / false / "" selon les sauvegardes.
export function geomanOption(geomanSettings, name) {
  if (GEOMAN_EDIT_BUTTONS.indexOf(name) !== -1) {
    return false;
  }
  const opts = (geomanSettings && geomanSettings.options) || {};
  if (typeof opts[name] === "undefined" || opts[name] === null) {
    return !!GEOMAN_DRAW_FALLBACKS[name];
  }
  return opts[name] !== 0 && opts[name] !== "0" && opts[name] !== false && opts[name] !== "";
}

/**
 * Geoman boundary: hides all built-in edit buttons and keeps the drawing
 * toolbar visible only during "Nouvelle trace".
 */
export function createGeomanAdapter({ lmap }) {
  function option(geomanSettings, name) {
    return geomanOption(geomanSettings, name);
  }

  function removeEditButtons() {
    try {
      const pmToolbar = lmap && lmap.pm && lmap.pm.Toolbar;
      if (!pmToolbar || typeof pmToolbar.getButtons !== "function") {
        return false;
      }
      let removed = 0;
      const tbButtons = pmToolbar.getButtons() || {};
      Object.keys(tbButtons).forEach((key) => {
        try {
          const btn = tbButtons[key];
          if (btn && btn._button && btn._button.tool === "edit") {
            btn.remove();
            try {
              delete pmToolbar.buttons[key];
            }
            catch (errDel) {}
            removed++;
          }
        }
        catch (errBtn) {}
      });
      return removed;
    }
    catch (errTb) {
      return false;
    }
  }

  function showToolbar() {
    try {
      if (!lmap || !lmap.pm || typeof lmap.pm.addControls !== "function") {
        return false;
      }
      // Ré-ajout idempotent : on retire d'abord (évite les doublons si un
      // affichage précédent n'a pas été refermé).
      try {
        if (typeof lmap.pm.removeControls === "function") {
          lmap.pm.removeControls();
        }
      }
      catch (errRm) {}
      const opts = (lmap.leafletEdit && lmap.leafletEdit.geomanControlsOptions) || {
        position: "topleft",
      };
      lmap.pm.addControls(opts);
      removeEditButtons();
      return true;
    }
    catch (err) {
      return false;
    }
  }

  function isBusy(layers) {
    try {
      const pm = lmap && lmap.pm;
      if (pm && pm.Draw && typeof pm.Draw.getActiveShape === "function" && pm.Draw.getActiveShape()) {
        return true;
      }
    }
    catch (errDraw) {}
    return (layers || []).some((layer) => {
      try {
        return !!(layer && layer.pm && typeof layer.pm.enabled === "function" && layer.pm.enabled());
      }
      catch (errLayer) {
        return false;
      }
    });
  }

  function enableEdit(layer, options) {
    try {
      if (!layer || !layer.pm || typeof layer.pm.enable !== "function") {
        return false;
      }
      layer.pm.enable(options || {});
      return true;
    }
    catch (err) {
      return false;
    }
  }

  function disableEdit(layer) {
    try {
      if (layer && layer.pm && typeof layer.pm.disable === "function") {
        layer.pm.disable();
      }
      return true;
    }
    catch (err) {
      return false;
    }
  }

  function enableDraw(shape) {
    try {
      if (!lmap || !lmap.pm || typeof lmap.pm.enableDraw !== "function") {
        return false;
      }
      lmap.pm.enableDraw(shape);
      return true;
    }
    catch (err) {
      return false;
    }
  }

  function disableDraw() {
    try {
      if (!lmap || !lmap.pm || typeof lmap.pm.disableDraw !== "function") {
        return true;
      }
      lmap.pm.disableDraw();
      return true;
    }
    catch (err) {
      return false;
    }
  }

  function hideToolbar() {
    try {
      if (!lmap || !lmap.pm) {
        return false;
      }
      // Termine un éventuel dessin en cours (no-op sinon).
      try {
        if (typeof lmap.pm.disableDraw === "function") {
          lmap.pm.disableDraw();
        }
      }
      catch (errDraw) {}
      if (typeof lmap.pm.removeControls === "function") {
        lmap.pm.removeControls();
      }
      return true;
    }
    catch (err) {
      return false;
    }
  }

  return {
    option,
    removeEditButtons,
    showToolbar,
    hideToolbar,
    isBusy,
    enableEdit,
    disableEdit,
    enableDraw,
    disableDraw,
  };
}
