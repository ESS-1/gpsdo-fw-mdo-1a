(function () {
  const DEFAULT_MAX_LOG_ENTRIES = 1200;
  const LOG_LIMIT_STORAGE_KEY = "gpsdoTerminalLogLimit";
  const LOG_FLUSH_MS = 250;

  const CASIC_MESSAGE_NAMES = {
    "01:00": "NAV-STATUS",
    "01:01": "NAV-DOP",
    "01:02": "NAV-SOL",
    "01:03": "NAV-PV",
    "01:10": "NAV-TIMEUTC",
    "01:11": "NAV-CLOCK",
    "01:20": "NAV-GPSINFO",
    "01:21": "NAV-BDSINFO",
    "01:22": "NAV-GLINFO",
    "02:00": "TIM-TP",
    "03:10": "RXM-MEASX",
    "03:11": "RXM-SVPOS",
    "05:00": "ACK-NAK",
    "05:01": "ACK-ACK",
    "06:00": "CFG-PRT",
    "06:01": "CFG-MSG",
    "06:02": "CFG-RST",
    "06:03": "CFG-TP",
    "06:04": "CFG-RATE",
    "06:05": "CFG-CFG",
    "06:06": "CFG-TMODE",
    "06:07": "CFG-NAVX",
    "06:08": "CFG-GROUP",
    "08:00": "MSG-BDSUTC",
    "08:01": "MSG-BDSION",
    "08:02": "MSG-BDSEPH",
    "08:05": "MSG-GPSUTC",
    "08:06": "MSG-GPSION",
    "08:07": "MSG-GPSEPH",
    "08:08": "MSG-GLNEPH",
    "0A:04": "MON-VER",
    "0A:09": "MON-HW",
    "4E:00": "NMEA-GGA",
    "4E:01": "NMEA-GLL",
    "4E:02": "NMEA-GSA",
    "4E:03": "NMEA-GSV",
    "4E:04": "NMEA-RMC",
    "4E:05": "NMEA-VTG",
    "4E:07": "NMEA-GST",
    "4E:08": "NMEA-ZDA",
    "4E:11": "NMEA-TXT",
    "4E:12": "NMEA-LPS",
    "4E:13": "NMEA-DHV",
    "4E:16": "NMEA-UTC"
  };

  const UBX_MESSAGE_NAMES = {
    "01:01": "NAV-POSECEF",
    "01:02": "NAV-POSLLH",
    "01:03": "NAV-STATUS",
    "01:04": "NAV-DOP",
    "01:06": "NAV-SOL",
    "01:07": "NAV-PVT",
    "01:21": "NAV-TIMEUTC",
    "01:30": "NAV-SVINFO",
    "01:35": "NAV-SAT",
    "05:00": "ACK-NAK",
    "05:01": "ACK-ACK",
    "06:00": "CFG-PRT",
    "06:01": "CFG-MSG",
    "06:04": "CFG-RST",
    "06:08": "CFG-RATE",
    "06:09": "CFG-CFG",
    "06:3E": "CFG-GNSS",
    "0A:04": "MON-VER"
  };

  const elements = {
    loadHotStartBtn: document.getElementById("terminalLoadHotStartBtn"),
    loadPollPrtBtn: document.getElementById("terminalLoadPollPrtBtn"),
    clearLogBtn: document.getElementById("terminalClearLogBtn"),
    sendBtn: document.getElementById("terminalSendBtn"),
    commandMode: document.getElementById("terminalCommandMode"),
    commandInput: document.getElementById("terminalCommandInput"),
    commandLabel: document.getElementById("terminalCommandLabel"),
    previewText: document.getElementById("terminalPreviewText"),
    portStatus: document.getElementById("terminalPortStatus"),
    portDetail: document.getElementById("terminalPortDetail"),
    txStatus: document.getElementById("terminalTxStatus"),
    lineCount: document.getElementById("terminalLineCount"),
    binaryCount: document.getElementById("terminalBinaryCount"),
    modeStatus: document.getElementById("terminalModeStatus"),
    filterNmea: document.getElementById("terminalFilterNmea"),
    filterPgdos: document.getElementById("terminalFilterPgdos"),
    filterBinary: document.getElementById("terminalFilterBinary"),
    filterTx: document.getElementById("terminalFilterTx"),
    showHex: document.getElementById("terminalShowHex"),
    autoScroll: document.getElementById("terminalAutoScroll"),
    logLimit: document.getElementById("terminalLogLimit"),
    terminalTab: document.getElementById("terminalTab"),
    serialLog: document.getElementById("terminalSerialLog")
  };

  const state = {
    rxBuffer: "",
    lineCount: 0,
    binaryCount: 0,
    entries: [],
    maxEntries: DEFAULT_MAX_LOG_ENTRIES,
    dirty: false,
    logFlushTimer: null
  };

  function nowText() {
    return new Date().toLocaleTimeString();
  }

  function isConnected() {
    return window.gpsdoSerialIsConnected?.() === true;
  }

  function hexByte(value) {
    return window.GpsdoStream.hexByte(value);
  }

  function formatHex(bytes, maxBytes) {
    return window.GpsdoStream.formatHexBytes(bytes, maxBytes);
  }

  function describeBinaryMessage(protocol, cls, id) {
    const key = `${hexByte(cls)}:${hexByte(id)}`;
    const dict = protocol === "CASIC" ? CASIC_MESSAGE_NAMES : UBX_MESSAGE_NAMES;
    return dict[key] || `${protocol}-${key}`;
  }

  function summarizeBinaryPayload(frame) {
    if (!frame.ok) {
      return frame.reason === "checksum"
        ? `CRC bad (exp ${frame.expectedChecksum}, got ${frame.actualChecksum})`
        : `invalid length (${frame.length})`;
    }
    const clsId = `${hexByte(frame.cls)}:${hexByte(frame.id)}`;
    const p = frame.payload;
    if ((clsId === "05:01" || clsId === "05:00") && p.length >= 2) {
      const targetName = describeBinaryMessage(frame.protocol, p[0], p[1]);
      return `target=${targetName} (${hexByte(p[0])}:${hexByte(p[1])})`;
    }
    if (frame.protocol === "CASIC" && clsId === "06:00" && p.length >= 8) {
      const baud = (p[4] | (p[5] << 8) | (p[6] << 16) | (p[7] << 24)) >>> 0;
      const mask = p[1];
      return `port=${p[0]} proto=0x${hexByte(mask)} baud=${baud}`;
    }
    if (frame.protocol === "CASIC" && clsId === "06:01" && p.length >= 4) {
      const targetKey = `${hexByte(p[0])}:${hexByte(p[1])}`;
      const rate = p[2] | (p[3] << 8);
      return `msg=${describeBinaryMessage("CASIC", p[0], p[1])} (${targetKey}) rate=${rate}`;
    }
    if (frame.protocol === "CASIC" && clsId === "06:03" && p.length >= 12) {
      const interval = (p[0] | (p[1] << 8) | (p[2] << 16) | (p[3] << 24)) >>> 0;
      const width = (p[4] | (p[5] << 8) | (p[6] << 16) | (p[7] << 24)) >>> 0;
      return `interval=${interval} us width=${width} us en=${p[8]} pol=${p[9]}`;
    }
    if (frame.protocol === "CASIC" && clsId === "06:04" && p.length >= 2) {
      const interval = p[0] | (p[1] << 8);
      return `interval=${interval} ms`;
    }
    if (frame.protocol === "CASIC" && clsId === "06:05" && p.length >= 3) {
      const mask = p[0] | (p[1] << 8);
      const modes = ["clear", "save", "load"];
      return `mode=${modes[p[2]] || p[2]} mask=0x${hexByte(mask >> 8)}${hexByte(mask)}`;
    }
    if (frame.protocol === "CASIC" && clsId === "06:06" && p.length >= 40) {
      const dv = new DataView(p.buffer, p.byteOffset, p.byteLength);
      const svinDur = dv.getUint32(32, true);
      const svinVar = dv.getFloat32(36, true);
      return `mode=${p[0]} dur=${svinDur}s var=${Number.isFinite(svinVar) ? svinVar.toFixed(1) : "--"}`;
    }
    if (frame.protocol === "CASIC" && clsId === "06:07" && p.length >= 16) {
      const minElev = (p[11] << 24) >> 24;
      const navSys = p[13];
      let staticHoldPart = "";
      if (p.length >= 44) {
        const dv = new DataView(p.buffer, p.byteOffset, p.byteLength);
        const hold = dv.getFloat32(40, true);
        if (Number.isFinite(hold) && hold >= 0) {
          staticHoldPart = ` hold=${Number(hold.toFixed(2))}m/s`;
        }
      }
      return `dyModel=${p[4]} fixMode=${p[5]} minSV=${p[6]} minCNO=${p[8]} minElev=${minElev} navSys=0x${hexByte(navSys)}${staticHoldPart}`;
    }
    const posValidTag = (v) => {
      const names = ["NoFix", "Ext", "Est", "Hold", "DR", "Quick", "2D", "3D", "GNSS+DR"];
      return names[v] ? `${v}(${names[v]})` : String(v);
    };
    if (frame.protocol === "CASIC" && clsId === "01:00" && p.length >= 8) {
      const dv = new DataView(p.buffer, p.byteOffset, p.byteLength);
      const runTimeMs = dv.getUint32(0, true);
      const intervalMs = dv.getUint16(4, true);
      return `posValid=${posValidTag(p[6])} velValid=${p[7]} interval=${intervalMs}ms up=${(runTimeMs / 1000).toFixed(0)}s`;
    }
    if (frame.protocol === "CASIC" && clsId === "01:10" && p.length >= 22) {
      const dv = new DataView(p.buffer, p.byteOffset, p.byteLength);
      const msErr = dv.getFloat32(8, true);
      const ms = dv.getUint16(12, true);
      const year = dv.getUint16(14, true);
      const pad2 = (n) => String(n).padStart(2, "0");
      const pad3 = (n) => String(n).padStart(3, "0");
      const dateStr = `${year}-${pad2(p[16])}-${pad2(p[17])} ${pad2(p[18])}:${pad2(p[19])}:${pad2(p[20])}.${pad3(ms)}`;
      const errPart = Number.isFinite(msErr) ? ` msErr=${msErr.toFixed(2)}ms` : "";
      return `${dateStr} UTC valid=0x${hexByte(p[21])}${errPart}`;
    }
    if (frame.protocol === "CASIC" && (clsId === "01:20" || clsId === "01:21" || clsId === "01:22") && p.length >= 8) {
      return `view=${p[4]} fix=${p[5]}`;
    }
    if (frame.protocol === "CASIC" && clsId === "01:01" && p.length >= 28) {
      const dv = new DataView(p.buffer, p.byteOffset, p.byteLength);
      const pDop = dv.getFloat32(4, true);
      const hDop = dv.getFloat32(8, true);
      const vDop = dv.getFloat32(12, true);
      const tDop = dv.getFloat32(24, true);
      const fmt = (v) => (Number.isFinite(v) ? v.toFixed(1) : "--");
      return `p=${fmt(pDop)} h=${fmt(hDop)} v=${fmt(vDop)} t=${fmt(tDop)}`;
    }
    if (frame.protocol === "CASIC" && clsId === "01:02" && p.length >= 72) {
      const dv = new DataView(p.buffer, p.byteOffset, p.byteLength);
      const x = dv.getFloat64(24, true);
      const y = dv.getFloat64(32, true);
      const z = dv.getFloat64(40, true);
      const xyz = Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)
        ? ` X=${x.toFixed(0)} Y=${y.toFixed(0)} Z=${z.toFixed(0)}`
        : "";
      return `posValid=${posValidTag(p[4])} sv=${p[8]} (G:${p[9]} B:${p[10]} R:${p[11]})${xyz}`;
    }
    if (frame.protocol === "CASIC" && clsId === "01:03" && p.length >= 11) {
      let extra = "";
      if (p[4] >= 5 && p.length >= 68) {
        const dv = new DataView(p.buffer, p.byteOffset, p.byteLength);
        const lon = dv.getFloat64(16, true);
        const lat = dv.getFloat64(24, true);
        const v2d = dv.getFloat32(64, true);
        if (Number.isFinite(lat) && Number.isFinite(lon)) {
          extra = ` lat=${lat.toFixed(5)} lon=${lon.toFixed(5)}`;
        }
        if (Number.isFinite(v2d)) {
          extra += ` v2d=${v2d.toFixed(2)}m/s`;
        }
      }
      return `posValid=${posValidTag(p[4])} sys=0x${hexByte(p[6])} sv=${p[7]} (G:${p[8]} B:${p[9]} R:${p[10]})${extra}`;
    }
    if (frame.protocol === "CASIC" && clsId === "01:11" && p.length >= 16) {
      const dv = new DataView(p.buffer, p.byteOffset, p.byteLength);
      const freqBias = dv.getFloat32(4, true);
      const tAccVar = dv.getFloat32(8, true);
      const ppm = Number.isFinite(freqBias) ? (freqBias / 299792458) * 1e6 : 0;
      const tAccNs = Number.isFinite(tAccVar) && tAccVar >= 0 ? (Math.sqrt(tAccVar) / 299792458) * 1e9 : 0;
      return `drift=${ppm.toFixed(3)} ppm tAcc=${tAccNs.toFixed(1)} ns`;
    }
    if (frame.protocol === "CASIC" && clsId === "02:00" && p.length >= 20) {
      const dv = new DataView(p.buffer, p.byteOffset, p.byteLength);
      const qErrNs = dv.getFloat32(4, true) * 1e9;
      const tow = dv.getFloat64(8, true);
      const wn = dv.getUint16(16, true);
      return `qErr=${Number.isFinite(qErrNs) ? qErrNs.toFixed(2) : "--"} ns wn=${wn} tow=${Number.isFinite(tow) ? tow.toFixed(0) : "--"}`;
    }
    if (frame.protocol === "CASIC" && clsId === "0A:04" && p.length >= 32) {
      const dec = new TextDecoder("ascii");
      const sw = dec.decode(p.slice(0, 32)).split("\0")[0].trim();
      const hw = p.length >= 64 ? dec.decode(p.slice(32, 64)).split("\0")[0].trim() : "";
      return [hw, sw].filter(Boolean).join(" · ") || "OK";
    }
    return "OK";
  }

  function shouldShowEntry(entry) {
    const isTx = entry.direction && entry.direction.startsWith("TX");
    if (isTx) {
      return elements.filterTx.checked;
    }
    const isBinary =
      entry.kind === "binary" ||
      (entry.direction &&
        (entry.direction.includes("CASIC") || entry.direction.includes("UBX") || entry.direction.includes("BIN")));
    if (isBinary && !elements.filterBinary.checked) {
      return false;
    }
    const isPgdos = entry.kind === "pgdos" || (typeof entry.text === "string" && entry.text.startsWith("$PGDOS"));
    if (isPgdos && !elements.filterPgdos.checked) {
      return false;
    }
    const isNmea =
      entry.kind === "nmea" ||
      (!isBinary && !isPgdos && typeof entry.text === "string" && entry.text.startsWith("$"));
    if (isNmea && !elements.filterNmea.checked) {
      return false;
    }
    return true;
  }

  function renderLog() {
    const includeHex = elements.showHex.checked;
    const lines = [];
    for (const entry of state.entries) {
      if (!shouldShowEntry(entry)) {
        continue;
      }
      if (entry.hex && includeHex) {
        lines.push(`[${entry.time}] ${entry.direction} ${entry.text} | ${entry.hex}`);
      } else {
        lines.push(`[${entry.time}] ${entry.direction} ${entry.text}`);
      }
    }
    elements.serialLog.textContent = lines.length > 0 ? `${lines.join("\n")}\n` : "";
    if (elements.autoScroll.checked) {
      elements.serialLog.scrollTop = elements.serialLog.scrollHeight;
    }
  }

  function clampLogLimit(raw) {
    const num = Math.round(Number(raw));
    if (!Number.isFinite(num) || num < 100) return DEFAULT_MAX_LOG_ENTRIES;
    return Math.min(100000, num);
  }

  function applyLogLimit(newLimit, persist) {
    const limit = clampLogLimit(newLimit);
    state.maxEntries = limit;
    if (elements.logLimit) {
      const strVal = String(limit);
      const hasOpt = Array.from(elements.logLimit.options || []).some((o) => o.value === strVal);
      if (!hasOpt) {
        const opt = document.createElement("option");
        opt.value = strVal;
        opt.textContent = strVal;
        elements.logLimit.appendChild(opt);
      }
      elements.logLimit.value = strVal;
    }
    if (state.entries.length > limit) {
      state.entries.splice(0, state.entries.length - limit);
    }
    if (persist) {
      try {
        window.localStorage?.setItem(LOG_LIMIT_STORAGE_KEY, String(limit));
      } catch (_err) {
        // Ignore storage quota/private mode errors.
      }
    }
  }

  function pushEntry(kind, direction, text, hex) {
    state.entries.push({
      time: nowText(),
      kind,
      direction,
      text,
      hex: hex || ""
    });
    if (state.entries.length > state.maxEntries) {
      state.entries.splice(0, state.entries.length - state.maxEntries);
    }
    state.dirty = true;
    scheduleLogFlush();
  }

  function flushLog() {
    if (state.logFlushTimer !== null) {
      window.clearTimeout(state.logFlushTimer);
      state.logFlushTimer = null;
    }
    updateCounts();
    if (!state.dirty) {
      return;
    }
    if (elements.terminalTab && elements.terminalTab.classList && !elements.terminalTab.classList.contains("active")) {
      return;
    }
    state.dirty = false;
    renderLog();
  }

  function scheduleLogFlush() {
    if (state.logFlushTimer !== null) {
      return;
    }
    state.logFlushTimer = window.setTimeout(flushLog, LOG_FLUSH_MS);
  }

  function normalizeEscapes(text) {
    return text
      .replace(/\\r/g, "\r")
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, "\t");
  }

  function visibleEscapes(text) {
    return text
      .replace(/\r/g, "\\r")
      .replace(/\n/g, "\\n")
      .replace(/\t/g, "\\t");
  }

  function parseCasicHexInput(source) {
    const trimmed = source.trim();
    if (trimmed.length === 0) {
      return { ok: false, empty: true, error: "BA CE <len> <cls> <id> [payload] <ckSum>" };
    }
    const tokens = trimmed.replace(/[,;:]+/g, " ").split(/\s+/).filter(Boolean);
    const bytes = [];
    for (const token of tokens) {
      const clean = token.replace(/^0x/i, "");
      if (!/^[0-9A-Fa-f]{1,2}$/.test(clean)) {
        return { ok: false, empty: false, error: `Invalid hex byte: "${token}"` };
      }
      bytes.push(parseInt(clean, 16));
    }
    if (bytes.length < 2) {
      return { ok: false, empty: false, error: "Enter at least 2 bytes: <cls> <id> [payload...]" };
    }
    const cls = bytes[0];
    const id = bytes[1];
    const payload = bytes.slice(2);
    const packet = window.GpsdoStream.buildCasicPacket(cls, id, payload);
    return {
      ok: true,
      cls,
      id,
      payloadLength: payload.length,
      packet,
      preview: formatHex(packet)
    };
  }

  function buildCommand() {
    const mode = elements.commandMode.value;
    const source = elements.commandInput.value.trim();

    if (mode === "casic") {
      const parsed = parseCasicHexInput(source);
      return { mode, ...parsed };
    }

    if (source.length === 0) {
      return { mode, ok: false, empty: true, text: "" };
    }

    if (mode === "raw") {
      const command = normalizeEscapes(source);
      const text = command.endsWith("\n") ? command : `${command}\r\n`;
      return { mode, ok: true, empty: false, text };
    }

    const text = window.GpsdoStream.buildNmeaCommand(source);
    return { mode, ok: text.length > 0, empty: text.length === 0, text };
  }

  function updatePreview() {
    const mode = elements.commandMode.value;
    const built = buildCommand();

    elements.previewText.classList.remove("invalid");

    if (mode === "raw") {
      elements.commandLabel.textContent = "Raw command line";
      elements.commandInput.placeholder = "Example: $PCAS10,0*1C\\r\\n";
      elements.modeStatus.textContent = "Raw";
      elements.previewText.textContent = built.ok ? visibleEscapes(built.text) : "Raw text\\r\\n";
    } else if (mode === "casic") {
      elements.commandLabel.textContent = "CASIC class, ID & payload hex bytes";
      elements.commandInput.placeholder = "Example: 06 00  or  06 04 C8 00 00 00";
      elements.modeStatus.textContent = "CASIC Hex";
      if (built.empty) {
        elements.previewText.textContent = "BA CE <len> <cls> <id> [payload] <ckSum>";
      } else if (!built.ok) {
        elements.previewText.textContent = built.error;
        elements.previewText.classList.add("invalid");
      } else {
        elements.previewText.textContent = built.preview;
      }
    } else {
      elements.commandLabel.textContent = "NMEA payload";
      elements.commandInput.placeholder = "Example: PCAS10,0";
      elements.modeStatus.textContent = "Payload";
      elements.previewText.textContent = built.ok ? visibleEscapes(built.text) : "$...*CS\\r\\n";
    }

    elements.sendBtn.disabled = !isConnected() || !built.ok;
  }

  function setTxStatus(text, tone) {
    elements.txStatus.textContent = text;
    elements.txStatus.className = `result ${tone}`;
  }

  function setConnectionStatus(connected, label, detail) {
    let statusText = "";
    let detailText = "";

    if (detail !== undefined && detail !== null) {
      statusText = label || (connected ? "Connected" : "Disconnected");
      detailText = String(detail);
    } else if (label && typeof label === "string") {
      const dotIndex = label.indexOf(" · ");
      if (dotIndex !== -1) {
        statusText = label.slice(0, dotIndex).trim();
        detailText = label.slice(dotIndex + 3).trim();
      } else {
        statusText = label;
        detailText = "";
      }
    } else {
      statusText = connected ? "Connected" : "Disconnected";
      detailText = "";
    }

    if (elements.portStatus) {
      elements.portStatus.textContent = statusText;
    }
    if (elements.portDetail) {
      elements.portDetail.textContent = detailText;
    }
    if (connected) {
      setTxStatus("Ready", "neutral");
    }
    updatePreview();
  }

  function updateCounts() {
    elements.lineCount.textContent = String(state.lineCount + state.binaryCount);
    elements.binaryCount.textContent = `NMEA: ${state.lineCount} · Bin: ${state.binaryCount}`;
  }

  function handleLine(line) {
    const trimmed = String(line || "").trim();
    if (trimmed.length === 0) {
      return;
    }
    state.lineCount += 1;
    const kind = trimmed.startsWith("$PGDOS,") ? "pgdos" : "nmea";
    pushEntry(kind, "RX", trimmed);
  }

  function handleBinaryFrame(frame) {
    state.binaryCount += 1;
    const msgName = describeBinaryMessage(frame.protocol, frame.cls, frame.id);
    const key = `${hexByte(frame.cls)}:${hexByte(frame.id)}`;
    const summary = summarizeBinaryPayload(frame);
    const proto = frame.protocol || "CASIC";
    const direction = frame.ok ? `RX-${proto}` : `RX-${proto}-ERR`;
    const text = `${msgName} (${key}) len=${frame.length} ${summary}`;
    const hex = formatHex(frame.raw, 64);
    pushEntry("binary", direction, text, hex);
  }

  function feedReceivedText(text) {
    state.rxBuffer += text;
    const lines = state.rxBuffer.split(/\r?\n/);
    state.rxBuffer = lines.pop() || "";
    for (const line of lines) {
      handleLine(line);
    }
  }

  async function sendCommand() {
    const built = buildCommand();
    if (!isConnected() || !built.ok) {
      return;
    }

    try {
      if (built.mode === "casic") {
        await window.gpsdoSerialWriteBytes(built.packet);
        const msgName = describeBinaryMessage("CASIC", built.cls, built.id);
        pushEntry(
          "binary",
          "TX-CASIC",
          `${msgName} (${hexByte(built.cls)}:${hexByte(built.id)}) len=${built.packet.length - 10}`,
          built.preview
        );
      } else {
        await window.gpsdoSerialWrite(built.text);
        const isPgdos = built.text.startsWith("$PGDOS");
        pushEntry(isPgdos ? "pgdos" : "nmea", "TX", visibleEscapes(built.text));
      }
      setTxStatus(nowText(), "pass");
    } catch (error) {
      setTxStatus("Send failed", "fail");
      pushEntry("err", "ERR", "Send failed");
    }
  }

  function loadHotStartCommand() {
    elements.commandMode.value = "payload";
    elements.commandInput.value = "PCAS10,0";
    updatePreview();
  }

  function loadPollPrtCommand() {
    elements.commandMode.value = "casic";
    elements.commandInput.value = "06 00";
    updatePreview();
  }

  elements.sendBtn.addEventListener("click", sendCommand);
  elements.commandInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !elements.sendBtn.disabled) {
      event.preventDefault();
      sendCommand();
    }
  });
  elements.loadHotStartBtn.addEventListener("click", loadHotStartCommand);
  elements.loadPollPrtBtn.addEventListener("click", loadPollPrtCommand);
  elements.clearLogBtn.addEventListener("click", () => {
    if (state.logFlushTimer !== null) {
      window.clearTimeout(state.logFlushTimer);
      state.logFlushTimer = null;
    }
    state.entries = [];
    state.rxBuffer = "";
    state.lineCount = 0;
    state.binaryCount = 0;
    state.dirty = false;
    elements.serialLog.textContent = "";
    updateCounts();
  });

  [
    elements.filterNmea,
    elements.filterPgdos,
    elements.filterBinary,
    elements.filterTx,
    elements.showHex,
    elements.autoScroll
  ].forEach((el) => {
    el.addEventListener("change", renderLog);
  });

  if (elements.logLimit) {
    let savedLimit = null;
    try {
      savedLimit = window.localStorage?.getItem(LOG_LIMIT_STORAGE_KEY);
    } catch (_err) {
      savedLimit = null;
    }
    applyLogLimit(savedLimit || elements.logLimit.value || DEFAULT_MAX_LOG_ENTRIES, false);
    elements.logLimit.addEventListener("change", () => {
      applyLogLimit(elements.logLimit.value, true);
      renderLog();
    });
  }

  elements.commandMode.addEventListener("change", updatePreview);
  elements.commandInput.addEventListener("input", updatePreview);

  window.terminalReceiveLine = handleLine;
  window.terminalReceiveBinary = handleBinaryFrame;
  window.terminalReceiveText = feedReceivedText;
  window.terminalLogTx = (direction, text, hex) => {
    let dir = direction || "TX";
    if (dir === "TX-ATGM" || dir === "TX-BIN") {
      dir = hex ? "TX-CASIC" : "TX";
    }
    const isBin = dir.includes("CASIC") || dir.includes("UBX") || dir.includes("BIN") || Boolean(hex);
    const kind = isBin ? "binary" : (text && String(text).startsWith("$PGDOS") ? "pgdos" : "nmea");
    pushEntry(kind, dir, text, hex);
    setTxStatus(nowText(), "pass");
  };
  window.terminalSetConnectionStatus = setConnectionStatus;
  window.terminalFlushLog = flushLog;

  setConnectionStatus(isConnected(), isConnected() ? "Connected" : "Disconnected", "");
  updateCounts();
  updatePreview();
})();
