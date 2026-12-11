(function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const SKY_CENTER = 210;
  const SKY_RADIUS = 162;

  const SYSTEM_STYLES = {
    GPS: { prefix: "G", color: "#0f766e", shape: "circle" },
    BDS: { prefix: "B", color: "#2563eb", shape: "diamond" },
    GLONASS: { prefix: "R", color: "#c26a0c", shape: "triangle" },
    GALILEO: { prefix: "E", color: "#7c3aed", shape: "square" }
  };

  const C = window.CasicProtocol;
  const tracker = C.sharedTracker || C.createGnssTracker();

  const elements = {
    satSummary: document.getElementById("satSummary"),
    satBody: document.getElementById("satBody"),
    skyPlot: document.getElementById("satSkyPlot"),
    inspectInfo: document.getElementById("satInspectInfo"),
    unpositionedWrap: document.getElementById("satUnpositionedWrap"),
    unpositionedList: document.getElementById("satUnpositionedList"),
    navStreamState: document.getElementById("navStreamState"),
    posLatLon: document.getElementById("navPosLatLon"),
    posCoordsDms: document.getElementById("navPosCoordsDms"),
    posAltValue: document.getElementById("navPosAltValue"),
    posAltDetail: document.getElementById("navPosAltDetail"),
    velSpeedValue: document.getElementById("navVelSpeedValue"),
    velSpeedDetail: document.getElementById("navVelSpeedDetail"),
    velEnuValue: document.getElementById("navVelEnuValue"),
    velEnuDetail: document.getElementById("navVelEnuDetail"),
    velHeadingValue: document.getElementById("navVelHeadingValue"),
    posUtcDetail: document.getElementById("navPosUtcDetail"),
    posAccValue: document.getElementById("navPosAccValue"),
    posDopDetail: document.getElementById("navPosDopDetail"),
    worldMap: document.getElementById("navWorldMap"),
    worldMapCaption: document.getElementById("navMapCaption"),
    navigationTab: document.getElementById("navigationTab")
  };

  const state = {
    satFilter: "ALL",
    selectedKey: null,
    hoveredKey: null,
    lastSatellites: [],
    lastFiltered: [],
    lastRenderHadFreshData: false,
    skyMarkersGroup: null,
    worldMapOverlayGroup: null,
    renderTimer: null
  };

  function isConnected() {
    return window.gpsdoSerialIsConnected?.() === true;
  }

  function svgEl(tag, attrs, text) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute(k, String(v));
      }
    }
    if (text !== undefined) {
      node.textContent = String(text);
    }
    return node;
  }

  function satKey(sat) {
    return `${sat.system}:${sat.svid}`;
  }

  function formatDms(deg, posHemi, negHemi) {
    const hemi = deg >= 0 ? posHemi : negHemi;
    const abs = Math.abs(deg);
    const d = Math.floor(abs);
    const minFloat = (abs - d) * 60;
    const m = Math.floor(minFloat);
    const s = (minFloat - m) * 60;
    return `${d}°${String(m).padStart(2, "0")}'${s.toFixed(1).padStart(4, "0")}"${hemi}`;
  }

  function formatCompassDir(deg) {
    if (!Number.isFinite(deg)) return "";
    const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    const norm = ((deg % 360) + 360) % 360;
    return dirs[Math.round(norm / 45) % 8];
  }

  function formatSignedVelocity(v) {
    if (!Number.isFinite(v)) return "--";
    const rounded = Math.abs(v) < 0.005 ? 0 : v;
    const sign = rounded > 0 ? "+" : "";
    return `${sign}${rounded.toFixed(2)}`;
  }

  function formatUtcSummary(fix, timeUtc) {
    const pad2 = (n) => String(n).padStart(2, "0");
    if (timeUtc && timeUtc.hasData && (timeUtc.active || !fix.utcTime)) {
      const datePart = `${timeUtc.year}-${pad2(timeUtc.month)}-${pad2(timeUtc.day)}`;
      const timePart = `${pad2(timeUtc.hour)}:${pad2(timeUtc.min)}:${pad2(timeUtc.sec)}`;
      return `${datePart} ${timePart} UTC`;
    }
    if (!fix.utcTime || fix.utcTime.length < 6) return "";
    const hh = fix.utcTime.slice(0, 2);
    const mm = fix.utcTime.slice(2, 4);
    const ss = fix.utcTime.slice(4, 6);
    let dateStr = "";
    if (fix.utcFullDate) {
      dateStr = `${fix.utcFullDate} `;
    } else if (fix.utcDate && fix.utcDate.length === 6) {
      dateStr = `${fix.utcDate.slice(0, 2)}.${fix.utcDate.slice(2, 4)}.${fix.utcDate.slice(4, 6)} `;
    }
    return `${dateStr}${hh}:${mm}:${ss} UTC`;
  }

  function formatFixQualityLabel(fix, navStatus) {
    return C.formatFixQualityLabel(fix, navStatus);
  }

  function renderNavTelemetry(snap) {
    if (!elements.navStreamState) return;
    const fix = snap.fix || {};
    const staleSuffix = fix.hasData && !fix.active ? " · stale" : "";
    const ecefCoordText =
      fix.ecefX !== null && fix.ecefY !== null && fix.ecefZ !== null
        ? `ECEF ${fix.ecefX.toFixed(1)}, ${fix.ecefY.toFixed(1)}, ${fix.ecefZ.toFixed(1)} m`
        : "";

    if (fix.lat !== null && fix.lon !== null) {
      elements.posLatLon.textContent = `${fix.lat.toFixed(6)}°, ${fix.lon.toFixed(6)}°`;
      const dmsText = `${formatDms(fix.lat, "N", "S")} · ${formatDms(fix.lon, "E", "W")}`;
      elements.posCoordsDms.textContent =
        `${dmsText}${ecefCoordText ? ` · ${ecefCoordText}` : ""}${staleSuffix}`;
    } else if (ecefCoordText) {
      elements.posLatLon.textContent = "--";
      elements.posCoordsDms.textContent = `${ecefCoordText}${staleSuffix}`;
    } else {
      elements.posLatLon.textContent = "--";
      elements.posCoordsDms.textContent = fix.fixQuality === 0 ? "No GNSS fix yet" : "Waiting for GNSS fix";
    }

    if (fix.alt !== null) {
      elements.posAltValue.textContent = `${fix.alt.toFixed(1)} m`;
      if (fix.height !== null && fix.sepGeoid !== null) {
        const gSign = fix.sepGeoid > 0 ? "+" : "";
        elements.posAltDetail.textContent =
          `Ellipsoid ${fix.height.toFixed(1)} m · Geoid ${gSign}${fix.sepGeoid.toFixed(1)} m${staleSuffix}`;
      } else if (fix.sepGeoid !== null) {
        const gSign = fix.sepGeoid > 0 ? "+" : "";
        elements.posAltDetail.textContent = `Geoid ${gSign}${fix.sepGeoid.toFixed(1)} m${staleSuffix}`;
      } else {
        elements.posAltDetail.textContent = `MSL altitude (${fix.source || "NMEA"})${staleSuffix}`;
      }
    } else if (fix.height !== null) {
      elements.posAltValue.textContent = `${fix.height.toFixed(1)} m`;
      elements.posAltDetail.textContent = `Ellipsoid height (${fix.source || "NAV-SOL"})${staleSuffix}`;
    } else {
      elements.posAltValue.textContent = "--";
      elements.posAltDetail.textContent = "Ellipsoid & geoid separation";
    }

    if (fix.speed2D !== null) {
      const kmh = fix.speed2D * 3.6;
      elements.velSpeedValue.textContent = `${fix.speed2D.toFixed(2)} m/s · ${kmh.toFixed(1)} km/h`;
      const parts = [];
      if (fix.speed3D !== null) parts.push(`3D: ${fix.speed3D.toFixed(2)} m/s`);
      if (fix.sAcc !== null) parts.push(`±${fix.sAcc.toFixed(2)} m/s (1σ)`);
      if (parts.length === 0) parts.push("NMEA RMC/VTG ground speed");
      elements.velSpeedDetail.textContent = `${parts.join(" · ")}${staleSuffix}`;
    } else {
      elements.velSpeedValue.textContent = "--";
      elements.velSpeedDetail.textContent = "NMEA RMC/VTG or binary PVT";
    }

    const ecefVelText =
      fix.ecefVX !== null && fix.ecefVY !== null && fix.ecefVZ !== null
        ? `ECEF ${formatSignedVelocity(fix.ecefVX)}, ${formatSignedVelocity(fix.ecefVY)}, ${formatSignedVelocity(fix.ecefVZ)} m/s`
        : "";
    const vecActive = Boolean(fix.pvActive || fix.solActive);
    const vecStale = fix.hasData && !vecActive ? " · stale" : "";
    if (fix.velN !== null && fix.velE !== null && fix.velU !== null) {
      elements.velEnuValue.textContent =
        `N ${formatSignedVelocity(fix.velN)} · E ${formatSignedVelocity(fix.velE)} · U ${formatSignedVelocity(fix.velU)} m/s`;
      const velSource = fix.pvActive || !fix.solActive ? (fix.source || "Binary PVT") : "CASIC NAV-SOL";
      elements.velEnuDetail.textContent =
        `${velSource} ENU${ecefVelText ? ` · ${ecefVelText}` : " components"}${vecStale}`;
    } else if (ecefVelText) {
      elements.velEnuValue.textContent =
        `X ${formatSignedVelocity(fix.ecefVX)} · Y ${formatSignedVelocity(fix.ecefVY)} · Z ${formatSignedVelocity(fix.ecefVZ)} m/s`;
      elements.velEnuDetail.textContent = `CASIC NAV-SOL ECEF velocity${vecStale}`;
    } else {
      elements.velEnuValue.textContent = "--";
      elements.velEnuDetail.textContent = "Requires binary PVT/velocity telemetry";
    }

    const fixLabel = formatFixQualityLabel(fix, snap.navStatus);
    const cAccText = fix.cAcc !== null ? ` ±${fix.cAcc.toFixed(1)}°` : "";
    if (fix.heading !== null) {
      const dir = formatCompassDir(fix.heading);
      elements.velHeadingValue.textContent = `${fix.heading.toFixed(1)}° (${dir})${cAccText} · ${fixLabel}`;
    } else if (fix.hasData || (snap.navStatus && snap.navStatus.hasData)) {
      elements.velHeadingValue.textContent = `Heading -- · ${fixLabel}`;
    } else {
      elements.velHeadingValue.textContent = "--";
    }

    const utcStr = formatUtcSummary(fix, snap.timeUtc);
    const hasPerSysSv = fix.numSVGPS !== null;
    const totalUsedSv = fix.satsUsed !== null
      ? fix.satsUsed
      : (hasPerSysSv
        ? (fix.numSVGPS || 0) + (fix.numSVBDS || 0) + (fix.numSVGLN || 0) + (fix.numSVGAL || 0)
        : null);
    let svText = "";
    if (totalUsedSv !== null) {
      if (hasPerSysSv) {
        const galPart = fix.numSVGAL ? ` E:${fix.numSVGAL}` : "";
        svText = `Used ${totalUsedSv} SVs (G:${fix.numSVGPS} B:${fix.numSVBDS} R:${fix.numSVGLN}${galPart})`;
      } else {
        svText = `Used ${totalUsedSv} SVs`;
      }
    }
    const magText = fix.magVar !== null && fix.magVarDir ? `MagVar ${fix.magVar.toFixed(1)}°${fix.magVarDir}` : "";
    const dgpsBits = [];
    if (fix.dgpsAge !== null) dgpsBits.push(`${fix.dgpsAge.toFixed(1)}s`);
    if (fix.dgpsStation) dgpsBits.push(`#${fix.dgpsStation}`);
    const dgpsText = dgpsBits.length > 0 ? `DGPS ${dgpsBits.join(" ")}` : "";
    const utcParts = [utcStr, svText, magText, dgpsText].filter(Boolean);
    elements.posUtcDetail.textContent = utcParts.length > 0 ? utcParts.join(" · ") : "UTC time & satellites used";

    const gstH = fix.stdLat !== null && fix.stdLon !== null
      ? Math.hypot(fix.stdLat, fix.stdLon)
      : (fix.stdLat !== null ? fix.stdLat : (fix.stdLon !== null ? fix.stdLon : fix.gstSmjr));
    const gstV = fix.stdAlt;
    const hasPvAcc = fix.hAcc !== null || fix.vAcc !== null;
    const hasGstAcc = gstH !== null || gstV !== null;

    if (hasPvAcc) {
      const hTxt = fix.hAcc !== null ? `H ±${fix.hAcc.toFixed(1)} m` : "H --";
      const vTxt = fix.vAcc !== null ? `V ±${fix.vAcc.toFixed(1)} m` : "V --";
      elements.posAccValue.textContent = `${hTxt} · ${vTxt}`;
    } else if (hasGstAcc) {
      const hTxt = gstH !== null ? `H ±${gstH.toFixed(1)} m` : "H --";
      const vTxt = gstV !== null ? `V ±${gstV.toFixed(1)} m` : "V --";
      elements.posAccValue.textContent = `${hTxt} · ${vTxt}`;
    } else if (fix.pAcc !== null) {
      elements.posAccValue.textContent = `3D ±${fix.pAcc.toFixed(1)} m`;
    } else if (fix.hdop !== null || fix.pDop !== null || fix.vdop !== null) {
      const dopOnly = [];
      if (fix.gDop !== null) dopOnly.push(`GDOP ${fix.gDop.toFixed(1)}`);
      if (fix.pDop !== null) dopOnly.push(`PDOP ${fix.pDop.toFixed(1)}`);
      if (fix.hdop !== null) dopOnly.push(`HDOP ${fix.hdop.toFixed(1)}`);
      if (fix.vdop !== null) dopOnly.push(`VDOP ${fix.vdop.toFixed(1)}`);
      elements.posAccValue.textContent = dopOnly.join(" · ");
    } else {
      elements.posAccValue.textContent = "--";
    }

    const dopParts = [];
    if (fix.gDop !== null) dopParts.push(`GDOP ${fix.gDop.toFixed(1)}`);
    if (fix.pDop !== null) dopParts.push(`PDOP ${fix.pDop.toFixed(1)}`);
    if (fix.hdop !== null) dopParts.push(`HDOP ${fix.hdop.toFixed(1)}`);
    if (fix.vdop !== null) dopParts.push(`VDOP ${fix.vdop.toFixed(1)}`);
    if (fix.nDop !== null && fix.eDop !== null) {
      dopParts.push(`NDOP/EDOP ${fix.nDop.toFixed(1)}/${fix.eDop.toFixed(1)}`);
    }
    if (fix.tDop !== null) dopParts.push(`TDOP ${fix.tDop.toFixed(1)}`);
    if (fix.pAcc !== null && (hasPvAcc || hasGstAcc)) {
      dopParts.push(`3D σ ±${fix.pAcc.toFixed(1)} m`);
    }
    if (fix.gstActive || (!hasPvAcc && hasGstAcc)) {
      if (fix.stdLat !== null && fix.stdLon !== null) {
        dopParts.push(`σN/E ${fix.stdLat.toFixed(1)}/${fix.stdLon.toFixed(1)} m`);
      }
      if (fix.gstSmjr !== null && fix.gstSmnr !== null) {
        const ang = fix.gstOrient !== null ? `@${fix.gstOrient.toFixed(0)}°` : "";
        dopParts.push(`Ell ${fix.gstSmjr.toFixed(1)}×${fix.gstSmnr.toFixed(1)} m${ang}`);
      }
    }
    if (fix.source) dopParts.push(`Src: ${fix.source}`);
    elements.posDopDetail.textContent = dopParts.length > 0 ? dopParts.join(" · ") : "PDOP / HDOP & 1σ uncertainty";

    const validFix = C.hasValidFix(fix, snap.navStatus);
    if (!state.connected) {
      elements.navStreamState.textContent = "Idle";
      elements.navStreamState.className = "result neutral";
    } else if (fix.active && validFix && fix.lat !== null && fix.lon !== null) {
      const modeTag = fixLabel && fixLabel !== "--" && fixLabel !== "Waiting" ? fixLabel : "Live";
      elements.navStreamState.textContent = fix.source ? `${modeTag} · ${fix.source}` : modeTag;
      elements.navStreamState.className = "result pass";
    } else if (fix.active) {
      const noFixTag = fixLabel && fixLabel !== "--" && fixLabel !== "Waiting" ? fixLabel : "No Fix";
      elements.navStreamState.textContent = fix.source ? `${noFixTag} · ${fix.source}` : noFixTag;
      elements.navStreamState.className = "result warn";
    } else {
      elements.navStreamState.textContent = fix.hasData ? "Stale" : "Listening";
      elements.navStreamState.className = fix.hasData ? "result warn" : "result neutral";
    }

    renderWorldMap(fix, snap.navStatus);
  }

  function initWorldMap() {
    const svg = elements.worldMap;
    if (!svg) return;
    svg.textContent = "";

    svg.appendChild(svgEl("image", {
      href: "world-map.webp",
      x: 0,
      y: 0,
      width: 360,
      height: 180,
      preserveAspectRatio: "none"
    }));

    const grid = svgEl("g", { class: "world-map-grid" });
    for (const lat of [-60, -30, 0, 30, 60]) {
      const y = 90 - lat;
      const isEq = lat === 0;
      grid.appendChild(svgEl("line", {
        x1: 0,
        y1: y,
        x2: 360,
        y2: y,
        stroke: "#ffffff",
        "stroke-opacity": isEq ? "0.34" : "0.18",
        "stroke-width": isEq ? "0.65" : "0.45",
        ...(isEq ? {} : { "stroke-dasharray": "2 2" })
      }));
    }
    for (const lon of [-120, -60, 0, 60, 120]) {
      const x = lon + 180;
      const isPrime = lon === 0;
      grid.appendChild(svgEl("line", {
        x1: x,
        y1: 0,
        x2: x,
        y2: 180,
        stroke: "#ffffff",
        "stroke-opacity": isPrime ? "0.34" : "0.18",
        "stroke-width": isPrime ? "0.65" : "0.45",
        ...(isPrime ? {} : { "stroke-dasharray": "2 2" })
      }));
    }

    const overlay = svgEl("g", { class: "world-map-overlay" });
    svg.appendChild(grid);
    svg.appendChild(overlay);
    state.worldMapOverlayGroup = overlay;
  }

  function renderWorldMap(fix, navStatus) {
    if (!state.worldMapOverlayGroup) return;
    state.worldMapOverlayGroup.textContent = "";

    if (fix.lat === null || fix.lon === null || !Number.isFinite(fix.lat) || !Number.isFinite(fix.lon)) {
      if (elements.worldMapCaption) {
        elements.worldMapCaption.textContent = fix.fixQuality === 0 || fix.posValid === 0
          ? "No fix"
          : "Waiting for fix";
      }
      return;
    }

    const lat = Math.max(-90, Math.min(90, fix.lat));
    const lon = fix.lon === 180 ? 180 : ((((fix.lon + 180) % 360) + 360) % 360) - 180;
    const mx = lon + 180;
    const my = 90 - lat;
    const validFix = C.hasValidFix(fix, navStatus);
    const isLiveFix = Boolean(state.connected && fix.active && validFix);
    const pinColor = isLiveFix ? "#10b981" : "#f59e0b";

    const g = state.worldMapOverlayGroup;
    g.appendChild(svgEl("line", {
      x1: 0,
      y1: my.toFixed(2),
      x2: 360,
      y2: my.toFixed(2),
      stroke: pinColor,
      "stroke-opacity": "0.55",
      "stroke-width": "0.6",
      "stroke-dasharray": "2.5 2"
    }));
    g.appendChild(svgEl("line", {
      x1: mx.toFixed(2),
      y1: 0,
      x2: mx.toFixed(2),
      y2: 180,
      stroke: pinColor,
      "stroke-opacity": "0.55",
      "stroke-width": "0.6",
      "stroke-dasharray": "2.5 2"
    }));
    g.appendChild(svgEl("circle", {
      cx: mx.toFixed(2),
      cy: my.toFixed(2),
      r: 9,
      fill: pinColor,
      "fill-opacity": "0.28",
      stroke: pinColor,
      "stroke-opacity": "0.7",
      "stroke-width": "0.8"
    }));
    const pin = svgEl("circle", {
      cx: mx.toFixed(2),
      cy: my.toFixed(2),
      r: 3.6,
      fill: pinColor,
      stroke: "#ffffff",
      "stroke-width": "1.2"
    });
    const latText = `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? "N" : "S"}`;
    const lonText = `${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? "E" : "W"}`;
    let statusNote = "";
    if (!state.connected) {
      statusNote = " · disconnected";
    } else if (!fix.active) {
      statusNote = " · stale";
    } else if (!validFix) {
      statusNote = " · no fix";
    }
    pin.appendChild(svgEl("title", null, `${latText}, ${lonText}${statusNote}`));
    g.appendChild(pin);

    if (elements.worldMapCaption) {
      elements.worldMapCaption.textContent = `${latText}, ${lonText}${statusNote}`;
    }
  }

  function initSkyPlot() {
    const svg = elements.skyPlot;
    if (!svg) return;
    svg.textContent = "";

    const cx = SKY_CENTER;
    const cy = SKY_CENTER;
    const R = SKY_RADIUS;

    const grid = svgEl("g", { class: "sky-grid" });

    // Background sky dome
    grid.appendChild(svgEl("circle", {
      cx,
      cy,
      r: R,
      fill: "#f9fbfc",
      stroke: "#b9c6d4",
      "stroke-width": "1.25"
    }));

    // Azimuth radial lines every 30 deg
    for (let deg = 0; deg < 180; deg += 30) {
      const rad = (deg * Math.PI) / 180;
      const dx = R * Math.sin(rad);
      const dy = R * Math.cos(rad);
      const isCardinal = deg === 0 || deg === 90;
      grid.appendChild(svgEl("line", {
        x1: (cx - dx).toFixed(2),
        y1: (cy + dy).toFixed(2),
        x2: (cx + dx).toFixed(2),
        y2: (cy - dy).toFixed(2),
        stroke: isCardinal ? "#cbd5e1" : "#e2e8f0",
        "stroke-width": isCardinal ? "1.1" : "0.9"
      }));
    }

    // Concentric elevation rings: 60 deg, 30 deg
    for (const elev of [60, 30]) {
      const r = R * ((90 - elev) / 90);
      grid.appendChild(svgEl("circle", {
        cx,
        cy,
        r: r.toFixed(2),
        fill: "none",
        stroke: "#cbd5e1",
        "stroke-width": "1",
        "stroke-dasharray": "3 3"
      }));
    }

    // Horizon rim degree ticks every 30 deg
    for (let deg = 0; deg < 360; deg += 30) {
      const rad = (deg * Math.PI) / 180;
      const r1 = R;
      const r2 = R + (deg % 90 === 0 ? 5 : 3);
      grid.appendChild(svgEl("line", {
        x1: (cx + r1 * Math.sin(rad)).toFixed(2),
        y1: (cy - r1 * Math.cos(rad)).toFixed(2),
        x2: (cx + r2 * Math.sin(rad)).toFixed(2),
        y2: (cy - r2 * Math.cos(rad)).toFixed(2),
        stroke: "#94a3b8",
        "stroke-width": deg % 90 === 0 ? "1.4" : "1"
      }));
    }

    // Elevation ring labels along 45 deg NE axis
    const labelAngle = Math.PI / 4;
    for (const elev of [60, 30, 0]) {
      const r = R * ((90 - elev) / 90);
      const lx = cx + r * Math.sin(labelAngle) + 4;
      const ly = cy - r * Math.cos(labelAngle) - 3;
      grid.appendChild(svgEl("text", {
        x: lx.toFixed(1),
        y: ly.toFixed(1),
        fill: "#657384",
        "font-size": "10",
        "font-family": "\"Cascadia Mono\", Consolas, \"Liberation Mono\", monospace"
      }, `${elev}°`));
    }

    // Zenith center cross
    grid.appendChild(svgEl("line", { x1: cx - 5, y1: cy, x2: cx + 5, y2: cy, stroke: "#94a3b8", "stroke-width": "1.1" }));
    grid.appendChild(svgEl("line", { x1: cx, y1: cy - 5, x2: cx, y2: cy + 5, stroke: "#94a3b8", "stroke-width": "1.1" }));

    // Cardinal compass labels
    const compass = [
      { text: "N", x: cx, y: cy - R - 13, baseline: "auto", anchor: "middle", primary: true },
      { text: "E", x: cx + R + 15, y: cy + 4, baseline: "auto", anchor: "start", primary: false },
      { text: "S", x: cx, y: cy + R + 21, baseline: "auto", anchor: "middle", primary: false },
      { text: "W", x: cx - R - 15, y: cy + 4, baseline: "auto", anchor: "end", primary: false }
    ];
    for (const c of compass) {
      grid.appendChild(svgEl("text", {
        x: c.x,
        y: c.y,
        fill: c.primary ? "#0f766e" : "#334155",
        "font-size": "13",
        "font-weight": "700",
        "text-anchor": c.anchor
      }, c.text));
    }

    // Clicking empty sky clears pinned selection
    svg.addEventListener("click", (evt) => {
      if (evt.target === svg || evt.target.parentNode === grid) {
        if (state.selectedKey !== null) {
          state.selectedKey = null;
          updateActiveHighlight();
        }
      }
    });

    const markers = svgEl("g", { class: "sky-markers" });
    svg.appendChild(grid);
    svg.appendChild(markers);
    state.skyMarkersGroup = markers;
  }

  function formatPrRes(prRes) {
    if (!Number.isFinite(prRes)) return "";
    const rounded = Math.abs(prRes) < 0.05 ? 0 : prRes;
    const sign = rounded > 0 ? "+" : "";
    return `${sign}${rounded.toFixed(1)} m`;
  }

  function formatSatInspection(sat) {
    const cnoText = sat.cno > 0 ? `${sat.cno} dB-Hz` : "0 dB-Hz";
    const usedText = sat.used ? "Used in fix" : "Tracked";
    const extra = [];
    if (Number.isFinite(sat.prRes)) {
      extra.push(`Res ${formatPrRes(sat.prRes)}`);
    }
    if (Number.isFinite(sat.quality)) {
      extra.push(`Q${sat.quality}`);
    }
    if (Number.isFinite(sat.chn)) {
      extra.push(`Ch ${sat.chn}`);
    }
    if (sat.elev !== null && sat.azim !== null) {
      return [
        `${sat.system} ${sat.svid}`,
        `El ${sat.elev}°`,
        `Az ${sat.azim}°`,
        cnoText,
        ...extra,
        `${usedText} (${sat.source})`
      ].join(" · ");
    }
    return [
      `${sat.system} ${sat.svid}`,
      "Awaiting ephemeris (no coordinates yet)",
      cnoText,
      ...extra,
      `${usedText} (${sat.source})`
    ].join(" · ");
  }

  function updateInspectionBanner() {
    if (!elements.inspectInfo) return;
    const activeKey = state.hoveredKey || state.selectedKey;
    const sat = activeKey ? state.lastFiltered.find((s) => satKey(s) === activeKey) : null;
    if (sat) {
      elements.inspectInfo.textContent = formatSatInspection(sat);
      elements.inspectInfo.classList.add("active");
    } else if (state.lastSatellites.length === 0) {
      elements.inspectInfo.textContent = "Waiting for NMEA GSV or binary satellite frames";
      elements.inspectInfo.classList.remove("active");
    } else if (state.lastFiltered.length === 0) {
      elements.inspectInfo.textContent = `No ${state.satFilter} satellites in view`;
      elements.inspectInfo.classList.remove("active");
    } else {
      const plottable = state.lastFiltered.filter(
        (s) => s.elev !== null && s.azim !== null && Number.isFinite(s.elev) && Number.isFinite(s.azim)
      );
      const unpositioned = state.lastFiltered.filter((s) => s.elev === null || s.azim === null);
      if (plottable.length > 0) {
        elements.inspectInfo.textContent = "Hover or click a satellite to inspect";
      } else if (unpositioned.length > 0) {
        elements.inspectInfo.textContent = `Acquiring ${unpositioned.length} satellites (awaiting ephemeris & fix for coordinates)`;
      } else {
        elements.inspectInfo.textContent = "Satellites have no elevation/azimuth yet";
      }
      elements.inspectInfo.classList.remove("active");
    }
  }

  function updateActiveHighlight() {
    const activeKey = state.hoveredKey || state.selectedKey;
    if (elements.satBody) {
      elements.satBody.querySelectorAll("tr[data-sat-key]").forEach((tr) => {
        tr.classList.toggle("sat-row-active", tr.dataset.satKey === activeKey);
      });
    }
    if (state.skyMarkersGroup) {
      state.skyMarkersGroup.querySelectorAll("g.sky-marker").forEach((g) => {
        const ring = g.querySelector(".sky-focus-ring");
        if (ring) {
          ring.setAttribute("visibility", g.dataset.satKey === activeKey ? "visible" : "hidden");
        }
      });
    }
    if (elements.unpositionedList) {
      elements.unpositionedList.querySelectorAll(".unpositioned-chip").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.satKey === activeKey);
      });
    }
    updateInspectionBanner();
  }

  function renderSkyPlot(filtered) {
    if (!state.skyMarkersGroup) return;
    state.skyMarkersGroup.textContent = "";

    const activeKey = state.hoveredKey || state.selectedKey;
    const plottable = [];
    const unpositioned = [];

    for (const s of filtered) {
      if (s.elev !== null && s.azim !== null && Number.isFinite(s.elev) && Number.isFinite(s.azim)) {
        plottable.push(s);
      } else {
        unpositioned.push(s);
      }
    }

    // Render unpositioned satellites chip list
    if (elements.unpositionedWrap && elements.unpositionedList) {
      if (unpositioned.length > 0) {
        elements.unpositionedWrap.hidden = false;
        elements.unpositionedList.textContent = "";
        unpositioned.sort((a, b) => (b.cno || 0) - (a.cno || 0) || a.svid - b.svid);
        for (const sat of unpositioned) {
          const key = satKey(sat);
          const style = SYSTEM_STYLES[sat.system] || { prefix: "?", color: "#475569" };
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "unpositioned-chip";
          if (key === activeKey) btn.classList.add("active");
          btn.dataset.satKey = key;

          const glyph = document.createElement("span");
          glyph.className = "unpos-glyph";
          glyph.style.color = style.color;
          glyph.textContent = `${style.prefix}${sat.svid}`;

          const cno = document.createElement("span");
          cno.className = "unpos-cno";
          cno.textContent = sat.cno > 0 ? `${sat.cno} dB` : "0 dB";

          btn.appendChild(glyph);
          btn.appendChild(cno);

          btn.addEventListener("mouseenter", () => {
            state.hoveredKey = key;
            updateActiveHighlight();
          });
          btn.addEventListener("mouseleave", () => {
            if (state.hoveredKey === key) {
              state.hoveredKey = null;
              updateActiveHighlight();
            }
          });
          btn.addEventListener("click", () => {
            state.selectedKey = state.selectedKey === key ? null : key;
            updateActiveHighlight();
          });

          elements.unpositionedList.appendChild(btn);
        }
      } else {
        elements.unpositionedWrap.hidden = true;
        elements.unpositionedList.textContent = "";
      }
    }

    // Draw tracked first, used second, active/selected last so labels stay clear
    plottable.sort((a, b) => {
      const aAct = satKey(a) === activeKey ? 1 : 0;
      const bAct = satKey(b) === activeKey ? 1 : 0;
      if (aAct !== bAct) return aAct - bAct;
      if (a.used !== b.used) return (a.used ? 1 : 0) - (b.used ? 1 : 0);
      return (a.cno || 0) - (b.cno || 0);
    });

    for (const sat of plottable) {
      const key = satKey(sat);
      const style = SYSTEM_STYLES[sat.system] || { prefix: "?", color: "#475569", shape: "circle" };
      const clampedElev = Math.max(0, Math.min(90, sat.elev));
      const r = SKY_RADIUS * ((90 - clampedElev) / 90);
      const rad = (sat.azim * Math.PI) / 180;
      const x = SKY_CENTER + r * Math.sin(rad);
      const y = SKY_CENTER - r * Math.cos(rad);
      const isWeak = !sat.cno || sat.cno < 20;

      const g = svgEl("g", {
        class: "sky-marker",
        transform: `translate(${x.toFixed(1)}, ${y.toFixed(1)})`,
        opacity: sat.cno === 0 && !sat.used ? "0.62" : "1"
      });
      g.dataset.satKey = key;

      g.appendChild(svgEl("title", null, formatSatInspection(sat)));

      g.appendChild(svgEl("circle", {
        cx: 0,
        cy: 0,
        r: 13.5,
        class: "sky-focus-ring",
        visibility: key === activeKey ? "visible" : "hidden"
      }));

      const shapeAttrs = sat.used
        ? {
            fill: style.color,
            stroke: "#ffffff",
            "stroke-width": "1.6"
          }
        : {
            fill: "#ffffff",
            stroke: style.color,
            "stroke-width": "2",
            ...(isWeak ? { "stroke-dasharray": "2.5 1.8" } : {})
          };

      if (style.shape === "diamond") {
        g.appendChild(svgEl("polygon", { points: "0,-8.5 8.5,0 0,8.5 -8.5,0", ...shapeAttrs }));
      } else if (style.shape === "triangle") {
        g.appendChild(svgEl("polygon", { points: "0,-8.5 8.5,6.5 -8.5,6.5", ...shapeAttrs }));
      } else if (style.shape === "square") {
        g.appendChild(svgEl("rect", { x: -6.5, y: -6.5, width: 13, height: 13, rx: 2, ...shapeAttrs }));
      } else {
        g.appendChild(svgEl("circle", { cx: 0, cy: 0, r: 7.5, ...shapeAttrs }));
      }

      const labelY = style.shape === "triangle" ? 16.5 : 18;
      g.appendChild(svgEl("text", {
        x: 0,
        y: labelY,
        "text-anchor": "middle",
        class: "sky-marker-label"
      }, `${style.prefix}${sat.svid}`));

      g.addEventListener("mouseenter", () => {
        state.hoveredKey = key;
        updateActiveHighlight();
      });
      g.addEventListener("mouseleave", () => {
        if (state.hoveredKey === key) {
          state.hoveredKey = null;
          updateActiveHighlight();
        }
      });
      g.addEventListener("click", (evt) => {
        evt.stopPropagation?.();
        state.selectedKey = state.selectedKey === key ? null : key;
        updateActiveHighlight();
      });

      state.skyMarkersGroup.appendChild(g);
    }
  }

  function renderTable(allSats, filtered) {
    elements.satBody.textContent = "";
    if (filtered.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 9;
      td.className = "empty-cell";
      td.textContent = allSats.length === 0
        ? "Waiting for NMEA GSV or binary satellite frames"
        : `No ${state.satFilter} satellites in view`;
      tr.appendChild(td);
      elements.satBody.appendChild(tr);
      return;
    }

    const activeKey = state.hoveredKey || state.selectedKey;

    for (const sat of filtered) {
      const key = satKey(sat);
      const tr = document.createElement("tr");
      tr.dataset.satKey = key;
      if (key === activeKey) {
        tr.className = "sat-row-active";
      }

      const tdSys = document.createElement("td");
      tdSys.textContent = sat.system;
      tr.appendChild(tdSys);

      const tdPrn = document.createElement("td");
      tdPrn.textContent = String(sat.svid);
      tr.appendChild(tdPrn);

      const tdElev = document.createElement("td");
      tdElev.textContent = sat.elev !== null ? String(sat.elev) : "--";
      tr.appendChild(tdElev);

      const tdAzim = document.createElement("td");
      tdAzim.textContent = sat.azim !== null ? String(sat.azim) : "--";
      tr.appendChild(tdAzim);

      const tdSnr = document.createElement("td");
      const snrWrap = document.createElement("div");
      snrWrap.className = "snr-cell";
      const track = document.createElement("div");
      track.className = "snr-bar-track";
      const fill = document.createElement("div");
      const cno = Math.max(0, Math.min(55, sat.cno || 0));
      fill.className = cno < 20 ? "snr-bar-fill weak" : "snr-bar-fill";
      fill.style.width = `${Math.round((cno / 55) * 100)}%`;
      track.appendChild(fill);
      const val = document.createElement("span");
      val.textContent = sat.cno > 0 ? String(sat.cno) : "0";
      snrWrap.appendChild(track);
      snrWrap.appendChild(val);
      tdSnr.appendChild(snrWrap);
      tr.appendChild(tdSnr);

      const tdRes = document.createElement("td");
      if (Number.isFinite(sat.prRes)) {
        const rounded = Math.abs(sat.prRes) < 0.05 ? 0 : sat.prRes;
        const sign = rounded > 0 ? "+" : "";
        tdRes.textContent = `${sign}${rounded.toFixed(1)}`;
        if (Math.abs(rounded) >= 10) {
          tdRes.className = "tone-warn";
        }
      } else {
        tdRes.textContent = "--";
      }
      tr.appendChild(tdRes);

      const tdUsed = document.createElement("td");
      tdUsed.textContent = sat.used ? "Yes" : "No";
      if (sat.used) {
        tdUsed.className = "tone-good";
      }
      tr.appendChild(tdUsed);

      const tdCh = document.createElement("td");
      tdCh.textContent = Number.isFinite(sat.chn) ? String(sat.chn) : "--";
      tr.appendChild(tdCh);

      const tdSrc = document.createElement("td");
      tdSrc.textContent = Number.isFinite(sat.quality)
        ? `${sat.source} (Q${sat.quality})`
        : sat.source;
      tr.appendChild(tdSrc);

      tr.addEventListener("mouseenter", () => {
        state.hoveredKey = key;
        updateActiveHighlight();
      });
      tr.addEventListener("mouseleave", () => {
        if (state.hoveredKey === key) {
          state.hoveredKey = null;
          updateActiveHighlight();
        }
      });
      tr.addEventListener("click", () => {
        state.selectedKey = state.selectedKey === key ? null : key;
        updateActiveHighlight();
      });

      elements.satBody.appendChild(tr);
    }
  }

  function formatSatSummary(allSats) {
    const usedSats = allSats.filter((s) => s.used);
    const base = `Visible: ${allSats.length} · Used in fix: ${usedSats.length}`;
    if (allSats.length === 0) {
      return base;
    }
    const counts = { GPS: [0, 0], BDS: [0, 0], GLONASS: [0, 0], GALILEO: [0, 0] };
    for (const sat of allSats) {
      if (counts[sat.system]) {
        counts[sat.system][0] += 1;
        if (sat.used) counts[sat.system][1] += 1;
      }
    }
    const sysBreakdown = Object.entries(counts)
      .filter(([, [vis]]) => vis > 0)
      .map(([sys, [vis, used]]) => `${SYSTEM_STYLES[sys]?.prefix || sys}:${used}/${vis}`)
      .join(" ");

    const snrPool = (usedSats.length > 0 ? usedSats : allSats).filter((s) => (s.cno || 0) > 0);
    const avgSnr = snrPool.length > 0
      ? snrPool.reduce((acc, s) => acc + s.cno, 0) / snrPool.length
      : null;

    const parts = [base];
    if (sysBreakdown) parts.push(`(${sysBreakdown})`);
    if (avgSnr !== null) parts.push(`Avg C/N0: ${avgSnr.toFixed(1)} dB-Hz`);
    return parts.join(" · ");
  }

  function render() {
    if (state.renderTimer !== null) {
      window.clearTimeout(state.renderTimer);
      state.renderTimer = null;
    }
    if (!elements.satSummary || !elements.satBody) {
      return;
    }
    if (elements.navigationTab && elements.navigationTab.classList && !elements.navigationTab.classList.contains("active")) {
      return;
    }

    const snap = tracker.getSnapshot();
    state.connected = isConnected();

    renderNavTelemetry(snap);

    const allSats = snap.satellites;
    state.lastSatellites = allSats;
    elements.satSummary.textContent = formatSatSummary(allSats);

    const filtered =
      state.satFilter === "ALL"
        ? allSats
        : allSats.filter((s) => s.system === state.satFilter);
    state.lastFiltered = filtered;

    renderSkyPlot(filtered);
    renderTable(allSats, filtered);
    updateInspectionBanner();
    state.lastRenderHadFreshData = Boolean(snap.fix?.active || allSats.length > 0);
  }

  function scheduleRender() {
    if (state.renderTimer !== null) {
      return;
    }
    state.renderTimer = window.setTimeout(render, 300);
  }

  document.querySelectorAll("[data-sat-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.satFilter = btn.dataset.satFilter;
      state.selectedKey = null;
      state.hoveredKey = null;
      document.querySelectorAll("[data-sat-filter]").forEach((item) => {
        item.classList.toggle("active", item === btn);
      });
      render();
    });
  });

  window.satellitesScheduleRender = scheduleRender;

  window.satellitesOnTabChange = function satellitesOnTabChange(tabId) {
    if (tabId === "navigationTab" || tabId === "satellitesTab") {
      render();
    }
  };

  window.satellitesOnConnectionChange = function satellitesOnConnectionChange() {
    render();
  };

  window.satellitesOnDataReset = function satellitesOnDataReset() {
    state.selectedKey = null;
    state.hoveredKey = null;
    render();
  };

  window.setInterval(() => {
    if (isConnected() || state.lastRenderHadFreshData) {
      scheduleRender();
    }
  }, 1500);

  initWorldMap();
  initSkyPlot();
  render();
})();
