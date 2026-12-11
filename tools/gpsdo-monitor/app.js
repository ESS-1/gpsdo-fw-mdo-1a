const GAP_SECONDS = 2;
const MAX_POINTS = 600;
const RENDER_INTERVAL_MS = 250;
const UNSET_S32_HEX = "7FFFFFFF";

const elements = {
  baudInput: document.getElementById("baudInput"),
  connectBtn: document.getElementById("connectBtn"),
  disconnectBtn: document.getElementById("disconnectBtn"),
  clearBtn: document.getElementById("clearBtn"),
  clearChartBtn: document.getElementById("clearChartBtn"),
  meanToggle: document.getElementById("meanToggle"),
  instantToggle: document.getElementById("instantToggle"),
  nmeaValidCount: document.getElementById("nmeaValidCount"),
  nmeaValidDetail: document.getElementById("nmeaValidDetail"),
  nmeaInvalidCount: document.getElementById("nmeaInvalidCount"),
  nmeaInvalidDetail: document.getElementById("nmeaInvalidDetail"),
  validCount: document.getElementById("validCount"),
  invalidCount: document.getElementById("invalidCount"),
  binaryValidCount: document.getElementById("binaryValidCount"),
  binaryValidDetail: document.getElementById("binaryValidDetail"),
  binaryInvalidCount: document.getElementById("binaryInvalidCount"),
  binaryInvalidDetail: document.getElementById("binaryInvalidDetail"),
  binaryProtocolValue: document.getElementById("binaryProtocolValue"),
  binaryProtocolDetail: document.getElementById("binaryProtocolDetail"),
  detectedModuleValue: document.getElementById("detectedModuleValue"),
  detectedModuleDetail: document.getElementById("detectedModuleDetail"),
  inputStatus: document.getElementById("inputStatus"),
  inputPortInfo: document.getElementById("inputPortInfo"),
  deviceStatus: document.getElementById("deviceStatus"),
  gpsStatus: document.getElementById("gpsStatus"),
  uptimeValue: document.getElementById("uptimeValue"),
  satValue: document.getElementById("satValue"),
  meanPpbValue: document.getElementById("meanPpbValue"),
  instPpbValue: document.getElementById("instPpbValue"),
  pwmValue: document.getElementById("pwmValue"),
  commErrorsValue: document.getElementById("commErrorsValue"),
  commErrorsDetail: document.getElementById("commErrorsDetail"),
  gapCount: document.getElementById("gapCount"),
  framesBody: document.getElementById("framesBody"),
  lastFrameAt: document.getElementById("lastFrameAt"),
  chart: document.getElementById("ppbChart")
};

const state = {
  latest: null,
  points: [],
  recent: [],
  serialPort: null,
  serialReader: null,
  serialWriter: null,
  serialActive: false,
  serialConnecting: false,
  baudRate: 115200,
  renderTimer: null,
  stats: makeStats()
};

function makeStats() {
  return {
    lines: 0,
    nmeaValid: 0,
    nmeaInvalid: 0,
    nonNmea: 0,
    valid: 0,
    invalid: 0,
    checksumBad: 0,
    casicValid: 0,
    casicInvalid: 0,
    ubxValid: 0,
    ubxInvalid: 0,
    lastCasicClassId: "",
    lastUbxClassId: "",
    nmeaModuleHint: null,
    nmeaHintReason: ""
  };
}

function resetData() {
  state.latest = null;
  state.points = [];
  state.recent = [];
  state.stats = makeStats();
  streamParser.reset();
  window.CasicProtocol?.sharedTracker?.reset();
  window.onGpsdoDataReset?.(true);
  window.satellitesOnDataReset?.();
}

function checksum(payload) {
  return window.GpsdoStream.nmeaChecksum(payload);
}

function hexByte(value) {
  return window.GpsdoStream.hexByte(value);
}

function parseHex(text, length) {
  if (text.length !== length || !/^[0-9A-Fa-f]+$/.test(text)) {
    return null;
  }
  return parseInt(text, 16);
}

function parseSignedPpbHundredths(text) {
  if (text.toUpperCase() === UNSET_S32_HEX) {
    return null;
  }
  const raw = parseHex(text, 8);
  if (raw === null) {
    return undefined;
  }
  const signed = raw >= 0x80000000 ? raw - 0x100000000 : raw;
  return signed / 100;
}

