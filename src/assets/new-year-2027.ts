import type { NewYearScroll } from "./new-year-2027-letter";

import "./styles/new-year-2027.css";

const initialized = new WeakSet<HTMLButtonElement>();
type NewYearPhase = "hidden" | "celebration" | "quiet";

export function getNewYearPhase(date: Date): NewYearPhase {
  if (date.getFullYear() !== 2027) return "hidden";
  return date.getMonth() === 0 && date.getDate() <= 7 ? "celebration" : "quiet";
}

export function parsePreviewDate(value: string | null): Date | null {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day, 12);
  return date.getFullYear() === year && date.getMonth() === month && date.getDate() === day ? date : null;
}

function nextBoundary(now: Date) {
  if (now.getFullYear() < 2027) return new Date(2027, 0, 1);
  if (getNewYearPhase(now) === "celebration") return new Date(2027, 0, 8);
  if (now.getFullYear() === 2027) return new Date(2028, 0, 1);
  return null;
}

export function initNewYear2027(getScroll: () => NewYearScroll | undefined) {
  const trigger = document.querySelector<HTMLButtonElement>("[data-hydro-2027-trigger]");
  const template = document.querySelector<HTMLTemplateElement>("[data-hydro-2027-template]");
  if (!trigger || !template || initialized.has(trigger) || !window.HTMLDialogElement?.prototype.showModal) return;

  initialized.add(trigger);
  const preview = import.meta.env.DEV
    ? parsePreviewDate(new URLSearchParams(window.location.search).get("hydro-new-year"))
    : null;
  let boundaryTimer: number | undefined;
  let openLetter: (() => void) | undefined;
  let loading = false;

  function refresh() {
    window.clearTimeout(boundaryTimer);
    const now = preview ?? new Date();
    const phase = getNewYearPhase(now);
    trigger!.hidden = phase === "hidden";
    trigger!.setAttribute("data-hydro-2027-phase", phase);
    if (preview || document.hidden) return;

    // Wake at the next local midnight that changes the entry. Long-lived tabs
    // outside the timeout range also recheck on focus, visibility, and use.
    const boundary = nextBoundary(now);
    if (!boundary) return;
    const delay = boundary.getTime() - now.getTime();
    if (delay <= 2_147_483_647) boundaryTimer = window.setTimeout(refresh, delay);
  }

  trigger.addEventListener("click", async () => {
    refresh();
    if (trigger.hidden || loading) return;

    try {
      if (!openLetter) {
        loading = true;
        const { createNewYearLetter } = await import("./new-year-2027-letter");
        openLetter = createNewYearLetter(template, trigger, getScroll, preview !== null);
      }
      if (!trigger.hidden) openLetter();
    } catch {
      window.HydroNotice?.error("新年信笺暂时无法打开，请稍后重试。", { id: "hydro-2027-open" });
    } finally {
      loading = false;
    }
  });

  window.addEventListener("pageshow", refresh);
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", refresh);
  refresh();
}
