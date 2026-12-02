"use strict";

// ---------------------------------------------------------------------------
// Fenêtre de TwitchUnblock Connect.
//
// Elle ne voit jamais les jetons : l'arrière-plan lui donne un état nettoyé
// (pseudo, échéance du jeton d'intégrité) et, pour le diagnostic, des jetons
// masqués (4 premiers caractères et longueur). Les réglages ne se changent
// qu'ici, dans storage.local ; la page du site ne peut pas les toucher.
// ---------------------------------------------------------------------------

const api = globalThis.browser || globalThis.chrome;

// Accès d'hôte du manifeste (accordables et retirables un à un sous Firefox,
// dans about:addons, ou sous Chrome par « Accès au site ») : tous ceux qu'il
// déclare. Les origines du site servent au content script et à sa
// réinjection après une mise à jour ; *.playlist.ttvnw.net (0.2.0) : sans cet
// accès, Twitch refuse la lecture des playlists du direct à l'extension
// (en-tête Origin) — drops et 1440p. Lus dans le manifeste : le paquet publié
// n'a pas l'aperçu Vercel de la branche de test (dev/release.mjs), et en
// demander un absent du manifeste échouerait.
const NEEDED_ORIGINS = (() => {
  try {
    const list = api.runtime.getManifest().host_permissions;
    return Array.isArray(list) ? list.filter((p) => typeof p === "string") : [];
  } catch (e) {
    return [];
  }
})();
const DEFAULT_SETTINGS = { siteEnabled: true, autoClaim: true, allowSpend: true, openOnSite: false };

const $ = (id) => document.getElementById(id);

const LANG = (() => {
  try {
    return api.i18n.getUILanguage() || "en";
  } catch (e) {
    return "en";
  }
})();

function t(key, subs) {
  try {
    return api.i18n.getMessage(key, subs) || key;
  } catch (e) {
    return key;
  }
}

function fmtDate(ms) {
  try {
    return new Date(ms).toLocaleString(LANG, { dateStyle: "short", timeStyle: "short" });
  } catch (e) {
    return new Date(ms).toLocaleString();
  }
}

function fmtMask(m) {
  return m && typeof m.head === "string" ? t("maskFormat", [m.head, String(m.len)]) : "—";
}

function setDot(el, kind) {
  el.className = "dot" + (kind ? " " + kind : "");
}

function localize() {
  document.documentElement.lang = LANG;
  for (const el of document.querySelectorAll("[data-i18n]")) {
    const text = t(el.dataset.i18n);
    if (text) el.textContent = text;
  }
  $("version").textContent = t("versionLabel", [api.runtime.getManifest().version]);
}

function ask(cmd) {
  try {
    return Promise.resolve(api.runtime.sendMessage({ tuPopup: 1, cmd }));
  } catch (e) {
    return Promise.reject(e);
  }
}

// --- État -----------------------------------------------------------------

async function showState() {
  let st = null;
  try {
    st = await ask("state");
  } catch (e) {
    st = null;
  }
  const sDot = $("session-dot");
  const sText = $("session-text");
  const iDot = $("integrity-dot");
  const iText = $("integrity-text");
  if (!st) {
    setDot(sDot, "err");
    sText.textContent = t("sessionError");
    setDot(iDot, "");
    iText.textContent = "";
    return;
  }
  const s = st.session || {};
  // Vérification en échec (réseau) : se connecter sur twitch.tv n'y changerait rien.
  $("open-twitch").hidden = s.state === "ok" || s.state === "error";
  if (s.state === "ok") {
    setDot(sDot, "ok");
    sText.textContent = t("sessionConnected", [s.login]);
  } else if (s.state === "invalid") {
    setDot(sDot, "err");
    sText.textContent = t("sessionInvalid");
  } else if (s.state === "error") {
    setDot(sDot, "warn");
    sText.textContent = t("sessionError");
  } else {
    setDot(sDot, "err");
    sText.textContent = t("sessionNone");
  }
  if (st.integrity && st.integrity.until) {
    setDot(iDot, "ok");
    iText.textContent = t("integrityUntil", [fmtDate(st.integrity.until)]);
  } else {
    setDot(iDot, "");
    iText.textContent = t("integrityNone");
  }
}

// --- Réglages ---------------------------------------------------------------

