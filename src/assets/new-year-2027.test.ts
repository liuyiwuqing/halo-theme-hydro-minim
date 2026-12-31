import { describe, expect, it, vi } from "vitest";

import { getNewYearPhase, initNewYear2027, parsePreviewDate } from "./new-year-2027";
import { greetings, pickGreeting, readWish, splitWish, wishStorageKey, writeWish } from "./new-year-2027-wish";

describe("Hydro 2027 dates", () => {
  it.each([
    [2026, 11, 31, "hidden"],
    [2027, 0, 1, "celebration"],
    [2027, 0, 7, "celebration"],
    [2027, 0, 8, "quiet"],
    [2027, 11, 31, "quiet"],
    [2028, 0, 1, "hidden"],
  ] as const)("handles local %i/%i/%i", (year, month, day, phase) => {
    expect(getNewYearPhase(new Date(year, month, day))).toBe(phase);
    expect(getNewYearPhase(new Date(year, month, day, 23, 59, 59, 999))).toBe(phase);
  });

  it("publishes the date state used by the Footer CSS and refreshes it at midnight", () => {
    const showModal = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", { configurable: true, value: vi.fn() });
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 0, 7, 23, 59, 59, 950));
    const trigger = document.createElement("button");
    trigger.setAttribute("data-hydro-2027-trigger", "");
    trigger.hidden = true;
    const template = document.createElement("template");
    template.setAttribute("data-hydro-2027-template", "");
    document.body.append(trigger, template);

    try {
      initNewYear2027(() => undefined);
      expect(trigger.hidden).toBe(false);
      expect(trigger.getAttribute("data-hydro-2027-phase")).toBe("celebration");
      window.dispatchEvent(new Event("focus"));
      vi.advanceTimersByTime(50);
      expect(trigger.getAttribute("data-hydro-2027-phase")).toBe("quiet");
    } finally {
      vi.useRealTimers();
      if (showModal) Object.defineProperty(HTMLDialogElement.prototype, "showModal", showModal);
      else Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
      trigger.remove();
      template.remove();
    }
  });

  it("validates preview dates without UTC conversion or rollover", () => {
    expect(parsePreviewDate("2027-01-07")).toEqual(new Date(2027, 0, 7, 12));
    expect(parsePreviewDate("2027-02-29")).toBeNull();
    expect(parsePreviewDate("2027-13-01")).toBeNull();
    expect(parsePreviewDate("2027-1-07")).toBeNull();
  });
});

describe("Hydro 2027 wishes", () => {
  it("offers distinct greetings and avoids repeating the last one", () => {
    expect(new Set(greetings).size).toBeGreaterThanOrEqual(16);
    for (const greeting of greetings) {
      expect(pickGreeting(greeting, () => 0)).not.toBe(greeting);
      expect(pickGreeting(greeting, () => 0.999)).not.toBe(greeting);
    }
  });

  it("counts emoji and complex characters without cutting their grapheme", () => {
    const wish = "👩🏽‍💻".repeat(81);
    expect(splitWish(wish)).toEqual({ text: "👩🏽‍💻".repeat(80), remaining: 0 });
    expect(splitWish("新的一页").remaining).toBe(76);
  });

  it("stores, validates, and clears only the feature's persisted wish", () => {
    const saved = { version: 1 as const, wish: "<em>写一些故事</em>", greeting: greetings[0], savedAt: Date.now() };
    expect(writeWish(window.localStorage, saved)).toBe(true);
    expect(readWish(window.localStorage)).toEqual(saved);
    window.localStorage.setItem(wishStorageKey, JSON.stringify({ ...saved, version: 0 }));
    expect(readWish(window.localStorage)).toBeNull();
    window.localStorage.setItem(wishStorageKey, "{");
    expect(readWish(window.localStorage)).toBeNull();
    writeWish(window.localStorage, null);
    expect(window.localStorage.getItem(wishStorageKey)).toBeNull();
    expect(readWish(null)).toBeNull();
    expect(writeWish(null, saved)).toBe(false);
  });
});