function parseNmeaFrame(line) {
  const start = line.indexOf("$");
  if (start < 0) {
    return { ok: false, reason: "not-nmea" };
  }
  const candidate = line.slice(start).trim();
  const match = candidate.match(/^\$([^*\r\n]+)\*([0-9A-Fa-f]{2})/);
  if (match === null) {
    return { ok: false, reason: "format" };
  }
  const payload = match[1];
  const expected = match[2].toUpperCase();
  const actual = hexByte(checksum(payload));
  if (actual !== expected) {
    return {
      ok: false,
      reason: "checksum",
      frame: match[0],
      payload
    };
  }
  return {
    ok: true,
    frame: match[0],
    payload
  };
}

function parsePgdosFrame(payload, frame) {
  const fields = payload.split(",");
  if (fields.length !== 8 || fields[0] !== "PGDOS") {
    return { ok: false, reason: "fields" };
  }
  const status = fields[1];
  const uptime = parseHex(fields[2], 8);
  const satellites = parseHex(fields[3], 2);
  const meanPpb = parseSignedPpbHundredths(fields[4]);
  const instantPpb = parseSignedPpbHundredths(fields[5]);
  const pwm = parseHex(fields[6], 4);
  const errorsRaw = fields[7];
  if (
    !/^[+WF][+NF]$/.test(status) ||
    uptime === null ||
    satellites === null ||
    meanPpb === undefined ||
    instantPpb === undefined ||
    pwm === null ||
    errorsRaw.length !== 6 ||
    !/^[0-9A-Fa-f]+$/.test(errorsRaw)
  ) {
    return { ok: false, reason: "fields" };
  }
  return {
    ok: true,
    data: {
      raw: frame,
      deviceStatus: status[0],
      gpsStatus: status[1],
      uptime,
      satellites,
      meanPpb,
      instantPpb,
      pwm,
      invalidGpsFrames: parseHex(errorsRaw.slice(0, 2), 2),
      gpsFifoOverflows: parseHex(errorsRaw.slice(2, 4), 2),
      pcCommFifoOverflows: parseHex(errorsRaw.slice(4, 6), 2),
      receivedAt: new Date()
    }
  };
}

function detectNmeaModuleHint(payload) {
  if (payload.startsWith("PCAS")) {
    state.stats.nmeaModuleHint = "ATGM336H";
    state.stats.nmeaHintReason = "PCAS NMEA frame";
    return;
  }
  if (/^G[PNLBA]TXT,/.test(payload)) {
    const upper = payload.toUpperCase();
    if (
      upper.includes("ATGM") ||
      upper.includes("AT6558") ||
      upper.includes("MA=CASIC") ||
      upper.includes("IC=AT") ||
      upper.includes("SW=URANUS") ||
      upper.includes("ICOFCHINA") ||
      upper.includes("ANTENNA OK") ||
      upper.includes("ANTENNA OPEN") ||
      upper.includes("ANTENNA SHORT")
    ) {
      state.stats.nmeaModuleHint = "ATGM336H";
      state.stats.nmeaHintReason = "CASIC TXT banner";
    } else if (upper.includes("U-BLOX") || upper.includes("UBLOX") || upper.includes("MOD=")) {
      state.stats.nmeaModuleHint = "U-BLOX";
      state.stats.nmeaHintReason = "u-blox TXT banner";
    }
  }
}

function handleLine(line) {
  const trimmed = line.trim();
  if (trimmed.length === 0) {
    return;
  }
  state.stats.lines += 1;

  if (typeof window.terminalReceiveLine === "function") {
    window.terminalReceiveLine(trimmed);
  } else {
    window.terminalReceiveText?.(`${trimmed}\n`);
  }

  const nmea = parseNmeaFrame(trimmed);
  if (!nmea.ok) {
    if (nmea.reason === "not-nmea") {
      state.stats.nonNmea += 1;
    } else {
      state.stats.nmeaInvalid += 1;
      if (nmea.reason === "checksum") {
        state.stats.checksumBad += 1;
      }
    }
    scheduleRender();
    return;
  }

  state.stats.nmeaValid += 1;
  detectNmeaModuleHint(nmea.payload);
  window.CasicProtocol?.sharedTracker?.feedNmeaPayload(nmea.payload);
  window.onGpsdoNmeaFrame?.(nmea.payload, nmea.frame, true);
  window.satellitesScheduleRender?.();

  if (!nmea.payload.startsWith("PGDOS,")) {
    scheduleRender();
    return;
  }

  const parsed = parsePgdosFrame(nmea.payload, nmea.frame);
  if (!parsed.ok) {
    state.stats.invalid += 1;
    scheduleRender();
    return;
  }

  state.stats.valid += 1;
  state.latest = parsed.data;
  state.points.push(parsed.data);
  state.recent.unshift(parsed.data);
  if (state.points.length > MAX_POINTS) {
    state.points.shift();
  }
  if (state.recent.length > 30) {
    state.recent.pop();
  }
  scheduleRender();
}

