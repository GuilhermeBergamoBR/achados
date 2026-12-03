import { describe, expect, it } from "vitest";
import { encodePayload } from "../src/notify/push.ts";
import { PUSH_PAYLOAD_MAX_BYTES } from "@achados/shared";

describe("payload do push", () => {
  it("payload grande é enxugado para caber", () => {
    const s = encodePayload({
      v: 1,
      title: "x".repeat(80),
      body: "ç".repeat(240),
      url: "/achados/1",
      image: `https://example.com/${"a".repeat(2900)}.jpg`,
      tag: "t",
      kind: "match",
      urgent: false,
      ts: 1,
    });
    expect(Buffer.byteLength(s)).toBeLessThan(PUSH_PAYLOAD_MAX_BYTES);
    expect(JSON.parse(s).image).toBeUndefined();
  });
});
