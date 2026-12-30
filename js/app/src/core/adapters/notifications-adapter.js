/**
 * leaflet-notifications boundary with console fallback.
 */
export function createNotificationAdapter({ lmap }) {
  function notify(type, title, message) {
    try {
      const n = lmap && lmap.notification;
      if (n && typeof n[type] === "function") {
        n[type](title, message);
        return;
      }
    }
    catch (err) {}
    try {
      if (type === "error") {
        console.error("[leaflet_edit] " + title + ": " + message);
      }
      else {
        console.log("[leaflet_edit] " + title + ": " + message);
      }
    }
    catch (err2) {}
  }

  return {
    notify,
    info: (title, message) => notify("info", title, message),
    warning: (title, message) => notify("warning", title, message),
    error: (title, message) => notify("error", title, message),
    success: (title, message) => notify("success", title, message),
  };
}