function handleBinaryFrame(frame) {
  if (frame.protocol === "CASIC") {
    if (frame.ok) {
      state.stats.casicValid += 1;
      state.stats.lastCasicClassId = `${hexByte(frame.cls)}:${hexByte(frame.id)}`;
    } else {
      state.stats.casicInvalid += 1;
    }
  } else if (frame.protocol === "UBX") {
    if (frame.ok) {
      state.stats.ubxValid += 1;
      state.stats.lastUbxClassId = `${hexByte(frame.cls)}:${hexByte(frame.id)}`;
    } else {
      state.stats.ubxInvalid += 1;
    }
  }

  window.terminalReceiveBinary?.(frame);
  const decoded = frame.protocol === "CASIC" ? window.CasicProtocol?.decodeBinaryFrame(frame) : null;
  if (decoded) {
    window.CasicProtocol?.sharedTracker?.feedBinaryDecoded(decoded);
  }
  window.onGpsdoBinaryFrame?.(frame, decoded);
  window.satellitesScheduleRender?.();
  scheduleRender();
}

const streamParser = window.GpsdoStream.createStreamParser({
  onNmeaLine: handleLine,
  onBinaryFrame: handleBinaryFrame
});

function feedBytes(bytes, finalChunk) {
  if (bytes && bytes.length > 0) {
    streamParser.push(bytes);
  }
  if (finalChunk) {
    streamParser.flush();
  }
  scheduleRender();
}

const serialTextEncoder = new TextEncoder();

function feedText(text, finalChunk) {
  const encoded = text ? serialTextEncoder.encode(text) : new Uint8Array(0);
  feedBytes(encoded, finalChunk);
}

function describeDeviceStatus(value) {
  if (value === "+") {
    return { label: "Normal", tone: "good" };
  }
  if (value === "W") {
    return { label: "Warmup", tone: "warn" };
  }
  return { label: "Fault", tone: "bad" };
}

function describeGpsStatus(value) {
  if (value === "+") {
    return { label: "Lock", tone: "good" };
  }
  if (value === "N") {
    return { label: "No lock", tone: "warn" };
  }
  return { label: "Fault", tone: "bad" };
}

function formatCounter(value) {
  return value === 0xff ? ">=255" : String(value);
}

function formatPpb(value) {
  return value === null ? "unset" : `${value.toFixed(2)} ppb`;
}

function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const rem = seconds % 86400;
  const hours = Math.floor(rem / 3600);
  const minutes = Math.floor((rem % 3600) / 60);
  const secs = rem % 60;
  const clock = [hours, minutes, secs].map((part) => String(part).padStart(2, "0")).join(":");
  return days > 0 ? `${seconds} s (${days} d ${clock})` : `${seconds} s (${clock})`;
}

function setStatusPill(element, status) {
  element.textContent = status.label;
  element.dataset.tone = status.tone;
}

const USB_VENDOR_NAMES = {
  0x0403: "FTDI",
  0x0483: "STMicroelectronics",
  0x067b: "Prolific",
  0x10c4: "Silicon Labs CP210x",
  0x1a86: "WCH CH34x",
  0x1d50: "OpenMoko",
  0x2341: "Arduino",
  0x2e8a: "Raspberry Pi",
  0x303a: "Espressif"
};

const USB_PRODUCT_NAMES = {
  "0483:5740": "STM32 Virtual COM Port",
  "10C4:EA60": "Silicon Labs CP210x UART",
  "1A86:7523": "WCH CH340 Serial",
  "1A86:55D4": "WCH CH9102 Serial",
  "0403:6001": "FTDI FT232R UART",
  "0403:6015": "FTDI FT231X UART"
};

