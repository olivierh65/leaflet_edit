/**
 * Fullscreen boundary (DOM Fullscreen API).
 */
export function createFullscreenAdapter({ lmap }) {
  function isFullscreen() {
    try {
      return !!(typeof document !== "undefined" && document.fullscreenElement);
    }
    catch (err) {
      return false;
    }
  }

  function toggle() {
    try {
      if (isFullscreen()) {
        document.exitFullscreen();
        return false;
      }
      const el = lmap.getContainer();
      if (el.requestFullscreen) {
        el.requestFullscreen();
      }
      else if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen();
      }
      return true;
    }
    catch (err) {
      console.error("[leaflet_edit] fullscreen:", err);
      return false;
    }
  }

  return { isFullscreen, toggle };
}
