const { getSites, saveSites, getSettings, saveSettings } = require("../lib/storage");

function json(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(data));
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
  if (req.method !== "GET") return json(res, 405, { error: "Method not allowed" });

  const settings = await getSettings();
  const intervalMinutes = Number(settings.intervalMinutes) || 10;
  const now = Date.now();
  const lastCron = settings.lastCronAt ? Date.parse(settings.lastCronAt) : null;

  if (lastCron && now - lastCron < intervalMinutes * 60 * 1000) {
    return json(res, 200, { ok: true, skipped: true, intervalMinutes });
  }

  const sites = await getSites();
  const nowIso = new Date(now).toISOString();

  const updates = [];
  for (const site of sites) {
    const result = await pingUrl(site.url);
    updates.push({
      ...site,
      lastCheckedAt: nowIso,
      lastStatus: result.ok ? "up" : "down",
      lastLatencyMs: result.latencyMs,
      lastError: result.ok ? null : result.error || "HTTP " + (result.status || "error")
    });
  }

  await saveSites(updates);
  await saveSettings({ intervalMinutes, lastCronAt: nowIso });
  return json(res, 200, { ok: true, checked: updates.length, intervalMinutes });
};