function describeSerialPort(port) {
  if (!port || typeof port.getInfo !== "function") {
    return "";
  }
  const info = port.getInfo() || {};
  if (Number.isFinite(info.usbVendorId)) {
    const vid = info.usbVendorId.toString(16).toUpperCase().padStart(4, "0");
    const pid = Number.isFinite(info.usbProductId)
      ? info.usbProductId.toString(16).toUpperCase().padStart(4, "0")
      : "----";
    const key = `${vid}:${pid}`;
    const label = USB_PRODUCT_NAMES[key] || USB_VENDOR_NAMES[info.usbVendorId];
    return label ? `${label} · USB ${key}` : `USB ${key}`;
  }
  if (info.bluetoothServiceClassId) {
    return `Bluetooth (${info.bluetoothServiceClassId})`;
  }
  return "Serial / COM port";
}

function setInputStatus(text, portInfoText) {
  elements.inputStatus.textContent = text;
  if (elements.inputPortInfo) {
    if (portInfoText) {
      elements.inputPortInfo.textContent = portInfoText;
      elements.inputPortInfo.hidden = false;
    } else if (portInfoText !== undefined) {
      elements.inputPortInfo.textContent = "";
      elements.inputPortInfo.hidden = true;
    }
  }
}

function resolveBinarySummary() {
  const { casicValid, casicInvalid, ubxValid, ubxInvalid, nmeaValid, nmeaModuleHint, nmeaHintReason } = state.stats;
  const binaryValid = casicValid + ubxValid;
  const binaryInvalid = casicInvalid + ubxInvalid;

  let protocolLabel = "None";
  let protocolDetail = "Waiting for binary frames";
  let protocolTone = "";

  if (casicValid > 0 && ubxValid > 0) {
    protocolLabel = "CASIC + UBX";
    protocolDetail = `Last: 0x${state.stats.lastCasicClassId} / 0x${state.stats.lastUbxClassId}`;
    protocolTone = "tone-warn";
  } else if (casicValid > 0) {
    protocolLabel = "CASIC";
    protocolDetail = `0xBA 0xCE · last ${state.stats.lastCasicClassId}`;
    protocolTone = "tone-good";
  } else if (ubxValid > 0) {
    protocolLabel = "UBX";
    protocolDetail = `0xB5 0x62 · last ${state.stats.lastUbxClassId}`;
    protocolTone = "tone-good";
  } else if (binaryInvalid > 0) {
    protocolLabel = "Unverified";
    protocolDetail = "Only invalid binary headers/CRC";
    protocolTone = "tone-warn";
  }

  let moduleLabel = "--";
  let moduleDetail = state.serialActive ? "Listening on port..." : "No stream data";
  let moduleTone = "";

  if (casicValid > 0 && ubxValid > 0) {
    moduleLabel = "Mixed";
    moduleDetail = "Both CASIC & UBX frames seen";
    moduleTone = "tone-warn";
  } else if (casicValid > 0) {
    moduleLabel = "ATGM336H";
    moduleDetail = "Detected via CASIC binary";
    moduleTone = "tone-good";
  } else if (ubxValid > 0) {
    moduleLabel = "U-BLOX";
    moduleDetail = "Detected via UBX binary";
    moduleTone = "tone-good";
  } else if (nmeaModuleHint !== null) {
    moduleLabel = nmeaModuleHint;
    moduleDetail = `Detected via ${nmeaHintReason}`;
    moduleTone = "tone-good";
  } else if (nmeaValid > 0) {
    moduleLabel = "NMEA only";
    moduleDetail = "No binary or vendor TXT yet";
  }

  return {
    binaryValid,
    binaryInvalid,
    casicValid,
    casicInvalid,
    ubxValid,
    ubxInvalid,
    protocolLabel,
    protocolDetail,
    protocolTone,
    moduleLabel,
    moduleDetail,
    moduleTone
  };
}

function renderBinarySummary() {
  const info = resolveBinarySummary();
  elements.binaryValidCount.textContent = String(info.binaryValid);
  elements.binaryValidDetail.textContent = `CASIC: ${info.casicValid} · UBX: ${info.ubxValid}`;

  elements.binaryInvalidCount.textContent = String(info.binaryInvalid);
  elements.binaryInvalidCount.className = info.binaryInvalid > 0 ? "tone-bad" : "";
  elements.binaryInvalidDetail.textContent = `CASIC: ${info.casicInvalid} · UBX: ${info.ubxInvalid}`;

  elements.binaryProtocolValue.textContent = info.protocolLabel;
  elements.binaryProtocolValue.className = info.protocolTone;
  elements.binaryProtocolDetail.textContent = info.protocolDetail;

  elements.detectedModuleValue.textContent = info.moduleLabel;
  elements.detectedModuleValue.className = info.moduleTone;
  elements.detectedModuleDetail.textContent = info.moduleDetail;
}