async function readSettings() {
  let stored = {};
  try {
    const got = await api.storage.local.get("settings");
    if (got && got.settings && typeof got.settings === "object") stored = got.settings;
  } catch (e) {
    // valeurs par défaut
  }
  const out = {};
  for (const k of Object.keys(DEFAULT_SETTINGS)) {
    out[k] = typeof stored[k] === "boolean" ? stored[k] : DEFAULT_SETTINGS[k];
  }
  return out;
}

function updateDependents() {
  const on = $("set-siteEnabled").checked;
  $("set-autoClaim").disabled = !on;
  $("set-allowSpend").disabled = !on;
  $("set-openOnSite").disabled = !on;
}

// Enregistrements à la file : deux cases changées coup sur coup lisaient le
// même état, et le second écrasait le premier.
let saving = Promise.resolve();
function saveSetting(key, value) {
  saving = saving.then(async () => {
    const next = await readSettings();
    next[key] = value;
    try {
      await api.storage.local.set({ settings: next });
    } catch (e) {
      // la case reviendra à l'état enregistré à la prochaine ouverture
    }
    updateDependents();
  });
  return saving;
}

async function loadSettings() {
  const s = await readSettings();
  for (const k of Object.keys(DEFAULT_SETTINGS)) {
    const box = $("set-" + k);
    box.checked = s[k];
    box.addEventListener("change", () => saveSetting(k, box.checked));
  }
  updateDependents();
}

// --- Autorisations (surtout Firefox, où l'utilisateur peut les retirer) --------

async function checkPermissions() {
  let granted = true;
  try {
    granted = await api.permissions.contains({ origins: NEEDED_ORIGINS });
  } catch (e) {
    granted = true;
  }
  $("perms").hidden = granted;
}

function grant() {
  // Appelé directement dans le clic : Firefox exige le geste de l'utilisateur.
  let p;
  try {
    p = api.permissions.request({ origins: NEEDED_ORIGINS });
  } catch (e) {
    p = Promise.reject(e);
  }
  Promise.resolve(p).then((ok) => {
    if (ok) {
      checkPermissions();
      showState();
    } else {
      $("perms-hint").hidden = false;
    }
  }, () => {
    $("perms-hint").hidden = false;
  });
}

// --- Diagnostic ------------------------------------------------------------------

async function diagnose() {
  const btn = $("diag");
  const outS = $("diag-session");
  const outI = $("diag-integrity");
  btn.disabled = true;
  outS.className = "result";
  outS.textContent = t("diagRunning");
  outI.className = "result";
  outI.textContent = "";
  let r = null;
  try {
    r = await ask("diagnose");
  } catch (e) {
    r = null;
  }
  btn.disabled = false;
  if (!r || !r.session) {
    outS.className = "result err";
    outS.textContent = t("diagFailed");
    return;
  }
  const s = r.session;
  if (s.ok) {
    outS.className = "result ok";
    outS.textContent = [
      t("diagSessionOk", [s.login, s.userId]),
      t("diagClientId", [s.clientId || "—"]),
      t("diagAuthToken", [fmtMask(s.token)])
    ].join("\n");
  } else {
    outS.className = "result err";
    outS.textContent =
      s.code === "no_session" ? t("diagSessionNone") :
      s.code === "invalid" ? t("diagSessionInvalid") :
      t("diagSessionError", [s.code + (s.detail ? " · " + s.detail : "")]);
  }
  const i = r.integrity;
  if (i && i.ok) {
    outI.className = "result ok";
    outI.textContent = [
      t("diagIntegrityOk", [fmtMask(i.token)]),
      t("diagIntegrityUntil", [fmtDate(i.until)]),
      t("diagDevice", [fmtMask(i.device)]),
      t("diagVia", [t(i.via === "tab" ? "viaTab" : "viaTemp")])
    ].join("\n");
  } else if (i) {
    outI.className = "result err";
    outI.textContent = t("diagIntegrityFail", [i.detail || "—"]);
  }
  showState();
}

// --- Mon proxy (0.6.0) ---------------------------------------------------------------
//
// Jusqu'à 5 proxys HTTP pour le site, comme « Mon proxy » des apps :
// storage.local « proxies » = numéro → { address, user, password }. Le mot
// de passe reste ici, dans ce navigateur ; le site n'apprend que les numéros
// des proxys réglés (annonce de l'arrière-plan). Firefox : la permission
// « proxy » est demandée au premier proxy ajouté (dans le clic même).

