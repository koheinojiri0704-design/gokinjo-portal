import { describe, expect, it } from "vitest";
import {
  getEventHorizon,
  getLondonDateString,
  getLondonParts,
  isEventEnded,
  isFridayLondon,
  isQuietHoursLondon
} from "../lib/time.ts";

describe("Europe/London timezone, DST, New Year, and event end-day handling", () => {
  it("handles UK spring forward DST transition (2026-03-29)", () => {
    // 2026-03-29 00:59 UTC is 00:59 GMT; 01:30 UTC is 02:30 BST
    const beforeDst = new Date("2026-03-29T00:59:00Z");
    const afterDst = new Date("2026-03-29T01:30:00Z");
    expect(getLondonParts(beforeDst).hour).toBe(0);
    expect(getLondonParts(afterDst).hour).toBe(2);
    expect(getLondonDateString(afterDst)).toBe("2026-03-29");
  });

  it("handles UK autumn fall back DST transition (2026-10-25)", () => {
    // 2026-10-25 00:30 UTC is 01:30 BST; 01:30 UTC is 01:30 GMT
    const bst = new Date("2026-10-25T00:30:00Z");
    const gmt = new Date("2026-10-25T01:30:00Z");
    expect(getLondonParts(bst).hour).toBe(1);
    expect(getLondonParts(gmt).hour).toBe(1);
    expect(getLondonDateString(gmt)).toBe("2026-10-25");
  });

  it("handles New Year's Eve / New Year's Day midnight boundary in London time", () => {
    // In GMT (winter), 2026-12-31T23:55:00Z is still 2026-12-31 in London; +10min is 2027-01-01
    const nye = new Date("2026-12-31T23:55:00Z");
    const nyd = new Date("2027-01-01T00:05:00Z");
    expect(getLondonDateString(nye)).toBe("2026-12-31");
    expect(getLondonDateString(nyd)).toBe("2027-01-01");
  });

  it("keeps event visible on its end day before end timestamp and excludes immediately after", () => {
    const startsAt = "2026-12-10T10:00:00Z";
    const endsAt = "2026-12-10T18:00:00Z";
    const duringEvent = new Date("2026-12-10T15:00:00Z");
    const afterEvent = new Date("2026-12-10T18:01:00Z");

    expect(isEventEnded(endsAt, duringEvent)).toBe(false);
    expect(getEventHorizon(startsAt, endsAt, duringEvent)).toBe("today");

    expect(isEventEnded(endsAt, afterEvent)).toBe(true);
    expect(getEventHorizon(startsAt, endsAt, afterEvent)).toBe("ended");
  });

  it("correctly evaluates quiet hours (22:00-07:00) and Friday in London time", () => {
    // During BST (July), 21:15 UTC is 22:15 BST -> quiet hours!
    expect(isQuietHoursLondon(new Date("2026-07-10T21:15:00Z"))).toBe(true);
    // During BST (July), 06:15 UTC is 07:15 BST -> active hours!
    expect(isQuietHoursLondon(new Date("2026-07-10T06:15:00Z"))).toBe(false);
    expect(isFridayLondon(new Date("2026-12-11T08:00:00Z"))).toBe(true);
    expect(isFridayLondon(new Date("2026-12-06T09:00:00Z"))).toBe(false);
  });
});
