<template>
  <div class="leaflet-edit-modal" @click.self="close">
    <div class="import-box">
      <div class="import-header">
        <h3 class="import-title">{{ title }}</h3>
        <button type="button" class="import-close" @click="close" aria-label="Fermer">×</button>
      </div>
      <div class="import-body">
        <div class="import-row">
          <label for="import-name"><b>Nom de la trace</b></label>
          <input id="import-name" type="text" v-model="form.name" maxlength="255" placeholder="Nom de la trace" autocomplete="off">
        </div>
        <div class="import-row">
          <label for="import-desc"><b>Description</b></label>
          <textarea id="import-desc" v-model="form.description" rows="3" placeholder="Description (optionnel)"></textarea>
        </div>
        <div class="import-row">
          <label for="import-date"><b>Date du relevé</b></label>
          <input id="import-date" type="date" v-model="form.date" placeholder="YYYY-MM-DD">
        </div>
        <div class="import-row">
          <label for="import-status"><b>Type de relevé</b></label>
          <select id="import-status" v-model="form.status">
            <option value="">Non renseigné</option>
            <option value="gps">Relevé GPS</option>
            <option value="map">Relevé sur carte</option>
            <option value="other">Autre</option>
          </select>
        </div>
        <div class="import-row" v-if="form.filename">
          <label><b>Fichier source</b></label>
          <span class="import-filename">{{ form.filename }}</span>
        </div>
      </div>
      <div class="import-footer">
        <button type="button" class="btn btn-cancel" @click="cancel">{{ cancelTitle }}</button>
        <button type="button" class="btn btn-confirm" @click="confirm">{{ confirmTitle }}</button>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * Modal d'import : demande nom + description + date + statut avant de créer la trace.
 * Émet "confirm" ({ name, description, date, status }) à la validation, "cancel"/"close" sinon.
 */
import { ref } from "vue";

const props = defineProps({
  title: { type: String, default: "Importer un fichier" },
  filename: { type: String, default: "" },
  name: { type: String, default: "" },
  description: { type: String, default: "" },
  date: { type: String, default: "" },
  status: { type: String, default: "" },
  confirmTitle: { type: String, default: "Importer" },
  cancelTitle: { type: String, default: "Annuler" },
});

const emit = defineEmits(["confirm", "cancel", "close"]);

const form = ref({
  name: props.name || props.filename || "",
  description: props.description || "",
  date: props.date || "",
  status: props.status || "",
  filename: props.filename,
});

function close() {
  emit("close");
}

function cancel() {
  emit("cancel");
}

function confirm() {
  if (!form.value.name.trim()) {
    alert("Veuillez saisir un nom pour la trace.");
    return;
  }
  emit("confirm", {
    name: form.value.name.trim(),
    description: form.value.description.trim(),
    date: form.value.date || "",
    status: form.value.status || ""
  });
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
.import-box {
  background: #fff;
  border-radius: 6px;
  box-shadow: 0 2px 16px rgba(0, 0, 0, 0.3);
  min-width: 360px;
  max-width: 90vw;
  max-height: 90vh;
  overflow: auto;
}
.import-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.6rem 1rem;
  border-bottom: 1px solid #ddd;
}
.import-title { margin: 0; font-size: 1.1rem; }
.import-close {
  background: none;
  border: none;
  font-size: 1.5rem;
  line-height: 1;
  padding: 0 0.4rem;
  cursor: pointer;
}
.import-body { padding: 1rem; }
.import-row { display: flex; flex-direction: column; gap: 0.3rem; margin-bottom: 0.8rem; }
.import-row label { font-weight: 500; }
.import-row input, .import-row textarea, .import-row select { padding: 0.4rem; font-size: 0.95rem; }
.import-filename { font-family: monospace; font-size: 0.85rem; color: #666; background: #f5f5f5; padding: 0.2rem 0.4rem; border-radius: 3px; }
.import-footer {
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