const PROXY_KEY = "proxies";
const PROXY_SLOTS = [1, 2, 3, 4, 5];
const IS_FIREFOX = (() => {
  try {
    return api.runtime.getURL("").startsWith("moz-extension:");
  } catch (e) {
    return false;
  }
})();
let proxies = {};
let shownSlots = [];
let proxyState = { status: {}, active: 0 };
const proxyTimers = {};

// « hôte:port » accepté (même règle que l'arrière-plan et l'app).
function proxyEndpoint(raw) {
  let v = typeof raw === "string" ? raw.trim() : "";
  if (/^http:\/\//i.test(v)) v = v.slice(7);
  while (v.endsWith("/")) v = v.slice(0, -1);
  if (!v || v.length > 260) return null;
  const colon = v.lastIndexOf(":");
  if (colon < 1 || !/^\d{1,5}$/.test(v.slice(colon + 1))) return null;
  const port = Number(v.slice(colon + 1));
  if (port < 1 || port > 65535) return null;
  let host = v.slice(0, colon).toLowerCase();
  if (host.startsWith("[") && host.endsWith("]")) {
    host = host.slice(1, -1);
    if (!host.includes(":") || !/^[0-9a-f:.]+$/.test(host)) return null;
  } else if (!/^[a-z0-9][a-z0-9._-]*$/.test(host)) {
    return null;
  }
  return { host, port };
}

// Adresse collée avec ses identifiants, sous l'une des formes des
// fournisseurs (LiveProxy.credentialsSplit de l'app) : « identifiant:mot de
// passe@hôte:port » (celle de TTV LOL PRO) ou « hôte:port:identifiant:mot de
// passe ». null pour une autre forme.
function credentialsSplit(raw) {
  let v = String(raw || "").trim();
  if (/^http:\/\//i.test(v)) v = v.slice(7);
  const at = v.lastIndexOf("@");
  if (at >= 0) {
    const creds = v.slice(0, at);
    const address = v.slice(at + 1);
    const colon = creds.indexOf(":");
    return colon < 0 ? { address, user: creds, password: "" }
      : { address, user: creds.slice(0, colon), password: creds.slice(colon + 1) };
  }
  const c1 = v.indexOf(":");
  const c2 = c1 < 0 ? -1 : v.indexOf(":", c1 + 1);
  const c3 = c2 < 0 ? -1 : v.indexOf(":", c2 + 1);
  if (c3 < 0 || !/^\d{1,5}$/.test(v.slice(c1 + 1, c2))) return null;
  return { address: v.slice(0, c2), user: v.slice(c2 + 1, c3), password: v.slice(c3 + 1) };
}

function askWith(cmd, extra) {
  try {
    return Promise.resolve(api.runtime.sendMessage(Object.assign({ tuPopup: 1, cmd }, extra || {})));
  } catch (e) {
    return Promise.reject(e);
  }
}

function proxyName(slot) {
  return slot === 1 ? t("proxyName") : t("proxyNameN", [String(slot)]);
}

let proxySaving = Promise.resolve();
function saveProxies() {
  proxySaving = proxySaving.then(async () => {
    try {
      await api.storage.local.set({ [PROXY_KEY]: proxies });
    } catch (e) {
      // gardé dans la fenêtre ; réessayé au prochain changement
    }
  });
  return proxySaving;
}

// Changements enregistrés 300 ms après la dernière frappe ; tout de suite
// avant un test (l'arrière-plan relit le stockage).
function scheduleProxySave(slot) {
  clearTimeout(proxyTimers[slot]);
  proxyTimers[slot] = setTimeout(() => {
    delete proxyTimers[slot];
    saveProxies();
  }, 300);
}

function flushProxySaves() {
  let pending = false;
  for (const slot of Object.keys(proxyTimers)) {
    clearTimeout(proxyTimers[slot]);
    delete proxyTimers[slot];
    pending = true;
  }
  return pending ? saveProxies() : proxySaving;
}

function statusOf(st) {
  if (!st || typeof st.state !== "string") return null;
  switch (st.state) {
    case "ok": return { kind: "ok", text: t("proxyOk") };
    case "unreachable": return { kind: "err", text: t("proxyUnreachable") };
    case "auth": return { kind: "err", text: t("proxyAuth") };
    case "refused": return { kind: "err", text: t("proxyRefused", [String(st.code || "?")]) };
    case "busy": return { kind: "warn", text: t("proxyBusy") };
    case "conflict": return { kind: "err", text: t("proxyConflict") };
    case "permission": return { kind: "err", text: t("proxyPermission") };
    default: return null;
  }
}

function showProxyStatus(slot, row) {
  const p = proxies[String(slot)] || {};
  const dot = row.querySelector(".dot");
  const line = row.querySelector(".proxy-status");
  let s = null;
  if (p.address && !proxyEndpoint(p.address)) s = { kind: "err", text: t("proxyBadAddress") };
  else if (p.address) s = statusOf(proxyState.status && proxyState.status[slot]);
  if (s && proxyState.active === slot && s.kind === "ok") s = { kind: "ok", text: s.text + " · " + t("proxyInUse") };
  setDot(dot, s ? s.kind : "");
  line.className = "proxy-status" + (s ? " " + s.kind : "");
  line.textContent = s ? s.text : "";
}

function field(type, cls, placeholder, value) {
  const el = document.createElement("input");
  el.type = type;
  el.className = cls;
  el.placeholder = placeholder;
  el.value = typeof value === "string" ? value : "";
  el.autocomplete = type === "password" ? "new-password" : "off";
  el.spellcheck = false;
  el.setAttribute("aria-label", placeholder);
  return el;
}

function proxyRow(slot) {
  const p = proxies[String(slot)] || {};
  const row = document.createElement("div");
  row.className = "proxy";
  const head = document.createElement("div");
  head.className = "proxy-head";
  const dot = document.createElement("span");
  dot.className = "dot";
  const name = document.createElement("b");
  name.textContent = proxyName(slot);
  head.append(dot, name);
  const address = field("text", "proxy-address", t("proxyAddress"), p.address);
  const user = field("text", "proxy-user", t("proxyUser"), p.user);
  const password = field("password", "proxy-pass", t("proxyPassword"), p.password);
  const creds = document.createElement("div");
  creds.className = "proxy-creds";
  creds.append(user, password);
  const actions = document.createElement("div");
  actions.className = "proxy-actions";
  const test = document.createElement("button");
  test.type = "button";
  test.className = "secondary";
  test.textContent = t("proxyTest");
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "secondary";
  remove.textContent = t("proxyRemove");
  actions.append(test, remove);
  const status = document.createElement("p");
  status.className = "proxy-status";
  status.setAttribute("aria-live", "polite");
  row.append(head, address, creds, actions, status);

  const store = () => {
    proxies[String(slot)] = { address: address.value.trim(), user: user.value, password: password.value };
    // Ancien résultat : il ne vaut plus pour une autre adresse.
    if (proxyState.status) delete proxyState.status[slot];
    showProxyStatus(slot, row);
    scheduleProxySave(slot);
  };
  // Adresse collée avec ses identifiants : répartie dans les trois champs
  // (au collage ou en quittant le champ, pas à chaque frappe).
  const splitPasted = () => {
    const s = credentialsSplit(address.value);
    if (s && (s.user || s.password) && proxyEndpoint(s.address)) {
      address.value = s.address;
      user.value = s.user;
      password.value = s.password;
      store();
    }
  };
  address.addEventListener("input", store);
  address.addEventListener("change", splitPasted);
  address.addEventListener("paste", () => setTimeout(splitPasted, 0));
  user.addEventListener("input", store);
  password.addEventListener("input", store);
  test.addEventListener("click", async () => {
    test.disabled = true;
    setDot(dot, "");
    status.className = "proxy-status";
    status.textContent = t("proxyTesting");
    await flushProxySaves();
    let st = null;
    try {
      st = await askWith("proxyTest", { slot });
    } catch (e) {
      st = null;
    }
    test.disabled = false;
    proxyState.status = proxyState.status || {};
    proxyState.status[slot] = st || { state: "unreachable", code: 0 };
    showProxyStatus(slot, row);
  });
  remove.addEventListener("click", () => {
    clearTimeout(proxyTimers[slot]);
    delete proxyTimers[slot];
    delete proxies[String(slot)];
    shownSlots = shownSlots.filter((s) => s !== slot);
    saveProxies();
    renderProxies();
  });
  showProxyStatus(slot, row);
  return row;
}

function renderProxies() {
  const list = $("proxy-list");
  list.textContent = "";
  for (const slot of shownSlots) list.appendChild(proxyRow(slot));
  $("proxy-add").hidden = shownSlots.length >= PROXY_SLOTS.length;
}

// Firefox : permission « proxy » (facultative), demandée dans le clic même.
function requestProxyPermission() {
  if (!IS_FIREFOX) return Promise.resolve(true);
  let p;
  try {
    p = api.permissions.request({ permissions: ["proxy"] });
  } catch (e) {
    p = Promise.reject(e);
  }
  return Promise.resolve(p).then((ok) => ok === true, () => false);
}

async function checkProxyPermission() {
  if (!IS_FIREFOX) return;
  let granted = false;
  try {
    granted = await api.permissions.contains({ permissions: ["proxy"] });
  } catch (e) {
    granted = false;
  }
  proxyGranted = granted;
  $("proxy-grant").hidden = granted || !shownSlots.length;
  $("proxy-perm-hint").hidden = granted || !shownSlots.length;
}

// Firefox referme la petite fenêtre de l'extension quand il affiche sa
// demande d'autorisation (la réponse serait perdue) : sans la permission,
// la demande se fait dans la même fenêtre ouverte en onglet.
let proxyGranted = !IS_FIREFOX;
const IN_TAB = (() => {
  try {
    return new URLSearchParams(location.search).get("tab") === "1";
  } catch (e) {
    return false;
  }
})();

function needsTabForPermission() {
  if (!IS_FIREFOX || proxyGranted || IN_TAB) return false;
  Promise.resolve(api.tabs.create({ url: api.runtime.getURL("popup.html?tab=1#proxies") })).catch(() => {});
  window.close();
  return true;
}

function addProxy() {
  const slot = PROXY_SLOTS.find((s) => !shownSlots.includes(s));
  if (!slot) return;
  if (needsTabForPermission()) return;
  requestProxyPermission().then((ok) => {
    proxyGranted = proxyGranted || ok;
    if (!ok) {
      $("proxy-perm-hint").hidden = false;
      return;
    }
    $("proxy-perm-hint").hidden = true;
    $("proxy-grant").hidden = true;
    shownSlots = [...shownSlots, slot].sort((a, b) => a - b);
    renderProxies();
    const rows = $("proxy-list").querySelectorAll(".proxy");
    const row = rows[shownSlots.indexOf(slot)];
    const input = row && row.querySelector(".proxy-address");
    if (input) input.focus();
  });
}

function grantProxy() {
  if (needsTabForPermission()) return;
  requestProxyPermission().then(() => checkProxyPermission());
}

async function loadProxies() {
  try {
    const got = await api.storage.local.get(PROXY_KEY);
    proxies = got && got[PROXY_KEY] && typeof got[PROXY_KEY] === "object" ? got[PROXY_KEY] : {};
  } catch (e) {
    proxies = {};
  }
  shownSlots = PROXY_SLOTS.filter((s) => {
    const p = proxies[String(s)];
    return !!p && typeof p === "object" && !!(p.address || p.user || p.password);
  });
  try {
    const st = await askWith("proxyState");
    if (st && typeof st === "object") proxyState = { status: st.status || {}, active: st.active || 0 };
  } catch (e) {
    // pas de résultat connu
  }
  $("proxy-browser-note").textContent = t(IS_FIREFOX ? "proxyFirefoxNote" : "proxyChromeNote");
  renderProxies();
  checkProxyPermission();
  if (location.hash === "#proxies") $("proxies").scrollIntoView({ block: "start" });
}

// --- Démarrage ---------------------------------------------------------------------

localize();
// Ouverte dans un onglet par le site (proxy.settings) : plus large, centrée.
try {
  if (new URLSearchParams(location.search).get("tab") === "1") document.body.classList.add("tab");
} catch (e) {
  // fenêtre normale
}
$("session-text").textContent = t("sessionChecking");
$("diag").addEventListener("click", diagnose);
$("grant").addEventListener("click", grant);
$("proxy-add").addEventListener("click", addProxy);
$("proxy-grant").addEventListener("click", grantProxy);
$("open-twitch").addEventListener("click", () => {
  Promise.resolve(api.tabs.create({ url: "https://www.twitch.tv/login" })).catch(() => {});
  window.close();
});
// Fenêtre fermée avant l'enregistrement d'une frappe : enregistrée quand même.
window.addEventListener("pagehide", () => { flushProxySaves(); });
loadSettings();
checkPermissions();
showState();
loadProxies();
