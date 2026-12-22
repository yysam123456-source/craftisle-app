"use client";

/**
 * CBOR / MessagePack converter — JSON and hex, both directions. The format is a
 * choice rather than a guess: the same bytes can be read as either, so the tool
 * never decides for the user.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { failMany, ok } from "@/lib/tools-kit/types";
import { decodeCbor, decodeMsgpack, encodeCbor, encodeMsgpack } from "@/lib/tools-kit/cbor";

type Format = "cbor" | "msgpack";
type Direction = "encode" | "decode";

export default function CborMessagepackConverterTool() {
  const [format, setFormat] = useState<Format>("cbor");
  const [direction, setDirection] = useState<Direction>("encode");

  const json = format === "cbor" ? encodeCbor({ hello: "world", n: [1, 2, 3] }) : encodeMsgpack({ hello: "world", n: [1, 2, 3] });

  return (
    <DualTextShell
      inputLabel={direction === "encode" ? "JSON" : `${format === "cbor" ? "CBOR" : "MessagePack"} hex`}
      outputLabel={direction === "encode" ? `${format === "cbor" ? "CBOR" : "MessagePack"} hex` : "JSON"}
      initialInput={direction === "encode" ? '{"hello":"world","n":[1,2,3]}' : json}
      runLabel={direction === "encode" ? "Encode" : "Decode"}
      downloadName={direction === "encode" ? `${format}.txt` : "decoded.json"}
      rows={10}
      options={
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm">
            格式
            <select
              value={format}
              onChange={(event) => setFormat(event.target.value as Format)}
              className="rounded-md border border-input bg-background px-2 py-1 text-sm"
            >
              <option value="cbor">CBOR</option>
              <option value="msgpack">MessagePack</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            方向
            <select
              value={direction}
              onChange={(event) => setDirection(event.target.value as Direction)}
              className="rounded-md border border-input bg-background px-2 py-1 text-sm"
            >
              <option value="encode">JSON → 二进制</option>
              <option value="decode">二进制 → JSON</option>
            </select>
          </label>
        </div>
      }
      onRun={(input) => {
        if (direction === "encode") {
          let parsed: unknown;
          try {
            parsed = JSON.parse(input);
          } catch (error) {
            return failMany([{ message: `JSON 解析失败：${(error as Error).message}` }]);
          }
          const hex = format === "cbor" ? encodeCbor(parsed as never) : encodeMsgpack(parsed as never);
          return ok(`${hex}\n\n共 ${hex.length / 2} 字节`);
        }
        try {
          const value = format === "cbor" ? decodeCbor(input) : decodeMsgpack(input);
          return ok(JSON.stringify(value, null, 2));
        } catch (error) {
          return failMany([{ message: (error as Error).message }]);
        }
      }}
    />
  );
}