function renderMetrics() {
  const latest = state.latest;
  const formatBad = Math.max(0, state.stats.nmeaInvalid - state.stats.checksumBad);

  elements.nmeaValidCount.textContent = String(state.stats.nmeaValid);
  if (elements.nmeaValidDetail) {
    elements.nmeaValidDetail.textContent = `Non-NMEA text: ${state.stats.nonNmea}`;
  }

  elements.nmeaInvalidCount.textContent = String(state.stats.nmeaInvalid);
  elements.nmeaInvalidCount.className = state.stats.nmeaInvalid > 0 ? "tone-bad" : "";
  if (elements.nmeaInvalidDetail) {
    elements.nmeaInvalidDetail.textContent = `CRC: ${state.stats.checksumBad} · Format: ${formatBad}`;
  }

  elements.validCount.textContent = String(state.stats.valid);
  elements.invalidCount.textContent = String(state.stats.invalid);
  elements.invalidCount.className = state.stats.invalid > 0 ? "tone-bad" : "";

  renderBinarySummary();

  if (latest === null) {
    elements.deviceStatus.textContent = "--";
    elements.gpsStatus.textContent = "--";
    elements.deviceStatus.removeAttribute("data-tone");
    elements.gpsStatus.removeAttribute("data-tone");
    elements.uptimeValue.textContent = "--";
    elements.satValue.textContent = "--";
    elements.meanPpbValue.textContent = "--";
    elements.instPpbValue.textContent = "--";
    elements.pwmValue.textContent = "--";
    elements.commErrorsValue.textContent = "--";
    elements.commErrorsValue.className = "";
    if (elements.commErrorsDetail) {
      elements.commErrorsDetail.textContent = "GPS CRC · GPS FIFO · PC FIFO";
      elements.commErrorsDetail.className = "summary-subtext";
    }
    elements.lastFrameAt.textContent = "No frame yet";
    return;
  }

  setStatusPill(elements.deviceStatus, describeDeviceStatus(latest.deviceStatus));
  setStatusPill(elements.gpsStatus, describeGpsStatus(latest.gpsStatus));
  elements.uptimeValue.textContent = formatUptime(latest.uptime);
  elements.satValue.textContent = String(latest.satellites);
  elements.meanPpbValue.textContent = formatPpb(latest.meanPpb);
  elements.instPpbValue.textContent = formatPpb(latest.instantPpb);
  elements.pwmValue.textContent = String(latest.pwm);

  const gpsCrcText = formatCounter(latest.invalidGpsFrames);
  const gpsFifoText = formatCounter(latest.gpsFifoOverflows);
  const pcFifoText = formatCounter(latest.pcCommFifoOverflows);
  const hasCommErr =
    latest.invalidGpsFrames > 0 ||
    latest.gpsFifoOverflows > 0 ||
    latest.pcCommFifoOverflows > 0;
  elements.commErrorsValue.textContent = [gpsCrcText, gpsFifoText, pcFifoText].join(" / ");
  elements.commErrorsValue.className = hasCommErr ? "tone-bad" : "";
  if (elements.commErrorsDetail) {
    elements.commErrorsDetail.textContent =
      `GPS CRC: ${gpsCrcText} · GPS FIFO: ${gpsFifoText} · PC FIFO: ${pcFifoText}`;
    elements.commErrorsDetail.className = hasCommErr ? "summary-subtext tone-bad" : "summary-subtext";
  }
  elements.lastFrameAt.textContent = latest.receivedAt.toLocaleTimeString();
}

function appendCell(row, text, className) {
  const cell = document.createElement("td");
  cell.textContent = text;
  if (className) {
    cell.className = className;
  }
  row.appendChild(cell);
}

