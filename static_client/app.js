const state = {
  config: null,
  status: null,
  runtime: null,
  account: null,
  theme: "dark",
  logSource: null,
  logLines: [],
  sessionUser: null,
  refreshTimer: null,
};

const THEME_STORAGE_KEY = "vnt_panel_theme";

const dom = {};

document.addEventListener("DOMContentLoaded", () => {
  collectDom();
  applyTheme(loadThemePreference(), { persist: false });
  bindEvents();
  init();
});

async function init() {
  await checkSession();
}

function collectDom() {
  Object.assign(dom, {
    loginOverlay: document.getElementById("loginOverlay"),
    loginForm: document.getElementById("loginForm"),
    loginUsername: document.getElementById("loginUsername"),
    loginPassword: document.getElementById("loginPassword"),
    loginError: document.getElementById("loginError"),
    logoutButton: document.getElementById("logoutButton"),
    themeToggleButton: document.getElementById("themeToggleButton"),
    themeModeText: document.getElementById("themeModeText"),
    sessionUser: document.getElementById("sessionUser"),
    toastStack: document.getElementById("toastStack"),
    refreshOverviewButton: document.getElementById("refreshOverviewButton"),
    reloadConfigButton: document.getElementById("reloadConfigButton"),
    refreshRuntimeButton: document.getElementById("refreshRuntimeButton"),
    refreshLogsButton: document.getElementById("refreshLogsButton"),
    saveStructuredButton: document.getElementById("saveStructuredButton"),
    saveStructuredRestartButton: document.getElementById("saveStructuredRestartButton"),
    saveRawButton: document.getElementById("saveRawButton"),
    saveRawRestartButton: document.getElementById("saveRawRestartButton"),
    saveAccountButton: document.getElementById("saveAccountButton"),
    resetRawButton: document.getElementById("resetRawButton"),
    rawEditor: document.getElementById("rawEditor"),
    logConsole: document.getElementById("logConsole"),
    clientsConsole: document.getElementById("clientsConsole"),
    routeConsole: document.getElementById("routeConsole"),
    streamState: document.getElementById("streamState"),
    serviceBadge: document.getElementById("serviceBadge"),
    serviceHeadline: document.getElementById("serviceHeadline"),
    serviceSubline: document.getElementById("serviceSubline"),
    metricVirtualIp: document.getElementById("metricVirtualIp"),
    metricConnectionStatus: document.getElementById("metricConnectionStatus"),
    metricPeerCount: document.getElementById("metricPeerCount"),
    metricElapsed: document.getElementById("metricElapsed"),
    navStatusDot: document.getElementById("navStatusDot"),
    navStatusText: document.getElementById("navStatusText"),
    serviceNameMini: document.getElementById("serviceNameMini"),
    configPathMini: document.getElementById("configPathMini"),
    summaryConfigPath: document.getElementById("summaryConfigPath"),
    summaryServiceName: document.getElementById("summaryServiceName"),
    summaryCtrlPort: document.getElementById("summaryCtrlPort"),
    summaryServerList: document.getElementById("summaryServerList"),
    metaActiveState: document.getElementById("metaActiveState"),
    metaSubState: document.getElementById("metaSubState"),
    metaLoadState: document.getElementById("metaLoadState"),
    metaActiveSince: document.getElementById("metaActiveSince"),
    metaConfigUpdatedAt: document.getElementById("metaConfigUpdatedAt"),
    metaCommand: document.getElementById("metaCommand"),
    runtimeVirtualIp: document.getElementById("runtimeVirtualIp"),
    runtimeConnectionStatus: document.getElementById("runtimeConnectionStatus"),
    runtimeNatType: document.getElementById("runtimeNatType"),
    runtimeRelayServer: document.getElementById("runtimeRelayServer"),
    runtimePublicIps: document.getElementById("runtimePublicIps"),
    runtimeLocalIp: document.getElementById("runtimeLocalIp"),
    runtimeCtrlPort: document.getElementById("runtimeCtrlPort"),
    accountUsername: document.getElementById("accountUsername"),
    accountPassword: document.getElementById("accountPassword"),
    accountPasswordConfirm: document.getElementById("accountPasswordConfirm"),
    accountCurrentUsername: document.getElementById("accountCurrentUsername"),
    accountFilePath: document.getElementById("accountFilePath"),
    accountUpdatedAt: document.getElementById("accountUpdatedAt"),
  });
}

