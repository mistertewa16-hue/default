let memoryState = {
  sites: [],
  intervalMinutes: 10,
  lastCronAt: null
};

async function getKv() {
  const hasKvEnv = process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN;
  if (!hasKvEnv) return null;

  try {
    const mod = await import("@vercel/kv");
    return mod.kv || null;
  } catch (err) {
    return null;
  }
}

async function getState() {
  const kv = await getKv();
  if (kv) {
    const state = await kv.get("state");
    if (state && typeof state === "object") {
      return {
        sites: Array.isArray(state.sites) ? state.sites : [],
        intervalMinutes: Number(state.intervalMinutes) || 10,
        lastCronAt: state.lastCronAt || null
      };
    }

    const sites = await kv.get("sites");
    return {
      sites: Array.isArray(sites) ? sites : [],
      intervalMinutes: 10,
      lastCronAt: null
    };
  }

  return memoryState;
}

async function saveState(state) {
  const next = {
    sites: Array.isArray(state.sites) ? state.sites : [],
    intervalMinutes: Number(state.intervalMinutes) || 10,
    lastCronAt: state.lastCronAt || null
  };

  const kv = await getKv();
  if (kv) {
    await kv.set("state", next);
    return;
  }

  memoryState = next;
}

async function getSites() {
  const state = await getState();
  return state.sites || [];
}

async function saveSites(sites) {
  const state = await getState();
  await saveState({
    ...state,
    sites: Array.isArray(sites) ? sites : []
  });
}

async function getSettings() {
  const state = await getState();
  return {
    intervalMinutes: Number(state.intervalMinutes) || 10,
    lastCronAt: state.lastCronAt || null
  };
}

async function saveSettings(settings) {
  const state = await getState();
  await saveState({
    ...state,
    intervalMinutes: Number(settings.intervalMinutes) || 10,
    lastCronAt: settings.lastCronAt || state.lastCronAt || null
  });
}

module.exports = {
  getSites,
  saveSites,
  getSettings,
  saveSettings,
  getState,
  saveState
};