function renderTable() {
  elements.framesBody.textContent = "";

  if (state.recent.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 8;
    cell.className = "empty-cell";
    cell.textContent = "No valid PGDOS frames";
    row.appendChild(cell);
    elements.framesBody.appendChild(row);
    return;
  }

  for (const frame of state.recent) {
    const row = document.createElement("tr");
    const hasErr =
      frame.invalidGpsFrames > 0 ||
      frame.gpsFifoOverflows > 0 ||
      frame.pcCommFifoOverflows > 0;
    appendCell(row, String(frame.uptime));
    appendCell(row, describeDeviceStatus(frame.deviceStatus).label);
    appendCell(row, describeGpsStatus(frame.gpsStatus).label);
    appendCell(row, String(frame.satellites));
    appendCell(row, formatPpb(frame.meanPpb));
    appendCell(row, formatPpb(frame.instantPpb));
    appendCell(row, String(frame.pwm));
    appendCell(
      row,
      [
        formatCounter(frame.invalidGpsFrames),
        formatCounter(frame.gpsFifoOverflows),
        formatCounter(frame.pcCommFifoOverflows)
      ].join(" / "),
      hasErr ? "tone-bad" : ""
    );
    elements.framesBody.appendChild(row);
  }
}

function resizeCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const width = Math.max(320, Math.floor(rect.width * dpr));
  const height = Math.max(220, Math.floor(rect.height * dpr));

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  return { width, height, dpr };
}

function drawEmptyChart(ctx, width, height, text, dpr) {
  ctx.fillStyle = "#f9fbfc";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#657384";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${14 * (dpr || 1)}px system-ui, sans-serif`;
  ctx.fillText(text, width / 2, height / 2);
}

function countGaps(points) {
  let gaps = 0;
  for (let i = 1; i < points.length; i += 1) {
    const dt = points[i].uptime - points[i - 1].uptime;
    if (dt <= 0 || dt > GAP_SECONDS) {
      gaps += 1;
    }
  }
  return gaps;
}

function paddedRange(values) {
  if (values.length === 0) {
    return null;
  }

  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    min -= 1;
    max += 1;
  }

  const padding = Math.max((max - min) * 0.12, 0.05);
  return {
    min: min - padding,
    max: max + padding
  };
}

function drawChart() {
  const canvas = elements.chart;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return;
  }
  const ctx = canvas.getContext("2d");
  const { width, height, dpr } = resizeCanvas(canvas);
  const showMean = elements.meanToggle.checked;
  const showInstant = elements.instantToggle.checked;
  elements.gapCount.textContent = `Pauses: ${countGaps(state.points)}`;
  const pad = {
    left: 64 * dpr,
    right: 64 * dpr,
    top: 18 * dpr,
    bottom: 36 * dpr
  };

  const meanValues = [];
  const instantValues = [];
  for (const point of state.points) {
    if (showMean && point.meanPpb !== null) {
      meanValues.push(point.meanPpb);
    }
    if (showInstant && point.instantPpb !== null) {
      instantValues.push(point.instantPpb);
    }
  }

  if (!showMean && !showInstant) {
    drawEmptyChart(ctx, width, height, "No chart selected", dpr);
    return;
  }

  if (state.points.length === 0) {
    drawEmptyChart(ctx, width, height, "Waiting for PGDOS frames", dpr);
    return;
  }

  if (meanValues.length === 0 && instantValues.length === 0) {
    drawEmptyChart(ctx, width, height, "PPB values are unset", dpr);
    return;
  }

  let xMin = state.points[0].uptime;
  let xMax = xMin;
  for (let i = 1; i < state.points.length; i += 1) {
    const u = state.points[i].uptime;
    if (u < xMin) xMin = u;
    if (u > xMax) xMax = u;
  }
  if (xMax <= xMin) {
    xMax = xMin + 1;
  }
  const meanRange = showMean ? paddedRange(meanValues) : null;
  const instantRange = showInstant ? paddedRange(instantValues) : null;
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const xFor = (uptime) => pad.left + ((uptime - xMin) / (xMax - xMin)) * plotW;
  const yForRange = (range) => (value) => pad.top + (1 - (value - range.min) / (range.max - range.min)) * plotH;

  ctx.fillStyle = "#f9fbfc";
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "#d8e0e8";
  ctx.lineWidth = 1 * dpr;
  ctx.fillStyle = "#657384";
  ctx.font = `${12 * dpr}px system-ui, sans-serif`;
  ctx.textBaseline = "middle";

  for (let i = 0; i <= 4; i += 1) {
    const y = pad.top + (plotH * i) / 4;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();

    if (meanRange !== null) {
      const meanValue = meanRange.max - ((meanRange.max - meanRange.min) * i) / 4;
      ctx.fillStyle = "#0f766e";
      ctx.textAlign = "right";
      ctx.fillText(meanValue.toFixed(2), pad.left - 8 * dpr, y);
    }

    if (instantRange !== null) {
      const instantValue = instantRange.max - ((instantRange.max - instantRange.min) * i) / 4;
      ctx.fillStyle = "rgba(37, 99, 235, 0.72)";
      ctx.textAlign = "left";
      ctx.fillText(instantValue.toFixed(2), width - pad.right + 8 * dpr, y);
    }
  }

  ctx.strokeStyle = "#d8e0e8";
  ctx.fillStyle = "#657384";
  ctx.textBaseline = "top";
  for (let i = 0; i <= 4; i += 1) {
    const x = pad.left + (plotW * i) / 4;
    const value = Math.round(xMin + ((xMax - xMin) * i) / 4);
    ctx.beginPath();
    ctx.moveTo(x, pad.top);
    ctx.lineTo(x, height - pad.bottom);
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillText(`${value}s`, x, height - pad.bottom + 9 * dpr);
  }

  if (instantRange !== null) {
    drawSeries(ctx, "instantPpb", "rgba(37, 99, 235, 0.48)", xFor, yForRange(instantRange), dpr);
  }
  if (meanRange !== null) {
    drawSeries(ctx, "meanPpb", "#0f766e", xFor, yForRange(meanRange), dpr);
  }
}

