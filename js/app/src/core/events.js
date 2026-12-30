/**
 * Minimal event bus used to decouple the cartographic core from the UI.
 */
export function createEventBus() {
  const listeners = new Map();

  function on(type, handler) {
    if (typeof handler !== "function") {
      return () => {};
    }
    let handlers = listeners.get(type);
    if (!handlers) {
      handlers = new Set();
      listeners.set(type, handlers);
    }
    handlers.add(handler);
    return () => off(type, handler);
  }

  function off(type, handler) {
    const handlers = listeners.get(type);
    if (!handlers) {
      return;
    }
    handlers.delete(handler);
    if (handlers.size === 0) {
      listeners.delete(type);
    }
  }

  function emit(type, payload) {
    const handlers = listeners.get(type);
    if (!handlers) {
      return;
    }
    Array.from(handlers).forEach((handler) => {
      try {
        handler(payload);
      }
      catch (err) {
        console.error("[leaflet_edit][events] " + type + ":", err);
      }
    });
  }

  return { on, off, emit };
}
