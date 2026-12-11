(function (global) {
  "use strict";

  const CLASS_NAV = 0x01;
  const CLASS_TIM = 0x02;
  const CLASS_ACK = 0x05;
  const CLASS_CFG = 0x06;
  const CLASS_MON = 0x0a;

  const MSG_NAV_STATUS = 0x00;
  const MSG_NAV_DOP = 0x01;
  const MSG_NAV_SOL = 0x02;
  const MSG_NAV_PV = 0x03;
  const MSG_NAV_TIMEUTC = 0x10;
  const MSG_NAV_CLOCK = 0x11;
  const MSG_NAV_GPSINFO = 0x20;
  const MSG_NAV_BDSINFO = 0x21;
  const MSG_NAV_GLINFO = 0x22;

  const MSG_TIM_TP = 0x00;

  const MSG_ACK_NAK = 0x00;
  const MSG_ACK_ACK = 0x01;

  const MSG_CFG_PRT = 0x00;
  const MSG_CFG_MSG = 0x01;
  const MSG_CFG_RST = 0x02;
  const MSG_CFG_TP = 0x03;
  const MSG_CFG_RATE = 0x04;
  const MSG_CFG_CFG = 0x05;
  const MSG_CFG_TMODE = 0x06;
  const MSG_CFG_NAVX = 0x07;

  const MSG_MON_VER = 0x04;

  const PROTO_MASK = {
    BIN_IN: 0x01,
    TEXT_IN: 0x02,
    BIN_OUT: 0x10,
    TEXT_OUT: 0x20
  };

  const NAV_SYSTEM = {
    GPS: 0x01,
    BDS: 0x02,
    GLONASS: 0x04
  };

  const CFG_CFG_MODE = {
    CLEAR: 0x00,
    SAVE: 0x01,
    LOAD: 0x02
  };

  const DYN_MODELS = [
    { value: 0, label: "Portable" },
    { value: 1, label: "Stationary" },
    { value: 2, label: "Pedestrian" },
    { value: 3, label: "Automotive" },
    { value: 4, label: "Sea" },
    { value: 5, label: "Airborne (<1g)" },
    { value: 6, label: "Airborne (<2g)" },
    { value: 7, label: "Airborne (<4g)" }
  ];

  const FIX_MODES = [
    { value: 1, label: "2D only" },
    { value: 2, label: "3D only" },
    { value: 3, label: "Auto 2D/3D" }
  ];

  const CASIC_NAV_MESSAGES = [
    { key: "01:00", cls: CLASS_NAV, id: MSG_NAV_STATUS, name: "NAV-STATUS", desc: "Navigation fix status" },
    { key: "01:01", cls: CLASS_NAV, id: MSG_NAV_DOP, name: "NAV-DOP", desc: "Dilution of precision" },
    { key: "01:02", cls: CLASS_NAV, id: MSG_NAV_SOL, name: "NAV-SOL", desc: "ECEF PVT solution" },
    { key: "01:03", cls: CLASS_NAV, id: MSG_NAV_PV, name: "NAV-PV", desc: "Geodetic position & velocity" },
    { key: "01:10", cls: CLASS_NAV, id: MSG_NAV_TIMEUTC, name: "NAV-TIMEUTC", desc: "UTC time solution" },
    { key: "01:11", cls: CLASS_NAV, id: MSG_NAV_CLOCK, name: "NAV-CLOCK", desc: "Clock bias & drift" },
    { key: "01:20", cls: CLASS_NAV, id: MSG_NAV_GPSINFO, name: "NAV-GPSINFO", desc: "GPS satellites & SNR" },
    { key: "01:21", cls: CLASS_NAV, id: MSG_NAV_BDSINFO, name: "NAV-BDSINFO", desc: "BeiDou satellites & SNR" },
    { key: "01:22", cls: CLASS_NAV, id: MSG_NAV_GLINFO, name: "NAV-GLINFO", desc: "GLONASS satellites & SNR" },
    { key: "02:00", cls: CLASS_TIM, id: MSG_TIM_TP, name: "TIM-TP", desc: "Time pulse timing" },
    { key: "4E:07", cls: 0x4e, id: 0x07, name: "NMEA-GST", desc: "Position 1σ error stats" }
  ];

  // NMEA sentence keys inside CASIC CFG-MSG (class 0x4E = 'N')
  const CASIC_NMEA_MSG_MAP = {
    "4E:00": "GGA",
    "4E:01": "GLL",
    "4E:02": "GSA",
    "4E:03": "GSV",
    "4E:04": "RMC",
    "4E:05": "VTG",
    "4E:07": "GST",
    "4E:08": "ZDA",
    "4E:11": "TXT"
  };

  const OBSERVE_WINDOW_MS = 4500;
  const SPEED_OF_LIGHT = 299792458;

  function viewOf(bytes) {
    return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  function buildPacket(cls, id, payload) {
    return global.GpsdoStream.buildCasicPacket(cls, id, payload || new Uint8Array(0));
  }

  function buildNmea(payload) {
    return global.GpsdoStream.buildNmeaCommand(payload);
  }

  // --- PCAS NMEA Command Builders ---

  function buildPcasSave() {
    return buildNmea("PCAS00");
  }

  function buildPcasBaud(baudRate) {
    const map = { 9600: 1, 19200: 2, 38400: 3, 57600: 4, 115200: 5 };
    const code = map[Number(baudRate)];
    if (!code) {
      return null;
    }
    return buildNmea(`PCAS01,${code}`);
  }

  function buildPcasRate(intervalMs) {
    const ms = Math.max(100, Math.min(10000, Math.round(Number(intervalMs) || 1000)));
    return buildNmea(`PCAS02,${ms}`);
  }

  function buildPcasNmeaMask(rates) {
    const r = rates || {};
    const fields = [
      r.GGA ? 1 : 0,
      r.GLL ? 1 : 0,
      r.GSA ? 1 : 0,
      r.GSV ? 1 : 0,
      r.RMC ? 1 : 0,
      r.VTG ? 1 : 0,
      r.ZDA ? 1 : 0,
      r.TXT ? 1 : 0
    ];
    const gst = r.GST ? 1 : 0;
    return buildNmea(`PCAS03,${fields.join(",")},0,0,,,0,${gst}`);
  }

  function buildPcasConstellations(systems) {
    const gps = Boolean(systems?.gps);
    const bds = Boolean(systems?.bds);
    const glonass = Boolean(systems?.glonass);
    const mask = (gps ? 1 : 0) | (bds ? 2 : 0) | (glonass ? 4 : 0);
    if (mask === 0) {
      return null;
    }
    return buildNmea(`PCAS04,${mask}`);
  }

  function buildPcasVersionQuery(mode) {
    return buildNmea(`PCAS06,${Number(mode) || 0}`);
  }

  function buildPcasReset(mode) {
    const code = Math.max(0, Math.min(3, Number(mode) || 0));
    return buildNmea(`PCAS10,${code}`);
  }

  // --- CASIC Binary Command Encoders ---

  function encodeCfgPrtPoll() {
    return buildPacket(CLASS_CFG, MSG_CFG_PRT);
  }

  function encodeCfgPrtSet(opts) {
    const buf = new Uint8Array(8);
    const dv = viewOf(buf);
    dv.setUint8(0, opts.portId ?? 0);
    dv.setUint8(1, opts.protoMask ?? (PROTO_MASK.BIN_IN | PROTO_MASK.TEXT_IN | PROTO_MASK.BIN_OUT | PROTO_MASK.TEXT_OUT));
    dv.setUint16(2, opts.mode ?? 0x08c0, true);
    dv.setUint32(4, opts.baudRate ?? 9600, true);
    return buildPacket(CLASS_CFG, MSG_CFG_PRT, buf);
  }

  function encodeCfgMsgPoll() {
    return buildPacket(CLASS_CFG, MSG_CFG_MSG);
  }

  function encodeCfgMsgSet(clsId, msgId, rate) {
    const buf = new Uint8Array(4);
    const dv = viewOf(buf);
    dv.setUint8(0, clsId & 0xff);
    dv.setUint8(1, msgId & 0xff);
    dv.setUint16(2, Math.max(0, Math.min(65535, Number(rate) || 0)), true);
    return buildPacket(CLASS_CFG, MSG_CFG_MSG, buf);
  }

  function encodeCfgRst(startMode) {
    const mode = Math.max(0, Math.min(3, Number(startMode) || 0));
    // Bit 9 (0x0200) clears saved config; keep it for Cold Start (2), clear all for Factory (3)
    const bbrMap = [0x0000, 0x0001, 0x01ff, 0xffff];
    const buf = new Uint8Array(4);
    const dv = viewOf(buf);
    dv.setUint16(0, bbrMap[mode], true);
    dv.setUint8(2, 0x01); // controlled software reset
    dv.setUint8(3, mode);
    return buildPacket(CLASS_CFG, MSG_CFG_RST, buf);
  }

  function encodeCfgTpPoll() {
    return buildPacket(CLASS_CFG, MSG_CFG_TP);
  }

  function encodeCfgTpSet(opts) {
    const buf = new Uint8Array(16);
    const dv = viewOf(buf);
    dv.setUint32(0, opts.intervalUs ?? 1000000, true);
    dv.setUint32(4, opts.widthUs ?? 100000, true);
    dv.setUint8(8, opts.enable ?? 1);
    dv.setUint8(9, opts.polar ?? 0);
    dv.setUint8(10, opts.timeRef ?? 0);
    dv.setUint8(11, opts.timeSource ?? 0);
    dv.setFloat32(12, opts.userDelay ?? 0, true);
    return buildPacket(CLASS_CFG, MSG_CFG_TP, buf);
  }

  function encodeCfgRatePoll() {
    return buildPacket(CLASS_CFG, MSG_CFG_RATE);
  }

  function encodeCfgRateSet(intervalMs) {
    const buf = new Uint8Array(4);
    const dv = viewOf(buf);
    dv.setUint16(0, Math.max(100, Math.min(10000, Math.round(Number(intervalMs) || 1000))), true);
    dv.setUint16(2, 0, true);
    return buildPacket(CLASS_CFG, MSG_CFG_RATE, buf);
  }

  function encodeCfgCfg(mode, mask) {
    const buf = new Uint8Array(4);
    const dv = viewOf(buf);
    dv.setUint16(0, mask ?? 0xffff, true);
    dv.setUint8(2, mode ?? CFG_CFG_MODE.SAVE); // 0=clear, 1=save, 2=load
    dv.setUint8(3, 0x00);
    return buildPacket(CLASS_CFG, MSG_CFG_CFG, buf);
  }

  function encodeCfgTmodePoll() {
    return buildPacket(CLASS_CFG, MSG_CFG_TMODE);
  }

  function encodeCfgTmodeSet(opts) {
    const buf = new Uint8Array(40);
    const dv = viewOf(buf);
    dv.setUint8(0, (Number(opts?.mode) || 0) & 0xff);
    dv.setFloat64(4, Number(opts?.fixedPosX) || 0, true);
    dv.setFloat64(12, Number(opts?.fixedPosY) || 0, true);
    dv.setFloat64(20, Number(opts?.fixedPosZ) || 0, true);
    dv.setFloat32(28, Math.max(0, Number(opts?.fixedPosVar) || 0), true);
    dv.setUint32(32, Math.max(0, Math.round(Number(opts?.svinMinDur) || 0)) >>> 0, true);
    dv.setFloat32(36, Math.max(0, Number(opts?.svinVarLimit) || 0), true);
    return buildPacket(CLASS_CFG, MSG_CFG_TMODE, buf);
  }

  function encodeMonVerPoll() {
    return buildPacket(CLASS_MON, MSG_MON_VER);
  }

  function encodeCfgNavxPoll() {
    return buildPacket(CLASS_CFG, MSG_CFG_NAVX);
  }

  function encodeCfgNavxSet(opts, baseRaw44) {
    const buf = new Uint8Array(44);
    if (baseRaw44 instanceof Uint8Array && baseRaw44.length >= 44) {
      buf.set(baseRaw44.slice(0, 44));
    } else {
      buf[4] = 0;    // dynModel: Portable
      buf[5] = 3;    // fixMode: Auto 2D/3D
      buf[6] = 4;    // minSVs
      buf[7] = 32;   // maxSVs
      buf[8] = 10;   // minCNO
      buf[11] = 5;   // minElev (I1, offset 11)
      buf[13] = 0x07; // navSystem (U1, offset 13): GPS+BDS+GLONASS
    }
    const dv = viewOf(buf);
    let mask = 0;

    if (opts.dynModel !== undefined) {
      dv.setUint8(4, Number(opts.dynModel) & 0xff);
      mask |= 0x0001;
    }
    if (opts.fixMode !== undefined) {
      dv.setUint8(5, Number(opts.fixMode) & 0xff);
      mask |= 0x0002;
    }
    if (opts.minSVs !== undefined || opts.maxSVs !== undefined) {
      if (opts.minSVs !== undefined) {
        dv.setUint8(6, Number(opts.minSVs) & 0xff);
      }
      if (opts.maxSVs !== undefined) {
        dv.setUint8(7, Number(opts.maxSVs) & 0xff);
      }
      mask |= 0x0004;
    }
    if (opts.minCNO !== undefined) {
      dv.setUint8(8, Number(opts.minCNO) & 0xff);
      mask |= 0x0008;
    }
    if (opts.iniFix3D !== undefined) {
      dv.setUint8(10, Number(opts.iniFix3D) ? 1 : 0);
      mask |= 0x0020;
    }
    if (opts.minElev !== undefined) {
      dv.setInt8(11, Math.max(-90, Math.min(90, Number(opts.minElev))));
      mask |= 0x0040;
    }
    if (opts.drLimit !== undefined) {
      dv.setUint8(12, Number(opts.drLimit) & 0xff);
      mask |= 0x0080;
    }
    if (opts.navSystem !== undefined) {
      dv.setUint8(13, Number(opts.navSystem) & 0xff);
      mask |= 0x0100;
    }
    if (opts.staticHoldTh !== undefined) {
      const val = Number(opts.staticHoldTh);
      dv.setFloat32(40, Number.isFinite(val) && val >= 0 ? val : 0, true);
      mask |= 0x2000;
    }

    dv.setUint32(0, mask >>> 0, true);
    return buildPacket(CLASS_CFG, MSG_CFG_NAVX, buf);
  }

  // --- CASIC Binary Decoders ---

  function decodeUartMode(mode) {
    const val = Number(mode) & 0xffff;
    const charLenCode = (val >> 6) & 0x03;
    const parityCode = (val >> 9) & 0x07;
    const stopCode = (val >> 12) & 0x03;

    const dataBits = [5, 6, 7, 8][charLenCode];
    let parity = "N";
    if (parityCode === 0) parity = "E";
    else if (parityCode === 1) parity = "O";
    else if ((parityCode & 0x04) !== 0) parity = "N";
    else parity = "?";

    const stopBits = ["1", "1.5", "2", "0.5"][stopCode];
    return {
      raw: val,
      dataBits,
      parity,
      stopBits,
      label: `${dataBits}${parity}${stopBits}`
    };
  }

  function encodeUartMode(opts, baseMode = 0x08c0) {
    const dataBitsMap = { 5: 0, 6: 1, 7: 2, 8: 3 };
    const parityMap = { E: 0, O: 1, N: 4 };
    const stopBitsMap = { "1": 0, "1.5": 1, "2": 2 };

    const charCode = dataBitsMap[Number(opts?.dataBits)] ?? 3;
    const parityCode = parityMap[String(opts?.parity || "N").toUpperCase()] ?? 4;
    const stopCode = stopBitsMap[String(opts?.stopBits || "1")] ?? 0;

    const preserved = Number.isFinite(Number(baseMode)) ? (Number(baseMode) & ~0x3ec0) : 0;
    return (preserved | (charCode << 6) | (parityCode << 9) | (stopCode << 12)) & 0xffff;
  }

  function decodeBinaryFrame(frame) {
    if (!frame || !frame.ok || frame.protocol !== "CASIC") {
      return null;
    }
    const p = frame.payload;
    const dv = viewOf(p);

    if (frame.cls === CLASS_ACK && (frame.id === MSG_ACK_ACK || frame.id === MSG_ACK_NAK) && p.length >= 2) {
      return {
        type: frame.id === MSG_ACK_ACK ? "ACK-ACK" : "ACK-NAK",
        data: {
          acked: frame.id === MSG_ACK_ACK,
          targetCls: dv.getUint8(0),
          targetId: dv.getUint8(1)
        }
      };
    }

    if (frame.cls === CLASS_CFG && frame.id === MSG_CFG_PRT && p.length >= 8) {
      const protoMask = dv.getUint8(1);
      const mode = dv.getUint16(2, true);
      const uart = decodeUartMode(mode);
      return {
        type: "CFG-PRT",
        data: {
          portId: dv.getUint8(0),
          protoMask,
          binIn: (protoMask & PROTO_MASK.BIN_IN) !== 0,
          textIn: (protoMask & PROTO_MASK.TEXT_IN) !== 0,
          binOut: (protoMask & PROTO_MASK.BIN_OUT) !== 0,
          textOut: (protoMask & PROTO_MASK.TEXT_OUT) !== 0,
          mode,
          uartMode: uart.label,
          dataBits: uart.dataBits,
          parity: uart.parity,
          stopBits: uart.stopBits,
          baudRate: dv.getUint32(4, true)
        }
      };
    }

    if (frame.cls === CLASS_CFG && frame.id === MSG_CFG_MSG && p.length >= 4) {
      const items = [];
      for (let off = 0; off + 4 <= p.length; off += 4) {
        const clsId = dv.getUint8(off);
        const msgId = dv.getUint8(off + 1);
        const rate = dv.getUint16(off + 2, true);
        items.push({
          clsId,
          msgId,
          rate,
          key: `${global.GpsdoStream.hexByte(clsId)}:${global.GpsdoStream.hexByte(msgId)}`
        });
      }
      return { type: "CFG-MSG", data: { items } };
    }

    if (frame.cls === CLASS_CFG && frame.id === MSG_CFG_RATE && p.length >= 2) {
      const intervalMs = dv.getUint16(0, true);
      return {
        type: "CFG-RATE",
        data: {
          intervalMs,
          hz: intervalMs > 0 ? Number((1000 / intervalMs).toFixed(2)) : 0
        }
      };
    }

    if (frame.cls === CLASS_CFG && frame.id === MSG_CFG_TP && p.length >= 16) {
      return {
        type: "CFG-TP",
        data: {
          intervalUs: dv.getUint32(0, true),
          widthUs: dv.getUint32(4, true),
          enable: dv.getUint8(8),
          polar: dv.getUint8(9),
          timeRef: dv.getUint8(10),
          timeSource: dv.getUint8(11),
          userDelay: dv.getFloat32(12, true)
        }
      };
    }

    if (frame.cls === CLASS_CFG && frame.id === MSG_CFG_TMODE && p.length >= 40) {
      const finiteOrZero = (v) => (Number.isFinite(v) ? v : 0);
      return {
        type: "CFG-TMODE",
        data: {
          mode: dv.getUint8(0),
          modeRaw: dv.getUint32(0, true),
          fixedPosX: finiteOrZero(dv.getFloat64(4, true)),
          fixedPosY: finiteOrZero(dv.getFloat64(12, true)),
          fixedPosZ: finiteOrZero(dv.getFloat64(20, true)),
          fixedPosVar: finiteOrZero(dv.getFloat32(28, true)),
          svinMinDur: dv.getUint32(32, true),
          svinVarLimit: finiteOrZero(dv.getFloat32(36, true))
        }
      };
    }

    if (frame.cls === CLASS_CFG && frame.id === MSG_CFG_NAVX && p.length >= 16) {
      const navSystem = dv.getUint8(13);
      const rawStaticHold = p.length >= 44 ? dv.getFloat32(40, true) : NaN;
      const staticHoldTh = Number.isFinite(rawStaticHold) && rawStaticHold >= 0 ? rawStaticHold : null;
      return {
        type: "CFG-NAVX",
        data: {
          mask: dv.getUint32(0, true),
          dynModel: dv.getUint8(4),
          fixMode: dv.getUint8(5),
          minSVs: dv.getUint8(6),
          maxSVs: dv.getUint8(7),
          minCNO: dv.getUint8(8),
          iniFix3D: dv.getUint8(10),
          minElev: dv.getInt8(11),
          drLimit: dv.getUint8(12),
          navSystem,
          staticHoldTh,
          gps: (navSystem & NAV_SYSTEM.GPS) !== 0,
          bds: (navSystem & NAV_SYSTEM.BDS) !== 0,
          glonass: (navSystem & NAV_SYSTEM.GLONASS) !== 0,
          raw44: p.length >= 44 ? p.slice(0, 44) : null
        }
      };
    }

    if (frame.cls === CLASS_NAV && frame.id === MSG_NAV_DOP && p.length >= 28) {
      const dopVal = (off) => {
        const v = dv.getFloat32(off, true);
        return Number.isFinite(v) && v >= 0 && v < 1000 ? v : null;
      };
      const pDop = dopVal(4);
      const hDop = dopVal(8);
      const vDop = dopVal(12);
      const nDop = dopVal(16);
      const eDop = dopVal(20);
      const tDop = dopVal(24);
      const gDop = pDop !== null && tDop !== null ? Math.hypot(pDop, tDop) : null;
      return {
        type: "NAV-DOP",
        data: {
          runTimeMs: dv.getUint32(0, true),
          gDop,
          pDop,
          hDop,
          vDop,
          nDop,
          eDop,
          tDop
        }
      };
    }

    if (frame.cls === CLASS_NAV && frame.id === MSG_NAV_SOL && p.length >= 72) {
      const finiteOrNull = (v) => (Number.isFinite(v) ? v : null);
      const sqrtAcc = (v) => (Number.isFinite(v) && v >= 0 ? Math.sqrt(v) : null);
      const posValid = dv.getUint8(4);
      const velValid = dv.getUint8(5);
      const timeSrc = dv.getUint8(6);
      const system = dv.getUint8(7);
      const numSV = dv.getUint8(8);
      const numSVGPS = dv.getUint8(9);
      const numSVBDS = dv.getUint8(10);
      const numSVGLN = dv.getUint8(11);
      const week = dv.getUint16(14, true);
      const tow = finiteOrNull(dv.getFloat64(16, true));
      const ecefX = finiteOrNull(dv.getFloat64(24, true));
      const ecefY = finiteOrNull(dv.getFloat64(32, true));
      const ecefZ = finiteOrNull(dv.getFloat64(40, true));
      const pAcc = sqrtAcc(dv.getFloat32(48, true));
      const ecefVX = finiteOrNull(dv.getFloat32(52, true));
      const ecefVY = finiteOrNull(dv.getFloat32(56, true));
      const ecefVZ = finiteOrNull(dv.getFloat32(60, true));
      const sAcc = sqrtAcc(dv.getFloat32(64, true));
      const pDopRaw = dv.getFloat32(68, true);
      const pDop = Number.isFinite(pDopRaw) && pDopRaw >= 0 && pDopRaw < 1000 ? pDopRaw : null;

      const lla = posValid > 0 ? ecefToLla(ecefX, ecefY, ecefZ) : null;
      const enuVel = velValid > 0 && lla
        ? ecefVelToEnu(ecefVX, ecefVY, ecefVZ, lla.lat, lla.lon)
        : null;
      const speed3D = velValid > 0 && ecefVX !== null && ecefVY !== null && ecefVZ !== null
        ? Math.hypot(ecefVX, ecefVY, ecefVZ)
        : null;

      return {
        type: "NAV-SOL",
        data: {
          runTimeMs: dv.getUint32(0, true),
          posValid,
          velValid,
          timeSrc,
          system,
          numSV,
          numSVGPS,
          numSVBDS,
          numSVGLN,
          week,
          tow,
          ecefX,
          ecefY,
          ecefZ,
          pAcc,
          ecefVX,
          ecefVY,
          ecefVZ,
          sAcc,
          pDop,
          lat: lla ? lla.lat : null,
          lon: lla ? lla.lon : null,
          height: lla ? lla.height : null,
          velN: enuVel ? enuVel.velN : null,
          velE: enuVel ? enuVel.velE : null,
          velU: enuVel ? enuVel.velU : null,
          speed2D: enuVel ? enuVel.speed2D : null,
          speed3D,
          heading: enuVel ? enuVel.heading : null
        }
      };
    }

    if (
      frame.cls === CLASS_NAV &&
      (frame.id === MSG_NAV_GPSINFO || frame.id === MSG_NAV_BDSINFO || frame.id === MSG_NAV_GLINFO) &&
      p.length >= 8
    ) {
      const sysMap = {
        [MSG_NAV_GPSINFO]: "GPS",
        [MSG_NAV_BDSINFO]: "BDS",
        [MSG_NAV_GLINFO]: "GLONASS"
      };
      const numViewSv = dv.getUint8(4);
      const numFixSv = dv.getUint8(5);
      const satellites = [];
      for (let i = 0; i < numViewSv && 8 + (i + 1) * 12 <= p.length; i += 1) {
        const off = 8 + i * 12;
        const flags = dv.getUint8(off + 2);
        satellites.push({
          system: sysMap[frame.id],
          chn: dv.getUint8(off),
          svid: dv.getUint8(off + 1),
          flags,
          used: (flags & 0x01) !== 0,
          quality: dv.getUint8(off + 3),
          cno: dv.getUint8(off + 4),
          elev: dv.getInt8(off + 5),
          azim: dv.getInt16(off + 6, true),
          prRes: dv.getFloat32(off + 8, true)
        });
      }
      return {
        type: "NAV-SVINFO",
        data: {
          system: sysMap[frame.id],
          runTimeMs: dv.getUint32(0, true),
          numViewSv,
          numFixSv,
          satellites
        }
      };
    }

    if (frame.cls === CLASS_NAV && frame.id === MSG_NAV_STATUS && p.length >= 8) {
      return {
        type: "NAV-STATUS",
        data: {
          runTimeMs: dv.getUint32(0, true),
          fixIntervalMs: dv.getUint16(4, true),
          posValid: dv.getUint8(6),
          velValid: dv.getUint8(7)
        }
      };
    }

    if (frame.cls === CLASS_NAV && frame.id === MSG_NAV_TIMEUTC && p.length >= 22) {
      const tAcc = dv.getFloat32(4, true);
      const msErr = dv.getFloat32(8, true);
      return {
        type: "NAV-TIMEUTC",
        data: {
          runTimeMs: dv.getUint32(0, true),
          tAccSecSq: Number.isFinite(tAcc) ? tAcc : null,
          tAccNs: Number.isFinite(tAcc) && tAcc >= 0 ? Math.sqrt(tAcc) * 1e9 : null,
          msErr: Number.isFinite(msErr) ? msErr : null,
          ms: dv.getUint16(12, true),
          year: dv.getUint16(14, true),
          month: dv.getUint8(16),
          day: dv.getUint8(17),
          hour: dv.getUint8(18),
          min: dv.getUint8(19),
          sec: dv.getUint8(20),
          valid: dv.getUint8(21)
        }
      };
    }

    if (frame.cls === CLASS_NAV && frame.id === MSG_NAV_PV && p.length >= 36) {
      const posValid = dv.getUint8(4);
      const velValid = dv.getUint8(5);
      const system = dv.getUint8(6);
      const pDopRaw = dv.getFloat32(12, true);
      const lonRaw = dv.getFloat64(16, true);
      const latRaw = dv.getFloat64(24, true);
      const heightRaw = dv.getFloat32(32, true);
      const sepGeoidRaw = p.length >= 40 ? dv.getFloat32(36, true) : null;
      const hAccVar = p.length >= 44 ? dv.getFloat32(40, true) : null;
      const vAccVar = p.length >= 48 ? dv.getFloat32(44, true) : null;
      const velNRaw = p.length >= 52 ? dv.getFloat32(48, true) : null;
      const velERaw = p.length >= 56 ? dv.getFloat32(52, true) : null;
      const velURaw = p.length >= 60 ? dv.getFloat32(56, true) : null;
      const speed3DRaw = p.length >= 64 ? dv.getFloat32(60, true) : null;
      const speed2DRaw = p.length >= 68 ? dv.getFloat32(64, true) : null;
      const headingRaw = p.length >= 72 ? dv.getFloat32(68, true) : null;
      const sAccVar = p.length >= 76 ? dv.getFloat32(72, true) : null;
      const cAccVar = p.length >= 80 ? dv.getFloat32(76, true) : null;

      const finiteOrNull = (v) => (Number.isFinite(v) ? v : null);
      const sqrtAcc = (v) => (Number.isFinite(v) && v >= 0 ? Math.sqrt(v) : null);

      const height = finiteOrNull(heightRaw);
      const sepGeoid = finiteOrNull(sepGeoidRaw);
      const alt = height !== null && sepGeoid !== null ? height - sepGeoid : null;

      return {
        type: "NAV-PV",
        data: {
          runTimeMs: dv.getUint32(0, true),
          posValid,
          velValid,
          system,
          numSV: dv.getUint8(7),
          numSVGPS: dv.getUint8(8),
          numSVBDS: dv.getUint8(9),
          numSVGLN: dv.getUint8(10),
          pDop: finiteOrNull(pDopRaw),
          lat: finiteOrNull(latRaw),
          lon: finiteOrNull(lonRaw),
          height,
          sepGeoid,
          alt,
          hAcc: sqrtAcc(hAccVar),
          vAcc: sqrtAcc(vAccVar),
          velN: finiteOrNull(velNRaw),
          velE: finiteOrNull(velERaw),
          velU: finiteOrNull(velURaw),
          speed3D: finiteOrNull(speed3DRaw),
          speed2D: finiteOrNull(speed2DRaw),
          heading: finiteOrNull(headingRaw),
          sAcc: sqrtAcc(sAccVar),
          cAcc: sqrtAcc(cAccVar)
        }
      };
    }

    if (frame.cls === CLASS_NAV && frame.id === MSG_NAV_CLOCK && p.length >= 16) {
      const freqBiasMs = dv.getFloat32(4, true);
      const tAccVar = dv.getFloat32(8, true);
      const fAccVar = dv.getFloat32(12, true);
      const systems = [];
      for (let i = 0; i < 3 && 16 + (i + 1) * 16 <= p.length; i += 1) {
        const off = 16 + i * 16;
        const towMs = dv.getFloat64(off, true);
        systems.push({
          name: ["GPS", "BDS", "GLONASS"][i],
          towMs,
          towSec: Number.isFinite(towMs) ? towMs / 1000 : null,
          dtUtc: dv.getFloat32(off + 8, true),
          wn: dv.getUint16(off + 12, true),
          leaps: dv.getInt8(off + 14),
          valid: dv.getUint8(off + 15)
        });
      }
      const primarySys = systems.find((s) => (s.valid & 0x07) !== 0) || systems.find((s) => s.wn > 0) || systems[0] || null;
      return {
        type: "NAV-CLOCK",
        data: {
          runTimeMs: dv.getUint32(0, true),
          freqBiasMs: Number.isFinite(freqBiasMs) ? freqBiasMs : null,
          clkDriftPpm: Number.isFinite(freqBiasMs) ? (freqBiasMs / SPEED_OF_LIGHT) * 1e6 : null,
          clkDriftPpb: Number.isFinite(freqBiasMs) ? (freqBiasMs / SPEED_OF_LIGHT) * 1e9 : null,
          tAccNs: Number.isFinite(tAccVar) && tAccVar >= 0 ? (Math.sqrt(tAccVar) / SPEED_OF_LIGHT) * 1e9 : null,
          fAccPpb: Number.isFinite(fAccVar) && fAccVar >= 0 ? (Math.sqrt(fAccVar) / SPEED_OF_LIGHT) * 1e9 : null,
          primarySys,
          systems
        }
      };
    }

    if (frame.cls === CLASS_TIM && frame.id === MSG_TIM_TP && p.length >= 20) {
      const qErrSec = dv.getFloat32(4, true);
      const towSec = dv.getFloat64(8, true);
      const refTime = dv.getUint8(18);
      const refGnssCode = refTime & 0x0f;
      const refBaseCode = (refTime >> 4) & 0x0f;
      return {
        type: "TIM-TP",
        data: {
          runTimeMs: dv.getUint32(0, true),
          qErrSec: Number.isFinite(qErrSec) ? qErrSec : null,
          qErrNs: Number.isFinite(qErrSec) ? qErrSec * 1e9 : null,
          towSec: Number.isFinite(towSec) ? towSec : null,
          wn: dv.getUint16(16, true),
          refGnss: ["GPS", "BDS", "GLONASS"][refGnssCode] || `GNSS-${refGnssCode}`,
          refBase: refBaseCode === 0 ? "UTC" : "GNSS",
          utcValid: dv.getUint8(19)
        }
      };
    }

    if (frame.cls === CLASS_MON && frame.id === MSG_MON_VER && p.length >= 32) {
      const dec = new TextDecoder("ascii");
      const swVersion = dec.decode(p.slice(0, 32)).split("\0")[0].trim();
      const hwVersion = p.length >= 64 ? dec.decode(p.slice(32, 64)).split("\0")[0].trim() : "";
      return {
        type: "MON-VER",
        data: { swVersion, hwVersion }
      };
    }

    return null;
  }

  // --- Live GNSS NMEA + Binary State Tracker ---

  function ecefToLla(x, y, z) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      return null;
    }
    const r = Math.hypot(x, y, z);
    if (r < 1e5) {
      return null;
    }
    const a = 6378137.0;
    const f = 1 / 298.257223563;
    const e2 = f * (2 - f);
    const p = Math.hypot(x, y);
    const lon = Math.atan2(y, x);
    let lat = Math.atan2(z, p * (1 - e2));
    for (let i = 0; i < 6; i += 1) {
      const sinLat = Math.sin(lat);
      const n = a / Math.sqrt(1 - e2 * sinLat * sinLat);
      lat = Math.atan2(z + e2 * n * sinLat, p);
    }
    const sinLat = Math.sin(lat);
    const cosLat = Math.cos(lat);
    const n = a / Math.sqrt(1 - e2 * sinLat * sinLat);
    const height = Math.abs(cosLat) > 1e-9
      ? p / cosLat - n
      : Math.abs(z) / Math.max(Math.abs(sinLat), 1e-9) - n * (1 - e2);
    return {
      lat: (lat * 180) / Math.PI,
      lon: (lon * 180) / Math.PI,
      height
    };
  }

  function ecefVelToEnu(vx, vy, vz, latDeg, lonDeg) {
    if (
      !Number.isFinite(vx) ||
      !Number.isFinite(vy) ||
      !Number.isFinite(vz) ||
      !Number.isFinite(latDeg) ||
      !Number.isFinite(lonDeg)
    ) {
      return null;
    }
    const lat = (latDeg * Math.PI) / 180;
    const lon = (lonDeg * Math.PI) / 180;
    const sinLat = Math.sin(lat);
    const cosLat = Math.cos(lat);
    const sinLon = Math.sin(lon);
    const cosLon = Math.cos(lon);
    const velE = -sinLon * vx + cosLon * vy;
    const velN = -sinLat * cosLon * vx - sinLat * sinLon * vy + cosLat * vz;
    const velU = cosLat * cosLon * vx + cosLat * sinLon * vy + sinLat * vz;
    const speed2D = Math.hypot(velN, velE);
    const heading = speed2D >= 0.05 ? ((Math.atan2(velE, velN) * 180) / Math.PI + 360) % 360 : null;
    return { velN, velE, velU, speed2D, heading };
  }

  function mapTalkerToSystem(talker, prn) {
    if (talker === "GP") return "GPS";
    if (talker === "BD" || talker === "GB") return "BDS";
    if (talker === "GL") return "GLONASS";
    if (talker === "GA") return "GALILEO";
    if (talker === "GN" && typeof prn === "number") {
      if (prn >= 1 && prn <= 32) return "GPS";
      if (prn >= 65 && prn <= 96) return "GLONASS";
      if (prn >= 201 && prn <= 263) return "BDS";
      if (prn >= 301 && prn <= 336) return "GALILEO";
    }
    return null;
  }

  function nmeaCoordToDecimal(coord, hemi) {
    if (!coord || coord.length < 4) return null;
    const dot = coord.indexOf(".");
    if (dot < 2) return null;
    const degDigits = dot - 2;
    const deg = parseInt(coord.slice(0, degDigits), 10);
    const min = parseFloat(coord.slice(degDigits));
    if (!Number.isFinite(deg) || !Number.isFinite(min)) return null;
    let dec = deg + min / 60;
    if (hemi === "S" || hemi === "W") dec *= -1;
    return dec;
  }

  function makeEmptyFixState() {
    return {
      lat: null,
      lon: null,
      alt: null,
      height: null,
      sepGeoid: null,
      hdop: null,
      vdop: null,
      pDop: null,
      hAcc: null,
      vAcc: null,
      velN: null,
      velE: null,
      velU: null,
      speed2D: null,
      speed3D: null,
      heading: null,
      sAcc: null,
      cAcc: null,
      fixQuality: null,
      gsaFixType: null,
      posValid: null,
      velValid: null,
      satsUsed: null,
      numSVGPS: null,
      numSVBDS: null,
      numSVGLN: null,
      utcTime: null,
      utcDate: null,
      utcFullDate: null,
      dgpsAge: null,
      dgpsStation: null,
      magVar: null,
      magVarDir: null,
      gstRms: null,
      gstSmjr: null,
      gstSmnr: null,
      gstOrient: null,
      stdLat: null,
      stdLon: null,
      stdAlt: null,
      gstUpdatedAt: 0,
      updatedAt: 0
    };
  }

  function createGnssTracker() {
    const state = {
      observedSystemsAt: { GPS: 0, BDS: 0, GLONASS: 0, GALILEO: 0 },
      observedNmeaAt: {},
      gsaUsedAt: { GPS: new Map(), BDS: new Map(), GLONASS: new Map(), GALILEO: new Map() },
      gsaEpochAt: { GPS: 0, BDS: 0, GLONASS: 0, GALILEO: 0 },
      gsvBuilders: {},
      nmeaSatellites: { GPS: [], BDS: [], GLONASS: [], GALILEO: [] },
      nmeaSatUpdatedAt: { GPS: 0, BDS: 0, GLONASS: 0, GALILEO: 0 },
      binSatellites: { GPS: [], BDS: [], GLONASS: [], GALILEO: [] },
      binSatUpdatedAt: { GPS: 0, BDS: 0, GLONASS: 0, GALILEO: 0 },
      hwModel: "",
      swVersion: "",
      antennaStatus: "",
      operatingMode: null,
      versionText: "",
      txtLines: [],
      runTimeMs: null,
      runTimeUpdatedAt: 0,
      navStatus: null,
      navStatusUpdatedAt: 0,
      timeUtc: null,
      timeUtcUpdatedAt: 0,
      clock: null,
      clockUpdatedAt: 0,
      timTp: null,
      timTpUpdatedAt: 0,
      nmeaFix: makeEmptyFixState(),
      binPv: makeEmptyFixState(),
      binPvUpdatedAt: 0,
      binSol: null,
      binSolUpdatedAt: 0,
      dop: null,
      dopUpdatedAt: 0
    };

    function markSystem(sys, now) {
      if (sys && Object.prototype.hasOwnProperty.call(state.observedSystemsAt, sys)) {
        state.observedSystemsAt[sys] = now;
      }
    }

    function updateVersionText() {
      const parts = [state.hwModel, state.swVersion].filter(Boolean);
      if (parts.length > 0) {
        state.versionText = parts.join(" · ");
      }
    }

    function recordGsaPrns(sys, prns, now) {
      if (!sys || !state.gsaUsedAt[sys]) return;
      if (now - (state.gsaEpochAt[sys] || 0) > 150) {
        state.gsaUsedAt[sys].clear();
      }
      state.gsaEpochAt[sys] = now;
      for (const prn of prns) {
        state.gsaUsedAt[sys].set(prn, now);
      }
    }

    function feedNmeaPayload(payload) {
      const now = Date.now();
      const fields = payload.split(",");
      const head = fields[0] || "";

      if (head === "PCAS06" || (head.endsWith("TXT") && fields.length >= 5)) {
        const text = fields.slice(head === "PCAS06" ? 1 : 4).join(",").trim();
        if (text.length > 0) {
          if (/^IC=/i.test(text) || /^MOD=/i.test(text) || /^HW=/i.test(text)) {
            state.hwModel = text;
            updateVersionText();
          } else if (/^SW=/i.test(text)) {
            state.swVersion = text;
            updateVersionText();
          } else if (/^ANTENNA\b/i.test(text)) {
            state.antennaStatus = text;
          } else if (/^MO=[GBR]+$/i.test(text)) {
            const mo = text.slice(3).toUpperCase();
            state.operatingMode = {
              raw: mo,
              gps: mo.includes("G"),
              bds: mo.includes("B"),
              glonass: mo.includes("R"),
              source: "$GPTXT MO"
            };
          } else if (head === "PCAS06" || /^CASIC/i.test(text)) {
            if (!state.swVersion && !state.hwModel) {
              state.versionText = text;
            }
          }
          state.txtLines.unshift({ time: new Date(now).toLocaleTimeString(), text });
          if (state.txtLines.length > 10) {
            state.txtLines.pop();
          }
        }
      }

      if (head.length < 5) {
        return;
      }

      const talker = head.slice(0, 2);
      const sentence = head.slice(2);
      state.observedNmeaAt[sentence] = now;

      if (talker === "GP") markSystem("GPS", now);
      if (talker === "BD" || talker === "GB") markSystem("BDS", now);
      if (talker === "GL") markSystem("GLONASS", now);
      if (talker === "GA") markSystem("GALILEO", now);

      if (sentence === "GSA") {
        // NMEA 4.10 systemId may appear in field 18: 1=GPS, 2=GLONASS, 3=Galileo, 4=BDS
        let sys = mapTalkerToSystem(talker);
        if (!sys && fields.length >= 19) {
          const sysId = parseInt(fields[18], 10);
          if (sysId === 1) sys = "GPS";
          else if (sysId === 2) sys = "GLONASS";
          else if (sysId === 3) sys = "GALILEO";
          else if (sysId === 4 || sysId === 5) sys = "BDS";
        }
        const prns = [];
        for (let i = 3; i <= 14 && i < fields.length; i += 1) {
          const prn = parseInt(fields[i], 10);
          if (Number.isFinite(prn) && prn > 0) {
            prns.push(prn);
          }
        }
        if (sys) {
          markSystem(sys, now);
          recordGsaPrns(sys, prns, now);
        } else {
          const buckets = { GPS: [], BDS: [], GLONASS: [], GALILEO: [] };
          for (const prn of prns) {
            const guessed = mapTalkerToSystem("GN", prn);
            if (guessed && buckets[guessed]) {
              buckets[guessed].push(prn);
            }
          }
          for (const key of ["GPS", "BDS", "GLONASS", "GALILEO"]) {
            if (buckets[key].length > 0) {
              markSystem(key, now);
              recordGsaPrns(key, buckets[key], now);
            }
          }
        }
        if (fields[2]) {
          const fixType = parseInt(fields[2], 10);
          if (fixType >= 1 && fixType <= 3) {
            state.nmeaFix.gsaFixType = fixType;
          }
        }
        if (fields[15]) {
          const pdop = parseFloat(fields[15]);
          if (Number.isFinite(pdop)) {
            state.nmeaFix.pDop = pdop;
          }
        }
        if (fields[16]) {
          const hdop = parseFloat(fields[16]);
          if (Number.isFinite(hdop)) {
            state.nmeaFix.hdop = hdop;
          }
        }
        if (fields[17]) {
          const vdop = parseFloat(fields[17]);
          if (Number.isFinite(vdop)) {
            state.nmeaFix.vdop = vdop;
          }
        }
        state.nmeaFix.updatedAt = now;
        return;
      }

      if (sentence === "GSV" && fields.length >= 4) {
        const totalMsgs = parseInt(fields[1], 10);
        const msgNum = parseInt(fields[2], 10);
        if (!Number.isFinite(totalMsgs) || !Number.isFinite(msgNum) || totalMsgs < 1 || msgNum < 1) {
          return;
        }
        const sys = mapTalkerToSystem(talker);
        const builderKey = head;
        if (msgNum === 1 || !state.gsvBuilders[builderKey]) {
          state.gsvBuilders[builderKey] = {
            totalMsgs,
            items: []
          };
        }
        const builder = state.gsvBuilders[builderKey];
        for (let i = 4; i + 3 < fields.length; i += 4) {
          const svid = parseInt(fields[i], 10);
          if (!Number.isFinite(svid) || svid <= 0) continue;
          const elev = parseInt(fields[i + 1], 10);
          const azim = parseInt(fields[i + 2], 10);
          const cno = parseInt(fields[i + 3], 10);
          const satSys = sys || mapTalkerToSystem(talker, svid);
          if (!satSys) continue;
          markSystem(satSys, now);
          const usedTs = state.gsaUsedAt[satSys]?.get(svid) || 0;
          builder.items.push({
            system: satSys,
            svid,
            elev: Number.isFinite(elev) ? elev : null,
            azim: Number.isFinite(azim) ? azim : null,
            cno: Number.isFinite(cno) ? cno : 0,
            used: now - usedTs <= OBSERVE_WINDOW_MS,
            source: "NMEA"
          });
        }
        if (msgNum >= totalMsgs) {
          const grouped = { GPS: [], BDS: [], GLONASS: [], GALILEO: [] };
          for (const sat of builder.items) {
            if (grouped[sat.system]) {
              grouped[sat.system].push(sat);
            }
          }
          if (sys && grouped[sys]) {
            state.nmeaSatellites[sys] = grouped[sys];
            state.nmeaSatUpdatedAt[sys] = now;
          } else {
            for (const key of ["GPS", "BDS", "GLONASS", "GALILEO"]) {
              if (grouped[key].length > 0) {
                state.nmeaSatellites[key] = grouped[key];
                state.nmeaSatUpdatedAt[key] = now;
              }
            }
          }
          delete state.gsvBuilders[builderKey];
        }
        return;
      }

      if (sentence === "GGA" && fields.length >= 10) {
        if (fields[1]) {
          state.nmeaFix.utcTime = fields[1];
        }
        const lat = nmeaCoordToDecimal(fields[2], fields[3]);
        const lon = nmeaCoordToDecimal(fields[4], fields[5]);
        if (lat !== null && lon !== null) {
          state.nmeaFix.lat = lat;
          state.nmeaFix.lon = lon;
        }
        const qual = parseInt(fields[6], 10);
        if (Number.isFinite(qual)) state.nmeaFix.fixQuality = qual;
        const sats = parseInt(fields[7], 10);
        if (Number.isFinite(sats)) state.nmeaFix.satsUsed = sats;
        const hdop = parseFloat(fields[8]);
        if (Number.isFinite(hdop)) state.nmeaFix.hdop = hdop;
        const alt = parseFloat(fields[9]);
        if (Number.isFinite(alt)) state.nmeaFix.alt = alt;
        if (fields.length >= 12) {
          const sep = parseFloat(fields[11]);
          if (Number.isFinite(sep)) {
            state.nmeaFix.sepGeoid = sep;
            if (state.nmeaFix.alt !== null) {
              state.nmeaFix.height = state.nmeaFix.alt + sep;
            }
          }
        }
        if (fields.length >= 14 && fields[13]) {
          const age = parseFloat(fields[13]);
          state.nmeaFix.dgpsAge = Number.isFinite(age) && age >= 0 ? age : null;
        } else {
          state.nmeaFix.dgpsAge = null;
        }
        if (fields.length >= 15 && fields[14] && fields[14].trim() !== "") {
          state.nmeaFix.dgpsStation = fields[14].trim();
        } else {
          state.nmeaFix.dgpsStation = null;
        }
        state.nmeaFix.updatedAt = now;
        return;
      }

      if (sentence === "RMC" && fields.length >= 10) {
        if (fields[1]) {
          state.nmeaFix.utcTime = fields[1];
        }
        if (fields[9]) {
          state.nmeaFix.utcDate = fields[9];
        }
        const active = fields[2] === "A";
        if (active) {
          const lat = nmeaCoordToDecimal(fields[3], fields[4]);
          const lon = nmeaCoordToDecimal(fields[5], fields[6]);
          if (lat !== null && lon !== null) {
            state.nmeaFix.lat = lat;
            state.nmeaFix.lon = lon;
          }
          const knots = parseFloat(fields[7]);
          if (Number.isFinite(knots)) {
            state.nmeaFix.speed2D = knots * 0.514444444;
          }
          const cog = parseFloat(fields[8]);
          if (Number.isFinite(cog)) {
            state.nmeaFix.heading = cog;
          }
          if (state.nmeaFix.fixQuality === null || state.nmeaFix.fixQuality === 0) {
            state.nmeaFix.fixQuality = 1;
          }
        } else if (fields[2] === "V") {
          state.nmeaFix.fixQuality = 0;
        }
        if (fields.length >= 12 && fields[10] && (fields[11] === "E" || fields[11] === "W")) {
          const mv = parseFloat(fields[10]);
          if (Number.isFinite(mv) && mv >= 0 && mv <= 180) {
            state.nmeaFix.magVar = mv;
            state.nmeaFix.magVarDir = fields[11];
          } else {
            state.nmeaFix.magVar = null;
            state.nmeaFix.magVarDir = null;
          }
        } else {
          state.nmeaFix.magVar = null;
          state.nmeaFix.magVarDir = null;
        }
        state.nmeaFix.updatedAt = now;
        return;
      }

      if (sentence === "VTG" && fields.length >= 8) {
        const cog = parseFloat(fields[1]);
        if (Number.isFinite(cog)) {
          state.nmeaFix.heading = cog;
        }
        const kmh = parseFloat(fields[7]);
        const knots = parseFloat(fields[5]);
        if (Number.isFinite(kmh)) {
          state.nmeaFix.speed2D = kmh / 3.6;
        } else if (Number.isFinite(knots)) {
          state.nmeaFix.speed2D = knots * 0.514444444;
        }
        state.nmeaFix.updatedAt = now;
        return;
      }

      if (sentence === "GLL" && fields.length >= 7) {
        if (fields[5]) {
          state.nmeaFix.utcTime = fields[5];
        }
        if (fields[6] === "A") {
          const lat = nmeaCoordToDecimal(fields[1], fields[2]);
          const lon = nmeaCoordToDecimal(fields[3], fields[4]);
          if (lat !== null && lon !== null) {
            state.nmeaFix.lat = lat;
            state.nmeaFix.lon = lon;
          }
          if (state.nmeaFix.fixQuality === null || state.nmeaFix.fixQuality === 0) {
            state.nmeaFix.fixQuality = 1;
          }
        } else if (fields[6] === "V" && (state.nmeaFix.fixQuality === null || state.nmeaFix.fixQuality === 1)) {
          state.nmeaFix.fixQuality = 0;
        }
        state.nmeaFix.updatedAt = now;
        return;
      }

      if (sentence === "ZDA" && fields.length >= 5) {
        if (fields[1]) {
          state.nmeaFix.utcTime = fields[1];
        }
        const day = parseInt(fields[2], 10);
        const month = parseInt(fields[3], 10);
        const year = parseInt(fields[4], 10);
        if (Number.isFinite(day) && Number.isFinite(month) && Number.isFinite(year) && year >= 1980 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
          const pad2 = (n) => String(n).padStart(2, "0");
          state.nmeaFix.utcFullDate = `${year}-${pad2(month)}-${pad2(day)}`;
          state.nmeaFix.utcDate = `${pad2(day)}${pad2(month)}${String(year).slice(-2)}`;
        }
        state.nmeaFix.updatedAt = now;
        return;
      }

      if (sentence === "GST" && fields.length >= 9) {
        if (fields[1]) {
          state.nmeaFix.utcTime = fields[1];
        }
        const numOrNull = (s) => {
          const v = parseFloat(s);
          return Number.isFinite(v) && v >= 0 ? v : null;
        };
        const orientVal = parseFloat(fields[5]);
        state.nmeaFix.gstRms = numOrNull(fields[2]);
        state.nmeaFix.gstSmjr = numOrNull(fields[3]);
        state.nmeaFix.gstSmnr = numOrNull(fields[4]);
        state.nmeaFix.gstOrient = Number.isFinite(orientVal) ? orientVal : null;
        state.nmeaFix.stdLat = numOrNull(fields[6]);
        state.nmeaFix.stdLon = numOrNull(fields[7]);
        state.nmeaFix.stdAlt = numOrNull(fields[8]);
        state.nmeaFix.gstUpdatedAt = now;
        state.nmeaFix.updatedAt = now;
      }
    }

    function feedBinaryDecoded(decoded) {
      if (!decoded) return;
      const now = Date.now();
      if (decoded.data && Number.isFinite(decoded.data.runTimeMs)) {
        state.runTimeMs = decoded.data.runTimeMs;
        state.runTimeUpdatedAt = now;
      }
      if (decoded.type === "NAV-SVINFO") {
        const sys = decoded.data.system;
        markSystem(sys, now);
        state.binSatellites[sys] = decoded.data.satellites.map((s) => ({
          ...s,
          source: "CASIC"
        }));
        state.binSatUpdatedAt[sys] = now;
      } else if (decoded.type === "NAV-STATUS") {
        state.navStatus = decoded.data;
        state.navStatusUpdatedAt = now;
      } else if (decoded.type === "NAV-TIMEUTC") {
        state.timeUtc = decoded.data;
        state.timeUtcUpdatedAt = now;
      } else if (decoded.type === "NAV-PV") {
        const pv = decoded.data;
        if (pv.system & NAV_SYSTEM.GPS) markSystem("GPS", now);
        if (pv.system & NAV_SYSTEM.BDS) markSystem("BDS", now);
        if (pv.system & NAV_SYSTEM.GLONASS) markSystem("GLONASS", now);

        state.binPvUpdatedAt = now;
        state.binPv.posValid = pv.posValid;
        state.binPv.velValid = pv.velValid;
        state.binPv.satsUsed = pv.numSV;
        state.binPv.numSVGPS = pv.numSVGPS;
        state.binPv.numSVBDS = pv.numSVBDS;
        state.binPv.numSVGLN = pv.numSVGLN;
        state.binPv.pDop = pv.pDop;
        state.binPv.updatedAt = now;

        if (pv.posValid > 0 && pv.lat !== null && pv.lon !== null) {
          state.binPv.lat = pv.lat;
          state.binPv.lon = pv.lon;
          state.binPv.height = pv.height;
          state.binPv.sepGeoid = pv.sepGeoid;
          state.binPv.alt = pv.alt;
          state.binPv.hAcc = pv.hAcc;
          state.binPv.vAcc = pv.vAcc;
          state.binPv.fixQuality = pv.posValid;
        } else if (pv.posValid === 0) {
          state.binPv.fixQuality = 0;
        }

        if (pv.velValid > 0) {
          state.binPv.velN = pv.velN;
          state.binPv.velE = pv.velE;
          state.binPv.velU = pv.velU;
          state.binPv.speed2D = pv.speed2D;
          state.binPv.speed3D = pv.speed3D;
          state.binPv.heading = pv.heading;
          state.binPv.sAcc = pv.sAcc;
          state.binPv.cAcc = pv.cAcc;
        }
      } else if (decoded.type === "NAV-DOP") {
        state.dop = decoded.data;
        state.dopUpdatedAt = now;
      } else if (decoded.type === "NAV-SOL") {
        const sol = decoded.data;
        if (sol.system & NAV_SYSTEM.GPS) markSystem("GPS", now);
        if (sol.system & NAV_SYSTEM.BDS) markSystem("BDS", now);
        if (sol.system & NAV_SYSTEM.GLONASS) markSystem("GLONASS", now);
        state.binSol = sol;
        state.binSolUpdatedAt = now;
      } else if (decoded.type === "NAV-CLOCK") {
        state.clock = decoded.data;
        state.clockUpdatedAt = now;
      } else if (decoded.type === "TIM-TP") {
        state.timTp = decoded.data;
        state.timTpUpdatedAt = now;
      } else if (decoded.type === "MON-VER") {
        if (decoded.data.hwVersion) state.hwModel = decoded.data.hwVersion;
        if (decoded.data.swVersion) state.swVersion = decoded.data.swVersion;
        updateVersionText();
      }
    }

    function getSnapshot() {
      const now = Date.now();
      const observedSystems = {
        gps: now - state.observedSystemsAt.GPS <= OBSERVE_WINDOW_MS,
        bds: now - state.observedSystemsAt.BDS <= OBSERVE_WINDOW_MS,
        glonass: now - state.observedSystemsAt.GLONASS <= OBSERVE_WINDOW_MS,
        galileo: now - state.observedSystemsAt.GALILEO <= OBSERVE_WINDOW_MS
      };

      const observedNmea = {};
      for (const name of ["GGA", "GLL", "GSA", "GSV", "RMC", "VTG", "ZDA", "TXT", "GST"]) {
        observedNmea[name] = now - (state.observedNmeaAt[name] || 0) <= OBSERVE_WINDOW_MS;
      }

      const satellites = [];
      for (const sys of ["GPS", "BDS", "GLONASS", "GALILEO"]) {
        const binFresh = now - state.binSatUpdatedAt[sys] <= OBSERVE_WINDOW_MS;
        const nmeaFresh = now - state.nmeaSatUpdatedAt[sys] <= OBSERVE_WINDOW_MS;
        let list = [];
        if (binFresh && state.binSatellites[sys].length > 0) {
          list = state.binSatellites[sys];
        } else if (nmeaFresh) {
          list = state.nmeaSatellites[sys];
        }
        for (const sat of list) {
          const usedTs = state.gsaUsedAt[sys]?.get(sat.svid) || 0;
          const used =
            sat.source === "CASIC"
              ? sat.used
              : now - usedTs <= OBSERVE_WINDOW_MS;
          satellites.push({ ...sat, used });
        }
      }

      satellites.sort((a, b) => {
        if (a.system !== b.system) {
          const order = { GPS: 0, BDS: 1, GLONASS: 2, GALILEO: 3 };
          return (order[a.system] ?? 9) - (order[b.system] ?? 9);
        }
        return (b.cno || 0) - (a.cno || 0) || a.svid - b.svid;
      });

      const pvFresh = state.binPvUpdatedAt > 0 && now - state.binPvUpdatedAt <= OBSERVE_WINDOW_MS;
      const solFresh = state.binSolUpdatedAt > 0 && now - state.binSolUpdatedAt <= OBSERVE_WINDOW_MS;
      const dopFresh = state.dopUpdatedAt > 0 && now - state.dopUpdatedAt <= OBSERVE_WINDOW_MS;
      const nmeaFresh = state.nmeaFix.updatedAt > 0 && now - state.nmeaFix.updatedAt <= OBSERVE_WINDOW_MS;
      const hasSol = state.binSolUpdatedAt > 0 && state.binSol !== null;
      const hasPv = state.binPv.updatedAt > 0;
      const useBinPv = pvFresh || (hasPv && state.nmeaFix.updatedAt === 0 && !solFresh);
      const useBinSol = !useBinPv && (solFresh || (hasSol && state.nmeaFix.updatedAt === 0));
      const sol = state.binSol;
      const primary = useBinPv ? state.binPv : (useBinSol && sol ? sol : state.nmeaFix);
      const fallback = useBinPv ? (sol || state.nmeaFix) : (state.nmeaFix.updatedAt > 0 ? state.nmeaFix : state.binPv);
      const pick = (key) => {
        if (primary[key] !== null && primary[key] !== undefined) return primary[key];
        if (fallback[key] !== null && fallback[key] !== undefined) return fallback[key];
        if (sol && sol[key] !== null && sol[key] !== undefined) return sol[key];
        return null;
      };

      const gsaCounts = { gps: 0, bds: 0, glonass: 0, galileo: 0 };
      let hasGsaCounts = false;
      for (const [sysKey, prop] of [["GPS", "gps"], ["BDS", "bds"], ["GLONASS", "glonass"], ["GALILEO", "galileo"]]) {
        if (state.gsaEpochAt[sysKey] > 0 && now - state.gsaEpochAt[sysKey] <= OBSERVE_WINDOW_MS) {
          let cnt = 0;
          for (const ts of state.gsaUsedAt[sysKey].values()) {
            if (now - ts <= OBSERVE_WINDOW_MS) cnt += 1;
          }
          gsaCounts[prop] = cnt;
          hasGsaCounts = true;
        }
      }

      const useDop = dopFresh || (state.dop !== null && !pvFresh && !nmeaFresh);
      const dopData = useDop ? state.dop : null;
      const pDopVal = dopFresh && dopData?.pDop !== null && dopData?.pDop !== undefined
        ? dopData.pDop
        : pick("pDop");
      const hDopVal = dopFresh && dopData?.hDop !== null && dopData?.hDop !== undefined
        ? dopData.hDop
        : pick("hdop");
      const vDopVal = dopFresh && dopData?.vDop !== null && dopData?.vDop !== undefined
        ? dopData.vDop
        : state.nmeaFix.vdop;
      const tDopVal = dopData?.tDop ?? null;
      const gDopVal = dopData?.gDop ?? (pDopVal !== null && tDopVal !== null ? Math.hypot(pDopVal, tDopVal) : null);

      const fixSource = useBinPv
        ? "CASIC NAV-PV"
        : (useBinSol ? "CASIC NAV-SOL" : (state.nmeaFix.updatedAt > 0 ? "NMEA" : ""));

      const fix = {
        hasData: hasPv || hasSol || state.nmeaFix.updatedAt > 0 || state.dopUpdatedAt > 0,
        pvActive: pvFresh,
        solActive: solFresh,
        dopActive: dopFresh,
        nmeaActive: nmeaFresh,
        active: pvFresh || solFresh || nmeaFresh,
        source: fixSource,
        lat: pick("lat"),
        lon: pick("lon"),
        alt: pick("alt"),
        height: pick("height"),
        sepGeoid: pick("sepGeoid"),
        ecefX: sol ? sol.ecefX : null,
        ecefY: sol ? sol.ecefY : null,
        ecefZ: sol ? sol.ecefZ : null,
        ecefVX: sol ? sol.ecefVX : null,
        ecefVY: sol ? sol.ecefVY : null,
        ecefVZ: sol ? sol.ecefVZ : null,
        pAcc: sol ? sol.pAcc : null,
        gDop: gDopVal,
        hdop: hDopVal,
        vdop: vDopVal,
        pDop: pDopVal,
        nDop: dopData?.nDop ?? null,
        eDop: dopData?.eDop ?? null,
        tDop: tDopVal,
        hAcc: pick("hAcc"),
        vAcc: pick("vAcc"),
        velN: pick("velN"),
        velE: pick("velE"),
        velU: pick("velU"),
        speed2D: pick("speed2D"),
        speed3D: pick("speed3D"),
        heading: pick("heading"),
        sAcc: pick("sAcc"),
        cAcc: pick("cAcc"),
        fixQuality: pick("fixQuality"),
        gsaFixType: state.nmeaFix.gsaFixType,
        posValid: pvFresh ? state.binPv.posValid : (sol ? sol.posValid : state.binPv.posValid),
        velValid: pvFresh ? state.binPv.velValid : (sol ? sol.velValid : state.binPv.velValid),
        satsUsed: (useBinPv && state.binPv.satsUsed !== null)
          ? state.binPv.satsUsed
          : (useBinSol && sol && sol.numSV !== null
            ? sol.numSV
            : (state.nmeaFix.satsUsed !== null
              ? state.nmeaFix.satsUsed
              : (hasGsaCounts ? null : pick("satsUsed")))),
        numSVGPS: useBinPv
          ? state.binPv.numSVGPS
          : (useBinSol && sol
            ? sol.numSVGPS
            : (hasGsaCounts ? gsaCounts.gps : (sol ? sol.numSVGPS : state.binPv.numSVGPS))),
        numSVBDS: useBinPv
          ? state.binPv.numSVBDS
          : (useBinSol && sol
            ? sol.numSVBDS
            : (hasGsaCounts ? gsaCounts.bds : (sol ? sol.numSVBDS : state.binPv.numSVBDS))),
        numSVGLN: useBinPv
          ? state.binPv.numSVGLN
          : (useBinSol && sol
            ? sol.numSVGLN
            : (hasGsaCounts ? gsaCounts.glonass : (sol ? sol.numSVGLN : state.binPv.numSVGLN))),
        numSVGAL: hasGsaCounts && gsaCounts.galileo > 0 ? gsaCounts.galileo : null,
        utcTime: state.nmeaFix.utcTime,
        utcDate: state.nmeaFix.utcDate,
        utcFullDate: state.nmeaFix.utcFullDate,
        dgpsAge: state.nmeaFix.dgpsAge,
        dgpsStation: state.nmeaFix.dgpsStation,
        magVar: state.nmeaFix.magVar,
        magVarDir: state.nmeaFix.magVarDir,
        gstRms: state.nmeaFix.gstRms,
        gstSmjr: state.nmeaFix.gstSmjr,
        gstSmnr: state.nmeaFix.gstSmnr,
        gstOrient: state.nmeaFix.gstOrient,
        stdLat: state.nmeaFix.stdLat,
        stdLon: state.nmeaFix.stdLon,
        stdAlt: state.nmeaFix.stdAlt,
        gstActive: state.nmeaFix.gstUpdatedAt > 0 && now - state.nmeaFix.gstUpdatedAt <= OBSERVE_WINDOW_MS,
        updatedAt: Math.max(state.binPv.updatedAt, state.binSolUpdatedAt, state.dopUpdatedAt, state.nmeaFix.updatedAt)
      };

      return {
        observedSystems,
        observedNmea,
        satellites,
        versionText: state.versionText,
        antennaStatus: state.antennaStatus,
        operatingMode: state.operatingMode ? { ...state.operatingMode } : null,
        txtLines: state.txtLines.slice(),
        runTime: {
          hasData: state.runTimeMs !== null,
          ms: state.runTimeMs,
          updatedAt: state.runTimeUpdatedAt,
          active: state.runTimeUpdatedAt > 0 && now - state.runTimeUpdatedAt <= OBSERVE_WINDOW_MS
        },
        navStatus: {
          ...(state.navStatus || {}),
          hasData: Boolean(state.navStatus),
          updatedAt: state.navStatusUpdatedAt,
          active: state.navStatusUpdatedAt > 0 && now - state.navStatusUpdatedAt <= OBSERVE_WINDOW_MS
        },
        timeUtc: {
          ...(state.timeUtc || {}),
          hasData: Boolean(state.timeUtc),
          updatedAt: state.timeUtcUpdatedAt,
          active: state.timeUtcUpdatedAt > 0 && now - state.timeUtcUpdatedAt <= OBSERVE_WINDOW_MS
        },
        clock: {
          ...(state.clock || {}),
          hasData: Boolean(state.clock),
          updatedAt: state.clockUpdatedAt,
          active: state.clockUpdatedAt > 0 && now - state.clockUpdatedAt <= OBSERVE_WINDOW_MS
        },
        timTp: {
          ...(state.timTp || {}),
          hasData: Boolean(state.timTp),
          updatedAt: state.timTpUpdatedAt,
          active: state.timTpUpdatedAt > 0 && now - state.timTpUpdatedAt <= OBSERVE_WINDOW_MS
        },
        fix
      };
    }

    function reset() {
      state.observedSystemsAt = { GPS: 0, BDS: 0, GLONASS: 0, GALILEO: 0 };
      state.observedNmeaAt = {};
      state.gsaUsedAt = { GPS: new Map(), BDS: new Map(), GLONASS: new Map(), GALILEO: new Map() };
      state.gsaEpochAt = { GPS: 0, BDS: 0, GLONASS: 0, GALILEO: 0 };
      state.gsvBuilders = {};
      state.nmeaSatellites = { GPS: [], BDS: [], GLONASS: [], GALILEO: [] };
      state.nmeaSatUpdatedAt = { GPS: 0, BDS: 0, GLONASS: 0, GALILEO: 0 };
      state.binSatellites = { GPS: [], BDS: [], GLONASS: [], GALILEO: [] };
      state.binSatUpdatedAt = { GPS: 0, BDS: 0, GLONASS: 0, GALILEO: 0 };
      state.hwModel = "";
      state.swVersion = "";
      state.antennaStatus = "";
      state.operatingMode = null;
      state.versionText = "";
      state.txtLines = [];
      state.runTimeMs = null;
      state.runTimeUpdatedAt = 0;
      state.navStatus = null;
      state.navStatusUpdatedAt = 0;
      state.timeUtc = null;
      state.timeUtcUpdatedAt = 0;
      state.clock = null;
      state.clockUpdatedAt = 0;
      state.timTp = null;
      state.timTpUpdatedAt = 0;
      state.nmeaFix = makeEmptyFixState();
      state.binPv = makeEmptyFixState();
      state.binPvUpdatedAt = 0;
      state.binSol = null;
      state.binSolUpdatedAt = 0;
      state.dop = null;
      state.dopUpdatedAt = 0;
    }

    return {
      feedNmeaPayload,
      feedBinaryDecoded,
      getSnapshot,
      reset
    };
  }

  function hasValidFix(fix, navStatus) {
    if (!fix && !navStatus) return false;
    if (fix && (fix.pvActive || fix.solActive) && fix.posValid !== null && fix.posValid !== undefined) {
      return fix.posValid >= 5;
    }
    if (fix && fix.nmeaActive) {
      if (fix.fixQuality !== null && fix.fixQuality !== undefined) {
        return fix.fixQuality > 0 && fix.gsaFixType !== 1;
      }
      if (fix.gsaFixType !== null && fix.gsaFixType !== undefined) {
        return fix.gsaFixType >= 2;
      }
      return fix.lat !== null && fix.lon !== null;
    }
    if (navStatus && navStatus.active && Number.isFinite(navStatus.posValid)) {
      return navStatus.posValid >= 5;
    }
    return false;
  }

  function formatFixQualityLabel(fix, navStatus) {
    const pvMap = {
      0: "No Fix",
      1: "Ext Pos",
      2: "Estimated",
      3: "Hold (Last Pos)",
      4: "DR",
      5: "Quick Fix",
      6: "2D Fix",
      7: "3D Fix",
      8: "GNSS+DR"
    };
    if (fix && (fix.pvActive || fix.solActive) && fix.posValid !== null && fix.posValid !== undefined) {
      return pvMap[fix.posValid] || `Valid (${fix.posValid})`;
    }
    if (fix && fix.fixQuality !== null && fix.fixQuality !== undefined) {
      const ggaMap = {
        0: "No Fix",
        1: "GNSS Fix",
        2: "DGPS",
        4: "RTK Fix",
        5: "RTK Float",
        6: "DR"
      };
      if (fix.fixQuality === 0 || fix.gsaFixType === 1) {
        return "No Fix";
      }
      if (fix.fixQuality === 1 && (fix.gsaFixType === 2 || fix.gsaFixType === 3)) {
        return `${fix.gsaFixType}D Fix`;
      }
      if (fix.fixQuality > 1 && (fix.gsaFixType === 2 || fix.gsaFixType === 3)) {
        return `${ggaMap[fix.fixQuality] || `Fix (${fix.fixQuality})`} (${fix.gsaFixType}D)`;
      }
      return ggaMap[fix.fixQuality] || `Fix (${fix.fixQuality})`;
    }
    if (fix && fix.gsaFixType === 1) {
      return "No Fix";
    }
    if (fix && (fix.gsaFixType === 2 || fix.gsaFixType === 3)) {
      return `${fix.gsaFixType}D Fix`;
    }
    if (navStatus && navStatus.hasData && Number.isFinite(navStatus.posValid)) {
      return pvMap[navStatus.posValid] || `Valid (${navStatus.posValid})`;
    }
    return fix && fix.hasData ? "Waiting" : "--";
  }

  const sharedTracker = createGnssTracker();

  global.CasicProtocol = {
    CLASS_NAV,
    CLASS_TIM,
    CLASS_ACK,
    CLASS_CFG,
    CLASS_MON,
    PROTO_MASK,
    NAV_SYSTEM,
    CFG_CFG_MODE,
    DYN_MODELS,
    FIX_MODES,
    CASIC_NAV_MESSAGES,
    CASIC_NMEA_MSG_MAP,
    buildPcasSave,
    buildPcasBaud,
    buildPcasRate,
    buildPcasNmeaMask,
    buildPcasConstellations,
    buildPcasVersionQuery,
    buildPcasReset,
    encodeCfgPrtPoll,
    encodeCfgPrtSet,
    encodeCfgMsgPoll,
    encodeCfgMsgSet,
    encodeCfgRst,
    encodeCfgTpPoll,
    encodeCfgTpSet,
    encodeCfgRatePoll,
    encodeCfgRateSet,
    encodeCfgCfg,
    encodeCfgTmodePoll,
    encodeCfgTmodeSet,
    encodeMonVerPoll,
    encodeCfgNavxPoll,
    encodeCfgNavxSet,
    decodeUartMode,
    encodeUartMode,
    decodeBinaryFrame,
    hasValidFix,
    formatFixQualityLabel,
    createGnssTracker,
    sharedTracker
  };
})(window);
