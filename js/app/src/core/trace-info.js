import { escapeHtml } from "./html.js";

export function infoRow(label, value) {
  return "<tr><th>" + escapeHtml(label) + "</th><td>" + escapeHtml(String(value)) + "</td></tr>";
}

export function dashOption(value, current, label) {
  var sel = String(value) === String(current || "") ? " selected" : "";
  return '<option value="' + escapeHtml(value) + '"' + sel + ">" + escapeHtml(label) + "</option>";
}

export function toHexColor(c) {
  if (/^#[0-9a-f]{6}$/i.test(c)) {
    return c;
  }
  if (/^#[0-9a-f]{3}$/i.test(c)) {
    return "#" + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
  }
  var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/i.exec(c || "");
  if (m) {
    var h = function (n) {
      var x = parseInt(n, 10).toString(16);
      return x.length === 1 ? "0" + x : x;
    };
    return "#" + h(m[1]) + h(m[2]) + h(m[3]);
  }
  return "#3388ff";
}

export function attrsTableHtml(attrs) {
  var keys = Object.keys(attrs || {});
  if (!keys.length) {
    return '<div class="leaflet-edit-file-attrs"><i>Aucun attribut.</i></div>';
  }
  var html = '<table class="leaflet-edit-file-attrs-table"><tbody>';
  keys.forEach(function (k) {
    var v = attrs[k];
    if (v !== null && typeof v === "object") {
      try {
        v = JSON.stringify(v);
      }
      catch (err) {
        v = String(v);
      }
    }
    html += "<tr><th>" + escapeHtml(k) + "</th><td>" + escapeHtml(String(v)) + "</td></tr>";
  });
  html += "</tbody></table>";
  return '<div class="leaflet-edit-file-attrs">' + html + "</div>";
}
