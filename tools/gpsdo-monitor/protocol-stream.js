(function (global) {
  "use strict";

  const CASIC_SYNC_1 = 0xba;
  const CASIC_SYNC_2 = 0xce;
  const UBX_SYNC_1 = 0xb5;
  const UBX_SYNC_2 = 0x62;
  const MAX_BINARY_PAYLOAD = 2048;
  const MAX_TEXT_LINE_BYTES = 1024;

  function hexByte(value) {
    return (value & 0xff).toString(16).toUpperCase().padStart(2, "0");
  }

  function hexWord32(value) {
    return (value >>> 0).toString(16).toUpperCase().padStart(8, "0");
  }

  function nmeaChecksum(payload) {
    let value = 0;
    for (let i = 0; i < payload.length; i += 1) {
      value ^= payload.charCodeAt(i);
    }
    return value & 0xff;
  }

  function buildNmeaCommand(source) {
    const payload = String(source || "").trim().replace(/^\$/, "").replace(/\*[0-9A-Fa-f]{2}$/, "");
    if (payload.length === 0) {
      return "";
    }
    return `$${payload}*${hexByte(nmeaChecksum(payload))}\r\n`;
  }

  function computeCasicChecksum(cls, id, length, payload) {
    let ck = (((id & 0xff) << 24) | ((cls & 0xff) << 16) | (length & 0xffff)) >>> 0;
    for (let i = 0; i < length; i += 4) {
      const word =
        ((payload[i] & 0xff) |
          ((payload[i + 1] & 0xff) << 8) |
          ((payload[i + 2] & 0xff) << 16) |
          ((payload[i + 3] & 0xff) << 24)) >>>
        0;
      ck = (ck + word) >>> 0;
    }
    return ck >>> 0;
  }

  function computeUbxChecksum(raw, payloadLength) {
    let ckA = 0;
    let ckB = 0;
    const end = 6 + payloadLength;
    for (let i = 2; i < end; i += 1) {
      ckA = (ckA + raw[i]) & 0xff;
      ckB = (ckB + ckA) & 0xff;
    }
    return { ckA, ckB };
  }

  function buildCasicPacket(cls, id, payloadInput) {
    const src = payloadInput instanceof Uint8Array ? payloadInput : new Uint8Array(payloadInput || []);
    const paddedLen = Math.ceil(src.length / 4) * 4;
    const payload = new Uint8Array(paddedLen);
    payload.set(src);

    const packet = new Uint8Array(6 + paddedLen + 4);
    packet[0] = CASIC_SYNC_1;
    packet[1] = CASIC_SYNC_2;
    packet[2] = paddedLen & 0xff;
    packet[3] = (paddedLen >> 8) & 0xff;
    packet[4] = cls & 0xff;
    packet[5] = id & 0xff;
    packet.set(payload, 6);

    const ck = computeCasicChecksum(cls, id, paddedLen, payload);
    const ckPos = 6 + paddedLen;
    packet[ckPos] = ck & 0xff;
    packet[ckPos + 1] = (ck >>> 8) & 0xff;
    packet[ckPos + 2] = (ck >>> 16) & 0xff;
    packet[ckPos + 3] = (ck >>> 24) & 0xff;
    return packet;
  }

  function formatHexBytes(bytes, maxBytes) {
    if (!bytes || bytes.length === 0) {
      return "";
    }
    const limit = typeof maxBytes === "number" && maxBytes > 0 ? Math.min(bytes.length, maxBytes) : bytes.length;
    const parts = [];
    for (let i = 0; i < limit; i += 1) {
      parts.push(hexByte(bytes[i]));
    }
    if (limit < bytes.length) {
      parts.push(`... (+${bytes.length - limit} B)`);
    }
    return parts.join(" ");
  }

  function createStreamParser(callbacks) {
    const onNmeaLine = callbacks?.onNmeaLine || function () {};
    const onBinaryFrame = callbacks?.onBinaryFrame || function () {};
    const decoder = new TextDecoder("utf-8", { fatal: false });

    let queue = new Uint8Array(0);
    let queuePos = 0;
    let textBytes = [];

    function remainingLength() {
      return queue.length - queuePos;
    }

    function appendQueue(chunk) {
      if (!chunk || chunk.length === 0) {
        return;
      }
      const rem = remainingLength();
      if (rem === 0) {
        queue = new Uint8Array(chunk);
        queuePos = 0;
        return;
      }
      const merged = new Uint8Array(rem + chunk.length);
      merged.set(queue.subarray(queuePos), 0);
      merged.set(chunk, rem);
      queue = merged;
      queuePos = 0;
    }

    function consumeQueue(count) {
      if (count <= 0) {
        return;
      }
      queuePos += count;
      if (queuePos >= queue.length) {
        queue = new Uint8Array(0);
        queuePos = 0;
      }
    }

    function compactQueue() {
      if (queuePos === 0) {
        return;
      }
      if (queuePos >= queue.length) {
        queue = new Uint8Array(0);
      } else {
        queue = queue.slice(queuePos);
      }
      queuePos = 0;
    }

    function flushTextBuffer() {
      if (textBytes.length === 0) {
        return;
      }
      const line = decoder.decode(new Uint8Array(textBytes)).replace(/\r+$/, "");
      textBytes = [];
      if (line.trim().length > 0) {
        onNmeaLine(line);
      }
    }

    function isPrintableTextByte(byte) {
      return (byte >= 0x20 && byte <= 0x7e) || byte === 0x09;
    }

    function tryParseCasicAtStart() {
      const rem = remainingLength();
      if (rem < 6) {
        return "need-more";
      }
      const length = queue[queuePos + 2] | (queue[queuePos + 3] << 8);
      const cls = queue[queuePos + 4];
      const id = queue[queuePos + 5];

      if (length > MAX_BINARY_PAYLOAD || length % 4 !== 0) {
        const rawHdr = queue.slice(queuePos, queuePos + 6);
        onBinaryFrame({
          protocol: "CASIC",
          ok: false,
          reason: "length",
          cls,
          id,
          length,
          payload: new Uint8Array(0),
          raw: rawHdr,
          expectedChecksum: "",
          actualChecksum: "",
          receivedAt: new Date()
        });
        consumeQueue(2);
        return "invalid";
      }

      const totalLength = 6 + length + 4;
      if (rem < totalLength) {
        return "need-more";
      }

      const raw = queue.slice(queuePos, queuePos + totalLength);
      const payload = raw.slice(6, 6 + length);
      const expected = computeCasicChecksum(cls, id, length, payload);
      const ckOff = 6 + length;
      const actual =
        (raw[ckOff] |
          (raw[ckOff + 1] << 8) |
          (raw[ckOff + 2] << 16) |
          (raw[ckOff + 3] << 24)) >>>
        0;

      if (expected !== actual) {
        onBinaryFrame({
          protocol: "CASIC",
          ok: false,
          reason: "checksum",
          cls,
          id,
          length,
          payload,
          raw,
          expectedChecksum: hexWord32(expected),
          actualChecksum: hexWord32(actual),
          receivedAt: new Date()
        });
        consumeQueue(2);
        return "invalid";
      }

      onBinaryFrame({
        protocol: "CASIC",
        ok: true,
        reason: "ok",
        cls,
        id,
        length,
        payload,
        raw,
        expectedChecksum: hexWord32(expected),
        actualChecksum: hexWord32(actual),
        receivedAt: new Date()
      });
      consumeQueue(totalLength);
      return "ok";
    }

    function tryParseUbxAtStart() {
      const rem = remainingLength();
      if (rem < 6) {
        return "need-more";
      }
      const cls = queue[queuePos + 2];
      const id = queue[queuePos + 3];
      const length = queue[queuePos + 4] | (queue[queuePos + 5] << 8);

      if (length > MAX_BINARY_PAYLOAD) {
        const rawHdr = queue.slice(queuePos, queuePos + 6);
        onBinaryFrame({
          protocol: "UBX",
          ok: false,
          reason: "length",
          cls,
          id,
          length,
          payload: new Uint8Array(0),
          raw: rawHdr,
          expectedChecksum: "",
          actualChecksum: "",
          receivedAt: new Date()
        });
        consumeQueue(2);
        return "invalid";
      }

      const totalLength = 6 + length + 2;
      if (rem < totalLength) {
        return "need-more";
      }

      const raw = queue.slice(queuePos, queuePos + totalLength);
      const payload = raw.slice(6, 6 + length);
      const expected = computeUbxChecksum(raw, length);
      const actualCkA = raw[6 + length];
      const actualCkB = raw[6 + length + 1];

      if (expected.ckA !== actualCkA || expected.ckB !== actualCkB) {
        onBinaryFrame({
          protocol: "UBX",
          ok: false,
          reason: "checksum",
          cls,
          id,
          length,
          payload,
          raw,
          expectedChecksum: `${hexByte(expected.ckA)}${hexByte(expected.ckB)}`,
          actualChecksum: `${hexByte(actualCkA)}${hexByte(actualCkB)}`,
          receivedAt: new Date()
        });
        consumeQueue(2);
        return "invalid";
      }

      onBinaryFrame({
        protocol: "UBX",
        ok: true,
        reason: "ok",
        cls,
        id,
        length,
        payload,
        raw,
        expectedChecksum: `${hexByte(expected.ckA)}${hexByte(expected.ckB)}`,
        actualChecksum: `${hexByte(actualCkA)}${hexByte(actualCkB)}`,
        receivedAt: new Date()
      });
      consumeQueue(totalLength);
      return "ok";
    }

    function drain(isFinal) {
      while (queuePos < queue.length) {
        const b0 = queue[queuePos];
        const rem = remainingLength();

        if (b0 === CASIC_SYNC_1) {
          if (rem === 1) {
            if (isFinal) {
              textBytes.push(b0);
              consumeQueue(1);
              continue;
            }
            break;
          }
          if (queue[queuePos + 1] === CASIC_SYNC_2) {
            flushTextBuffer();
            const status = tryParseCasicAtStart();
            if (status === "need-more") {
              if (isFinal) {
                consumeQueue(rem);
              }
              break;
            }
            continue;
          }
        }

        if (b0 === UBX_SYNC_1) {
          if (rem === 1) {
            if (isFinal) {
              textBytes.push(b0);
              consumeQueue(1);
              continue;
            }
            break;
          }
          if (queue[queuePos + 1] === UBX_SYNC_2) {
            flushTextBuffer();
            const status = tryParseUbxAtStart();
            if (status === "need-more") {
              if (isFinal) {
                consumeQueue(rem);
              }
              break;
            }
            continue;
          }
        }

        consumeQueue(1);
        if (b0 === 0x0a) {
          flushTextBuffer();
        } else if (b0 === 0x0d) {
          // Wait for \n or ignore CR
        } else if (isPrintableTextByte(b0)) {
          if (b0 === 0x24 && textBytes.length > 0) {
            // A fresh '$' starts a new NMEA sentence; discard any un-terminated fragment before it
            textBytes = [];
          }
          textBytes.push(b0);
          if (textBytes.length >= MAX_TEXT_LINE_BYTES) {
            flushTextBuffer();
          }
        } else {
          // Non-ASCII / control byte from binary resync: clear partial text fragment
          textBytes = [];
        }
      }

      compactQueue();
      if (isFinal) {
        flushTextBuffer();
      }
    }

    return {
      push(chunk) {
        if (!chunk) {
          return;
        }
        const bytes = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
        appendQueue(bytes);
        drain(false);
      },
      flush() {
        drain(true);
      },
      reset() {
        queue = new Uint8Array(0);
        queuePos = 0;
        textBytes = [];
      }
    };
  }

  global.GpsdoStream = {
    CASIC_SYNC_1,
    CASIC_SYNC_2,
    UBX_SYNC_1,
    UBX_SYNC_2,
    hexByte,
    hexWord32,
    nmeaChecksum,
    buildNmeaCommand,
    computeCasicChecksum,
    computeUbxChecksum,
    buildCasicPacket,
    formatHexBytes,
    createStreamParser
  };
})(window);
