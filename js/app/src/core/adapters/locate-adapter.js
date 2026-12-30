/**
 * leaflet-locatecontrol boundary. The control is created lazily because
 * start() requires a control attached to the map. Its map button remains
 * hidden by CSS; the business bar is the only entry point.
 */
export function createLocateAdapter({ lmap, leaflet, notifications }) {
  function getOrCreateControl() {
    lmap.leafletEdit = lmap.leafletEdit || {};
    const existing = lmap.leafletEdit.locateControl;
    if (existing) {
      return existing;
    }
    const L = leaflet.getL();
    if (!L || !L.control || typeof L.control.locate !== "function") {
      throw new Error("locate lib missing");
    }
    const locateCtrl = L.control.locate({
      strings: { title: "Où suis-je ???" },
      position: "bottomright",
    });
    lmap.addControl(locateCtrl);
    try {
      const el = locateCtrl.getContainer ? locateCtrl.getContainer() : null;
      if (el) {
        el.style.display = "none";
      }
    }
    catch (errHide) {}
    lmap.leafletEdit.locateControl = locateCtrl;
    return locateCtrl;
  }

  function start() {
    try {
      const locateCtrl = getOrCreateControl();
      if (locateCtrl && typeof locateCtrl.start === "function") {
        locateCtrl.start();
        return true;
      }
    }
    catch (err) {}
    notifications.warning("Outils", "Localisation désactivée dans la configuration.");
    return false;
  }

  return { start, getOrCreateControl };
}
