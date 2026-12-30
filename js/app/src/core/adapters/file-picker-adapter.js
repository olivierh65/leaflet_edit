/**
 * DOM file picker boundary. Reads the selected file as text and hands it
 * to the core action service.
 */
export function createFilePickerAdapter() {
  function pickTextFile({ accept = ".GPX", onLoaded } = {}) {
    return new Promise((resolve, reject) => {
      if (typeof document === "undefined") {
        reject(new Error("DOM indisponible"));
        return;
      }
      const previous = document.getElementById("leaflet_edit-file-input");
      if (previous) {
        previous.remove();
      }
      const input = document.createElement("input");
      input.setAttribute("type", "file");
      input.setAttribute("id", "leaflet_edit-file-input");
      input.setAttribute("accept", accept);
      input.style.display = "none";
      document.body.appendChild(input);

      input.addEventListener("change", () => {
        const file = input.files && input.files[0];
        input.remove();
        if (!file) {
          resolve(null);
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          try {
            if (typeof onLoaded === "function") {
              onLoaded(reader.result, file);
            }
            resolve(file);
          }
          catch (err) {
            reject(err);
          }
        };
        reader.onerror = () => reject(reader.error || new Error("Lecture du fichier impossible"));
        reader.readAsText(file);
      }, { once: true });

      input.click();
    });
  }

  return { pickTextFile };
}
