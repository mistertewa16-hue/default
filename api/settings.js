const { getSettings, saveSettings } = require("../lib/storage");

function json(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(data));
}

function requireAdmin(req) {
  const adminToken = process.env.ADMIN_TOKEN;
  if (!adminToken) return true;
  const header = req.headers["x-admin-token"];
  return header === adminToken;
}

module.exports = async (req, res) => {
  if (req.method === "GET") {
    const settings = await getSettings();
    return json(res, 200, settings);
  }

  if (req.method === "POST") {
    if (!requireAdmin(req)) return json(res, 401, { error: "Unauthorized" });

    const body = await readJson(req);
    const intervalMinutes = Number(body?.intervalMinutes);

    const allowed = [1, 5, 10, 15, 30, 60];
    if (!allowed.includes(intervalMinutes)) {
      return json(res, 400, { error: "Invalid interval" });
    }

    await saveSettings({ intervalMinutes });
    const settings = await getSettings();
    return json(res, 200, settings);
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
