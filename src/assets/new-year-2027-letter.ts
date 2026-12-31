import type { HydroNoticeVariant } from "./hydro-notice";
import {
  type NewYearWish,
  getWishStorage,
  greetings,
  pickGreeting,
  readWish,
  splitWish,
  writeWish,
} from "./new-year-2027-wish";

export interface NewYearScroll {
  isStopped?: boolean;
  start?: () => void;
  stop?: () => void;
}

function required<T extends HTMLElement = HTMLElement>(root: HTMLElement, selector: string) {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error("Missing element in the Hydro 2027 letter: " + selector);
  return element;
}

async function copyText(dialog: HTMLDialogElement, text: string) {
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Older browsers and contexts without clipboard permissions can use selection.
  }

  if (!dialog.open || typeof document.execCommand !== "function") return false;
  const focused = document.activeElement;
  const selection = document.createElement("textarea");
  selection.className = "hydro-2027__clipboard";
  selection.readOnly = true;
  selection.value = text;
  dialog.append(selection);
  try {
    selection.select();
    selection.setSelectionRange(0, selection.value.length);
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    selection.remove();
    if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  }
}

export function createNewYearLetter(
  template: HTMLTemplateElement,
  trigger: HTMLButtonElement,
  getScroll: () => NewYearScroll | undefined,
  preview: boolean,
) {
  const clone = template.content.firstElementChild?.cloneNode(true);
  if (!(clone instanceof HTMLDialogElement)) throw new Error("Missing Hydro 2027 dialog");
  const dialog = clone;
  const paper = required(dialog, ".hydro-2027__paper");
  const close = required<HTMLButtonElement>(dialog, ".hydro-2027__close");
  const form = required<HTMLFormElement>(dialog, "[data-wish-form]");
  const input = required<HTMLTextAreaElement>(form, "textarea");
  const error = required(form, "#hydro-2027-error");
  const count = required(form, "[data-count]");
  const remember = required<HTMLInputElement>(form, "[data-remember]");
  const clear = required<HTMLButtonElement>(form, "[data-clear]");
  const greetingLabel = required(dialog, "[data-greeting]");
  const draw = required<HTMLButtonElement>(dialog, "[data-draw]");
  const copyGreeting = required<HTMLButtonElement>(dialog, '[data-copy="greeting"]');
  const result = required(dialog, "[data-result]");
  const resultTitle = required(result, "#hydro-2027-result-title");
  const card = required(result, "[data-card]");
  const cardWish = required(card, "[data-card-wish]");
  const cardGreeting = required(card, "[data-card-greeting]");
  const download = required<HTMLButtonElement>(result, "[data-download]");
  const notices = required(dialog, "[data-notices]");

  const storage = getWishStorage(preview);
  let saved = readWish(storage);
  let currentCard: NewYearWish | null = saved;
  let greeting = saved?.greeting ?? "";
  let opening: AbortController | undefined;
  let pausedScroll: NewYearScroll | undefined;
  let backdropPressed = false;
  let downloadRequest: AbortSignal | undefined;

  function notify(message: string, variant: HydroNoticeVariant) {
    if (dialog.open) {
      window.HydroNotice?.show({ id: "hydro-2027-feedback", region: notices, message, variant, dismissible: false });
    }
  }

  function updateInput(limit = true) {
    const { text, remaining } = splitWish(input.value);
    if (limit && input.value !== text) input.value = text;
    count.textContent = "剩余 " + remaining + " 字";
    clear.hidden = !(input.value || saved || currentCard);
  }

  function setError(message: string) {
    error.textContent = message;
    if (message) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }

  function updateGreeting() {
    greetingLabel.hidden = !greeting;
    greetingLabel.textContent = greeting;
    copyGreeting.hidden = !greeting;
    draw.textContent = greeting ? "再抽一条" : "抽取我的 2027 寄语";
  }

  function updateCard() {
    result.hidden = !currentCard;
    cardWish.textContent = currentCard?.wish ?? "";
    cardGreeting.textContent = currentCard?.greeting ?? "";
  }

  function persist(record: NewYearWish | null) {
    if (writeWish(storage, record)) {
      saved = record;
      return;
    }
    notify(record ? "当前浏览器无法保存愿望，你仍可以下载纪念卡。" : "当前浏览器无法清除已保存的愿望。", "warning");
  }

  if (!storage) {
    required(form, "[data-remember-label]").hidden = true;
    required(form, "[data-privacy]").textContent = preview
      ? "日期预览只在开发环境生效，愿望不会写入浏览器存储。"
      : "当前浏览器无法保存愿望，你仍可以下载或复制。";
  }
  if (saved) {
    input.value = saved.wish;
    remember.checked = true;
  }
  updateInput();
  updateGreeting();
  updateCard();

  input.addEventListener("input", (event) => {
    updateInput(!(event instanceof InputEvent && event.isComposing));
    if (error.textContent) setError("");
  });
  input.addEventListener("compositionend", () => updateInput());

  draw.addEventListener("click", () => {
    greeting = pickGreeting(greeting || currentCard?.greeting || "");
    updateGreeting();
    greetingLabel.getAnimations?.().forEach((animation) => animation.cancel());
    if (
      document.documentElement.dataset.hydroMotion !== "off" &&
      document.body.dataset.enableMotion !== "false" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      greetingLabel.animate?.([{ opacity: 0.4 }, { opacity: 1 }], { duration: 240 });
    }
    if (currentCard) {
      currentCard = { ...currentCard, greeting, savedAt: Date.now() };
      updateCard();
      if (saved) persist(currentCard);
    }
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const wish = splitWish(input.value.trim()).text.trim();
    if (!wish) {
      setError("请先写下一句新年愿望。");
      input.focus();
      return;
    }

    setError("");
    input.value = wish;
    currentCard = { version: 1, wish, greeting: greeting || greetings[0], savedAt: Date.now() };
    if (remember.checked) persist(currentCard);
    else if (saved) persist(null);
    updateInput();
    updateCard();
    resultTitle.focus();
  });

  clear.addEventListener("click", () => {
    input.value = "";
    currentCard = null;
    remember.checked = false;
    setError("");
    if (saved) persist(null);
    updateInput();
    updateCard();
    input.focus();
  });

  required(result, "[data-edit]").addEventListener("click", () => input.focus());

  for (const button of dialog.querySelectorAll<HTMLButtonElement>("[data-copy]")) {
    button.addEventListener("click", async () => {
      const type = button.dataset.copy;
      const text = type === "wish" ? currentCard?.wish : type === "card-greeting" ? currentCard?.greeting : greeting;
      if (!text) return;
      const copied = await copyText(dialog, text);
      notify(
        copied ? (type === "wish" ? "愿望已复制。" : "寄语已复制。") : "未能自动复制，请选中文字并手动复制。",
        copied ? "success" : "warning",
      );
    });
  }

  download.addEventListener("click", async () => {
    if (!currentCard || !opening || downloadRequest) return;
    const request = opening.signal;
    const snapshot = currentCard;
    downloadRequest = request;
    download.setAttribute("aria-busy", "true");
    download.textContent = "正在生成 PNG…";
    try {
      const { exportNewYearPng } = await import("./new-year-2027-card");
      await exportNewYearPng(card, snapshot, request);
    } catch {
      if (!request.aborted) notify("PNG 生成失败，你仍可复制愿望和寄语。", "warning");
    } finally {
      if (downloadRequest === request) resetDownload();
    }
  });

  function resetDownload() {
    downloadRequest = undefined;
    download.removeAttribute("aria-busy");
    download.textContent = "下载 PNG";
  }

  dialog.addEventListener("keydown", (event) => {
    // Handle Escape before site-wide shortcuts can cancel the native dismissal.
    if (event.key !== "Escape" || event.isComposing) return;
    event.preventDefault();
    event.stopPropagation();
    dialog.close();
  });

  dialog.addEventListener("pointerdown", (event) => {
    backdropPressed = event.target === dialog;
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog && backdropPressed) dialog.close();
    backdropPressed = false;
  });
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    opening?.abort();
    opening = undefined;
    resetDownload();
    backdropPressed = false;
    greetingLabel.getAnimations?.().forEach((animation) => animation.cancel());
    window.HydroNotice?.clear("hydro-2027-feedback");
    document.documentElement.classList.remove("hydro-2027-open");
    pausedScroll?.start?.();
    pausedScroll = undefined;
    if (trigger.hidden) trigger.closest("footer")?.querySelector("a")?.focus({ preventScroll: true });
    else trigger.focus({ preventScroll: true });
  });

  document.body.append(dialog);
  return () => {
    if (dialog.open) return;
    dialog.showModal();
    document.documentElement.classList.add("hydro-2027-open");
    const scroll = getScroll();
    if (scroll?.stop && !scroll.isStopped) {
      scroll.stop();
      pausedScroll = scroll;
    }

    opening?.abort();
    opening = new AbortController();
    const viewport = window.visualViewport;
    if (viewport) {
      const syncViewport = () => {
        dialog.style.setProperty("--hydro-2027-viewport-height", viewport.height + "px");
        dialog.style.setProperty("--hydro-2027-viewport-top", viewport.offsetTop + "px");
      };
      syncViewport();
      viewport.addEventListener("resize", syncViewport, { signal: opening.signal });
      viewport.addEventListener("scroll", syncViewport, { signal: opening.signal });
    }
    paper.scrollTop = 0;
    close.focus({ preventScroll: true });
  };
}
