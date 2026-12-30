<template>
  <div
    ref="rootEl"
    class="le-vue-business-bar"
    role="toolbar"
    :aria-label="ariaLabel"
    data-business-bar-engine="vue"
  >
    <div class="le-vue-business-bar__bar">
      <div
        v-for="(group, groupIndex) in groups"
        :key="group.id"
        class="le-vue-business-bar__group"
      >
        <button
          type="button"
          class="le-vue-business-bar__main"
          :class="{ 'is-open': openGroup === groupIndex }"
          :title="group.title"
          :aria-label="group.title"
          aria-haspopup="menu"
          :aria-expanded="openGroup === groupIndex ? 'true' : 'false'"
          @click.stop="toggle(groupIndex)"
        >
          <span class="le-vue-business-bar__icon" aria-hidden="true" v-html="group.icon"></span>
          <span class="le-vue-business-bar__label">{{ group.shortTitle || group.title }}</span>
          <svg
            class="le-vue-business-bar__chevron"
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polyline points="6 9 12 15 18 9"></polyline>
          </svg>
        </button>

        <div
          v-if="openGroup === groupIndex"
          class="le-vue-business-bar__menu"
          role="menu"
          :aria-label="group.title"
        >
          <button
            v-for="item in group.items"
            :key="item.id"
            type="button"
            class="le-vue-business-bar__item"
            :class="{ 'is-active': isItemActive(item) }"
            :role="item.toggle ? 'menuitemcheckbox' : 'menuitem'"
            :aria-checked="item.toggle ? (isItemActive(item) ? 'true' : 'false') : null"
            :title="item.title"
            :aria-label="item.title"
            @click.stop="run(item)"
          >
            <span class="le-vue-business-bar__item-icon" aria-hidden="true" v-html="item.icon"></span>
            <span class="le-vue-business-bar__item-label">{{ item.title }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";

const props = defineProps({
  groups: {
    type: Array,
    default: () => [],
  },
  commands: {
    type: Object,
    default: () => ({}),
  },
  activeChecks: {
    type: Object,
    default: () => ({}),
  },
  map: {
    type: Object,
    default: null,
  },
  ariaLabel: {
    type: String,
    default: "Actions de la carte",
  },
});

const rootEl = ref(null);
const openGroup = ref(null);
const activeTick = ref(0);
const mapEvents = ["movestart", "zoomstart", "dragstart", "click"];

function close() {
  openGroup.value = null;
}

function refreshActive() {
  activeTick.value += 1;
}

function isItemActive(item) {
  // Force le suivi reactif meme si l'etat global change hors de Vue.
  activeTick.value;
  const check = props.activeChecks && props.activeChecks[item.id];
  if (typeof check !== "function") {
    return false;
  }
  try {
    return !!check();
  }
  catch (err) {
    return false;
  }
}

function toggle(index) {
  openGroup.value = openGroup.value === index ? null : index;
  refreshActive();
}

function run(item) {
  const command = props.commands[item.id];
  if (typeof command === "function") {
    console.info("[leaflet_edit][vue] Action exécutée", {
      id: item.id,
      title: item.title,
    });
    try {
      command();
    }
    catch (err) {
      console.error("[leaflet_edit] Vue business bar action:", err);
    }
  }
  else {
    console.warn("[leaflet_edit][vue] Action introuvable", item.id);
  }
  refreshActive();
  close();
}

function onOutsideDown(event) {
  if (rootEl.value && event.target && rootEl.value.contains(event.target)) {
    return;
  }
  close();
}

function onKeydown(event) {
  const key = event.key || event.keyCode;
  if (key === "Escape" || key === "Esc" || event.keyCode === 27) {
    close();
  }
}

onMounted(() => {
  if (typeof window !== "undefined" && typeof window.PointerEvent !== "undefined") {
    document.addEventListener("pointerdown", onOutsideDown, { passive: true });
  }
  else {
    document.addEventListener("touchstart", onOutsideDown, { passive: true });
    document.addEventListener("mousedown", onOutsideDown);
  }
  document.addEventListener("keydown", onKeydown);
  document.addEventListener("fullscreenchange", refreshActive);

  if (props.map && typeof props.map.on === "function") {
    mapEvents.forEach((eventName) => props.map.on(eventName, close));
  }
});

onBeforeUnmount(() => {
  if (typeof window !== "undefined" && typeof window.PointerEvent !== "undefined") {
    document.removeEventListener("pointerdown", onOutsideDown);
  }
  else {
    document.removeEventListener("touchstart", onOutsideDown);
    document.removeEventListener("mousedown", onOutsideDown);
  }
  document.removeEventListener("keydown", onKeydown);
  document.removeEventListener("fullscreenchange", refreshActive);

  if (props.map && typeof props.map.off === "function") {
    mapEvents.forEach((eventName) => props.map.off(eventName, close));
  }
});
</script>
