import { describe, expect, it } from "vitest";
import type { CoupleState } from "../lib/types.ts";
import { decodeSyncPayload, encodeSyncPayload, mergeCoupleState } from "../src/lib/coupleSync.ts";

describe("Partner Sync Encoding & Conflict-Free Merge", () => {
  const sampleState: CoupleState = {
    saved: [
      {
        targetId: "barbican-centre",
        targetType: "place",
        savedBy: "wife",
        savedAt: "2026-12-06T10:00:00Z",
        plannedDate: "2026-12-12",
        priority: "high"
      }
    ],
    visited: {
      "waitrose-barbican": {
        placeId: "waitrose-barbican",
        rating: 5,
        memo: "焼き立てパンとお寿司が便利",
        updatedBy: "husband",
        updatedAt: "2026-12-05T18:00:00Z"
      }
    },
    notifications: { safetyAndTransport: true, fridayHighlight: true, newOpenings: false },
    defaultAnchor: "home",
    checklist: {
      "uk-tower-of-london": {
        spotId: "uk-tower-of-london",
        status: "conquered",
        visitedDate: "2026-12-06",
        memo: "朝一番でクラウン・ジュエルから回った",
        updatedBy: "wife",
        updatedAt: "2026-12-06T10:00:00Z"
      }
    },
    updatedAt: "2026-12-06T10:00:00Z"
  };

  it("round-trips UTF-8 Japanese memos and priorities cleanly", () => {
    const token = encodeSyncPayload(sampleState);
    expect(token.length).toBeGreaterThan(20);
    const decoded = decodeSyncPayload(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.saved?.[0]).toMatchObject({
      targetId: "barbican-centre",
      targetType: "place",
      savedBy: "wife",
      priority: "high",
      plannedDate: "2026-12-12"
    });
    expect(decoded?.visited?.["waitrose-barbican"]?.memo).toBe("焼き立てパンとお寿司が便利");
    expect(decoded?.checklist?.["uk-tower-of-london"]).toMatchObject({
      spotId: "uk-tower-of-london",
      status: "conquered",
      visitedDate: "2026-12-06",
      memo: "朝一番でクラウン・ジュエルから回った",
      updatedBy: "wife"
    });
  });

  it("rejects malformed tokens safely", () => {
    expect(decodeSyncPayload("")).toBeNull();
    expect(decodeSyncPayload("not-valid-base64!!!")).toBeNull();
  });

  it("merges partner items by union and keeps newer updates", () => {
    const localState: CoupleState = {
      ...sampleState,
      saved: [
        {
          targetId: "leadenhall-market",
          targetType: "place",
          savedBy: "husband",
          savedAt: "2026-12-05T09:00:00Z",
          priority: "medium"
        }
      ],
      visited: {
        "waitrose-barbican": {
          placeId: "waitrose-barbican",
          rating: 4,
          memo: "古いメモ",
          updatedBy: "wife",
          updatedAt: "2026-12-01T10:00:00Z"
        }
      },
      checklist: {
        "uk-bath-roman-baths": {
          spotId: "uk-bath-roman-baths",
          status: "want",
          memo: "冬に行きたい",
          updatedBy: "husband",
          updatedAt: "2026-12-05T12:00:00Z"
        }
      }
    };

    const incoming = decodeSyncPayload(encodeSyncPayload(sampleState))!;
    const { merged, addedSaved, addedVisited, addedChecklist } = mergeCoupleState(localState, incoming);
    expect(addedSaved).toBe(1);
    expect(addedVisited).toBe(0);
    expect(addedChecklist).toBe(1);
    expect(merged.saved).toHaveLength(2);
    expect(merged.visited["waitrose-barbican"].memo).toBe("焼き立てパンとお寿司が便利");
    expect(merged.visited["waitrose-barbican"].rating).toBe(5);
    expect(merged.checklist["uk-tower-of-london"]?.status).toBe("conquered");
    expect(merged.checklist["uk-tower-of-london"]?.visitedDate).toBe("2026-12-06");
    expect(merged.checklist["uk-bath-roman-baths"]?.status).toBe("want");
  });

  it("decodes legacy v1 tokens with qa/qc fields safely without ck", () => {
    const legacyJson = JSON.stringify({
      v: 1,
      s: [],
      qa: ["quiz-01"],
      qc: ["quiz-01"],
      u: "2026-12-05T08:00:00Z"
    });
    const token = Buffer.from(legacyJson, "utf-8")
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    const decoded = decodeSyncPayload(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.checklist).toEqual({});
    expect(decoded?.saved).toEqual([]);
  });
});
