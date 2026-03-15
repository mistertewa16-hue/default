const { getSites, saveSites } = require("../lib/storage");\r\nconst { randomUUID } = require("crypto");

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

function requireAdmin(req) {
  const adminToken = process.env.ADMIN_TOKEN;
  if (!adminToken) return true;
  const header = req.headers["x-admin-token"];
  return header === adminToken;
}

module.exports = async (req, res) => {
  if (req.method === "GET") {
    const sites = await getSites();
    return json(res, 200, { sites });
  }

  if (req.method === "POST") {
    if (!requireAdmin(req)) return json(res, 401, { error: "Unauthorized" });

    const body = await readJson(req);
    const url = body?.url?.trim();
    const label = body?.label?.trim() || "";

    if (!url || !isValidUrl(url)) {
      return json(res, 400, { error: "Valid http/https URL required" });
    }

    const sites = await getSites();
    if (sites.length >= 5) {
      return json(res, 400, { error: "Limit reached (5 sites)" });
    }

    const id = randomUUID();
    const now = new Date().toISOString();

    const next = [
      ...sites,
      {
        id,
        url,
        label,
        createdAt: now,
        lastCheckedAt: null,
        lastStatus: "unknown",
        lastLatencyMs: null,
        lastError: null
      }
    ];

    await saveSites(next);
    return json(res, 201, { site: next[next.length - 1] });
  }

  if (req.method === "DELETE") {
    if (!requireAdmin(req)) return json(res, 401, { error: "Unauthorized" });

    const id = req.url?.includes("?") ? new URL(req.url, "http://localhost").searchParams.get("id") : null;
    const body = await readJson(req);
    const deleteId = body?.id || id;

    if (!deleteId) {
      return json(res, 400, { error: "id required" });
    }

    const sites = await getSites();
    const next = sites.filter((site) => site.id !== deleteId);
    await saveSites(next);
    return json(res, 200, { ok: true });
  }

  return json(res, 405, { error: "Method not allowed" });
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
