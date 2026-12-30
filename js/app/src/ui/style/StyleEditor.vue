<template>
  <Transition name="fade">
    <div v-if="visible" class="leaflet-edit-style-editor">
      <div class="se-header">
        <h3 class="se-title">Style interactif</h3>
        <button type="button" class="se-close" @click="cancel" aria-label="Fermer">×</button>
      </div>
      <div class="se-body" v-if="layer">
        <div class="se-row">
          <label for="se-color"><b>Couleur</b></label>
          <input id="se-color" type="color" v-model="form.color" @input="onColorInput" title="Couleur de la trace">
        </div>
        <div class="se-row">
          <label for="se-weight"><b>Largeur (px)</b></label>
          <input id="se-weight" type="number" v-model.number="form.weight" min="1" max="20" step="1" @input="onWeightInput" title="Largeur du trait">
        </div>
        <div class="se-row">
          <label for="se-dash"><b>Pointillés</b></label>
          <select id="se-dash" v-model="form.dashArray" @change="onDashChange" title="Style des pointillés">
            <option value="">Continu</option>
            <option value="10 10">Pointillés larges</option>
            <option value="4 6">Pointillés</option>
            <option value="1 6">Pointillés fins</option>
            <option value="15,10,1,10">Mixte</option>
          </select>
        </div>
      </div>
      <div class="se-body" v-if="!layer">
        <p style="color:#666;padding:1rem;">Aucune trace sélectionnée.</p>
      </div>
      <div class="se-footer">
        <button type="button" class="btn btn-cancel" @click="cancel">{{ cancelTitle }}</button>
        <button type="button" class="btn btn-confirm" @click="confirm">{{ confirmTitle }}</button>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from "vue";

const props = defineProps({
  layer: { type: Object, default: null },
  confirmTitle: { type: String, default: "Valider" },
  cancelTitle: { type: String, default: "Annuler" },
});

const emit = defineEmits(["save", "cancel", "close"]);

const visible = ref(true);
const form = ref({ color: "#3388ff", weight: 3, dashArray: "" });

/* Load current style from layer when it changes. */
watch(() => props.layer, (newLayer) => {
  if (!newLayer) return;
  const style = getTraceBaseStyle(newLayer);
  form.value.color = style.color ? toHexColor(style.color) : "#3388ff";
  form.value.weight = style.weight != null ? style.weight : 3;
  form.value.dashArray = style.dashArray || "";
});

function getTraceBaseStyle(layer) {
  if (!layer || !layer.defaultOptions) return {};
  return layer.defaultOptions.style || {};
}

function toHexColor(color) {
  if (!color) return "#3388ff";
  if (color.charAt(0) === "#") return color;
  const m = color.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (m) {
    const r = parseInt(m[1], 10).toString(16).padStart(2, "0");
    const g = parseInt(m[2], 10).toString(16).padStart(2, "0");
    const b = parseInt(m[3], 10).toString(16).padStart(2, "0");
    return "#" + r + g + b;
  }
  return "#3388ff";
}

function onColorInput() {
  if (!props.layer) return;
  applyLayerStyle({ color: form.value.color });
  emit("change", { layer: props.layer, style: { ...form.value } });
}

function onWeightInput() {
  if (!props.layer) return;
  applyLayerStyle({ weight: form.value.weight });
  emit("change", { layer: props.layer, style: { ...form.value } });
}

function onDashChange() {
  if (!props.layer) return;
  const dash = form.value.dashArray || null;
  applyLayerStyle({ dashArray: dash });
  emit("change", { layer: props.layer, style: { ...form.value } });
}

function applyLayerStyle(style) {
  if (!props.layer) return;
  try {
    props.layer.setStyle(style);
    props.layer.defaultOptions = props.layer.defaultOptions || {};
    props.layer.defaultOptions.style = Object.assign({}, props.layer.defaultOptions.style || {}, style);
    props.layer.orig_style = undefined;
    try { delete props.layer.orig_style; } catch {}
  } catch (err) {}
}

function confirm() {
  if (!props.layer) {
    cancel();
    return;
  }
  emit("save", { layer: props.layer, style: { ...form.value } });
  visible.value = false;
  emit("close");
}

function cancel() {
  emit("cancel");
  visible.value = false;
  emit("close");
}

onMounted(() => {
  document.addEventListener("leaflet-edit-style-open", handleStyleOpen);
  document.addEventListener("leaflet-edit-style-close", () => { visible.value = false; });
});

onBeforeUnmount(() => {
  document.removeEventListener("leaflet-edit-style-open", handleStyleOpen);
  document.removeEventListener("leaflet-edit-style-close", () => { visible.value = false; });
});

function handleStyleOpen(event) {
  const detail = event.detail || {};
  visible.value = true;
}
</script>

<style scoped>
.leaflet-edit-style-editor {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10000;
  font-family: inherit;
}
.se-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.6rem 1rem;
  border-bottom: 1px solid #ddd;
}
.se-title { margin: 0; font-size: 1.1rem; }
.se-close {
  background: none;
  border: none;
  font-size: 1.5rem;
  line-height: 1;
  padding: 0 0.4rem;
  cursor: pointer;
}
.se-body {
  background: #fff;
  padding: 1rem;
  border-radius: 6px 6px 0 0;
  box-shadow: 0 2px 16px rgba(0,0,0,0.3);
  min-width: 260px;
}
.se-row { display: flex; flex-direction: column; gap: 0.3rem; margin-bottom: 0.8rem; }
.se-row label { font-weight: 500; }
.se-row input, .se-row select { padding: 0.4rem; font-size: 0.95rem; }
.se-footer {
  background: #fff;
  padding: 0.6rem 1rem;
  border-radius: 0 0 6px 6px;
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  border-top: 1px solid #eee;
}
.btn {
  padding: 0.4rem 0.9rem;
  font-size: 0.9rem;
  cursor: pointer;
  border-radius: 4px;
  border: 1px solid #ccc;
  background: #fff;
}
.btn-confirm { background: #28a745; color: #fff; border-color: #28a745; }
.btn-cancel { background: #f8f9fa; color: #212529; }
</style>
