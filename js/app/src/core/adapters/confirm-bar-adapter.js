const ICON_VALIDATE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
const ICON_CANCEL = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

/**
 * Bottom-center validate / cancel bar (L.cascadeButtons). Used by
 * geometric edition and interactive style sessions.
 */
export function createConfirmBarAdapter({ lmap, leaflet }) {
  let bar = null;

  function clearState() {
    try {
      const le = lmap.leafletEdit || {};
      if (le.editConfirmBar) {
        leaflet.removeControl(le.editConfirmBar);
        le.editConfirmBar = null;
      }
    }
    catch (err) {}
  }

  function hide() {
    if (bar) {
      leaflet.removeControl(bar);
      bar = null;
    }
    clearState();
  }

  function show({ validateTitle, onValidate, cancelTitle, onCancel } = {}) {
    hide();
    const L = leaflet.getL();
    if (!L || typeof L.cascadeButtons !== "function") {
      return null;
    }
    leaflet.ensureControlCorner("bottomcenter");
    bar = L.cascadeButtons(
      [
        {
          icon: ICON_VALIDATE,
          title: validateTitle || "Valider",
          command: () => {
            try {
              if (typeof onValidate === "function") {
                onValidate();
              }
            }
            catch (err) {}
          },
        },
        {
          icon: ICON_CANCEL,
          title: cancelTitle || "Annuler",
          command: () => {
            try {
              if (typeof onCancel === "function") {
                onCancel();
              }
            }
            catch (err) {}
          },
        },
      ],
      {
        position: "bottomcenter",
        direction: "horizontal",
        className: "leaflet-control-editConfirm",
      }
    ).addTo(lmap);
    const le = lmap.leafletEdit = lmap.leafletEdit || {};
    le.editConfirmBar = bar;
    return bar;
  }

  return { show, hide };
}
