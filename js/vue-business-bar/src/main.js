import { createApp } from "vue";
import App from "./App.vue";

export const version = "0.1.0";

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
  console.info("[leaflet_edit][vue] Montage de la barre métier Vue", {
    version,
    groups: (props.groups || []).length,
  });
  const app = createApp(App, props);
  app.mount(container);
  console.info("[leaflet_edit][vue] Barre métier Vue montée", { version });
  return {
    unmount() {
      console.info("[leaflet_edit][vue] Démontage de la barre métier Vue", { version });
      app.unmount();
    },
  };
}
