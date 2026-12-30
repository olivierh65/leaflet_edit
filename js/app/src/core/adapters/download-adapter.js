export function createDownloadAdapter() {
  function downloadText({ filename, content, mime = "text/octet-stream" }) {
    const isIE = !!document.documentMode;
    if (isIE && window.navigator && typeof window.navigator.msSaveBlob === "function") {
      window.navigator.msSaveBlob(new Blob([content], { type: mime }), filename);
      return;
    }
    const conv = document.createElement("a");
    conv.setAttribute(
      "href",
      "data:" + mime + ";charset=utf-8," + encodeURIComponent(content)
    );
    conv.setAttribute("download", filename);
    conv.style.display = "none";
    document.body.appendChild(conv);
    conv.click();
    document.body.removeChild(conv);
  }

  return { downloadText };
}