function bindEvents() {
  dom.loginForm.addEventListener("submit", login);
  dom.logoutButton.addEventListener("click", () => runTask(logout));
  dom.themeToggleButton.addEventListener("click", toggleTheme);
  dom.refreshOverviewButton.addEventListener("click", () => runTask(refreshOverview));
  dom.reloadConfigButton.addEventListener("click", () => runTask(reloadConfigOnly));
  dom.refreshRuntimeButton.addEventListener("click", () => runTask(refreshRuntimeOnly));
  dom.refreshLogsButton.addEventListener("click", () => runTask(refreshLogsSnapshot));
  dom.saveStructuredButton.addEventListener("click", () => runTask(() => saveStructured(false)));
  dom.saveStructuredRestartButton.addEventListener("click", () => runTask(() => saveStructured(true)));
  dom.saveRawButton.addEventListener("click", () => runTask(() => saveRaw(false)));
  dom.saveRawRestartButton.addEventListener("click", () => runTask(() => saveRaw(true)));
  dom.saveAccountButton.addEventListener("click", () => runTask(saveAccountSettings));
  dom.resetRawButton.addEventListener("click", resetRawEditor);

  document.querySelectorAll("[data-service-action]").forEach((button) => {
    button.addEventListener("click", () => runTask(() => serviceAction(button.dataset.serviceAction)));
  });

  document.querySelectorAll("[data-scroll-target]").forEach((button) => {
    button.addEventListener("click", () => {
      document.getElementById(button.dataset.scrollTarget)?.scrollIntoView({ behavior: "smooth" });
    });
  });
}

async function checkSession() {
  try {
    const session = await api("/api/session", { allowUnauthorized: true });
    if (!session.authenticated) {
      showLoggedOut();
      return;
    }
    state.sessionUser = session.user;
    showLoggedIn();
    await loadOverview();
  } catch (error) {
    showToast(error.message, "error");
    showLoggedOut();
  }
}

async function login(event) {
  event.preventDefault();
  dom.loginError.textContent = "";
  try {
    await api("/api/login", {
      method: "POST",
      body: {
        username: dom.loginUsername.value.trim(),
        password: dom.loginPassword.value,
      },
    });
    state.sessionUser = dom.loginUsername.value.trim();
    showToast("登录成功，正在同步客户端控制台。");
    showLoggedIn();
    await loadOverview();
  } catch (error) {
    dom.loginError.textContent = error.message;
  }
}

async function logout() {
  try {
    await api("/api/logout", { method: "POST", body: {} });
  } finally {
    closeLogStream();
    clearInterval(state.refreshTimer);
    state.refreshTimer = null;
    showLoggedOut();
  }
}

function showLoggedIn() {
  dom.loginOverlay.classList.add("hidden");
  dom.sessionUser.textContent = state.sessionUser || "已登录";
}

function showLoggedOut() {
  dom.loginOverlay.classList.remove("hidden");
  dom.sessionUser.textContent = "未登录";
  dom.streamState.textContent = "未连接";
  dom.streamState.classList.add("offline");
}

function loadThemePreference() {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) || "dark";
  } catch (error) {
    return "dark";
  }
}

function applyTheme(theme, options = {}) {
  const normalized = theme === "light" ? "light" : "dark";
  state.theme = normalized;
  document.documentElement.setAttribute("data-theme", normalized);
  updateThemeUi();
  if (options.persist === false) {
    return;
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, normalized);
  } catch (error) {
    return;
  }
}

