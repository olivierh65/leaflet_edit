import { createApp } from "vue";
import App from "./App.vue";

/**
 * Mounts the Vue business bar into a DOM container.
 *
 * @param {HTMLElement} container
 *   The container owned by the Leaflet control.
 * @param {object} props
 *   Reactive props: groups, commands, map and ariaLabel.
 *
 * @return {{unmount: Function}}
 *   Handle used by the Leaflet control when it is removed.
 */
export function mount(container, props) {
  const app = createApp(App, props);
  app.mount(container);
  return {
    unmount() {
      app.unmount();
    },
  };
}