function drawSeries(ctx, key, color, xFor, yFor, dpr) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2 * dpr;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();

  let previous = null;
  let hasPath = false;

  for (const point of state.points) {
    const value = point[key];
    if (value === null) {
      previous = null;
      continue;
    }
    const x = xFor(point.uptime);
    const y = yFor(value);
    const dt = previous !== null ? point.uptime - previous.uptime : 0;
    if (previous === null || dt <= 0 || dt > GAP_SECONDS) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
    previous = point;
    hasPath = true;
  }

  if (hasPath) {
    ctx.stroke();
  }
}

function render() {
  if (state.renderTimer !== null) {
    window.clearTimeout(state.renderTimer);
    state.renderTimer = null;
  }
  renderMetrics();
  renderTable();
  drawChart();
}

function scheduleRender() {
  if (state.renderTimer !== null) {
    return;
  }
  state.renderTimer = window.setTimeout(() => {
    state.renderTimer = null;
    render();
  }, RENDER_INTERVAL_MS);
}

async function connectSerial() {
  if (!("serial" in navigator)) {
    setInputStatus("Web Serial unavailable", "");
    window.terminalSetConnectionStatus?.(false, "Web Serial unavailable", "");
    window.onGpsdoConnectionChange?.(false, "Web Serial unavailable");
    return;
  }
  if (state.serialActive || state.serialConnecting) {
    return;
  }

  state.serialConnecting = true;
  elements.connectBtn.disabled = true;

  try {
    const parsedBaud = Math.round(Number(elements.baudInput.value));
    const baudRate = Number.isFinite(parsedBaud) && parsedBaud >= 300 && parsedBaud <= 4000000 ? parsedBaud : 115200;
    elements.baudInput.value = String(baudRate);
    state.baudRate = baudRate;
    state.serialPort = await navigator.serial.requestPort();
    await state.serialPort.open({ baudRate });
    state.serialReader = state.serialPort.readable.getReader();
    state.serialWriter = state.serialPort.writable.getWriter();
    state.serialActive = true;
    state.serialConnecting = false;
    const portInfoText = describeSerialPort(state.serialPort);
    const connLabel = `Connected @ ${baudRate}`;
    const fullConnLabel = portInfoText ? `${connLabel} · ${portInfoText}` : connLabel;
    streamParser.reset();
    elements.connectBtn.disabled = true;
    elements.disconnectBtn.disabled = false;
    setInputStatus(connLabel, portInfoText);
    window.terminalSetConnectionStatus?.(true, connLabel, portInfoText);
    window.onGpsdoConnectionChange?.(true, fullConnLabel);
    window.satellitesOnConnectionChange?.(true);
    render();
    readSerialLoop();
  } catch (error) {
    state.serialConnecting = false;
    if (state.serialPort || state.serialReader || state.serialWriter || state.serialActive) {
      await closeSerial();
    } else {
      elements.connectBtn.disabled = false;
    }
    setInputStatus(error.name === "NotFoundError" ? "Serial not selected" : "Serial error", "");
    window.terminalSetConnectionStatus?.(false, "Disconnected", "");
    window.onGpsdoConnectionChange?.(false, "Disconnected");
    window.satellitesOnConnectionChange?.(false);
  }
}