function updateThemeUi() {
  if (!dom.themeToggleButton || !dom.themeModeText) {
    return;
  }
  const dark = state.theme === "dark";
  dom.themeModeText.textContent = dark ? "深灰磨砂" : "暖白浅色";
  dom.themeToggleButton.textContent = dark ? "切换到浅色" : "切换到深色";
}

function toggleTheme() {
  const nextTheme = state.theme === "dark" ? "light" : "dark";
  applyTheme(nextTheme);
  showToast(nextTheme === "dark" ? "已切换到深灰磨砂主题。" : "已切换到浅色主题。");
}

async function loadOverview() {
  const overview = await api("/api/overview");
  renderMeta(overview.meta);
  renderStatus(overview.status);
  renderConfig(overview.config);
  renderRuntime(overview.runtime);
  renderAccount(overview.account);
  await refreshLogsSnapshot();
  connectLogStream();
  clearInterval(state.refreshTimer);
  state.refreshTimer = setInterval(refreshStatusSilently, 10000);
}

async function refreshOverview() {
  const overview = await api("/api/overview");
  renderMeta(overview.meta);
  renderStatus(overview.status);
  renderConfig(overview.config);
  renderRuntime(overview.runtime);
  renderAccount(overview.account);
  showToast("客户端面板数据已刷新。");
}

async function reloadConfigOnly() {
  const config = await api("/api/config");
  renderConfig(config);
  showToast("客户端配置已重新载入。");
}

async function refreshRuntimeOnly() {
  const runtime = await api("/api/runtime");
  renderRuntime(runtime);
  showToast("客户端运行态已刷新。");
}

async function refreshStatusSilently() {
  try {
    const [status, runtime] = await Promise.all([api("/api/status"), api("/api/runtime")]);
    renderStatus(status);
    renderRuntime(runtime);
  } catch (error) {
    setStreamState("状态刷新失败", true);
  }
}

async function refreshLogsSnapshot() {
  const payload = await api("/api/logs?lines=200");
  state.logLines = payload.lines.slice(-200);
  renderLogs();
}

async function runTask(task) {
  try {
    return await task();
  } catch (error) {
    showToast(error.message || "操作失败。", "error");
    return null;
  }
}

async function serviceAction(action) {
  if (action === "stop" && !window.confirm("确定要停止客户端服务吗？")) {
    return;
  }
  const payload = await api("/api/service", {
    method: "POST",
    body: { action },
  });
  renderStatus(payload.status);
  if (payload.runtime) {
    renderRuntime(payload.runtime);
  }
  showToast(payload.message);
  await refreshLogsSnapshot();
}

async function saveStructured(restart) {
  const body = collectStructuredPayload();
  body.restart = restart;
  const payload = await api("/api/config/structured", {
    method: "PUT",
    body,
  });
  renderStatus(payload.status);
  renderConfig(payload.config);
  renderRuntime(payload.runtime);
  showToast(restart ? "客户端配置已保存并重启。" : "客户端配置已保存。");
}

async function saveRaw(restart) {
  const payload = await api("/api/config/raw", {
    method: "PUT",
    body: {
      raw: dom.rawEditor.value,
      restart,
    },
  });
  renderStatus(payload.status);
  renderConfig(payload.config);
  renderRuntime(payload.runtime);
  showToast(restart ? "TOML 已保存并重启客户端。" : "TOML 已保存。");
}

async function saveAccountSettings() {
  const payload = await api("/api/settings/account", {
    method: "PUT",
    body: {
      username: dom.accountUsername.value.trim(),
      password: dom.accountPassword.value,
      confirm_password: dom.accountPasswordConfirm.value,
    },
  });
  renderAccount(payload.account);
  state.sessionUser = payload.account.username;
  dom.sessionUser.textContent = payload.account.username;
  dom.accountPassword.value = "";
  dom.accountPasswordConfirm.value = "";
  showToast(payload.message);
}

