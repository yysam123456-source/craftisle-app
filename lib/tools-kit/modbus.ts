/**
 * Modbus RTU frames: CRC-16, request/response decoding for the function codes
 * that show up in wiring checks.
 */

export type ModbusField = { label: string; value: string };

export type ModbusFailure = { ok: false; issues: string[] };

export type ModbusDecode = {
  ok: true;
  bytes: Uint8Array;
  slave: number;
  function: number;
  functionName: string;
  role: "request" | "response" | "exception";
  crc: { ok: boolean; sent: string; computed: string };
  fields: ModbusField[];
  issues: string[];
};

/** Modbus CRC-16 (poly 0xA001, init 0xFFFF), returned as a number. */
export function crc16(bytes: Uint8Array): number {
  let crc = 0xffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      if (crc & 1) crc = (crc >> 1) ^ 0xa001;
      else crc >>= 1;
    }
  }
  return crc & 0xffff;
}

/** Modbus puts the CRC low byte first. */
export function crc16Bytes(bytes: Uint8Array): [number, number] {
  const crc = crc16(bytes);
  return [crc & 0xff, (crc >> 8) & 0xff];
}

/** Parse a hex string into bytes; spaces, commas and 0x prefixes are fine. */
export function parseHexBytes(input: string): { bytes: Uint8Array; issues: string[] } {
  const issues: string[] = [];
  const cleaned = (input || "").replace(/0x/gi, "").replace(/[^0-9a-fA-F]/g, "");
  if (!cleaned) return { bytes: new Uint8Array(0), issues: ["先粘贴一帧十六进制数据。"] };
  if (cleaned.length % 2) issues.push("十六进制字符数是奇数，最后一对不完整。");
  const bytes = new Uint8Array(Math.floor(cleaned.length / 2));
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = parseInt(cleaned.slice(index * 2, index * 2 + 2), 16);
  }
  return { bytes, issues };
}

const NAMES: Record<number, string> = {
  0x01: "读线圈 Read Coils",
  0x02: "读离散输入 Read Discrete Inputs",
  0x03: "读保持寄存器 Read Holding Registers",
  0x04: "读输入寄存器 Read Input Registers",
  0x05: "写单线圈 Write Single Coil",
  0x06: "写单寄存器 Write Single Register",
  0x07: "读异常状态 Read Exception Status",
  0x0f: "写多线圈 Write Multiple Coils",
  0x10: "写多寄存器 Write Multiple Registers",
  0x11: "报从站 ID Report Server ID",
  0x16: "掩码写寄存器 Mask Write Register",
  0x17: "读写多寄存器 Read/Write Multiple Registers",
};

const EXCEPTIONS: Record<number, string> = {
  0x01: "非法功能（从站不支持该功能码）",
  0x02: "非法数据地址",
  0x03: "非法数据值",
  0x04: "从站设备故障",
  0x05: "已确认，处理中",
  0x06: "从站忙",
  0x08: "存储奇偶校验错误",
  0x0a: "网关路径不可用",
  0x0b: "网关目标设备无响应",
};

const u16 = (bytes: Uint8Array, at: number): number => ((bytes[at] ?? 0) << 8) | (bytes[at + 1] ?? 0);

