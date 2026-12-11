(function () {
  "use strict";

  const C = window.CasicProtocol;
  const S = window.GpsdoStream;

  const elements = {
    readBtn: document.getElementById("atgmReadBtn"),
    saveFlashBtn: document.getElementById("atgmSaveFlashBtn"),
    loadFlashBtn: document.getElementById("atgmLoadFlashBtn"),
    clearFlashBtn: document.getElementById("atgmClearFlashBtn"),
    versionValue: document.getElementById("atgmVersionValue"),
    fixSummary: document.getElementById("atgmFixSummary"),
    moduleMeta: document.getElementById("atgmModuleMeta"),
    protoSummary: document.getElementById("atgmProtoSummary"),
    portBaud: document.getElementById("atgmPortBaud"),
    constellationSummary: document.getElementById("atgmConstellationSummary"),
    constellationDetail: document.getElementById("atgmConstellationDetail"),
    cmdStatus: document.getElementById("atgmCmdStatus"),
    cmdDetail: document.getElementById("atgmCmdDetail"),
    baudWarning: document.getElementById("atgmBaudWarning"),
    nmeaWarning: document.getElementById("atgmNmeaWarning"),
    sysGps: document.getElementById("atgmSysGps"),
    sysBds: document.getElementById("atgmSysBds"),
    sysGlonass: document.getElementById("atgmSysGlonass"),
    sysGpsState: document.getElementById("atgmSysGpsState"),
    sysBdsState: document.getElementById("atgmSysBdsState"),
    sysGlonassState: document.getElementById("atgmSysGlonassState"),
    applySystemsPcasBtn: document.getElementById("atgmApplySystemsPcasBtn"),
    applySystemsCfgBtn: document.getElementById("atgmApplySystemsCfgBtn"),
    binOut: document.getElementById("atgmBinOut"),
    binIn: document.getElementById("atgmBinIn"),
    textOut: document.getElementById("atgmTextOut"),
    textIn: document.getElementById("atgmTextIn"),
    portBaudSelect: document.getElementById("atgmPortBaudSelect"),
    portBaudHint: document.getElementById("atgmPortBaudHint"),
    portPrtMeta: document.getElementById("atgmPortPrtMeta"),
    prtAdvDialog: document.getElementById("atgmPrtAdvDialog"),
    openPrtAdvBtn: document.getElementById("atgmOpenPrtAdvBtn"),
    closePrtAdvBtn: document.getElementById("atgmClosePrtAdvBtn"),
    prtAdvMeta: document.getElementById("atgmPrtAdvMeta"),
    prtAdvPortId: document.getElementById("atgmPrtAdvPortId"),
    prtAdvDataBits: document.getElementById("atgmPrtAdvDataBits"),
    prtAdvParity: document.getElementById("atgmPrtAdvParity"),
    prtAdvStopBits: document.getElementById("atgmPrtAdvStopBits"),
    prtAdvModePreview: document.getElementById("atgmPrtAdvModePreview"),
    prtAdvCachedInfo: document.getElementById("atgmPrtAdvCachedInfo"),
    applyPrtAdvBtn: document.getElementById("atgmApplyPrtAdvBtn"),
    resetPrtAdvDefaultBtn: document.getElementById("atgmResetPrtAdvDefaultBtn"),
    applyPrtBtn: document.getElementById("atgmApplyPrtBtn"),
    presetDualProtoBtn: document.getElementById("atgmPresetDualProtoBtn"),
    presetNmeaOnlyBtn: document.getElementById("atgmPresetNmeaOnlyBtn"),
    msgGrid: document.getElementById("atgmMsgGrid"),
    applyMsgBtn: document.getElementById("atgmApplyMsgBtn"),
    enableSvInfoBtn: document.getElementById("atgmEnableSvInfoBtn"),
    rateSelect: document.getElementById("atgmRateSelect"),
    applyRatePcasBtn: document.getElementById("atgmApplyRatePcasBtn"),
    applyRateCfgBtn: document.getElementById("atgmApplyRateCfgBtn"),
    applyPcas03Btn: document.getElementById("atgmApplyPcas03Btn"),
    presetGpsdoNmeaBtn: document.getElementById("atgmPresetGpsdoNmeaBtn"),
    dynModel: document.getElementById("atgmDynModel"),
    fixMode: document.getElementById("atgmFixMode"),
    minSvs: document.getElementById("atgmMinSvs"),
    maxSvs: document.getElementById("atgmMaxSvs"),
    minCno: document.getElementById("atgmMinCno"),
    minElev: document.getElementById("atgmMinElev"),
    iniFix3d: document.getElementById("atgmIniFix3d"),
    drLimit: document.getElementById("atgmDrLimit"),
    staticHold: document.getElementById("atgmStaticHold"),
    applyNavxBtn: document.getElementById("atgmApplyNavxBtn"),
    tpInterval: document.getElementById("atgmTpInterval"),
    tpWidth: document.getElementById("atgmTpWidth"),
    tpEnable: document.getElementById("atgmTpEnable"),
    tpPolar: document.getElementById("atgmTpPolar"),
    tpTimeRef: document.getElementById("atgmTpTimeRef"),
    tpTimeSource: document.getElementById("atgmTpTimeSource"),
    tpUserDelayNs: document.getElementById("atgmTpUserDelayNs"),
    applyTpBtn: document.getElementById("atgmApplyTpBtn"),
    tmodeMeta: document.getElementById("atgmTmodeMeta"),
    tmodeMode: document.getElementById("atgmTmodeMode"),
    tmodeSvinDur: document.getElementById("atgmTmodeSvinDur"),
    tmodeSvinVar: document.getElementById("atgmTmodeSvinVar"),
    tmodeFixedVar: document.getElementById("atgmTmodeFixedVar"),
    tmodeFixedX: document.getElementById("atgmTmodeFixedX"),
    tmodeFixedY: document.getElementById("atgmTmodeFixedY"),
    tmodeFixedZ: document.getElementById("atgmTmodeFixedZ"),
    tmodeFillEcefBtn: document.getElementById("atgmTmodeFillEcefBtn"),
    applyTmodeBtn: document.getElementById("atgmApplyTmodeBtn"),
    antennaBadge: document.getElementById("atgmAntennaBadge"),
    queryPcas06Btn: document.getElementById("atgmQueryPcas06Btn"),
    txtLog: document.getElementById("atgmTxtLog"),
    resetHotBtn: document.getElementById("atgmResetHotBtn"),
    resetWarmBtn: document.getElementById("atgmResetWarmBtn"),
    resetColdBtn: document.getElementById("atgmResetColdBtn"),
    resetFactoryBtn: document.getElementById("atgmResetFactoryBtn"),
    cfgResetHotBtn: document.getElementById("atgmCfgResetHotBtn"),
    cfgResetWarmBtn: document.getElementById("atgmCfgResetWarmBtn"),
    cfgResetColdBtn: document.getElementById("atgmCfgResetColdBtn"),
    cfgResetFactoryBtn: document.getElementById("atgmCfgResetFactoryBtn"),
    timingStreamState: document.getElementById("atgmTimingStreamState"),
    timingWarning: document.getElementById("atgmTimingWarning"),
    clkDriftValue: document.getElementById("atgmClkDriftValue"),
    clkDriftDetail: document.getElementById("atgmClkDriftDetail"),
    clkAccValue: document.getElementById("atgmClkAccValue"),
    clkAccDetail: document.getElementById("atgmClkAccDetail"),
    tpQerrValue: document.getElementById("atgmTpQerrValue"),
    tpQerrDetail: document.getElementById("atgmTpQerrDetail"),
    tpEpochValue: document.getElementById("atgmTpEpochValue"),
    tpEpochDetail: document.getElementById("atgmTpEpochDetail"),
    clkUtcValue: document.getElementById("atgmClkUtcValue"),
    clkUtcDetail: document.getElementById("atgmClkUtcDetail"),
    timeUtcValue: document.getElementById("atgmTimeUtcValue"),
    timeUtcDetail: document.getElementById("atgmTimeUtcDetail"),
    uptimeValue: document.getElementById("atgmUptimeValue"),
    uptimeDetail: document.getElementById("atgmUptimeDetail"),
    timingMsgValue: document.getElementById("atgmTimingMsgValue"),
    timingMsgDetail: document.getElementById("atgmTimingMsgDetail")
  };

  const tracker = C.sharedTracker || C.createGnssTracker();
  const msgRowsByKey = new Map();

  const state = {
    connected: false,
    connectedAt: 0,
    configuredSystems: null, // { gps, bds, glonass, source }
    cfgPrt: null,
    cfgPrts: {},
    cfgRate: null,
    cfgNavx: null,
    cfgTp: null,
    cfgTmode: null,
    cfgMsgRates: {},
    monVerUnsupported: false,
    cfgTmodeUnsupported: false,
    baudSelectTouched: false,
    pendingAck: null,
    pendingPoll: null,
    pendingTxt: null,
    nmeaMsgSyncedFromCfg: false,
    activeOpSeq: 0,
    activeOpBusy: false,
    readingSettings: false,
    clearFlashArmTimer: null,
    clearFlashArmed: false,
    factoryArmTimer: null,
    factoryArmed: false,
    cfgFactoryArmTimer: null,
    cfgFactoryArmed: false,
    renderTimer: null
  };

  function isConnected() {
    return window.gpsdoSerialIsConnected?.() === true;
  }

  const cardFeedback = new Map();
  document.querySelectorAll("[data-card-status]").forEach((container) => {
    const key = container.dataset.cardStatus;
    const badge = container.querySelector(".result");
    const detail = container.querySelector(".summary-subtext");
    if (key && badge && detail) {
      cardFeedback.set(key, { container, badge, detail });
    }
  });

  function setCardStatus(cardKey, label, tone, detail) {
    if (!cardKey) return;
    const entry = cardFeedback.get(cardKey);
    if (!entry) return;
    entry.container.hidden = false;
    entry.badge.textContent = label;
    entry.badge.className = `result ${tone || "neutral"}`;
    entry.detail.textContent = detail || "";
  }

  function clearCardStatuses() {
    for (const entry of cardFeedback.values()) {
      entry.container.hidden = true;
      entry.badge.textContent = "";
      entry.badge.className = "result neutral";
      entry.detail.textContent = "";
    }
  }

  function setCommandStatus(label, tone, detail, cardKey) {
    elements.cmdStatus.textContent = label;
    elements.cmdStatus.className = `result ${tone || "neutral"}`;
    if (detail !== undefined) {
      elements.cmdDetail.textContent = detail;
    }
    if (cardKey) {
      setCardStatus(cardKey, label, tone, detail);
    }
  }

  function updateButtonsEnabled() {
    const connected = isConnected();
    state.connected = connected;
    const disabled = !connected || state.activeOpBusy;
    const actionButtons = [
      elements.readBtn,
      elements.saveFlashBtn,
      elements.loadFlashBtn,
      elements.clearFlashBtn,
      elements.applySystemsPcasBtn,
      elements.applySystemsCfgBtn,
      elements.applyPrtBtn,
      elements.applyPrtAdvBtn,
      elements.presetDualProtoBtn,
      elements.presetNmeaOnlyBtn,
      elements.applyMsgBtn,
      elements.enableSvInfoBtn,
      elements.applyRatePcasBtn,
      elements.applyRateCfgBtn,
      elements.applyPcas03Btn,
      elements.presetGpsdoNmeaBtn,
      elements.applyNavxBtn,
      elements.applyTpBtn,
      elements.applyTmodeBtn,
      elements.tmodeFillEcefBtn,
      elements.queryPcas06Btn,
      elements.resetHotBtn,
      elements.resetWarmBtn,
      elements.resetColdBtn,
      elements.resetFactoryBtn,
      elements.cfgResetHotBtn,
      elements.cfgResetWarmBtn,
      elements.cfgResetColdBtn,
      elements.cfgResetFactoryBtn
    ];
    for (const btn of actionButtons) {
      if (btn) {
        btn.disabled = disabled;
      }
    }
  }

  function updateNmeaWarning() {
    const textOutOff = !elements.textOut.checked;
    const ggaBox = document.querySelector('[data-nmea-msg="GGA"]');
    const rmcBox = document.querySelector('[data-nmea-msg="RMC"]');
    const coreMissing = (ggaBox && !ggaBox.checked) || (rmcBox && !rmcBox.checked);
    elements.nmeaWarning.hidden = !(textOutOff || coreMissing);
  }

  function updateBaudWarning() {
    const activeBaud = state.cfgPrt && Number(state.cfgPrt.baudRate) > 0
      ? Number(state.cfgPrt.baudRate)
      : null;
    const selectedBaud = Number(elements.portBaudSelect.value) || 0;
    const activeLow = activeBaud !== null && activeBaud < 57600;
    const selectedLow = selectedBaud > 0 && selectedBaud < 57600;

    if (elements.baudWarning) {
      if (activeLow) {
        elements.baudWarning.textContent =
          `Low module baud rate (${activeBaud} bps): speeds below 57600 bps can cause packet drops and checksum errors under full NMEA + CASIC traffic. Increasing module UART baud to 57600 or 115200 bps in CFG-PRT is recommended.`;
        elements.baudWarning.hidden = false;
      } else {
        elements.baudWarning.textContent = "";
        elements.baudWarning.hidden = true;
      }
    }

    if (elements.portBaudHint) {
      if (activeLow) {
        elements.portBaudHint.textContent =
          `Active module baud (${activeBaud} bps) is below 57600 bps — 57600 or 115200 bps recommended to avoid frame errors.`;
        elements.portBaudHint.hidden = false;
      } else if ((state.cfgPrt || state.baudSelectTouched) && selectedLow) {
        elements.portBaudHint.textContent =
          `Selected ${selectedBaud} bps is below 57600 bps — 57600 or 115200 bps recommended to avoid frame errors.`;
        elements.portBaudHint.hidden = false;
      } else {
        elements.portBaudHint.textContent = "";
        elements.portBaudHint.hidden = true;
      }
    }
  }

  function setMsgRowRate(key, rateValue) {
    const entry = msgRowsByKey.get(key);
    const rate = clampInt(rateValue, 0, 255, 0);
    if (entry) {
      const enabled = rate > 0;
      entry.cb.checked = enabled;
      entry.row.classList.toggle("active", enabled);
      if (enabled) {
        entry.rateInput.value = String(rate);
      } else if (clampInt(entry.rateInput.value, 1, 255, 0) < 1) {
        entry.rateInput.value = "1";
      }
    }
    return rate;
  }

  function syncNmeaCheckboxFromCasicKey(key, rate) {
    const nmeaName = C.CASIC_NMEA_MSG_MAP?.[key];
    if (!nmeaName) return false;
    const nmeaCb = document.querySelector(`[data-nmea-msg="${nmeaName}"]`);
    if (!nmeaCb) return false;
    nmeaCb.checked = rate > 0;
    return true;
  }

  function buildMsgGrid() {
    elements.msgGrid.textContent = "";
    msgRowsByKey.clear();
    for (const msg of C.CASIC_NAV_MESSAGES) {
      const row = document.createElement("div");
      row.className = "msg-item";

      const cbId = `atgmMsgCb_${msg.key.replace(/[^a-zA-Z0-9]/g, "_")}`;
      const labelEl = document.createElement("label");
      labelEl.className = "msg-item-toggle";
      labelEl.setAttribute("for", cbId);

      const title = document.createElement("span");
      title.className = "msg-item-name";
      title.textContent = msg.name;

      const desc = document.createElement("span");
      desc.className = "msg-item-desc";
      desc.textContent = msg.desc;

      labelEl.appendChild(title);
      labelEl.appendChild(desc);

      const controls = document.createElement("div");
      controls.className = "msg-item-controls";

      const rateWrap = document.createElement("div");
      rateWrap.className = "msg-rate-wrap";

      const ratePrefix = document.createElement("span");
      ratePrefix.className = "msg-rate-prefix";
      ratePrefix.setAttribute("aria-hidden", "true");
      ratePrefix.textContent = "/";

      const rateInput = document.createElement("input");
      rateInput.type = "number";
      rateInput.min = "1";
      rateInput.max = "255";
      rateInput.step = "1";
      rateInput.value = "1";
      rateInput.className = "msg-rate-input";
      rateInput.setAttribute("aria-label", `${msg.name} divider`);
      rateInput.dataset.casicRateKey = msg.key;

      rateWrap.appendChild(ratePrefix);
      rateWrap.appendChild(rateInput);

      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.id = cbId;
      cb.className = "msg-enable-cb";
      cb.dataset.casicMsgKey = msg.key;
      cb.dataset.casicCls = String(msg.cls);
      cb.dataset.casicId = String(msg.id);

      cb.addEventListener("change", () => {
        const enabled = cb.checked;
        row.classList.toggle("active", enabled);
        if (enabled && clampInt(rateInput.value, 1, 255, 0) < 1) {
          rateInput.value = "1";
        }
        const effectiveRate = enabled ? clampInt(rateInput.value, 1, 255, 1) : 0;
        if (syncNmeaCheckboxFromCasicKey(msg.key, effectiveRate)) {
          updateNmeaWarning();
        }
      });

      rateInput.addEventListener("change", () => {
        rateInput.value = String(clampInt(rateInput.value, 1, 255, 1));
      });

      controls.appendChild(rateWrap);
      controls.appendChild(cb);
      row.appendChild(labelEl);
      row.appendChild(controls);
      elements.msgGrid.appendChild(row);
      msgRowsByKey.set(msg.key, { row, cb, rateInput });
    }
  }

  function resolvePendingAck(result) {
    const pending = state.pendingAck;
    if (!pending) return;
    state.pendingAck = null;
    if (pending.timer !== null) {
      window.clearTimeout(pending.timer);
    }
    pending.resolve(result);
  }

  function resolvePendingPoll(result) {
    const pending = state.pendingPoll;
    if (!pending) return;
    state.pendingPoll = null;
    if (pending.timer !== null) {
      window.clearTimeout(pending.timer);
    }
    if (pending.graceTimer !== null) {
      window.clearTimeout(pending.graceTimer);
    }
    pending.resolve(result);
  }

  function resolvePendingTxt(received) {
    const pending = state.pendingTxt;
    if (!pending) return;
    state.pendingTxt = null;
    if (pending.debounceTimer !== null) {
      window.clearTimeout(pending.debounceTimer);
    }
    if (pending.maxTimer !== null) {
      window.clearTimeout(pending.maxTimer);
    }
    pending.resolve(Boolean(received));
  }

  function cancelPendingWaiters() {
    resolvePendingAck({ sent: false, acked: null, status: "cancelled" });
    resolvePendingPoll({ sent: false, acked: null, dataReceived: false, status: "cancelled" });
    resolvePendingTxt(false);
  }

  function beginOperation(cardKey) {
    cancelPendingWaiters();
    state.activeOpSeq += 1;
    state.activeOpBusy = true;
    updateButtonsEnabled();
    const seq = state.activeOpSeq;
    return {
      seq,
      cardKey: cardKey || null,
      isCurrent: () => seq === state.activeOpSeq && isConnected(),
      setStatus: (label, tone, detail) => {
        if (seq === state.activeOpSeq) {
          setCommandStatus(label, tone, detail, cardKey || null);
        }
      },
      finish: () => {
        if (seq === state.activeOpSeq) {
          state.activeOpBusy = false;
          updateButtonsEnabled();
        }
      }
    };
  }

  async function writeNmeaRaw(command) {
    await window.gpsdoSerialWrite(command);
    window.terminalLogTx?.("TX", command.trim());
  }

  async function sendNmeaCommand(command, statusLabel, detail, cardKey) {
    if (!isConnected() || !command) {
      return false;
    }
    const op = beginOperation(cardKey);
    state.readingSettings = false;
    try {
      await writeNmeaRaw(command);
      op.setStatus(statusLabel || "Sent (NMEA)", "pass", detail || command.trim());
      return true;
    } catch (error) {
      op.setStatus("TX failed", "fail", error.message || "Write error");
      return false;
    } finally {
      op.finish();
    }
  }

  function sendCasicSetWaitAck(packet, cls, id, description, timeoutMs) {
    if (!isConnected() || !packet) {
      return Promise.resolve({ sent: false, acked: null, status: "disconnected" });
    }
    resolvePendingAck({ sent: false, acked: null, status: "superseded" });
    const targetKey = `${S.hexByte(cls)}:${S.hexByte(id)}`;
    return new Promise((resolve) => {
      const entry = {
        targetKey,
        timer: null,
        resolve
      };
      state.pendingAck = entry;
      entry.timer = window.setTimeout(() => {
        if (state.pendingAck === entry) {
          resolvePendingAck({ sent: true, acked: null, status: "timeout" });
        }
      }, timeoutMs || 3500);

      window.gpsdoSerialWriteBytes(packet)
        .then(() => {
          window.terminalLogTx?.(
            "TX-CASIC",
            `${description} (${targetKey})`,
            S.formatHexBytes(packet)
          );
        })
        .catch((error) => {
          if (state.pendingAck === entry) {
            resolvePendingAck({
              sent: false,
              acked: null,
              status: "tx_error",
              error: error.message || "Write error"
            });
          }
        });
    });
  }

  function sendCasicPollWaitAck(packet, cls, id, expectedType, label, timeoutMs) {
    if (!isConnected() || !packet) {
      return Promise.resolve({ sent: false, acked: null, dataReceived: false, status: "disconnected" });
    }
    resolvePendingPoll({ sent: false, acked: null, dataReceived: false, status: "superseded" });
    const targetKey = `${S.hexByte(cls)}:${S.hexByte(id)}`;
    return new Promise((resolve) => {
      const entry = {
        targetKey,
        expectedType,
        allowDataOnly: cls !== C.CLASS_CFG,
        dataReceived: false,
        graceTimer: null,
        timer: null,
        resolve
      };
      state.pendingPoll = entry;
      entry.timer = window.setTimeout(() => {
        if (state.pendingPoll === entry) {
          resolvePendingPoll({
            sent: true,
            acked: null,
            dataReceived: entry.dataReceived,
            status: entry.dataReceived ? "data_timeout" : "timeout"
          });
        }
      }, timeoutMs || 3500);

      window.gpsdoSerialWriteBytes(packet)
        .then(() => {
          const text = label && label.includes(targetKey) ? label : `${label || expectedType} (${targetKey})`;
          window.terminalLogTx?.("TX-CASIC", text, S.formatHexBytes(packet));
        })
        .catch((error) => {
          if (state.pendingPoll === entry) {
            resolvePendingPoll({
              sent: false,
              acked: null,
              dataReceived: entry.dataReceived,
              status: "tx_error",
              error: error.message || "Write error"
            });
          }
        });
    });
  }

  function waitForTxtBurst(maxWaitMs, settleMs) {
    resolvePendingTxt(false);
    return new Promise((resolve) => {
      const entry = {
        debounceTimer: null,
        maxTimer: null,
        received: false,
        settleMs: settleMs || 140,
        resolve
      };
      state.pendingTxt = entry;
      entry.maxTimer = window.setTimeout(() => {
        if (state.pendingTxt === entry) {
          resolvePendingTxt(entry.received);
        }
      }, maxWaitMs || 600);
    });
  }

  function isBinOutExpected() {
    if (state.cfgPrt) {
      return Boolean(state.cfgPrt.binOut);
    }
    if (elements.binOut.checked) {
      return true;
    }
    return (window.gpsdoGetStats?.()?.casicValid || 0) > 0;
  }

  async function readAllSettings() {
    if (!isConnected() || state.readingSettings) {
      return;
    }
    const op = beginOperation("header");
    state.readingSettings = true;
    state.nmeaMsgSyncedFromCfg = false;

    const okList = [];
    const nakList = [];
    const timeoutList = [];
    let monVerUnavailable = state.monVerUnsupported;
    let cfgTmodeUnavailable = state.cfgTmodeUnsupported;

    function recordPollResult(name, code, res) {
      if (res.status === "tx_error") {
        throw new Error(res.error || `Failed sending ${name}`);
      }
      if (res.acked === true || res.status === "data" || res.status === "data_timeout") {
        okList.push(name);
      } else if (res.acked === false) {
        if (name === "MON-VER") {
          state.monVerUnsupported = true;
          monVerUnavailable = true;
        } else if (name === "CFG-TMODE") {
          state.cfgTmodeUnsupported = true;
          cfgTmodeUnavailable = true;
          if (elements.tmodeMeta) {
            elements.tmodeMeta.textContent = "Unsupported (06:06 NAK)";
          }
        } else {
          nakList.push(`${name} (${code})`);
        }
      } else if (res.status === "timeout") {
        timeoutList.push(`${name} (${code})`);
      }
    }

    function updateReadProgress(stepNum, totalSteps, currentName) {
      const parts = [`Querying ${currentName}`];
      if (okList.length > 0) parts.push(`OK: ${okList.join(", ")}`);
      if (nakList.length > 0) parts.push(`NAK: ${nakList.join(", ")}`);
      if (timeoutList.length > 0) parts.push(`Timeout: ${timeoutList.join(", ")}`);
      op.setStatus(`Polling ${stepNum}/${totalSteps}...`, "neutral", parts.join(" · "));
    }

    try {
      const remainingPolls = [];
      if (!state.monVerUnsupported) {
        remainingPolls.push({ pkt: C.encodeMonVerPoll(), cls: C.CLASS_MON, id: 0x04, code: "0A:04", type: "MON-VER", label: "MON-VER poll", timeout: 3000 });
      }
      remainingPolls.push(
        { pkt: C.encodeCfgNavxPoll(), cls: C.CLASS_CFG, id: 0x07, code: "06:07", type: "CFG-NAVX", label: "CFG-NAVX poll", timeout: 3500 },
        { pkt: C.encodeCfgTpPoll(), cls: C.CLASS_CFG, id: 0x03, code: "06:03", type: "CFG-TP", label: "CFG-TP poll", timeout: 3500 }
      );
      if (!state.cfgTmodeUnsupported) {
        remainingPolls.push({ pkt: C.encodeCfgTmodePoll(), cls: C.CLASS_CFG, id: 0x06, code: "06:06", type: "CFG-TMODE", label: "CFG-TMODE poll", timeout: 3000 });
      }
      remainingPolls.push(
        { pkt: C.encodeCfgMsgPoll(), cls: C.CLASS_CFG, id: 0x01, code: "06:01", type: "CFG-MSG", label: "CFG-MSG poll", timeout: 6000 }
      );
      const totalSteps = 3 + remainingPolls.length;

      updateReadProgress(1, totalSteps, "CFG-PRT (06:00)");
      state.cfgPrts = {};
      const prtRes = await sendCasicPollWaitAck(
        C.encodeCfgPrtPoll(),
        C.CLASS_CFG,
        0x00,
        "CFG-PRT",
        "CFG-PRT poll",
        3500
      );
      if (!op.isCurrent()) return;
      recordPollResult("CFG-PRT", "06:00", prtRes);

      const binExplicitlyOff = Boolean(state.cfgPrt && !state.cfgPrt.binOut);
      let binTimedOutAll = false;

      if (!binExplicitlyOff) {
        updateReadProgress(2, totalSteps, "CFG-RATE (06:04)");
        const rateRes = await sendCasicPollWaitAck(
          C.encodeCfgRatePoll(),
          C.CLASS_CFG,
          0x04,
          "CFG-RATE",
          "CFG-RATE poll",
          3500
        );
        if (!op.isCurrent()) return;
        recordPollResult("CFG-RATE", "06:04", rateRes);

        const hasAnyCasic = (window.gpsdoGetStats?.()?.casicValid || 0) > 0;
        const prtMissed = prtRes.acked === null && !prtRes.dataReceived;
        const rateMissed = rateRes.acked === null && !rateRes.dataReceived;
        binTimedOutAll = prtMissed && rateMissed && !hasAnyCasic;

        if (!binTimedOutAll) {
          for (let i = 0; i < remainingPolls.length; i += 1) {
            const item = remainingPolls[i];
            if (!op.isCurrent()) return;
            updateReadProgress(3 + i, totalSteps, `${item.type} (${item.code})`);
            const res = await sendCasicPollWaitAck(
              item.pkt,
              item.cls,
              item.id,
              item.type,
              item.label,
              item.timeout
            );
            if (!op.isCurrent()) return;
            recordPollResult(item.type, item.code, res);
          }
        }
      }

      if (!op.isCurrent()) return;

      let txtOk = false;
      const textOutKnownOff = Boolean(state.cfgPrt && !state.cfgPrt.textOut);
      if (!textOutKnownOff) {
        updateReadProgress(totalSteps, totalSteps, "$PCAS06,0");
        const txtPromise = waitForTxtBurst(1800, 220);
        await writeNmeaRaw(C.buildPcasVersionQuery(0));
        txtOk = await txtPromise;
        if (!op.isCurrent()) return;
      }

      let nmeaSyncSource = state.nmeaMsgSyncedFromCfg ? "CFG-MSG" : null;
      if (!state.nmeaMsgSyncedFromCfg) {
        const snap = tracker.getSnapshot();
        const anyLiveNmea = Object.values(snap.observedNmea).some(Boolean);
        if (anyLiveNmea) {
          document.querySelectorAll("[data-nmea-msg]").forEach((cb) => {
            cb.checked = Boolean(snap.observedNmea[cb.dataset.nmeaMsg]);
          });
          updateNmeaWarning();
          nmeaSyncSource = "live NMEA";
        }
      }

      const details = [];
      if (okList.length > 0) details.push(`OK: ${okList.join(", ")}`);
      if (nakList.length > 0) details.push(`NAK: ${nakList.join(", ")}`);
      if (timeoutList.length > 0 && !binTimedOutAll) details.push(`Timeout: ${timeoutList.join(", ")}`);
      if (txtOk) details.push(monVerUnavailable ? "$PCAS06 OK (MON-VER n/a)" : "$PCAS06 OK");
      else if (monVerUnavailable) details.push("MON-VER n/a");
      if (cfgTmodeUnavailable) details.push("CFG-TMODE n/a");
      if (nmeaSyncSource) details.push(`NMEA: ${nmeaSyncSource}`);

      if (okList.length > 0 && nakList.length === 0 && timeoutList.length === 0) {
        op.setStatus("Settings read", "pass", details.join(" · "));
      } else if (okList.length > 0) {
        const errTags = [];
        if (nakList.length > 0) errTags.push(`${nakList.length} NAK`);
        if (timeoutList.length > 0) errTags.push(`${timeoutList.length} T/O`);
        const tone = okList.length >= 2 ? "warn" : "fail";
        op.setStatus(`Read (${errTags.join(", ")})`, tone, details.join(" · "));
      } else if (nakList.length > 0) {
        op.setStatus("Read failed", "fail", details.join(" · "));
      } else if (txtOk || nmeaSyncSource) {
        const synced = [txtOk ? "$PCAS06" : "", nmeaSyncSource].filter(Boolean).join(" & ");
        op.setStatus(
          "NMEA only",
          "warn",
          `Binary Output off — synced ${synced} (enable BIN_OUT to read CFG-*)`
        );
      } else {
        op.setStatus(
          "No CFG reply",
          "fail",
          "No binary or NMEA reply — check baud rate and Binary Output setting"
        );
      }
      scheduleRender();
    } catch (error) {
      op.setStatus("TX failed", "fail", error.message || "Write error");
    } finally {
      cancelPendingWaiters();
      state.readingSettings = false;
      op.finish();
    }
  }

  function setSelectValue(selectEl, value, suffixLabel) {
    if (!selectEl || value === undefined || value === null || !Number.isFinite(Number(value))) {
      return;
    }
    const strVal = String(value);
    const hasOption = Array.from(selectEl.options).some((opt) => opt.value === strVal);
    if (!hasOption) {
      const opt = document.createElement("option");
      opt.value = strVal;
      opt.textContent = suffixLabel ? `${strVal} · ${suffixLabel}` : strVal;
      selectEl.appendChild(opt);
    }
    selectEl.value = strVal;
  }

  function applyCfgPrtToUi(prt) {
    state.cfgPrts[prt.portId] = prt;
    const isPrimaryPort =
      prt.portId === 0xff ||
      prt.portId === 0 ||
      Boolean(state.cfgPrts[0] && !state.cfgPrts[0].binOut && prt.binOut);
    const hasPrimary = Boolean(
      state.cfgPrts[0xff] ||
        (state.cfgPrts[0] && (state.cfgPrts[0].binOut || !prt.binOut))
    );
    if (!isPrimaryPort && hasPrimary) {
      if (elements.prtAdvDialog?.open) {
        updatePrtAdvPreview();
      }
      return;
    }
    const preferred =
      state.cfgPrts[0xff] ||
      (state.cfgPrts[0] && (state.cfgPrts[0].binOut || !prt.binOut) ? state.cfgPrts[0] : null) ||
      prt;
    state.cfgPrt = preferred;
    elements.binOut.checked = state.cfgPrt.binOut;
    elements.binIn.checked = state.cfgPrt.binIn;
    elements.textOut.checked = state.cfgPrt.textOut;
    elements.textIn.checked = state.cfgPrt.textIn;
    setSelectValue(elements.portBaudSelect, state.cfgPrt.baudRate, "bps");
    state.baudSelectTouched = false;
    if (elements.prtAdvDialog?.open) {
      updatePrtAdvPreview();
    } else {
      syncPrtAdvDialogFromState();
    }
    updateNmeaWarning();
    updateBaudWarning();
  }

  function applyCfgNavxToUi(navx) {
    state.cfgNavx = navx;
    state.configuredSystems = {
      gps: navx.gps,
      bds: navx.bds,
      glonass: navx.glonass,
      source: "CFG-NAVX"
    };
    elements.sysGps.checked = navx.gps;
    elements.sysBds.checked = navx.bds;
    elements.sysGlonass.checked = navx.glonass;

    setSelectValue(elements.dynModel, navx.dynModel, "Custom");
    setSelectValue(elements.fixMode, navx.fixMode, "Mode");
    elements.minSvs.value = String(navx.minSVs);
    elements.maxSvs.value = String(navx.maxSVs);
    elements.minCno.value = String(navx.minCNO);
    elements.minElev.value = String(navx.minElev);
    setSelectValue(elements.iniFix3d, navx.iniFix3D, "Mode");
    if (elements.drLimit) {
      elements.drLimit.value = String(navx.drLimit ?? 0);
    }
    if (elements.staticHold) {
      elements.staticHold.value =
        navx.staticHoldTh !== null && navx.staticHoldTh !== undefined
          ? String(Number(navx.staticHoldTh.toFixed(3)))
          : "0";
    }
  }

  function applyCfgRateToUi(rate) {
    state.cfgRate = rate;
    setSelectValue(elements.rateSelect, rate.intervalMs, "ms");
  }

  function applyCfgTpToUi(tp) {
    state.cfgTp = tp;
    elements.tpInterval.value = String(tp.intervalUs);
    elements.tpWidth.value = String(tp.widthUs);
    setSelectValue(elements.tpEnable, tp.enable, "Mode");
    setSelectValue(elements.tpPolar, tp.polar, "Mode");
    setSelectValue(elements.tpTimeRef, tp.timeRef, "Ref");
    setSelectValue(elements.tpTimeSource, tp.timeSource, "Src");
    if (elements.tpUserDelayNs) {
      const delayNs = Number.isFinite(tp.userDelay) ? Math.round(tp.userDelay * 1e9) : 0;
      elements.tpUserDelayNs.value = String(delayNs);
    }
  }

  function applyCfgTmodeToUi(tmode) {
    state.cfgTmode = tmode;
    state.cfgTmodeUnsupported = false;
    setSelectValue(elements.tmodeMode, tmode.mode, "Mode");
    if (elements.tmodeSvinDur) {
      elements.tmodeSvinDur.value = String(Math.round(tmode.svinMinDur || 0));
    }
    if (elements.tmodeSvinVar) {
      elements.tmodeSvinVar.value = String(Number((tmode.svinVarLimit || 0).toFixed(3)));
    }
    if (elements.tmodeFixedVar) {
      elements.tmodeFixedVar.value = String(Number((tmode.fixedPosVar || 0).toFixed(3)));
    }
    if (elements.tmodeFixedX) {
      elements.tmodeFixedX.value = String(Number((tmode.fixedPosX || 0).toFixed(3)));
    }
    if (elements.tmodeFixedY) {
      elements.tmodeFixedY.value = String(Number((tmode.fixedPosY || 0).toFixed(3)));
    }
    if (elements.tmodeFixedZ) {
      elements.tmodeFixedZ.value = String(Number((tmode.fixedPosZ || 0).toFixed(3)));
    }
    if (elements.tmodeMeta) {
      const modeNames = { 0: "Disabled", 1: "Survey-in", 2: "Fixed ECEF" };
      const label = modeNames[tmode.mode] || `Mode ${tmode.mode}`;
      if (tmode.mode === 1) {
        const sigma = Math.sqrt(Math.max(0, tmode.svinVarLimit || 0));
        elements.tmodeMeta.textContent = `${label} · ${tmode.svinMinDur}s · ±${sigma.toFixed(1)} m`;
      } else if (tmode.mode === 2) {
        const sigma = Math.sqrt(Math.max(0, tmode.fixedPosVar || 0));
        elements.tmodeMeta.textContent = `${label} · ±${sigma.toFixed(2)} m`;
      } else {
        elements.tmodeMeta.textContent = label;
      }
    }
  }

  function applyCfgMsgToUi(items) {
    for (const item of items) {
      const rate = setMsgRowRate(item.key, item.rate);
      state.cfgMsgRates[item.key] = rate;
      if (syncNmeaCheckboxFromCasicKey(item.key, rate)) {
        state.nmeaMsgSyncedFromCfg = true;
      }
    }
    updateNmeaWarning();
  }

  function formatConstellationNames(sysObj) {
    if (!sysObj) return "Unknown";
    const names = [];
    if (sysObj.gps) names.push("GPS");
    if (sysObj.bds) names.push("BDS");
    if (sysObj.glonass) names.push("GLONASS");
    return names.length > 0 ? names.join(" + ") : "None";
  }

  function formatDurationMs(ms) {
    if (!Number.isFinite(ms) || ms < 0) {
      return "--";
    }
    const totalSec = Math.floor(ms / 1000);
    const days = Math.floor(totalSec / 86400);
    const hrs = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const pad2 = (n) => String(n).padStart(2, "0");
    const hms = `${pad2(hrs)}:${pad2(mins)}:${pad2(secs)}`;
    return days > 0 ? `${days}d ${hms}` : hms;
  }

  function antennaTone(statusText) {
    if (!statusText) return "neutral";
    if (/OK\b/i.test(statusText)) return "pass";
    if (/OPEN|SHORT|FAULT|ERR/i.test(statusText)) return "fail";
    return "warn";
  }

  function renderSummary(snap) {
    // Version, Antenna, Uptime & Fix
    const baseVersion = snap.versionText || (state.connected ? "ATGM336H (listening)" : "--");
    elements.versionValue.textContent = baseVersion;
    const fixLabel = C.formatFixQualityLabel(snap.fix, snap.navStatus);
    if (snap.fix.lat !== null && snap.fix.lon !== null) {
      const altText = snap.fix.alt !== null ? ` · ${snap.fix.alt.toFixed(1)} m` : "";
      const hdopText = snap.fix.hdop !== null ? ` · HDOP ${snap.fix.hdop.toFixed(1)}` : "";
      const modePrefix = fixLabel && fixLabel !== "--" && fixLabel !== "Waiting" ? `${fixLabel} · ` : "";
      elements.fixSummary.textContent = `${modePrefix}${snap.fix.lat.toFixed(5)}, ${snap.fix.lon.toFixed(5)}${altText}${hdopText}`;
    } else {
      elements.fixSummary.textContent = fixLabel && fixLabel !== "--"
        ? (fixLabel === "No Fix" ? "No GNSS fix yet" : fixLabel)
        : "Fix: waiting";
    }

    const antText = snap.antennaStatus || "Ant: --";
    const upText = snap.runTime?.hasData ? `Up: ${formatDurationMs(snap.runTime.ms)}` : "Up: --";
    const moText = snap.operatingMode?.raw ? ` · MO=${snap.operatingMode.raw}` : "";
    if (elements.moduleMeta) {
      elements.moduleMeta.textContent = `${antText} · ${upText}${moText}`;
      const tone = antennaTone(snap.antennaStatus);
      elements.moduleMeta.className =
        tone === "pass"
          ? "summary-subtext tone-good"
          : tone === "fail"
            ? "summary-subtext tone-bad"
            : "summary-subtext";
    }

    if (elements.antennaBadge) {
      const tone = antennaTone(snap.antennaStatus);
      elements.antennaBadge.textContent = snap.antennaStatus || "Antenna: --";
      elements.antennaBadge.className = `result ${tone}`;
    }

    if (elements.txtLog) {
      if (snap.txtLines && snap.txtLines.length > 0) {
        elements.txtLog.textContent = snap.txtLines
          .map((item) => `[${item.time}] ${item.text}`)
          .join("\n");
      } else {
        elements.txtLog.textContent = "No $GPTXT / $PCAS06 messages received yet.";
      }
    }

    // Protocol summary
    if (state.cfgPrt) {
      const modes = [];
      if (state.cfgPrt.textOut) modes.push("NMEA");
      if (state.cfgPrt.binOut) modes.push("Binary");
      elements.protoSummary.textContent = modes.length > 0 ? modes.join(" + ") : "Outputs off";
      const lowBaud = state.cfgPrt.baudRate > 0 && state.cfgPrt.baudRate < 57600;
      const uartText = state.cfgPrt.uartMode || C.decodeUartMode?.(state.cfgPrt.mode)?.label || "";
      const uartSeg = uartText ? ` ${uartText}` : "";
      const modeHex = Number.isFinite(state.cfgPrt.mode)
        ? `0x${(state.cfgPrt.mode >>> 0).toString(16).toUpperCase().padStart(4, "0")}`
        : "";
      elements.portBaud.textContent =
        `Port ${state.cfgPrt.portId} · ${state.cfgPrt.baudRate} bps${uartSeg} · mask 0x${S.hexByte(state.cfgPrt.protoMask)}${lowBaud ? " (low — recommend ≥57600)" : ""}`;
      elements.portBaud.className = lowBaud ? "summary-subtext tone-warn" : "summary-subtext";
      if (elements.portPrtMeta) {
        const otherPorts = Object.values(state.cfgPrts)
          .filter((p) => p && p.portId !== state.cfgPrt.portId)
          .sort((a, b) => a.portId - b.portId)
          .map((p) => `P${p.portId}: ${p.baudRate} bps`);
        const extraSeg = otherPorts.length > 0 ? ` · ${otherPorts.join(", ")}` : "";
        elements.portPrtMeta.textContent =
          `Port ${state.cfgPrt.portId} · ${uartText || "UART"}${modeHex ? ` (${modeHex})` : ""}${extraSeg}`;
      }
    } else {
      const stats = window.gpsdoGetStats?.();
      const hasBin = (stats?.casicValid || 0) > 0;
      const hasNmea = (stats?.nmeaValid || 0) > 0;
      if (hasBin && hasNmea) {
        elements.protoSummary.textContent = "NMEA + Binary (observed)";
      } else if (hasBin) {
        elements.protoSummary.textContent = "Binary (observed)";
      } else if (hasNmea) {
        elements.protoSummary.textContent = "NMEA (observed)";
      } else {
        elements.protoSummary.textContent = "Unknown";
      }
      elements.portBaud.textContent = "Click 'Read settings' for CFG-PRT";
      elements.portBaud.className = "summary-subtext";
      if (elements.portPrtMeta) {
        elements.portPrtMeta.textContent = "Port 0 protocol mask";
      }
    }

    // Constellations summary & per-system rows
    const cfgSys = state.configuredSystems || snap.operatingMode || null;
    const obsSys = snap.observedSystems;
    const obsText = formatConstellationNames(obsSys);
    const cfgText = cfgSys ? formatConstellationNames(cfgSys) : "not polled";
    elements.constellationSummary.textContent = obsText !== "None" ? obsText : cfgText;
    elements.constellationDetail.textContent = `Cfg (${cfgSys?.source || "--"}): ${cfgText} · Live: ${obsText}`;

    const rows = [
      { key: "gps", el: elements.sysGpsState },
      { key: "bds", el: elements.sysBdsState },
      { key: "glonass", el: elements.sysGlonassState }
    ];
    for (const row of rows) {
      const cfgFlag = cfgSys ? (cfgSys[row.key] ? "ON" : "OFF") : "--";
      const liveFlag = obsSys[row.key] ? "Active" : "Idle";
      row.el.textContent = `Cfg: ${cfgFlag} · Stream: ${liveFlag}`;
      row.el.className = obsSys[row.key] ? "summary-subtext tone-good" : "summary-subtext";
    }

    // Live indicator on PCAS03 NMEA filter items
    document.querySelectorAll("[data-nmea-live]").forEach((el) => {
      const msg = el.dataset.nmeaLive;
      const live = Boolean(snap.observedNmea[msg]);
      el.textContent = live ? "live" : "idle";
      el.classList.toggle("live", live);
    });
  }

  function renderTimingDiagnostics(snap) {
    if (!elements.timingStreamState) {
      return;
    }
    const clock = snap.clock || { hasData: false, active: false };
    const timTp = snap.timTp || { hasData: false, active: false };
    const timeUtc = snap.timeUtc || { hasData: false, active: false };
    const navStatus = snap.navStatus || { hasData: false, active: false };
    const runTime = snap.runTime || { hasData: false, active: false };
    const clockActive = Boolean(clock.active);
    const tpActive = Boolean(timTp.active);
    const utcActive = Boolean(timeUtc.active);
    const statusActive = Boolean(navStatus.active);
    const stats = window.gpsdoGetStats?.();
    const casicValid = stats?.casicValid || 0;

    if (clock.hasData && clock.clkDriftPpm !== null) {
      const sign = clock.clkDriftPpm > 0 ? "+" : "";
      elements.clkDriftValue.textContent = `${sign}${clock.clkDriftPpm.toFixed(3)} ppm`;
      const ppbText = `${sign}${clock.clkDriftPpb.toFixed(1)} ppb`;
      const msText = `${clock.freqBiasMs.toFixed(1)} m/s`;
      elements.clkDriftDetail.textContent = `${ppbText} (${msText})${clockActive ? "" : " · stale"}`;
    } else {
      elements.clkDriftValue.textContent = "--";
      elements.clkDriftDetail.textContent = "NAV-CLOCK (01:11)";
    }

    if (clock.hasData && clock.tAccNs !== null) {
      elements.clkAccValue.textContent = `±${clock.tAccNs >= 100 ? clock.tAccNs.toFixed(0) : clock.tAccNs.toFixed(1)} ns`;
      const fAccText = clock.fAccPpb !== null
        ? `±${clock.fAccPpb >= 10 ? clock.fAccPpb.toFixed(2) : clock.fAccPpb.toFixed(3)} ppb`
        : "--";
      elements.clkAccDetail.textContent = `Freq σ: ${fAccText}${clockActive ? "" : " · stale"}`;
    } else {
      elements.clkAccValue.textContent = "--";
      elements.clkAccDetail.textContent = "Time & frequency uncertainty";
    }

    if (timTp.hasData && timTp.qErrNs !== null) {
      const qSign = timTp.qErrNs > 0 ? "+" : "";
      elements.tpQerrValue.textContent = `${qSign}${timTp.qErrNs.toFixed(2)} ns`;
      elements.tpQerrDetail.textContent = `Next pulse offset${tpActive ? "" : " · stale"}`;
    } else {
      elements.tpQerrValue.textContent = "--";
      elements.tpQerrDetail.textContent = "TIM-TP (02:00) next pulse offset";
    }

    if (timTp.hasData) {
      elements.tpEpochValue.textContent = `${timTp.refGnss} · ${timTp.refBase} base`;
      const towText = timTp.towSec !== null ? `${timTp.towSec.toFixed(1)} s` : "--";
      elements.tpEpochDetail.textContent = `WN ${timTp.wn} · TOW ${towText}${tpActive ? "" : " · stale"}`;
    } else {
      elements.tpEpochValue.textContent = "--";
      elements.tpEpochDetail.textContent = "Week / TOW reference";
    }

    const formatDtUtc = (dtSec) => {
      if (!Number.isFinite(dtSec)) return "--";
      const us = dtSec * 1e6;
      if (Math.abs(us) >= 1000) {
        const ms = dtSec * 1e3;
        const normMs = Math.abs(ms) < 0.005 ? 0 : ms;
        return `${normMs > 0 ? "+" : ""}${normMs.toFixed(2)} ms`;
      }
      const normUs = Math.abs(us) < 0.005 ? 0 : us;
      return `${normUs > 0 ? "+" : ""}${normUs.toFixed(2)} µs`;
    };

    const utcNames = ["UTC Missing", "UTC Reserved", "UTC Expired", "UTC Valid"];
    if (clock.hasData && clock.primarySys) {
      const utcLabel = timTp.hasData
        ? (utcNames[timTp.utcValid] || `UTC:${timTp.utcValid}`)
        : ((clock.primarySys.valid & 0x07) !== 0 ? "Time Valid" : "Time Unconfirmed");
      elements.clkUtcValue.textContent = `Leap ${clock.primarySys.leaps} s · ${utcLabel}`;
      const sysLines = Array.isArray(clock.systems) && clock.systems.length > 0
        ? clock.systems
          .map((s) => {
            const short = s.name === "GLONASS" ? "GLN" : s.name;
            const validMask = s.valid & 0x07;
            const towS = Number.isFinite(s.towSec)
              ? s.towSec
              : (Number.isFinite(s.towMs) ? s.towMs / 1000 : null);
            const hasEpoch = validMask !== 0 || s.wn > 0 || (towS !== null && towS > 0);
            if (!hasEpoch) {
              return `${short}: --`;
            }
            const towTxt = towS !== null
              ? `${Math.abs(towS - Math.round(towS)) < 0.05 ? towS.toFixed(0) : towS.toFixed(1)}s`
              : "--";
            const dtTxt = formatDtUtc(s.dtUtc);
            const leapTxt = Number.isFinite(s.leaps) ? `L${s.leaps}` : "";
            const validTxt = validMask === 0x07 ? "" : ` [v${validMask}]`;
            return `${short}: W${s.wn}/${towTxt} · Δt ${dtTxt}${leapTxt ? ` · ${leapTxt}` : ""}${validTxt}`;
          })
          .join("\n")
        : `${clock.primarySys.name}: Δt ${formatDtUtc(clock.primarySys.dtUtc)}`;
      elements.clkUtcDetail.textContent = sysLines;
    } else if (timTp.hasData) {
      elements.clkUtcValue.textContent = utcNames[timTp.utcValid] || `UTC:${timTp.utcValid}`;
      elements.clkUtcDetail.textContent = "Waiting for NAV-CLOCK leap seconds";
    } else {
      elements.clkUtcValue.textContent = "--";
      elements.clkUtcDetail.textContent = "Leap seconds & ΔtUTC";
    }

    if (elements.timeUtcValue && elements.timeUtcDetail) {
      if (timeUtc.hasData) {
        const pad2 = (n) => String(n).padStart(2, "0");
        const pad3 = (n) => String(n).padStart(3, "0");
        elements.timeUtcValue.textContent =
          `${timeUtc.year}-${pad2(timeUtc.month)}-${pad2(timeUtc.day)} ${pad2(timeUtc.hour)}:${pad2(timeUtc.min)}:${pad2(timeUtc.sec)}`;
        const errText = timeUtc.msErr !== null ? `err ${timeUtc.msErr.toFixed(2)} ms` : "";
        const tAccText = timeUtc.tAccNs !== null
          ? `1σ ±${timeUtc.tAccNs >= 100 ? timeUtc.tAccNs.toFixed(0) : timeUtc.tAccNs.toFixed(1)} ns`
          : "";
        const validTag = (timeUtc.valid & 0x07) === 0x07 ? "Valid" : `valid 0x${S.hexByte(timeUtc.valid)}`;
        elements.timeUtcDetail.textContent =
          [`.${pad3(timeUtc.ms)} UTC`, validTag, errText, tAccText, utcActive ? "" : "stale"]
            .filter(Boolean)
            .join(" · ");
      } else {
        elements.timeUtcValue.textContent = "--";
        elements.timeUtcDetail.textContent = "NAV-TIMEUTC (01:10)";
      }
    }

    if (elements.uptimeValue && elements.uptimeDetail) {
      if (runTime.hasData) {
        elements.uptimeValue.textContent = formatDurationMs(runTime.ms);
        const secText = `${Math.floor(runTime.ms / 1000)} s`;
        if (navStatus.hasData) {
          const posLabel = C.formatFixQualityLabel(null, navStatus);
          const velText = navStatus.velValid > 0 ? `Vel:${navStatus.velValid}` : "NoVel";
          elements.uptimeDetail.textContent =
            `${secText} · ${posLabel}/${velText} @ ${navStatus.fixIntervalMs} ms${statusActive ? "" : " · stale"}`;
        } else if (snap.fix && snap.fix.hasData) {
          const fixLabel = C.formatFixQualityLabel(snap.fix);
          const src = snap.fix.source || "NMEA";
          elements.uptimeDetail.textContent =
            `${secText} · ${fixLabel} (${src})${snap.fix.active ? "" : " · stale"}`;
        } else {
          elements.uptimeDetail.textContent = `${secText} · waiting for NMEA/01:00 fix`;
        }
      } else if (snap.fix && snap.fix.hasData) {
        elements.uptimeValue.textContent = C.formatFixQualityLabel(snap.fix);
        elements.uptimeDetail.textContent =
          `${snap.fix.source || "NMEA"} · enable binary for runTime`;
      } else {
        elements.uptimeValue.textContent = "--";
        elements.uptimeDetail.textContent = "NAV-STATUS (01:00) / NMEA fix";
      }
    }

    const clkTag = clockActive ? "live" : (clock.hasData ? "stale" : "idle");
    const tpTag = tpActive ? "live" : (timTp.hasData ? "stale" : "idle");
    const utcTag = utcActive ? "live" : (timeUtc.hasData ? "stale" : "idle");
    const stTag = statusActive ? "live" : (navStatus.hasData ? "stale" : "idle");
    elements.timingMsgDetail.textContent = `CLK:${clkTag} · TP:${tpTag} · UTC:${utcTag} · ST:${stTag}`;

    if (!state.connected) {
      elements.timingMsgValue.textContent = "Idle";
      elements.timingStreamState.textContent = "Idle";
      elements.timingStreamState.className = "result neutral";
      elements.timingWarning.hidden = true;
      return;
    }

    if (clockActive && tpActive) {
      elements.timingMsgValue.textContent = "Both active";
      elements.timingStreamState.textContent = "Live";
      elements.timingStreamState.className = "result pass";
      elements.timingWarning.hidden = true;
      return;
    }

    const knownBinOff = Boolean(state.cfgPrt && !state.cfgPrt.binOut);
    const knownMsgsOff = state.cfgMsgRates["01:11"] === 0 || state.cfgMsgRates["02:00"] === 0;
    const graceElapsed = state.connectedAt > 0 && Date.now() - state.connectedAt >= 3500;
    const partialOrStale = clockActive || tpActive || clock.hasData || timTp.hasData;
    const shouldWarn = knownBinOff || knownMsgsOff || graceElapsed || partialOrStale;

    if (clockActive && !tpActive) {
      elements.timingMsgValue.textContent = "Partial (01:11 only)";
      elements.timingStreamState.textContent = "Partial";
      elements.timingStreamState.className = "result neutral";
      elements.timingWarning.textContent =
        "Receiving NAV-CLOCK (01:11) only — TIM-TP (02:00) is not arriving. Enable TIM-TP in Binary Messages (CFG-MSG) to see 1PPS quantization error and pulse epoch.";
      elements.timingWarning.hidden = !shouldWarn;
      return;
    }

    if (!clockActive && tpActive) {
      elements.timingMsgValue.textContent = "Partial (02:00 only)";
      elements.timingStreamState.textContent = "Partial";
      elements.timingStreamState.className = "result neutral";
      elements.timingWarning.textContent =
        "Receiving TIM-TP (02:00) only — NAV-CLOCK (01:11) is not arriving. Enable NAV-CLOCK in Binary Messages (CFG-MSG) to see TCXO drift and clock accuracy.";
      elements.timingWarning.hidden = !shouldWarn;
      return;
    }

    if (knownBinOff || (!state.cfgPrt && casicValid === 0)) {
      elements.timingMsgValue.textContent = "CASIC inactive";
      elements.timingStreamState.textContent = shouldWarn ? "CASIC off" : "Listening";
      elements.timingStreamState.className = shouldWarn ? "result fail" : "result neutral";
      elements.timingWarning.textContent =
        "CASIC binary stream is not arriving. Enable Binary Output in Binary & NMEA Port (CFG-PRT) and enable NAV-CLOCK (01:11) + TIM-TP (02:00) in Binary Messages (CFG-MSG) to receive these diagnostics.";
      elements.timingWarning.hidden = !shouldWarn;
      return;
    }

    elements.timingMsgValue.textContent = clock.hasData || timTp.hasData ? "Stream stale" : "Not enabled";
    elements.timingStreamState.textContent = shouldWarn ? "No data" : "Listening";
    elements.timingStreamState.className = "result neutral";
    elements.timingWarning.textContent =
      "NAV-CLOCK (01:11) and TIM-TP (02:00) are not arriving. Enable both messages in Binary Messages (CFG-MSG) to receive TCXO drift, clock accuracy, and 1PPS quantization error.";
    elements.timingWarning.hidden = !shouldWarn;
  }

  function render() {
    if (state.renderTimer !== null) {
      window.clearTimeout(state.renderTimer);
      state.renderTimer = null;
    }
    const snap = tracker.getSnapshot();
    renderSummary(snap);
    renderTimingDiagnostics(snap);
  }

  function scheduleRender() {
    if (state.renderTimer !== null) {
      return;
    }
    state.renderTimer = window.setTimeout(render, 300);
  }

  // --- Event Wiring ---

  buildMsgGrid();
  updateNmeaWarning();
  updateBaudWarning();
  updateButtonsEnabled();

  elements.readBtn.addEventListener("click", readAllSettings);

  function resetClearFlashArm() {
    if (state.clearFlashArmTimer !== null) {
      window.clearTimeout(state.clearFlashArmTimer);
      state.clearFlashArmTimer = null;
    }
    state.clearFlashArmed = false;
    if (elements.clearFlashBtn) {
      elements.clearFlashBtn.textContent = "Clear Flash (CFG-CFG)";
    }
  }

  function resetFactoryArm() {
    if (state.factoryArmTimer !== null) {
      window.clearTimeout(state.factoryArmTimer);
      state.factoryArmTimer = null;
    }
    state.factoryArmed = false;
    if (elements.resetFactoryBtn) {
      elements.resetFactoryBtn.textContent = "Factory Reset";
    }
  }

  function resetCfgFactoryArm() {
    if (state.cfgFactoryArmTimer !== null) {
      window.clearTimeout(state.cfgFactoryArmTimer);
      state.cfgFactoryArmTimer = null;
    }
    state.cfgFactoryArmed = false;
    if (elements.cfgResetFactoryBtn) {
      elements.cfgResetFactoryBtn.textContent = "Factory Reset";
    }
  }

  function resetAllSafetyArms() {
    resetClearFlashArm();
    resetFactoryArm();
    resetCfgFactoryArm();
  }

  elements.saveFlashBtn.addEventListener("click", async () => {
    if (!isConnected()) return;
    resetClearFlashArm();
    const op = beginOperation("header");
    state.readingSettings = false;
    try {
      op.setStatus("Saving...", "neutral", "Sending $PCAS00 save to Flash");
      await writeNmeaRaw(C.buildPcasSave());
      if (!op.isCurrent()) return;

      const tryBin = elements.binIn.checked && isBinOutExpected();
      if (!tryBin) {
        op.setStatus("Saved ($PCAS00)", "pass", "Save configuration to Flash ($PCAS00)");
        return;
      }

      const res = await sendCasicSetWaitAck(
        C.encodeCfgCfg(C.CFG_CFG_MODE.SAVE, 0xffff),
        C.CLASS_CFG,
        0x05,
        "CFG-CFG save",
        3500
      );
      if (!op.isCurrent()) return;

      if (res.status === "tx_error") {
        op.setStatus("Saved ($PCAS00 only)", "warn", `$PCAS00 sent · CFG-CFG TX failed: ${res.error}`);
      } else if (res.acked === true) {
        op.setStatus("Saved to Flash", "pass", "$PCAS00 + CFG-CFG (06:05) ACK");
      } else if (res.acked === false) {
        op.setStatus("Saved ($PCAS00 only)", "warn", "$PCAS00 sent · CFG-CFG (06:05) returned NAK");
      } else {
        op.setStatus("Saved ($PCAS00)", "warn", "$PCAS00 sent · CFG-CFG (06:05) ACK timeout");
      }
    } catch (error) {
      op.setStatus("TX failed", "fail", error.message || "Write error");
    } finally {
      op.finish();
    }
  });

  if (elements.loadFlashBtn) {
    elements.loadFlashBtn.addEventListener("click", async () => {
      if (!isConnected()) return;
      resetClearFlashArm();
      const op = beginOperation("header");
      state.readingSettings = false;
      try {
        op.setStatus("Loading Flash...", "neutral", "Sending CFG-CFG Load (06:05)");
        const res = await sendCasicSetWaitAck(
          C.encodeCfgCfg(C.CFG_CFG_MODE.LOAD, 0xffff),
          C.CLASS_CFG,
          0x05,
          "CFG-CFG load",
          3500
        );
        if (!op.isCurrent()) return;

        if (res.status === "tx_error") {
          op.setStatus("TX failed", "fail", res.error || "Write error");
        } else if (res.acked === true) {
          op.setStatus("Flash loaded", "pass", "CFG-CFG Load (06:05) ACK — reading restored settings");
          op.finish();
          await readAllSettings();
          return;
        } else if (res.acked === false) {
          op.setStatus("NAK 06:05", "fail", "Module rejected CFG-CFG Load (06:05)");
        } else {
          op.setStatus(
            isBinOutExpected() ? "ACK timeout (06:05)" : "Load sent (no ACK)",
            isBinOutExpected() ? "fail" : "warn",
            isBinOutExpected()
              ? "No ACK-ACK/NAK for CFG-CFG Load (06:05)"
              : "CFG-CFG Load (06:05) sent; enable BIN_OUT to verify ACK"
          );
        }
      } catch (error) {
        op.setStatus("TX failed", "fail", error.message || "Write error");
      } finally {
        op.finish();
      }
    });
  }

  if (elements.clearFlashBtn) {
    elements.clearFlashBtn.addEventListener("click", async () => {
      if (!isConnected()) return;
      if (!state.clearFlashArmed) {
        state.clearFlashArmed = true;
        elements.clearFlashBtn.textContent = "Confirm Clear Flash";
        setCommandStatus(
          "Confirm Clear",
          "warn",
          "Click 'Confirm Clear Flash' within 5s to clear saved Flash config (CFG-CFG 06:05)",
          "header"
        );
        state.clearFlashArmTimer = window.setTimeout(() => {
          resetClearFlashArm();
        }, 5000);
        return;
      }
      resetClearFlashArm();

      const op = beginOperation("header");
      state.readingSettings = false;
      try {
        op.setStatus("Clearing Flash...", "neutral", "Sending CFG-CFG Clear (06:05)");
        const res = await sendCasicSetWaitAck(
          C.encodeCfgCfg(C.CFG_CFG_MODE.CLEAR, 0xffff),
          C.CLASS_CFG,
          0x05,
          "CFG-CFG clear",
          3500
        );
        if (!op.isCurrent()) return;

        if (res.status === "tx_error") {
          op.setStatus("TX failed", "fail", res.error || "Write error");
        } else if (res.acked === true) {
          op.setStatus("Flash cleared", "pass", "CFG-CFG Clear (06:05) ACK — saved Flash erased");
        } else if (res.acked === false) {
          op.setStatus("NAK 06:05", "fail", "Module rejected CFG-CFG Clear (06:05)");
        } else {
          op.setStatus(
            isBinOutExpected() ? "ACK timeout (06:05)" : "Clear sent (no ACK)",
            isBinOutExpected() ? "fail" : "warn",
            isBinOutExpected()
              ? "No ACK-ACK/NAK for CFG-CFG Clear (06:05)"
              : "CFG-CFG Clear (06:05) sent; enable BIN_OUT to verify ACK"
          );
        }
      } catch (error) {
        op.setStatus("TX failed", "fail", error.message || "Write error");
      } finally {
        op.finish();
      }
    });
  }

  elements.applySystemsPcasBtn.addEventListener("click", async () => {
    if (!isConnected()) return;
    const systems = {
      gps: elements.sysGps.checked,
      bds: elements.sysBds.checked,
      glonass: elements.sysGlonass.checked
    };
    const cmd = C.buildPcasConstellations(systems);
    if (!cmd) {
      setCommandStatus("Select system", "fail", "Enable at least one GNSS constellation", "systems");
      return;
    }
    const op = beginOperation("systems");
    state.readingSettings = false;
    const names = formatConstellationNames(systems);
    try {
      op.setStatus("Applying $PCAS04...", "neutral", `Setting constellations: ${names}`);
      await writeNmeaRaw(cmd);
      if (!op.isCurrent()) return;

      state.configuredSystems = { ...systems, source: "$PCAS04" };
      scheduleRender();

      if (!isBinOutExpected()) {
        op.setStatus("Constellations sent", "pass", `$PCAS04 (${names}) — NMEA command does not return ACK`);
        return;
      }

      const poll = await sendCasicPollWaitAck(
        C.encodeCfgNavxPoll(),
        C.CLASS_CFG,
        0x07,
        "CFG-NAVX",
        "Verify CFG-NAVX",
        3500
      );
      if (!op.isCurrent()) return;

      if (poll.acked === true && state.cfgNavx) {
        const matches =
          state.cfgNavx.gps === systems.gps &&
          state.cfgNavx.bds === systems.bds &&
          state.cfgNavx.glonass === systems.glonass;
        if (matches) {
          op.setStatus("Constellations set", "pass", `${names} verified via CFG-NAVX`);
        } else {
          op.setStatus(
            "Mismatch ($PCAS04)",
            "warn",
            `Requested ${names}; module reports ${formatConstellationNames(state.cfgNavx)}`
          );
        }
      } else {
        op.setStatus("Constellations sent", "pass", `$PCAS04 (${names})`);
      }
    } catch (error) {
      op.setStatus("TX failed", "fail", error.message || "Write error");
    } finally {
      op.finish();
    }
  });

  async function applyCfgNavxAndVerify(patch, label, cardKey, verifyCheck) {
    if (!isConnected()) return;
    const op = beginOperation(cardKey);
    state.readingSettings = false;
    const pkt = C.encodeCfgNavxSet(patch, state.cfgNavx?.raw44);
    try {
      op.setStatus("Applying CFG-NAVX...", "neutral", `Sending ${label} (06:07)`);
      const res = await sendCasicSetWaitAck(pkt, C.CLASS_CFG, 0x07, label, 3500);
      if (!op.isCurrent()) return;

      if (res.status === "tx_error") {
        op.setStatus("TX failed", "fail", res.error || "Write error");
        return;
      }
      if (res.acked === false) {
        op.setStatus("NAK 06:07", "fail", `Module rejected ${label}`);
        return;
      }
      if (res.acked === null) {
        if (!isBinOutExpected()) {
          if (patch.navSystem !== undefined) {
            state.configuredSystems = {
              gps: (patch.navSystem & C.NAV_SYSTEM.GPS) !== 0,
              bds: (patch.navSystem & C.NAV_SYSTEM.BDS) !== 0,
              glonass: (patch.navSystem & C.NAV_SYSTEM.GLONASS) !== 0,
              source: "CFG-NAVX"
            };
            scheduleRender();
          }
          op.setStatus("Sent (no ACK)", "warn", `${label} sent; enable BIN_OUT to verify ACK`);
        } else {
          op.setStatus("ACK timeout (06:07)", "fail", `No ACK-ACK/NAK for ${label}`);
        }
        return;
      }

      const poll = await sendCasicPollWaitAck(
        C.encodeCfgNavxPoll(),
        C.CLASS_CFG,
        0x07,
        "CFG-NAVX",
        "CFG-NAVX verify poll",
        3500
      );
      if (!op.isCurrent()) return;

      if (poll.status === "tx_error") {
        op.setStatus("TX failed", "fail", poll.error || "Write error");
      } else if (poll.acked === true && state.cfgNavx) {
        const verdict = verifyCheck(state.cfgNavx);
        if (verdict.ok) {
          op.setStatus("CFG-NAVX verified", "pass", verdict.detail);
        } else {
          op.setStatus("CFG-NAVX partial", "warn", verdict.detail);
        }
      } else if (poll.acked === false) {
        op.setStatus("ACK 06:07 (poll NAK)", "warn", `${label} accepted, but verify poll returned NAK`);
      } else {
        op.setStatus("ACK 06:07", "warn", `${label} accepted, but verify poll timed out`);
      }
    } catch (error) {
      op.setStatus("TX failed", "fail", error.message || "Write error");
    } finally {
      op.finish();
    }
  }

  elements.applySystemsCfgBtn.addEventListener("click", async () => {
    if (!isConnected()) return;
    const systems = {
      gps: elements.sysGps.checked,
      bds: elements.sysBds.checked,
      glonass: elements.sysGlonass.checked
    };
    const navSystem =
      (systems.gps ? C.NAV_SYSTEM.GPS : 0) |
      (systems.bds ? C.NAV_SYSTEM.BDS : 0) |
      (systems.glonass ? C.NAV_SYSTEM.GLONASS : 0);
    if (navSystem === 0) {
      setCommandStatus("Select system", "fail", "Enable at least one GNSS constellation", "systems");
      return;
    }
    const names = formatConstellationNames(systems);
    await applyCfgNavxAndVerify(
      { navSystem },
      `CFG-NAVX navSystem=0x${S.hexByte(navSystem)}`,
      "systems",
      (cfg) => {
        const ok = cfg.gps === systems.gps && cfg.bds === systems.bds && cfg.glonass === systems.glonass;
        return {
          ok,
          detail: ok
            ? `Constellations verified: ${names}`
            : `Requested ${names}; module reports ${formatConstellationNames(cfg)}`
        };
      }
    );
  });

  function formatHex16(val) {
    return `0x${(Number(val) & 0xffff).toString(16).toUpperCase().padStart(4, "0")}`;
  }

  function readPrtAdvForm() {
    const portId = Number(elements.prtAdvPortId?.value ?? 0);
    const dataBits = Number(elements.prtAdvDataBits?.value ?? 8);
    const parity = String(elements.prtAdvParity?.value || "N");
    const stopBits = String(elements.prtAdvStopBits?.value || "1");
    const baseMode =
      (portId !== 0xff ? state.cfgPrts[portId]?.mode : state.cfgPrt?.mode) ??
      state.cfgPrt?.mode ??
      0x08c0;
    const mode = C.encodeUartMode({ dataBits, parity, stopBits }, baseMode);
    const decoded = C.decodeUartMode(mode);
    return { portId, dataBits, parity, stopBits, mode, label: decoded.label };
  }

  function updatePrtAdvPreview() {
    if (!elements.prtAdvModePreview) return;
    const { portId, mode, label } = readPrtAdvForm();
    elements.prtAdvModePreview.textContent = `${label} · ${formatHex16(mode)}`;
    if (elements.prtAdvCachedInfo) {
      const cached = portId === 0xff ? state.cfgPrt : state.cfgPrts[portId];
      if (cached) {
        const uartLabel = cached.uartMode || C.decodeUartMode(cached.mode).label;
        elements.prtAdvCachedInfo.textContent =
          `Polled Port ${cached.portId}: ${cached.baudRate} bps, ${uartLabel} (${formatHex16(cached.mode)}), mask 0x${S.hexByte(cached.protoMask)}`;
      } else {
        const portLabel = portId === 0xff ? "Current (0xFF)" : `Port ${portId}`;
        elements.prtAdvCachedInfo.textContent =
          `${portLabel} not polled yet · uses protocol mask & baud from CFG-PRT card`;
      }
    }
  }

  function syncPrtAdvFromPort(portObj) {
    const src = portObj || state.cfgPrt;
    if (src) {
      if (elements.prtAdvPortId) {
        setSelectValue(elements.prtAdvPortId, src.portId, "Port");
      }
      const uart = C.decodeUartMode(src.mode ?? 0x08c0);
      if (elements.prtAdvDataBits) setSelectValue(elements.prtAdvDataBits, uart.dataBits, "bits");
      if (elements.prtAdvParity && ["N", "E", "O"].includes(uart.parity)) {
        elements.prtAdvParity.value = uart.parity;
      }
      if (elements.prtAdvStopBits && ["1", "1.5", "2"].includes(uart.stopBits)) {
        elements.prtAdvStopBits.value = uart.stopBits;
      }
    }
    updatePrtAdvPreview();
  }

  function syncPrtAdvDialogFromState() {
    syncPrtAdvFromPort(state.cfgPrt);
  }

  async function applyPrt(protoMask, baudRate, label, overrides) {
    if (!isConnected()) {
      return;
    }
    const cardKey = overrides?.cardKey || "prt";
    const op = beginOperation(cardKey);
    state.readingSettings = false;
    const prevBaud = state.cfgPrt?.baudRate;
    const portId = overrides?.portId !== undefined ? Number(overrides.portId) : (state.cfgPrt?.portId ?? 0xff);
    const mode = overrides?.mode !== undefined ? (Number(overrides.mode) & 0xffff) : (state.cfgPrt?.mode ?? 0x08c0);
    const isPrimaryPort = portId === 0xff || portId === (state.cfgPrt?.portId ?? 0);
    const pkt = C.encodeCfgPrtSet({ portId, protoMask, mode, baudRate });
    const willBinOut = (protoMask & C.PROTO_MASK.BIN_OUT) !== 0;

    try {
      if ((!willBinOut && isPrimaryPort) || (!isPrimaryPort && !isBinOutExpected())) {
        await window.gpsdoSerialWriteBytes(pkt);
        window.terminalLogTx?.("TX-CASIC", `${label || "CFG-PRT"} (06:00)`, S.formatHexBytes(pkt));
        const newPrt = {
          portId,
          protoMask,
          binIn: (protoMask & C.PROTO_MASK.BIN_IN) !== 0,
          textIn: (protoMask & C.PROTO_MASK.TEXT_IN) !== 0,
          binOut: willBinOut,
          textOut: (protoMask & C.PROTO_MASK.TEXT_OUT) !== 0,
          mode,
          uartMode: C.decodeUartMode?.(mode)?.label || "",
          baudRate
        };
        state.cfgPrts[portId] = newPrt;
        if (isPrimaryPort) {
          state.cfgPrt = newPrt;
          if (elements.prtAdvDialog?.open) {
            updatePrtAdvPreview();
          } else {
            syncPrtAdvDialogFromState();
          }
          updateNmeaWarning();
          op.setStatus(
            "BIN_OUT disabled",
            "pass",
            `CFG-PRT set (NMEA only @ ${baudRate} bps; binary ACKs off)`
          );
          updateBaudWarning();
        } else {
          if (elements.prtAdvDialog?.open) {
            updatePrtAdvPreview();
          }
          op.setStatus(
            "Sent (no ACK)",
            "warn",
            `${label || `CFG-PRT Port ${portId}`} sent; enable BIN_OUT on active port to verify ACK`
          );
        }
        scheduleRender();
        return;
      }

      op.setStatus("Applying CFG-PRT...", "neutral", `${label} (06:00)`);
      const res = await sendCasicSetWaitAck(pkt, C.CLASS_CFG, 0x00, label || "CFG-PRT", 3500);
      if (!op.isCurrent()) return;

      if (res.status === "tx_error") {
        op.setStatus("TX failed", "fail", res.error || "Write error");
        return;
      }
      if (res.acked === false) {
        op.setStatus("NAK 06:00", "fail", `Module rejected ${label}`);
        return;
      }
      if (res.acked === null) {
        const baudChanged = Boolean(isPrimaryPort && prevBaud && prevBaud !== baudRate);
        op.setStatus(
          "ACK timeout (06:00)",
          baudChanged ? "warn" : "fail",
          baudChanged
            ? `No ACK — if baud changed (${prevBaud} -> ${baudRate}), reconnect port at ${baudRate} bps`
            : "No ACK-ACK/NAK for CFG-PRT (06:00)"
        );
        return;
      }

      const prevCfgPrts = state.cfgPrts;
      state.cfgPrts = {};
      const poll = await sendCasicPollWaitAck(
        C.encodeCfgPrtPoll(),
        C.CLASS_CFG,
        0x00,
        "CFG-PRT",
        "CFG-PRT verify poll",
        3500
      );
      if (!op.isCurrent()) return;

      if (poll.status === "tx_error") {
        if (Object.keys(state.cfgPrts).length === 0) state.cfgPrts = prevCfgPrts;
        op.setStatus("TX failed", "fail", poll.error || "Write error");
        return;
      }
      if (Object.keys(state.cfgPrts).length === 0) {
        state.cfgPrts = prevCfgPrts;
      }
      const verifiedPrt = portId === 0xff ? state.cfgPrt : (state.cfgPrts[portId] || null);
      if (poll.acked === true && verifiedPrt) {
        const maskOk = verifiedPrt.protoMask === protoMask;
        const baudOk = verifiedPrt.baudRate === baudRate;
        const modeOk = (verifiedPrt.mode & 0x3ec0) === (mode & 0x3ec0);
        const uartLabel = verifiedPrt.uartMode || C.decodeUartMode(verifiedPrt.mode).label;
        if (maskOk && baudOk && modeOk) {
          op.setStatus(
            "CFG-PRT verified",
            "pass",
            `Port ${verifiedPrt.portId} · ${uartLabel} (${formatHex16(verifiedPrt.mode)}) · mask 0x${S.hexByte(verifiedPrt.protoMask)} @ ${verifiedPrt.baudRate} bps`
          );
        } else {
          op.setStatus(
            "CFG-PRT partial",
            "warn",
            `Requested Port ${portId} ${C.decodeUartMode(mode).label} mask 0x${S.hexByte(protoMask)} @ ${baudRate}; module reports Port ${verifiedPrt.portId} ${uartLabel} mask 0x${S.hexByte(verifiedPrt.protoMask)} @ ${verifiedPrt.baudRate} bps`
          );
        }
      } else if (poll.acked === true && portId !== 0xff) {
        op.setStatus("ACK 06:00", "pass", `${label} accepted (Port ${portId} not in poll reply)`);
      } else {
        op.setStatus("ACK 06:00", "pass", `${label} accepted (verify poll ${poll.acked === false ? "NAK" : "timeout"})`);
      }
    } catch (error) {
      op.setStatus("TX failed", "fail", error.message || "Write error");
    } finally {
      op.finish();
    }
  }

  function readMainPrtMaskAndBaud() {
    const mask =
      (elements.binIn.checked ? C.PROTO_MASK.BIN_IN : 0) |
      (elements.textIn.checked ? C.PROTO_MASK.TEXT_IN : 0) |
      (elements.binOut.checked ? C.PROTO_MASK.BIN_OUT : 0) |
      (elements.textOut.checked ? C.PROTO_MASK.TEXT_OUT : 0);
    const baudRate = Number(elements.portBaudSelect.value) || 9600;
    return { mask, baudRate };
  }

  elements.applyPrtBtn.addEventListener("click", async () => {
    if (!isConnected()) return;
    const { mask, baudRate } = readMainPrtMaskAndBaud();
    await applyPrt(mask, baudRate, `CFG-PRT mask=0x${S.hexByte(mask)} @ ${baudRate}`);
  });

  elements.presetDualProtoBtn.addEventListener("click", async () => {
    if (!isConnected()) return;
    elements.binIn.checked = true;
    elements.textIn.checked = true;
    elements.binOut.checked = true;
    elements.textOut.checked = true;
    updateNmeaWarning();
    const baudRate = Number(elements.portBaudSelect.value) || 9600;
    await applyPrt(
      C.PROTO_MASK.BIN_IN | C.PROTO_MASK.TEXT_IN | C.PROTO_MASK.BIN_OUT | C.PROTO_MASK.TEXT_OUT,
      baudRate,
      "Enable NMEA + CASIC Binary"
    );
  });

  elements.presetNmeaOnlyBtn.addEventListener("click", async () => {
    if (!isConnected()) return;
    elements.binIn.checked = true;
    elements.textIn.checked = true;
    elements.binOut.checked = false;
    elements.textOut.checked = true;
    updateNmeaWarning();
    const baudRate = Number(elements.portBaudSelect.value) || 9600;
    await applyPrt(
      C.PROTO_MASK.BIN_IN | C.PROTO_MASK.TEXT_IN | C.PROTO_MASK.TEXT_OUT,
      baudRate,
      "Disable CASIC Binary Output (NMEA only)"
    );
  });

  elements.openPrtAdvBtn?.addEventListener("click", () => {
    syncPrtAdvDialogFromState();
    if (elements.prtAdvDialog && !elements.prtAdvDialog.open) {
      elements.prtAdvDialog.showModal();
    }
  });

  elements.closePrtAdvBtn?.addEventListener("click", () => {
    elements.prtAdvDialog?.close();
  });

  elements.prtAdvDialog?.addEventListener("click", (event) => {
    if (event.target === elements.prtAdvDialog) {
      elements.prtAdvDialog.close();
    }
  });

  elements.prtAdvPortId?.addEventListener("change", () => {
    const portId = Number(elements.prtAdvPortId.value);
    const cached = portId === 0xff ? state.cfgPrt : state.cfgPrts[portId];
    if (cached) {
      const uart = C.decodeUartMode(cached.mode ?? 0x08c0);
      if (elements.prtAdvDataBits) setSelectValue(elements.prtAdvDataBits, uart.dataBits, "bits");
      if (elements.prtAdvParity && ["N", "E", "O"].includes(uart.parity)) {
        elements.prtAdvParity.value = uart.parity;
      }
      if (elements.prtAdvStopBits && ["1", "1.5", "2"].includes(uart.stopBits)) {
        elements.prtAdvStopBits.value = uart.stopBits;
      }
    }
    updatePrtAdvPreview();
  });

  [elements.prtAdvDataBits, elements.prtAdvParity, elements.prtAdvStopBits].forEach((el) => {
    el?.addEventListener("change", updatePrtAdvPreview);
  });

  elements.resetPrtAdvDefaultBtn?.addEventListener("click", () => {
    if (elements.prtAdvPortId) elements.prtAdvPortId.value = "0";
    if (elements.prtAdvDataBits) elements.prtAdvDataBits.value = "8";
    if (elements.prtAdvParity) elements.prtAdvParity.value = "N";
    if (elements.prtAdvStopBits) elements.prtAdvStopBits.value = "1";
    updatePrtAdvPreview();
  });

  elements.applyPrtAdvBtn?.addEventListener("click", async () => {
    if (!isConnected()) return;
    const { mask, baudRate } = readMainPrtMaskAndBaud();
    const { portId, mode, label: uartLabel } = readPrtAdvForm();
    const portTag = portId === 0xff ? "0xFF" : String(portId);
    await applyPrt(
      mask,
      baudRate,
      `CFG-PRT P${portTag} ${uartLabel} (${formatHex16(mode)}) @ ${baudRate}`,
      { portId, mode, cardKey: "prtAdv" }
    );
  });

  [elements.textOut, elements.binOut, elements.binIn, elements.textIn].forEach((el) => {
    el.addEventListener("change", updateNmeaWarning);
  });

  elements.portBaudSelect.addEventListener("change", () => {
    state.baudSelectTouched = true;
    updateBaudWarning();
  });

  document.querySelectorAll("[data-nmea-msg]").forEach((cb) => {
    cb.addEventListener("change", () => {
      updateNmeaWarning();
      const targetName = cb.dataset.nmeaMsg;
      const casicKey = Object.entries(C.CASIC_NMEA_MSG_MAP || {}).find(([, name]) => name === targetName)?.[0];
      if (casicKey) {
        const entry = msgRowsByKey.get(casicKey);
        if (entry) {
          const divider = clampInt(entry.rateInput.value, 1, 255, 1);
          setMsgRowRate(casicKey, cb.checked ? divider : 0);
        }
      }
    });
  });

  async function applyMsgBatch(items, labelPrefix) {
    if (!isConnected()) return;
    const op = beginOperation("msg");
    state.readingSettings = false;
    const binExpected = isBinOutExpected();
    let sentCount = 0;
    let ackCount = 0;
    let nakCount = 0;
    let timeoutCount = 0;
    const nakLabels = [];
    const timeoutLabels = [];

    try {
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        const shortKey = `${S.hexByte(item.cls)}:${S.hexByte(item.id)}`;
        if (!op.isCurrent()) return;
        const issueTags = [];
        if (nakCount > 0) issueTags.push(`${nakCount} NAK`);
        if (timeoutCount > 0) issueTags.push(`${timeoutCount} T/O`);
        op.setStatus(
          `Applying ${i + 1}/${items.length}...`,
          "neutral",
          `${item.label}${issueTags.length > 0 ? ` · ${issueTags.join(", ")}` : ""}`
        );
        const pkt = C.encodeCfgMsgSet(item.cls, item.id, item.rate);

        if (!binExpected) {
          await window.gpsdoSerialWriteBytes(pkt);
          window.terminalLogTx?.("TX-CASIC", `${item.label} (06:01)`, S.formatHexBytes(pkt));
          sentCount += 1;
          state.cfgMsgRates[shortKey] = item.rate;
          continue;
        }

        const res = await sendCasicSetWaitAck(pkt, C.CLASS_CFG, 0x01, item.label, 4000);
        if (!op.isCurrent()) return;
        if (res.status === "tx_error") {
          op.setStatus("TX failed", "fail", res.error || "Write error");
          return;
        }
        sentCount += 1;
        if (res.acked === true) {
          ackCount += 1;
          state.cfgMsgRates[shortKey] = item.rate;
        } else if (res.acked === false) {
          nakCount += 1;
          nakLabels.push(shortKey);
        } else {
          timeoutCount += 1;
          timeoutLabels.push(shortKey);
        }
      }

      if (!binExpected) {
        op.setStatus(
          "Sent (no ACK)",
          "warn",
          `${labelPrefix}: ${sentCount} sent; enable BIN_OUT to verify ACKs`
        );
        scheduleRender();
        return;
      }

      const failParts = [];
      if (nakLabels.length > 0) failParts.push(`NAK: ${nakLabels.join(", ")}`);
      if (timeoutLabels.length > 0) failParts.push(`Timeout: ${timeoutLabels.join(", ")}`);

      if (nakCount > 0) {
        const tone = nakCount === sentCount ? "fail" : "warn";
        op.setStatus(
          `CFG-MSG (${nakCount} NAK${timeoutCount ? `, ${timeoutCount} T/O` : ""})`,
          tone,
          `${labelPrefix}: ${ackCount}/${sentCount} ACK · ${failParts.join(" · ")}`
        );
      } else if (timeoutCount > 0 && ackCount > 0) {
        op.setStatus(
          `CFG-MSG (${timeoutCount} T/O)`,
          "warn",
          `${labelPrefix}: ${ackCount}/${sentCount} ACK · ${failParts.join(" · ")}`
        );
      } else if (timeoutCount === sentCount) {
        op.setStatus(
          "ACK timeout (06:01)",
          "fail",
          `${labelPrefix}: ${sentCount} commands sent, no binary ACK`
        );
      } else {
        op.setStatus(
          "CFG-MSG applied",
          "pass",
          `${labelPrefix}: ${ackCount}/${sentCount} accepted`
        );
      }
      scheduleRender();
    } catch (error) {
      op.setStatus("TX failed", "fail", error.message || "Write error");
    } finally {
      op.finish();
    }
  }

  elements.applyMsgBtn.addEventListener("click", async () => {
    if (!isConnected()) return;
    const checkboxes = elements.msgGrid.querySelectorAll("input[data-casic-msg-key]");
    const items = [];
    for (const cb of checkboxes) {
      const key = cb.dataset.casicMsgKey;
      const cls = Number(cb.dataset.casicCls);
      const id = Number(cb.dataset.casicId);
      const entry = msgRowsByKey.get(key);
      const divider = entry ? clampInt(entry.rateInput.value, 1, 255, 1) : 1;
      const rate = cb.checked ? setMsgRowRate(key, divider) : setMsgRowRate(key, 0);
      syncNmeaCheckboxFromCasicKey(key, rate);
      items.push({
        cls,
        id,
        rate,
        label: `CFG-MSG ${S.hexByte(cls)}:${S.hexByte(id)}=${rate}`
      });
    }
    updateNmeaWarning();
    await applyMsgBatch(items, "CFG-MSG");
  });

  elements.enableSvInfoBtn.addEventListener("click", async () => {
    if (!isConnected()) return;
    const enableKeys = new Set(["01:03", "01:20", "01:21", "01:22"]);
    const items = [];
    for (const key of enableKeys) {
      const msg = C.CASIC_NAV_MESSAGES.find((m) => m.key === key);
      if (!msg) continue;
      const entry = msgRowsByKey.get(key);
      const targetRate = entry ? clampInt(entry.rateInput.value, 1, 255, 1) : 1;
      setMsgRowRate(key, targetRate);
      items.push({ cls: msg.cls, id: msg.id, rate: targetRate, label: `Enable ${msg.name}=${targetRate}` });
    }
    await applyMsgBatch(items, "Enable SVINFO + PV");
  });

  elements.applyRatePcasBtn.addEventListener("click", async () => {
    if (!isConnected()) return;
    const ms = Number(elements.rateSelect.value) || 1000;
    const op = beginOperation("rate");
    state.readingSettings = false;
    try {
      op.setStatus("Applying $PCAS02...", "neutral", `Setting fix rate ${ms} ms`);
      await writeNmeaRaw(C.buildPcasRate(ms));
      if (!op.isCurrent()) return;

      if (!isBinOutExpected()) {
        op.setStatus(`Rate sent (${ms} ms)`, "pass", `$PCAS02=${ms} ms — NMEA command does not return ACK`);
        return;
      }

      const poll = await sendCasicPollWaitAck(
        C.encodeCfgRatePoll(),
        C.CLASS_CFG,
        0x04,
        "CFG-RATE",
        "Verify CFG-RATE",
        3500
      );
      if (!op.isCurrent()) return;

      if (poll.acked === true && state.cfgRate) {
        if (state.cfgRate.intervalMs === ms) {
          op.setStatus(`Rate set (${ms} ms)`, "pass", `$PCAS02 verified via CFG-RATE (${ms} ms)`);
        } else {
          op.setStatus(
            "Rate mismatch",
            "warn",
            `Sent $PCAS02 (${ms} ms); module reports ${state.cfgRate.intervalMs} ms`
          );
        }
      } else {
        op.setStatus(`Rate sent (${ms} ms)`, "pass", `$PCAS02=${ms} ms sent`);
      }
    } catch (error) {
      op.setStatus("TX failed", "fail", error.message || "Write error");
    } finally {
      op.finish();
    }
  });

  elements.applyRateCfgBtn.addEventListener("click", async () => {
    if (!isConnected()) return;
    const ms = Number(elements.rateSelect.value) || 1000;
    const op = beginOperation("rate");
    state.readingSettings = false;
    try {
      op.setStatus("Applying CFG-RATE...", "neutral", `Setting update interval ${ms} ms (06:04)`);
      const res = await sendCasicSetWaitAck(
        C.encodeCfgRateSet(ms),
        C.CLASS_CFG,
        0x04,
        `CFG-RATE ${ms} ms`,
        3500
      );
      if (!op.isCurrent()) return;

      if (res.status === "tx_error") {
        op.setStatus("TX failed", "fail", res.error || "Write error");
        return;
      }
      if (res.acked === false) {
        op.setStatus("NAK 06:04", "fail", `Module rejected CFG-RATE ${ms} ms`);
        return;
      }
      if (res.acked === null) {
        op.setStatus(
          isBinOutExpected() ? "ACK timeout (06:04)" : "Sent (no ACK)",
          isBinOutExpected() ? "fail" : "warn",
          isBinOutExpected()
            ? `No ACK-ACK/NAK for CFG-RATE ${ms} ms`
            : `CFG-RATE ${ms} ms sent; enable BIN_OUT to verify ACK`
        );
        return;
      }

      const poll = await sendCasicPollWaitAck(
        C.encodeCfgRatePoll(),
        C.CLASS_CFG,
        0x04,
        "CFG-RATE",
        "CFG-RATE verify poll",
        3500
      );
      if (!op.isCurrent()) return;

      if (poll.status === "tx_error") {
        op.setStatus("TX failed", "fail", poll.error || "Write error");
      } else if (poll.acked === true && state.cfgRate) {
        if (state.cfgRate.intervalMs === ms) {
          op.setStatus("CFG-RATE verified", "pass", `Update interval set to ${ms} ms`);
        } else {
          op.setStatus(
            "CFG-RATE mismatch",
            "warn",
            `Requested ${ms} ms; module reports ${state.cfgRate.intervalMs} ms`
          );
        }
      } else {
        op.setStatus("ACK 06:04", "pass", `CFG-RATE ${ms} ms accepted`);
      }
    } catch (error) {
      op.setStatus("TX failed", "fail", error.message || "Write error");
    } finally {
      op.finish();
    }
  });

  function readNmeaCheckboxes() {
    const rates = {};
    document.querySelectorAll("[data-nmea-msg]").forEach((cb) => {
      rates[cb.dataset.nmeaMsg] = cb.checked;
    });
    return rates;
  }

  function formatEnabledNmea(rates) {
    const active = Object.entries(rates)
      .filter(([, enabled]) => Boolean(enabled))
      .map(([name]) => name);
    return active.length > 0 ? active.join(", ") : "All off";
  }

  elements.applyPcas03Btn.addEventListener("click", async () => {
    if (!isConnected()) return;
    const rates = readNmeaCheckboxes();
    await sendNmeaCommand(
      C.buildPcasNmeaMask(rates),
      "NMEA filter sent",
      `$PCAS03 (${formatEnabledNmea(rates)}) — NMEA command does not return ACK`,
      "nmea"
    );
  });

  elements.presetGpsdoNmeaBtn.addEventListener("click", async () => {
    if (!isConnected()) return;
    const minimal = new Set(["GGA", "RMC", "GSA", "GSV"]);
    document.querySelectorAll("[data-nmea-msg]").forEach((cb) => {
      cb.checked = minimal.has(cb.dataset.nmeaMsg);
    });
    setMsgRowRate("4E:07", 0);
    updateNmeaWarning();
    const rates = readNmeaCheckboxes();
    await sendNmeaCommand(
      C.buildPcasNmeaMask(rates),
      "GPSDO NMEA sent",
      `$PCAS03 (${formatEnabledNmea(rates)}) — NMEA command does not return ACK`,
      "nmea"
    );
  });

  function clampInt(raw, min, max, fallback) {
    const n = Math.round(Number(raw));
    if (raw === "" || !Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function clampFloat(raw, min, max, fallback) {
    const n = Number(raw);
    if (raw === "" || !Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  elements.applyNavxBtn.addEventListener("click", async () => {
    if (!isConnected()) return;
    const navSystem =
      (elements.sysGps.checked ? C.NAV_SYSTEM.GPS : 0) |
      (elements.sysBds.checked ? C.NAV_SYSTEM.BDS : 0) |
      (elements.sysGlonass.checked ? C.NAV_SYSTEM.GLONASS : 0);

    const dynModel = Number(elements.dynModel.value);
    const fixMode = Number(elements.fixMode.value);
    const minSVs = clampInt(elements.minSvs.value, 1, 32, 4);
    const maxSVs = clampInt(elements.maxSvs.value, minSVs, 32, 32);
    const minCNO = clampInt(elements.minCno.value, 0, 60, 10);
    const minElev = clampInt(elements.minElev.value, -10, 60, 5);
    const iniFix3D = Number(elements.iniFix3d?.value || 0) ? 1 : 0;
    const drLimit = clampInt(elements.drLimit?.value, 0, 255, 0);
    const staticHoldTh = clampFloat(elements.staticHold?.value, 0, 50, 0);
    elements.minSvs.value = String(minSVs);
    elements.maxSvs.value = String(maxSVs);
    elements.minCno.value = String(minCNO);
    elements.minElev.value = String(minElev);
    if (elements.drLimit) {
      elements.drLimit.value = String(drLimit);
    }
    if (elements.staticHold) {
      elements.staticHold.value = String(Number(staticHoldTh.toFixed(3)));
    }

    await applyCfgNavxAndVerify(
      {
        dynModel,
        fixMode,
        minSVs,
        maxSVs,
        minCNO,
        iniFix3D,
        minElev,
        drLimit,
        staticHoldTh,
        navSystem: navSystem || undefined
      },
      "CFG-NAVX navigation settings",
      "navx",
      (cfg) => {
        const diffs = [];
        if (cfg.dynModel !== dynModel) diffs.push(`dyn=${cfg.dynModel} (req ${dynModel})`);
        if (cfg.fixMode !== fixMode) diffs.push(`fix=${cfg.fixMode} (req ${fixMode})`);
        if (cfg.minSVs !== minSVs) diffs.push(`minSV=${cfg.minSVs} (req ${minSVs})`);
        if (cfg.minCNO !== minCNO) diffs.push(`minCNO=${cfg.minCNO} (req ${minCNO})`);
        if (cfg.minElev !== minElev) diffs.push(`minElev=${cfg.minElev} (req ${minElev})`);
        if (cfg.iniFix3D !== iniFix3D) diffs.push(`ini3D=${cfg.iniFix3D} (req ${iniFix3D})`);
        if (cfg.drLimit !== drLimit) diffs.push(`drLimit=${cfg.drLimit} (req ${drLimit})`);
        if (cfg.staticHoldTh !== null && Math.abs(cfg.staticHoldTh - staticHoldTh) > 0.002) {
          diffs.push(`hold=${Number(cfg.staticHoldTh.toFixed(3))} (req ${Number(staticHoldTh.toFixed(3))})`);
        }
        if (diffs.length === 0) {
          const holdText = cfg.staticHoldTh !== null ? ` · hold=${Number(cfg.staticHoldTh.toFixed(2))} m/s` : "";
          return {
            ok: true,
            detail: `dyn=${cfg.dynModel} · fix=${cfg.fixMode} · minSV=${cfg.minSVs} · minCNO=${cfg.minCNO} dB-Hz · ini3D=${cfg.iniFix3D} · DR=${cfg.drLimit}s${holdText}`
          };
        }
        return {
          ok: false,
          detail: `Accepted ACK, readback differs: ${diffs.join(", ")}`
        };
      }
    );
  });

  elements.applyTpBtn.addEventListener("click", async () => {
    if (!isConnected()) return;
    const intervalUs = clampInt(elements.tpInterval.value, 1000, 10000000, 1000000);
    const widthUs = clampInt(elements.tpWidth.value, 0, Math.max(0, intervalUs - 1), 100000);
    const enable = Number(elements.tpEnable.value);
    const polar = Number(elements.tpPolar.value);
    const timeRef = Number(elements.tpTimeRef?.value ?? state.cfgTp?.timeRef ?? 0);
    const timeSource = Number(elements.tpTimeSource?.value ?? state.cfgTp?.timeSource ?? 0);
    const rawDelayNs = Number(elements.tpUserDelayNs?.value);
    const userDelayNs = Number.isFinite(rawDelayNs) ? Math.round(rawDelayNs) : 0;
    const userDelay = userDelayNs / 1e9;
    elements.tpInterval.value = String(intervalUs);
    elements.tpWidth.value = String(widthUs);
    if (elements.tpUserDelayNs) {
      elements.tpUserDelayNs.value = String(userDelayNs);
    }

    const op = beginOperation("tp");
    state.readingSettings = false;
    const pkt = C.encodeCfgTpSet({
      intervalUs,
      widthUs,
      enable,
      polar,
      timeRef,
      timeSource,
      userDelay
    });

    try {
      op.setStatus("Applying CFG-TP...", "neutral", `Setting 1PPS interval ${intervalUs} µs, width ${widthUs} µs`);
      const res = await sendCasicSetWaitAck(pkt, C.CLASS_CFG, 0x03, "CFG-TP 1PPS settings", 3500);
      if (!op.isCurrent()) return;

      if (res.status === "tx_error") {
        op.setStatus("TX failed", "fail", res.error || "Write error");
        return;
      }
      if (res.acked === false) {
        op.setStatus("NAK 06:03", "fail", "Module rejected CFG-TP 1PPS settings");
        return;
      }
      if (res.acked === null) {
        op.setStatus(
          isBinOutExpected() ? "ACK timeout (06:03)" : "Sent (no ACK)",
          isBinOutExpected() ? "fail" : "warn",
          isBinOutExpected()
            ? "No ACK-ACK/NAK for CFG-TP (06:03)"
            : "CFG-TP sent; enable BIN_OUT to verify ACK"
        );
        return;
      }

      const poll = await sendCasicPollWaitAck(
        C.encodeCfgTpPoll(),
        C.CLASS_CFG,
        0x03,
        "CFG-TP",
        "CFG-TP verify poll",
        3500
      );
      if (!op.isCurrent()) return;

      if (poll.status === "tx_error") {
        op.setStatus("TX failed", "fail", poll.error || "Write error");
      } else if (poll.acked === true && state.cfgTp) {
        const diffs = [];
        if (state.cfgTp.intervalUs !== intervalUs) {
          diffs.push(`interval=${state.cfgTp.intervalUs} µs (req ${intervalUs} µs)`);
        }
        if (state.cfgTp.widthUs !== widthUs) {
          diffs.push(`width=${state.cfgTp.widthUs} µs (req ${widthUs} µs)`);
        }
        if (state.cfgTp.enable !== enable) {
          diffs.push(`mode=${state.cfgTp.enable} (req ${enable})`);
        }
        if (state.cfgTp.polar !== polar) {
          diffs.push(`polar=${state.cfgTp.polar} (req ${polar})`);
        }
        if (state.cfgTp.timeRef !== timeRef) {
          diffs.push(`ref=${state.cfgTp.timeRef} (req ${timeRef})`);
        }
        if (state.cfgTp.timeSource !== timeSource) {
          diffs.push(`src=${state.cfgTp.timeSource} (req ${timeSource})`);
        }
        if (Math.abs((state.cfgTp.userDelay || 0) - userDelay) > 5e-9) {
          const gotNs = Math.round((state.cfgTp.userDelay || 0) * 1e9);
          diffs.push(`delay=${gotNs} ns (req ${userDelayNs} ns)`);
        }
        if (diffs.length === 0) {
          const refLabel = state.cfgTp.timeRef === 1 ? "Sat" : "UTC";
          const srcLabel = ["GPS", "BDS", "GLN"][state.cfgTp.timeSource] || state.cfgTp.timeSource;
          const delayNs = Math.round((state.cfgTp.userDelay || 0) * 1e9);
          op.setStatus(
            "CFG-TP verified",
            "pass",
            `Interval ${state.cfgTp.intervalUs} µs · Width ${state.cfgTp.widthUs} µs · ${refLabel}/${srcLabel} · delay ${delayNs} ns`
          );
        } else {
          op.setStatus(
            "CFG-TP partial",
            "warn",
            `Module kept: ${diffs.join(", ")}`
          );
        }
      } else {
        op.setStatus("ACK 06:03", "pass", `CFG-TP accepted (verify poll ${poll.acked === false ? "NAK" : "timeout"})`);
      }
    } catch (error) {
      op.setStatus("TX failed", "fail", error.message || "Write error");
    } finally {
      op.finish();
    }
  });

  function geodeticToEcef(latDeg, lonDeg, heightM) {
    const a = 6378137.0;
    const f = 1 / 298.257223563;
    const e2 = 2 * f - f * f;
    const lat = (latDeg * Math.PI) / 180;
    const lon = (lonDeg * Math.PI) / 180;
    const sinLat = Math.sin(lat);
    const cosLat = Math.cos(lat);
    const N = a / Math.sqrt(1 - e2 * sinLat * sinLat);
    const h = Number.isFinite(heightM) ? heightM : 0;
    return {
      x: (N + h) * cosLat * Math.cos(lon),
      y: (N + h) * cosLat * Math.sin(lon),
      z: (N * (1 - e2) + h) * sinLat
    };
  }

  if (elements.tmodeFillEcefBtn) {
    elements.tmodeFillEcefBtn.addEventListener("click", () => {
      const snap = tracker.getSnapshot();
      const fix = snap?.fix;
      if (fix && Number.isFinite(fix.ecefX) && Number.isFinite(fix.ecefY) && Number.isFinite(fix.ecefZ)) {
        elements.tmodeFixedX.value = fix.ecefX.toFixed(3);
        elements.tmodeFixedY.value = fix.ecefY.toFixed(3);
        elements.tmodeFixedZ.value = fix.ecefZ.toFixed(3);
        setCardStatus("tmode", "ECEF filled", "pass", "Copied from NAV-SOL (01:02)");
        return;
      }
      if (fix && Number.isFinite(fix.lat) && Number.isFinite(fix.lon)) {
        const h = Number.isFinite(fix.height) ? fix.height : (Number.isFinite(fix.alt) ? fix.alt + (Number.isFinite(fix.sepGeoid) ? fix.sepGeoid : 0) : 0);
        const ecef = geodeticToEcef(fix.lat, fix.lon, h);
        elements.tmodeFixedX.value = ecef.x.toFixed(3);
        elements.tmodeFixedY.value = ecef.y.toFixed(3);
        elements.tmodeFixedZ.value = ecef.z.toFixed(3);
        setCardStatus("tmode", "ECEF computed", "pass", "Converted from current Lat/Lon/Alt");
        return;
      }
      setCardStatus("tmode", "No fix yet", "warn", "Waiting for NAV-SOL ECEF or NMEA/NAV-PV position");
    });
  }

  if (elements.applyTmodeBtn) {
    elements.applyTmodeBtn.addEventListener("click", async () => {
      if (!isConnected()) return;
      const mode = clampInt(elements.tmodeMode?.value, 0, 2, 0);
      const svinMinDur = clampInt(elements.tmodeSvinDur?.value, 0, 86400, 60);
      const svinVarLimit = clampFloat(elements.tmodeSvinVar?.value, 0, 1e9, 25);
      const fixedPosVar = clampFloat(elements.tmodeFixedVar?.value, 0, 1e9, 1);
      const fixedPosX = clampFloat(elements.tmodeFixedX?.value, -1e9, 1e9, 0);
      const fixedPosY = clampFloat(elements.tmodeFixedY?.value, -1e9, 1e9, 0);
      const fixedPosZ = clampFloat(elements.tmodeFixedZ?.value, -1e9, 1e9, 0);

      if (elements.tmodeSvinDur) elements.tmodeSvinDur.value = String(svinMinDur);
      if (elements.tmodeSvinVar) elements.tmodeSvinVar.value = String(svinVarLimit);
      if (elements.tmodeFixedVar) elements.tmodeFixedVar.value = String(fixedPosVar);
      if (elements.tmodeFixedX) elements.tmodeFixedX.value = String(fixedPosX);
      if (elements.tmodeFixedY) elements.tmodeFixedY.value = String(fixedPosY);
      if (elements.tmodeFixedZ) elements.tmodeFixedZ.value = String(fixedPosZ);

      const op = beginOperation("tmode");
      state.readingSettings = false;
      const pkt = C.encodeCfgTmodeSet({
        mode,
        fixedPosX,
        fixedPosY,
        fixedPosZ,
        fixedPosVar,
        svinMinDur,
        svinVarLimit
      });

      try {
        op.setStatus("Applying CFG-TMODE...", "neutral", `Setting time mode ${mode} (06:06)`);
        const res = await sendCasicSetWaitAck(pkt, C.CLASS_CFG, 0x06, "CFG-TMODE timing mode", 3500);
        if (!op.isCurrent()) return;

        if (res.status === "tx_error") {
          op.setStatus("TX failed", "fail", res.error || "Write error");
          return;
        }
        if (res.acked === false) {
          state.cfgTmodeUnsupported = true;
          if (elements.tmodeMeta) {
            elements.tmodeMeta.textContent = "Unsupported (06:06 NAK)";
          }
          op.setStatus("NAK 06:06", "fail", "Module rejected CFG-TMODE (may not be supported on this firmware)");
          return;
        }
        if (res.acked === null) {
          op.setStatus(
            isBinOutExpected() ? "ACK timeout (06:06)" : "Sent (no ACK)",
            isBinOutExpected() ? "fail" : "warn",
            isBinOutExpected()
              ? "No ACK-ACK/NAK for CFG-TMODE (06:06)"
              : "CFG-TMODE sent; enable BIN_OUT to verify ACK"
          );
          return;
        }

        const poll = await sendCasicPollWaitAck(
          C.encodeCfgTmodePoll(),
          C.CLASS_CFG,
          0x06,
          "CFG-TMODE",
          "CFG-TMODE verify poll",
          3500
        );
        if (!op.isCurrent()) return;

        if (poll.status === "tx_error") {
          op.setStatus("TX failed", "fail", poll.error || "Write error");
        } else if (poll.acked === true && state.cfgTmode) {
          const diffs = [];
          if (state.cfgTmode.mode !== mode) diffs.push(`mode=${state.cfgTmode.mode} (req ${mode})`);
          if (state.cfgTmode.svinMinDur !== svinMinDur) diffs.push(`dur=${state.cfgTmode.svinMinDur}s (req ${svinMinDur}s)`);
          if (Math.abs((state.cfgTmode.svinVarLimit || 0) - svinVarLimit) > 0.05) {
            diffs.push(`svinVar=${state.cfgTmode.svinVarLimit.toFixed(2)} (req ${svinVarLimit})`);
          }
          if (Math.abs((state.cfgTmode.fixedPosVar || 0) - fixedPosVar) > 0.05) {
            diffs.push(`fixedVar=${state.cfgTmode.fixedPosVar.toFixed(2)} (req ${fixedPosVar})`);
          }
          if (mode === 2) {
            if (Math.abs((state.cfgTmode.fixedPosX || 0) - fixedPosX) > 0.05) diffs.push("X");
            if (Math.abs((state.cfgTmode.fixedPosY || 0) - fixedPosY) > 0.05) diffs.push("Y");
            if (Math.abs((state.cfgTmode.fixedPosZ || 0) - fixedPosZ) > 0.05) diffs.push("Z");
          }
          if (diffs.length === 0) {
            const modeLabels = { 0: "Disabled", 1: "Survey-in", 2: "Fixed ECEF" };
            op.setStatus(
              "CFG-TMODE verified",
              "pass",
              `${modeLabels[state.cfgTmode.mode] || state.cfgTmode.mode} · dur ${state.cfgTmode.svinMinDur}s · svinVar ${state.cfgTmode.svinVarLimit.toFixed(1)} m²`
            );
          } else {
            op.setStatus("CFG-TMODE partial", "warn", `Module kept: ${diffs.join(", ")}`);
          }
        } else {
          op.setStatus("ACK 06:06", "pass", `CFG-TMODE accepted (verify poll ${poll.acked === false ? "NAK" : "timeout"})`);
        }
      } catch (error) {
        op.setStatus("TX failed", "fail", error.message || "Write error");
      } finally {
        op.finish();
      }
    });
  }

  if (elements.queryPcas06Btn) {
    elements.queryPcas06Btn.addEventListener("click", async () => {
      if (!isConnected()) return;
      const op = beginOperation("txt");
      state.readingSettings = false;
      try {
        op.setStatus("Querying $PCAS06...", "neutral", "Requesting module text info ($PCAS06,0)");
        const txtPromise = waitForTxtBurst(1500, 220);
        await writeNmeaRaw(C.buildPcasVersionQuery(0));
        const ok = await txtPromise;
        if (!op.isCurrent()) return;
        if (ok) {
          op.setStatus("$PCAS06 received", "pass", "Updated receiver text log & module info");
        } else {
          op.setStatus("No $GPTXT reply", "warn", "Ensure NMEA Output and TXT sentence are enabled");
        }
        scheduleRender();
      } catch (error) {
        op.setStatus("TX failed", "fail", error.message || "Write error");
      } finally {
        op.finish();
      }
    });
  }

  async function sendCasicReset(startMode, label) {
    if (!isConnected()) return;
    const op = beginOperation("reset");
    state.readingSettings = false;
    const pkt = C.encodeCfgRst(startMode);
    try {
      if (!isBinOutExpected()) {
        await window.gpsdoSerialWriteBytes(pkt);
        window.terminalLogTx?.("TX-CASIC", `${label} (06:02)`, S.formatHexBytes(pkt));
        op.setStatus("Reset sent (06:02)", "pass", `${label} sent (CFG-RST 06:02)`);
        return;
      }

      op.setStatus("Sending CFG-RST...", "neutral", `${label} (06:02)`);
      const res = await sendCasicSetWaitAck(pkt, C.CLASS_CFG, 0x02, label, 1500);
      if (!op.isCurrent()) return;

      if (res.status === "tx_error") {
        op.setStatus("TX failed", "fail", res.error || "Write error");
      } else if (res.acked === false) {
        op.setStatus("NAK 06:02", "fail", `Module rejected ${label} (06:02)`);
      } else if (res.acked === true) {
        op.setStatus("CFG-RST ACK", "pass", `${label} (06:02) accepted — module rebooting`);
      } else {
        op.setStatus("CFG-RST sent", "pass", `${label} (06:02) sent — module rebooting`);
      }
    } catch (error) {
      op.setStatus("TX failed", "fail", error.message || "Write error");
    } finally {
      op.finish();
    }
  }

  elements.resetHotBtn.addEventListener("click", () => {
    resetAllSafetyArms();
    sendNmeaCommand(C.buildPcasReset(0), "Reset sent", "Hot Start ($PCAS10,0)", "reset");
  });
  elements.resetWarmBtn.addEventListener("click", () => {
    resetAllSafetyArms();
    sendNmeaCommand(C.buildPcasReset(1), "Reset sent", "Warm Start ($PCAS10,1)", "reset");
  });
  elements.resetColdBtn.addEventListener("click", () => {
    resetAllSafetyArms();
    sendNmeaCommand(C.buildPcasReset(2), "Reset sent", "Cold Start ($PCAS10,2)", "reset");
  });

  elements.resetFactoryBtn.addEventListener("click", async () => {
    if (!isConnected()) return;
    resetClearFlashArm();
    resetCfgFactoryArm();
    if (!state.factoryArmed) {
      state.factoryArmed = true;
      elements.resetFactoryBtn.textContent = "Confirm Factory Reset";
      setCommandStatus("Confirm reset", "warn", "Click 'Confirm Factory Reset' within 5s to execute $PCAS10,3", "reset");
      state.factoryArmTimer = window.setTimeout(() => {
        resetFactoryArm();
      }, 5000);
      return;
    }
    resetFactoryArm();
    await sendNmeaCommand(C.buildPcasReset(3), "Factory reset sent", "Factory Reset ($PCAS10,3)", "reset");
  });

  if (elements.cfgResetHotBtn) {
    elements.cfgResetHotBtn.addEventListener("click", () => {
      resetAllSafetyArms();
      sendCasicReset(0, "Hot Start");
    });
  }
  if (elements.cfgResetWarmBtn) {
    elements.cfgResetWarmBtn.addEventListener("click", () => {
      resetAllSafetyArms();
      sendCasicReset(1, "Warm Start");
    });
  }
  if (elements.cfgResetColdBtn) {
    elements.cfgResetColdBtn.addEventListener("click", () => {
      resetAllSafetyArms();
      sendCasicReset(2, "Cold Start");
    });
  }
  if (elements.cfgResetFactoryBtn) {
    elements.cfgResetFactoryBtn.addEventListener("click", async () => {
      if (!isConnected()) return;
      resetClearFlashArm();
      resetFactoryArm();
      if (!state.cfgFactoryArmed) {
        state.cfgFactoryArmed = true;
        elements.cfgResetFactoryBtn.textContent = "Confirm Factory Reset";
        setCommandStatus(
          "Confirm reset",
          "warn",
          "Click 'Confirm Factory Reset' within 5s to execute binary CFG-RST (06:02) Factory Reset",
          "reset"
        );
        state.cfgFactoryArmTimer = window.setTimeout(() => {
          resetCfgFactoryArm();
        }, 5000);
        return;
      }
      resetCfgFactoryArm();
      await sendCasicReset(3, "Factory Reset");
    });
  }

  // --- Shared App Hooks ---

  window.onGpsdoNmeaFrame = function onGpsdoNmeaFrame(payload, _rawFrame, alreadyFed) {
    if (!alreadyFed) {
      tracker.feedNmeaPayload(payload);
    }
    if (state.pendingTxt && /^(?:[A-Z]{2}TXT,|PCAS06,)/.test(payload)) {
      const pending = state.pendingTxt;
      pending.received = true;
      if (pending.debounceTimer !== null) {
        window.clearTimeout(pending.debounceTimer);
      }
      pending.debounceTimer = window.setTimeout(() => {
        if (state.pendingTxt === pending) {
          resolvePendingTxt(true);
        }
      }, pending.settleMs);
    }
    scheduleRender();
  };

  window.onGpsdoBinaryFrame = function onGpsdoBinaryFrame(frame, preDecoded) {
    const decoded = preDecoded !== undefined ? preDecoded : C.decodeBinaryFrame(frame);
    if (!decoded) return;

    if (preDecoded === undefined) {
      tracker.feedBinaryDecoded(decoded);
    }

    if (decoded.type === "CFG-PRT") {
      applyCfgPrtToUi(decoded.data);
    } else if (decoded.type === "CFG-NAVX") {
      applyCfgNavxToUi(decoded.data);
    } else if (decoded.type === "CFG-RATE") {
      applyCfgRateToUi(decoded.data);
    } else if (decoded.type === "CFG-TP") {
      applyCfgTpToUi(decoded.data);
    } else if (decoded.type === "CFG-TMODE") {
      applyCfgTmodeToUi(decoded.data);
    } else if (decoded.type === "CFG-MSG") {
      applyCfgMsgToUi(decoded.data.items);
    }

    if (decoded.type === "ACK-ACK" || decoded.type === "ACK-NAK") {
      const targetKey = `${S.hexByte(decoded.data.targetCls)}:${S.hexByte(decoded.data.targetId)}`;
      const acked = Boolean(decoded.data.acked);

      if (state.pendingAck && state.pendingAck.targetKey === targetKey) {
        resolvePendingAck({ sent: true, acked, status: acked ? "ack" : "nak" });
      }
      if (state.pendingPoll && state.pendingPoll.targetKey === targetKey) {
        resolvePendingPoll({
          sent: true,
          acked,
          dataReceived: state.pendingPoll.dataReceived,
          status: acked ? "ack" : "nak"
        });
      }
    } else if (state.pendingPoll && decoded.type === state.pendingPoll.expectedType) {
      const pending = state.pendingPoll;
      pending.dataReceived = true;
      if (pending.allowDataOnly && pending.graceTimer === null) {
        pending.graceTimer = window.setTimeout(() => {
          if (state.pendingPoll === pending) {
            resolvePendingPoll({
              sent: true,
              acked: true,
              dataReceived: true,
              status: "data"
            });
          }
        }, 150);
      }
    }

    scheduleRender();
  };

  window.onGpsdoConnectionChange = function onGpsdoConnectionChange(connected, label) {
    if (connected) {
      state.activeOpBusy = false;
      state.connectedAt = Date.now();
      clearCardStatuses();
      setCommandStatus("Ready", "neutral", `${label} · Click 'Read settings' to poll module`);
    } else {
      state.connectedAt = 0;
      state.cfgTmode = null;
      state.monVerUnsupported = false;
      state.cfgTmodeUnsupported = false;
      state.baudSelectTouched = false;
      if (elements.tmodeMeta) {
        elements.tmodeMeta.textContent = "CFG-TMODE (06:06)";
      }
      cancelPendingWaiters();
      state.activeOpSeq += 1;
      state.activeOpBusy = false;
      state.readingSettings = false;
      resetAllSafetyArms();
      clearCardStatuses();
      updateBaudWarning();
      setCommandStatus("Idle", "neutral", label || "Port disconnected");
    }
    updateButtonsEnabled();
    scheduleRender();
  };

  window.onGpsdoTabChange = function onGpsdoTabChange(tabId) {
    if (tabId === "atgmTab") {
      render();
    }
  };

  window.onGpsdoDataReset = function onGpsdoDataReset(alreadyReset) {
    if (!alreadyReset) {
      tracker.reset();
    }
    state.connectedAt = isConnected() ? Date.now() : 0;
    state.configuredSystems = null;
    state.cfgPrt = null;
    state.cfgPrts = {};
    state.cfgRate = null;
    state.cfgNavx = null;
    state.cfgTp = null;
    state.cfgTmode = null;
    state.cfgMsgRates = {};
    state.monVerUnsupported = false;
    state.cfgTmodeUnsupported = false;
    if (elements.tmodeMeta) {
      elements.tmodeMeta.textContent = "CFG-TMODE (06:06)";
    }
    state.baudSelectTouched = false;
    state.nmeaMsgSyncedFromCfg = false;
    state.activeOpSeq += 1;
    state.activeOpBusy = false;
    state.readingSettings = false;
    cancelPendingWaiters();
    clearCardStatuses();
    updateBaudWarning();
    updateButtonsEnabled();
    resetAllSafetyArms();
    scheduleRender();
  };

  // Refresh live rolling-window indicators periodically while connected
  window.setInterval(() => {
    if (isConnected()) {
      scheduleRender();
    }
  }, 1500);

  render();
})();