function collectStructuredPayload() {
  return {
    network_code: valueOf("networkCode"),
    server: splitLines(valueOf("serverList")),
    ip: valueOf("customIp"),
    password: valueOf("password"),
    cert_mode: valueOf("certMode"),
    device_name: valueOf("deviceName"),
    device_id: valueOf("deviceId"),
    tun_name: valueOf("tunName"),
    ctrl_port: Number(valueOf("ctrlPort") || 0),
    mtu: Number(valueOf("mtu") || 0),
    rtx: checked("rtx"),
    compress: checked("compress"),
    fec: checked("fec"),
    no_punch: checked("noPunch"),
    no_nat: checked("noNat"),
    no_tun: checked("noTun"),
    allow_mapping: checked("allowMapping"),
    input: splitLines(valueOf("inputList")),
    output: splitLines(valueOf("outputList")),
    udp_stun: splitLines(valueOf("udpStunList")),
    tcp_stun: splitLines(valueOf("tcpStunList")),
    port_mapping: splitLines(valueOf("portMappingList")),
  };
}

function renderMeta(meta) {
  dom.serviceNameMini.textContent = meta.service_name;
  dom.configPathMini.textContent = meta.config_path;
  dom.summaryConfigPath.textContent = meta.config_path;
  dom.summaryServiceName.textContent = meta.service_name;
}

function renderAccount(account) {
  state.account = account;
  if (!account) {
    return;
  }
  dom.accountUsername.value = account.username || "";
  dom.accountCurrentUsername.textContent = account.username || "-";
  dom.accountFilePath.textContent = account.credentials_path || "-";
  dom.accountUpdatedAt.textContent = account.updated_at || "-";
}

function renderStatus(status) {
  state.status = status;
  const active = status.is_active;
  dom.serviceBadge.textContent = active ? "Active" : status.active_state || "Inactive";
  dom.serviceBadge.className = `status-badge ${active ? "active" : "inactive"}`;
  dom.serviceHeadline.textContent = active ? "VNT 客户端正在运行" : "VNT 客户端当前未运行";
  dom.serviceSubline.textContent = status.description || "未检测到额外描述信息。";
  dom.metricElapsed.textContent = status.process?.elapsed || "-";
  dom.navStatusText.textContent = active ? "客户端运行中" : "客户端未运行";
  dom.navStatusDot.className = `dot ${active ? "active" : "inactive"}`;
  dom.metaActiveState.textContent = status.active_state || "-";
  dom.metaSubState.textContent = status.sub_state || "-";
  dom.metaLoadState.textContent = status.load_state || "-";
  dom.metaActiveSince.textContent = status.active_since || "-";
  dom.metaCommand.textContent = status.process?.command || "-";
}

function renderConfig(config) {
  state.config = config;
  const structured = config.structured;
  document.getElementById("networkCode").value = structured.network_code || "";
  document.getElementById("serverList").value = (structured.server || []).join("\n");
  document.getElementById("customIp").value = structured.ip || "";
  document.getElementById("password").value = structured.password || "";
  document.getElementById("certMode").value = structured.cert_mode || "skip";
  document.getElementById("deviceName").value = structured.device_name || "";
  document.getElementById("deviceId").value = structured.device_id || "";
  document.getElementById("tunName").value = structured.tun_name || "";
  document.getElementById("ctrlPort").value = structured.ctrl_port ?? "";
  document.getElementById("mtu").value = structured.mtu ?? "";
  document.getElementById("inputList").value = (structured.input || []).join("\n");
  document.getElementById("outputList").value = (structured.output || []).join("\n");
  document.getElementById("udpStunList").value = (structured.udp_stun || []).join("\n");
  document.getElementById("tcpStunList").value = (structured.tcp_stun || []).join("\n");
  document.getElementById("portMappingList").value = (structured.port_mapping || []).join("\n");
  document.getElementById("rtx").checked = Boolean(structured.rtx);
  document.getElementById("compress").checked = Boolean(structured.compress);
  document.getElementById("fec").checked = Boolean(structured.fec);
  document.getElementById("noPunch").checked = Boolean(structured.no_punch);
  document.getElementById("noNat").checked = Boolean(structured.no_nat);
  document.getElementById("noTun").checked = Boolean(structured.no_tun);
  document.getElementById("allowMapping").checked = Boolean(structured.allow_mapping);
  dom.rawEditor.value = config.raw || "";
  dom.metaConfigUpdatedAt.textContent = config.updated_at || "-";
  dom.summaryCtrlPort.textContent = structured.ctrl_port ?? "-";
  dom.summaryServerList.textContent = (structured.server || []).join(" / ") || "-";
}

