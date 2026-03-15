const { getSites, saveSites } = require("../lib/storage");

function json(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(data));
}

function isValidUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

async function pingUrl(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  const start = Date.now();

  try {
    const res = await fetch(url, { method: "GET", redirect: "follow", signal: controller.signal });
    const latencyMs = Date.now() - start;
    clearTimeout(timeout);
    return {
      ok: res.ok,
      status: res.status,
      latencyMs
    };
  } catch (err) {
    clearTimeout(timeout);
    return {
      ok: false,
      status: null,
      latencyMs: null,
      error: err?.message || "Request failed"
    };
  }
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return json(res, 405, { error: "Method not allowed" });

  const body = await readJson(req);
  const id = body?.id || null;
  const url = body?.url || null;

  if (!id && !url) {
    return json(res, 400, { error: "id or url required" });
  }

  let sites = await getSites();
  let target = null;

  if (id) {
    target = sites.find((site) => site.id === id);
    if (!target) return json(res, 404, { error: "Site not found" });
  }

  const targetUrl = target?.url || url;
  if (!isValidUrl(targetUrl)) return json(res, 400, { error: "Valid http/https URL required" });

  const result = await pingUrl(targetUrl);
  const now = new Date().toISOString();

  if (target) {
    sites = sites.map((site) => {
      if (site.id !== target.id) return site;
      return {
        ...site,
        lastCheckedAt: now,
        lastStatus: result.ok ? "up" : "down",
        lastLatencyMs: result.latencyMs,
        lastError: result.ok ? null : result.error || "HTTP " + (result.status || "error")
      };
    });
    await saveSites(sites);
  }

  return json(res, 200, { result: { ...result, checkedAt: now } });
};

function readJson(req) {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
    });
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        resolve({});
      }
    });
  });
}
