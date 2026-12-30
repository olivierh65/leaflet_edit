/**
 * L.control.window boundary for a single map.
 */
export function createWindowAdapter({ lmap, leaflet }) {
  function available() {
    try {
      const L = leaflet.getL();
      return !!(L && L.control && typeof L.control.window === "function");
    }
    catch (err) {
      return false;
    }
  }

  function open(options) {
    if (!available()) {
      return null;
    }
    const L = leaflet.getL();
    const win = L.control.window(lmap, options || {});
    if (typeof win.show === "function") {
      win.show();
    }
    return win;
  }

  function close(win) {
    if (!win) {
      return;
    }
    try {
      win.close();
    }
    catch (err) {}
  }

  function on(win, eventName, handler) {
    if (!win || typeof win.on !== "function") {
      return;
    }
    try {
      win.on(eventName, handler);
    }
    catch (err) {}
  }

  return { available, open, close, on };
}
