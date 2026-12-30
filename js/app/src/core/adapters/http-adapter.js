/**
 * Drupal HTTP boundary: endpoint resolution, CSRF token retrieval and
 * multipart POST requests.
 */
export function createHttpAdapter({ context }) {
  function endpoint(key, fallback) {
    try {
      const endpoints = context.settings && context.settings.endpoints;
      if (endpoints && endpoints[key]) {
        return endpoints[key];
      }
    }
    catch (err) {}
    return fallback;
  }

  async function fetchCsrfToken(path) {
    const tokenUrl = endpoint("csrfTokenUrl", "/leaflet-edit/csrf-token?path=");
    const response = await fetch(tokenUrl + encodeURIComponent(path), {
      method: "GET",
      credentials: "same-origin",
      headers: {
        "Accept": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      },
    });
    if (!response.ok) {
      const err = new Error("CSRF token HTTP " + response.status);
      err.status = response.status;
      throw err;
    }
    const data = await response.json();
    if (!data || !data.token) {
      throw new Error("CSRF token absent");
    }
    return data.token;
  }

  async function ensureCsrfToken(url) {
    if (url.indexOf("token=") !== -1) {
      return url;
    }
    const path = url.replace(/^\//, "").split("?")[0];
    const token = await fetchCsrfToken(path);
    return url + (url.indexOf("?") === -1 ? "?" : "&") + "token=" + encodeURIComponent(token);
  }

  async function postForm(url, formData) {
    const response = await fetch(url, {
      method: "POST",
      body: formData,
      credentials: "same-origin",
      headers: {
        "Accept": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      },
    });
    let data = null;
    try {
      data = await response.json();
    }
    catch (err) {}
    if (!response.ok) {
      const err = new Error("HTTP " + response.status);
      err.status = response.status;
      err.response = data;
      throw err;
    }
    return data;
  }

  return { endpoint, ensureCsrfToken, postForm };
}
