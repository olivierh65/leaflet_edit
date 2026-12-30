<template>
  <div class="leaflet-edit-modal" @click.self="emit('close')">
    <div class="se-box">
      <div class="se-header">
        <h3 class="se-title">Style interactif</h3>
        <button type="button" class="se-close" @click="emit('close')" aria-label="Fermer">×</button>
      </div>
      <div class="se-body" v-if="layer">
        <div class="se-row">
          <label for="se-color"><b>Couleur</b></label>
          <input id="se-color" type="color" v-model="form.color" @input="onInput" title="Couleur de la trace">
        </div>
        <div class="se-row">
          <label for="se-weight"><b>Largeur (px)</b></label>
          <input id="se-weight" type="number" v-model.number="form.weight" min="1" max="20" step="1" @input="onInput" title="Largeur du trait">
        </div>
        <div class="se-row">
          <label for="se-dash"><b>Pointillés</b></label>
          <select id="se-dash" v-model="form.dashArray" @change="onInput" title="Style des pointillés">
            <option value="">Continu</option>
            <option value="10 10">Pointillés larges</option>
            <option value="4 6">Pointillés</option>
            <option value="1 6">Pointillés fins</option>
            <option value="15,10,1,10">Mixte</option>
          </select>
        </div>
      </div>
      <div class="se-body" v-else>
        <p style="color:#666;padding:1rem;">Aucune trace sélectionnée.</p>
      </div>
      <div class="se-footer">
        <button type="button" class="btn btn-cancel" @click="emit('cancel')">{{ cancelTitle }}</button>
        <button type="button" class="btn btn-confirm" @click="emit('save', { layer: layer, style: { ...form } })">{{ confirmTitle }}</button>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * Éditeur de style interactif (remplace leaflet-styleeditor).
 * Composant "dumb" : c'est MapModals.vue qui contrôle le montage via v-if.
 * Émet "save" ({ layer, style }) à la validation, "cancel" et "close" sinon.
 * Le style est appliqué en direct sur la couche à chaque saisie.
 */
import { reactive, watch } from "vue";

const props = defineProps({
  layer: { type: Object, default: null },
  confirmTitle: { type: String, default: "Valider" },
  cancelTitle: { type: String, default: "Annuler" },
});

const emit = defineEmits(["save", "cancel", "close"]);

const form = reactive({ color: "#3388ff", weight: 3, dashArray: "" });

function getTraceBaseStyle(layer) {
  if (!layer) return {};
  return (layer.defaultOptions && layer.defaultOptions.style) || {};
}

function toHexColor(color) {
  if (!color) return "#3388ff";
  if (color.charAt(0) === "#") return color;
  const m = String(color).match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (m) {
    const r = parseInt(m[1], 10).toString(16).padStart(2, "0");
    const g = parseInt(m[2], 10).toString(16).padStart(2, "0");
    const b = parseInt(m[3], 10).toString(16).padStart(2, "0");
    return "#" + r + g + b;
  }
  return "#3388ff";
}

/* Charger le style courant de la couche (y compris au montage). */
watch(() => props.layer, (newLayer) => {
  if (!newLayer) return;
  const style = getTraceBaseStyle(newLayer);
  form.color = toHexColor(style.color);
  form.weight = style.weight != null ? style.weight : 3;
  form.dashArray = style.dashArray || "";
}, { immediate: true });

/* Appliquer le style en direct sur la couche à chaque saisie. */
function onInput() {
  if (!props.layer) return;
  try {
    props.layer.setStyle({ color: form.color, weight: form.weight, dashArray: form.dashArray || null });
  } catch (err) {}
}
</script>

<style scoped>
.leaflet-edit-modal {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100000;
}
.se-box {
  background: #fff;
  border-radius: 6px;
  box-shadow: 0 2px 16px rgba(0, 0, 0, 0.3);
  min-width: 320px;
  max-width: 90vw;
  max-height: 90vh;
  overflow: auto;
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
.se-body { padding: 1rem; }
.se-row { display: flex; flex-direction: column; gap: 0.3rem; margin-bottom: 0.8rem; }
.se-row label { font-weight: 500; }
.se-row input, .se-row select { padding: 0.4rem; font-size: 0.95rem; }
.se-footer {
  padding: 0.6rem 1rem;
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