function renderRuntime(runtime) {
  state.runtime = runtime;
  if (!runtime || !runtime.available) {
    const reason = runtime?.error || "客户端尚未提供运行态。";
    dom.metricVirtualIp.textContent = "-";
    dom.metricConnectionStatus.textContent = "Unavailable";
    dom.metricPeerCount.textContent = "-";
    dom.runtimeVirtualIp.textContent = "-";
    dom.runtimeConnectionStatus.textContent = reason;
    dom.runtimeNatType.textContent = "-";
    dom.runtimeRelayServer.textContent = "-";
    dom.runtimePublicIps.textContent = "-";
    dom.runtimeLocalIp.textContent = "-";
    dom.runtimeCtrlPort.textContent = runtime?.ctrl_port ?? "-";
    dom.clientsConsole.textContent = reason;
    dom.routeConsole.textContent = reason;
    return;
  }
  const device = runtime.device || {};
  dom.metricVirtualIp.textContent = device.virtual_ip || "-";
  dom.metricConnectionStatus.textContent = device.connection_status || "-";
  dom.metricPeerCount.textContent = runtime.peer_count ?? "-";
  dom.runtimeVirtualIp.textContent = device.virtual_ip || "-";
  dom.runtimeConnectionStatus.textContent = device.connection_status || "-";
  dom.runtimeNatType.textContent = device.nat_type || "-";
  dom.runtimeRelayServer.textContent = device.relay_server || "-";
  dom.runtimePublicIps.textContent = device.public_ips || "-";
  dom.runtimeLocalIp.textContent = device.local_ip || "-";
  dom.runtimeCtrlPort.textContent = runtime.ctrl_port ?? "-";
  dom.clientsConsole.textContent = runtime.clients_text || "暂无客户端信息";
  dom.routeConsole.textContent = runtime.route_text || "暂无路由信息";
}

function resetRawEditor() {
  if (!state.config) {
    return;
  }
  dom.rawEditor.value = state.config.raw || "";
  showToast("高级编辑器已恢复到服务器当前版本。");
}

function renderLogs() {
  dom.logConsole.textContent = state.logLines.join("\n");
  dom.logConsole.scrollTop = dom.logConsole.scrollHeight;
}

function connectLogStream() {
  closeLogStream();
  const source = new EventSource("/api/logs/stream?lines=40");
  state.logSource = source;
  setStreamState("流连接中", false);

  source.onmessage = (event) => {
    const payload = JSON.parse(event.data);
    if (!payload.line) {
      return;
    }
    state.logLines.push(payload.line);
    if (state.logLines.length > 400) {
      state.logLines = state.logLines.slice(-400);
    }
    renderLogs();
  };

  source.onerror = () => {
    setStreamState("流连接中断，等待重连", true);
  };
}

function closeLogStream() {
  if (state.logSource) {
    state.logSource.close();
    state.logSource = null;
  }
}

function setStreamState(text, offline) {
  dom.streamState.textContent = text;
  dom.streamState.classList.toggle("offline", offline);
}

function splitLines(value) {
  return value
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function valueOf(id) {
  return document.getElementById(id).value.trim();
}

function checked(id) {
  return document.getElementById(id).checked;
}

async function api(url, options = {}) {
  const { allowUnauthorized = false, method = "GET", body } = options;
  const response = await fetch(url, {
    method,
    headers: {
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    credentials: "same-origin",
  });
  if (response.status === 401 && allowUnauthorized) {
    return { authenticated: false };
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || "请求失败。");
  }
  return payload;
}

function showToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  dom.toastStack.appendChild(toast);
  window.setTimeout(() => {
    toast.remove();
  }, 3200);
}
