<template>
  <div
    ref="rootEl"
    class="le-vue-business-bar"
    role="toolbar"
    :aria-label="ariaLabel"
  >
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
        :aria-expanded="openGroup === groupIndex ? 'true' : 'false'"
        @click.stop="toggle(groupIndex)"
      >
        <span class="le-vue-business-bar__icon" aria-hidden="true" v-html="group.icon"></span>
      </button>

      <div
        v-if="openGroup === groupIndex"
        class="le-vue-business-bar__menu"
        role="menu"
      >
        <button
          v-for="item in group.items"
          :key="item.id"
          type="button"
          class="le-vue-business-bar__item"
          role="menuitem"
          :title="item.title"
          :aria-label="item.title"
          @click.stop="run(item)"
        >
          <span class="le-vue-business-bar__icon" aria-hidden="true" v-html="item.icon"></span>
        </button>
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
const mapEvents = ["movestart", "zoomstart", "dragstart", "click"];

function close() {
  openGroup.value = null;
}

function toggle(index) {
  openGroup.value = openGroup.value === index ? null : index;
}

function run(item) {
  const command = props.commands[item.id];
  if (typeof command === "function") {
    try {
      command();
    }
    catch (err) {
      console.error("[leaflet_edit] Vue business bar action:", err);
    }
  }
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

  if (props.map && typeof props.map.off === "function") {
    mapEvents.forEach((eventName) => props.map.off(eventName, close));
  }
});
</script>