/** Decode one RTU frame, guessing whether it is a request or a reply. */
export function decodeModbus(input: string): ModbusDecode | ModbusFailure {
  const { bytes, issues } = parseHexBytes(input);
  if (bytes.length < 4) return { ok: false, issues: [...issues, "一帧至少 4 字节：地址、功能码、CRC 两字节。"] };

  const body = bytes.slice(0, bytes.length - 2);
  const computed = crc16Bytes(body);
  const sentLow = bytes[bytes.length - 2];
  const sentHigh = bytes[bytes.length - 1];
  const ok = computed[0] === sentLow && computed[1] === sentHigh;
  const sent = `${sentLow.toString(16).padStart(2, "0")} ${sentHigh.toString(16).padStart(2, "0")}`;
  const expect = `${computed[0].toString(16).padStart(2, "0")} ${computed[1].toString(16).padStart(2, "0")}`;
  if (!ok) issues.push(`CRC 不匹配：帧里是 ${sent}，按内容应为 ${expect}（低字节在前）。`);

  const slave = bytes[0];
  const rawFunction = bytes[1];
  const isException = (rawFunction & 0x80) !== 0;
  const functionCode = rawFunction & 0x7f;
  const fields: ModbusField[] = [{ label: "从站地址", value: String(slave) }];

  if (isException) {
    const code = bytes[2];
    fields.push({ label: "功能码", value: `0x${functionCode.toString(16)}（异常响应）` });
    fields.push({ label: "异常码", value: `0x${code.toString(16).padStart(2, "0")} — ${EXCEPTIONS[code] ?? "未定义"}` });
    if (bytes.length !== 5) issues.push(`异常响应应为 5 字节，实际 ${bytes.length} 字节。`);
    return {
      ok: true,
      bytes, slave, function: functionCode, functionName: NAMES[functionCode] ?? `功能码 0x${functionCode.toString(16)}`,
      role: "exception", crc: { ok, sent, computed: expect }, fields, issues,
    };
  }

  const name = NAMES[functionCode] ?? `未定义功能码 0x${functionCode.toString(16)}`;
  if (!NAMES[functionCode]) issues.push(`功能码 0x${functionCode.toString(16)} 不在常见表里。`);
  fields.push({ label: "功能码", value: `0x${functionCode.toString(16).padStart(2, "0")} — ${name}` });

  let role: ModbusDecode["role"] = "request";

  if (functionCode === 0x03 || functionCode === 0x04 || functionCode === 0x01 || functionCode === 0x02) {
    if (bytes.length === 8) {
      const start = u16(bytes, 2);
      const count = u16(bytes, 4);
      fields.push({ label: "起始地址", value: `${start}（0x${start.toString(16)}）` });
      fields.push({ label: "数量", value: String(count) });
      if (count < 1 || count > 2000) issues.push("数量应在 1–2000 之间（寄存器为 125）。");
    } else if (bytes.length >= 5) {
      role = "response";
      const count = bytes[2];
      fields.push({ label: "字节数", value: String(count) });
      if (bytes.length !== 3 + count + 2) issues.push(`字节数字段写 ${count}，与帧长不符。`);
      if (functionCode === 0x03 || functionCode === 0x04) {
        const registers: string[] = [];
        for (let offset = 3; offset + 1 < 3 + count; offset += 2) registers.push(String(u16(bytes, offset)));
        fields.push({ label: "寄存器值（十进制）", value: registers.join(", ") || "—" });
      } else {
        const bits: string[] = [];
        for (let offset = 3; offset < 3 + count; offset += 1) bits.push(bytes[offset].toString(2).padStart(8, "0"));
        fields.push({ label: "位（每位一字节，低位在前）", value: bits.join(" ") || "—" });
      }
    }
  } else if (functionCode === 0x05 || functionCode === 0x06) {
    if (bytes.length !== 8) issues.push(`写单个量应为 8 字节，实际 ${bytes.length} 字节。`);
    const address = u16(bytes, 2);
    const value = u16(bytes, 4);
    fields.push({ label: "地址", value: `${address}（0x${address.toString(16)}）` });
    if (functionCode === 0x05) {
      fields.push({ label: "动作", value: value === 0xff00 ? "线圈 ON" : value === 0x0000 ? "线圈 OFF" : `非法值 0x${value.toString(16)}` });
      if (value !== 0xff00 && value !== 0x0000) issues.push("写单线圈只接受 0xFF00 或 0x0000。");
    } else {
      fields.push({ label: "写入值", value: `${value}（0x${value.toString(16)}）` });
    }
  } else if (functionCode === 0x0f || functionCode === 0x10) {
    if (bytes.length >= 7) {
      const address = u16(bytes, 2);
      const count = u16(bytes, 4);
      const byteCount = bytes[6];
      fields.push({ label: "起始地址", value: `${address}（0x${address.toString(16)}）` });
      fields.push({ label: "数量", value: String(count) });
      fields.push({ label: "字节数", value: String(byteCount) });
      const expected = functionCode === 0x10 ? count * 2 : Math.ceil(count / 8);
      if (byteCount !== expected && bytes.length > 8) issues.push(`字节数应为 ${expected}，帧里写 ${byteCount}。`);
      if (bytes.length === 8) role = "response";
    }
  } else if (functionCode === 0x08) {
    fields.push({ label: "诊断子功能", value: `0x${u16(bytes, 2).toString(16)}` });
  }

  return { ok: true, bytes, slave, function: functionCode, functionName: name, role, crc: { ok, sent, computed: expect }, fields, issues };
}

/** Build a CRC-correct RTU frame for the given body bytes. */
export function buildFrame(bodyHex: string): { hex: string; bytes: Uint8Array } {
  const { bytes } = parseHexBytes(bodyHex);
  const crc = crc16Bytes(bytes);
  const frame = new Uint8Array(bytes.length + 2);
  frame.set(bytes);
  frame[bytes.length] = crc[0];
  frame[bytes.length + 1] = crc[1];
  return { hex: [...frame].map((byte) => byte.toString(16).padStart(2, "0").toUpperCase()).join(" "), bytes: frame };
}