async function readSerialLoop() {
  try {
    while (state.serialActive && state.serialReader !== null) {
      const result = await state.serialReader.read();
      if (result.done) {
        streamParser.flush();
        break;
      }
      if (result.value && result.value.length > 0) {
        feedBytes(result.value, false);
      }
    }
  } catch (error) {
    if (state.serialActive) {
      setInputStatus("Serial read error", "");
      window.terminalSetConnectionStatus?.(false, "Read error", "");
      window.onGpsdoConnectionChange?.(false, "Read error");
      window.satellitesOnConnectionChange?.(false);
    }
  } finally {
    await closeSerial();
  }
}

async function closeSerial() {
  const reader = state.serialReader;
  const writer = state.serialWriter;
  const port = state.serialPort;
  state.serialActive = false;
  state.serialConnecting = false;
  state.serialReader = null;
  state.serialWriter = null;
  state.serialPort = null;

  if (reader !== null) {
    try {
      await reader.cancel();
    } catch (error) {
      // The reader may already be closed by the stream.
    }
    try {
      reader.releaseLock();
    } catch (error) {
      // Some browsers release the lock during cancel.
    }
  }
  if (writer !== null) {
    try {
      writer.releaseLock();
    } catch (error) {
      // The writer may already be released.
    }
  }
  if (port !== null) {
    try {
      await port.close();
    } catch (error) {
      // The port may already be closed after an unplug or read error.
    }
  }

  elements.connectBtn.disabled = false;
  elements.disconnectBtn.disabled = true;
  if (elements.inputStatus.textContent.startsWith("Connected")) {
    setInputStatus("Disconnected", "");
  } else if (elements.inputPortInfo) {
    elements.inputPortInfo.textContent = "";
    elements.inputPortInfo.hidden = true;
  }
  window.terminalSetConnectionStatus?.(false, "Disconnected", "");
  window.onGpsdoConnectionChange?.(false, "Disconnected");
  window.satellitesOnConnectionChange?.(false);
  render();
}

window.gpsdoSerialIsConnected = function gpsdoSerialIsConnected() {
  return state.serialActive && state.serialWriter !== null;
};

window.gpsdoSerialWrite = async function gpsdoSerialWrite(text) {
  if (!window.gpsdoSerialIsConnected()) {
    throw new Error("Serial port is not connected");
  }
  await state.serialWriter.write(serialTextEncoder.encode(text));
};

window.gpsdoSerialWriteBytes = async function gpsdoSerialWriteBytes(bytes) {
  if (!window.gpsdoSerialIsConnected()) {
    throw new Error("Serial port is not connected");
  }
  const payload = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  await state.serialWriter.write(payload);
};

window.gpsdoFeedTestBytes = function gpsdoFeedTestBytes(bytes, finalChunk) {
  feedBytes(bytes, Boolean(finalChunk));
};

window.gpsdoFeedTestText = function gpsdoFeedTestText(text, finalChunk) {
  feedText(text, Boolean(finalChunk));
};

window.gpsdoGetStats = function gpsdoGetStats() {
  return { ...state.stats, binarySummary: resolveBinarySummary() };
};

elements.connectBtn.addEventListener("click", connectSerial);
elements.disconnectBtn.addEventListener("click", closeSerial);

elements.clearBtn.addEventListener("click", () => {
  resetData();
  if (state.serialActive) {
    setInputStatus(`Connected @ ${state.baudRate}`);
  } else {
    setInputStatus("Disconnected", "");
  }
  render();
});

elements.clearChartBtn.addEventListener("click", () => {
  state.points = [];
  drawChart();
});

elements.meanToggle.addEventListener("change", drawChart);
elements.instantToggle.addEventListener("change", drawChart);
window.addEventListener("resize", drawChart);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    render();
  }
});

document.querySelectorAll(".tab-button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".tab-button").forEach((item) => {
      item.classList.toggle("active", item === button);
    });
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === button.dataset.tabTarget);
    });
    if (button.dataset.tabTarget === "monitorTab") {
      drawChart();
    } else if (button.dataset.tabTarget === "terminalTab") {
      window.terminalFlushLog?.();
    }
    window.onGpsdoTabChange?.(button.dataset.tabTarget);
    window.satellitesOnTabChange?.(button.dataset.tabTarget);
  });
});

render();
