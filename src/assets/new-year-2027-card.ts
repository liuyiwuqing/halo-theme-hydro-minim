import { type NewYearWish, graphemes } from "./new-year-2027-wish";

const width = 1200;
const height = 1500;
const monospace = '"Space Mono", ui-monospace, monospace';
const systemChinese = 'system-ui, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';

function wrapText(context: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines: string[] = [];
  let line = "";
  let lastSpace = -1;
  let previous = "";
  for (const character of graphemes(text.trim().replace(/\s+/g, " "))) {
    if (line && context.measureText(line + character).width > maxWidth) {
      let breakAt = lastSpace > 0 ? lastSpace : line.length;
      if (breakAt === line.length && previous.length < line.length) {
        const beforeOpening = /[\p{Ps}\p{Pi}]$/u.test(previous);
        const beforeClosing = /^[\p{Pe}\p{Pf}、。，．！？：；…,.!?;:]/u.test(character);
        if (beforeOpening || beforeClosing) breakAt -= previous.length;
      }
      lines.push(line.slice(0, breakAt).trimEnd());
      line = line.slice(breakAt).trimStart();
      lastSpace = -1;
      if (!line && character === " ") continue;
    }
    if (character === " ") lastSpace = line.length;
    line += character;
    previous = character;
  }
  if (line) lines.push(line);
  return lines;
}

function layoutMessages(context: CanvasRenderingContext2D, data: NewYearWish) {
  for (let size = 40; ; size -= 2) {
    context.font = "400 " + size + "px " + systemChinese;
    const wish = wrapText(context, data.wish, 940);
    context.font = "400 " + (size - 4) + "px " + systemChinese;
    const greeting = wrapText(context, data.greeting, 940);
    const rows = wish.length + greeting.length;
    const lineHeight = size + 12;
    if (rows * lineHeight <= 302 || size === 16) {
      return { wish, greeting, size, lineHeight: Math.min(lineHeight, 302 / rows) };
    }
  }
}

function drawDawn(context: CanvasRenderingContext2D, card: HTMLElement, color: (name: string) => string) {
  context.save();
  // Use the same 400 × 132 coordinate system and strokes as the static card illustration.
  context.translate(220, 438);
  context.scale(1.9, 1.9);
  context.save();
  context.beginPath();
  context.rect(0, 0, 400, 100);
  context.clip();

  context.save();
  context.translate(200, 100);
  context.scale(1.92, 1);
  const glow = context.createRadialGradient(0, 0, 0, 0, 0, 100);
  glow.addColorStop(0, color("glow"));
  // Canvas interpolates transparent black into a grey fringe on light paper.
  glow.addColorStop(1, "rgba(255, 222, 165, 0)");
  context.fillStyle = glow;
  context.fillRect(-100, -100, 200, 100);
  context.restore();

  const sun = context.createLinearGradient(0, 40, 0, 100);
  sun.addColorStop(0, color("sun"));
  sun.addColorStop(1, color("light"));
  context.fillStyle = sun;
  context.beginPath();
  context.arc(200, 78, 38, 0, Math.PI * 2);
  context.fill();
  context.restore();

  context.lineCap = "round";
  for (const path of card.querySelectorAll<SVGPathElement>(".hydro-2027__dawn path")) {
    const style = getComputedStyle(path);
    context.strokeStyle = style.color;
    context.lineWidth = Number.parseFloat(style.strokeWidth);
    context.globalAlpha = Number(style.opacity);
    context.stroke(new Path2D(path.getAttribute("d") ?? ""));
  }
  context.restore();
}

function renderCard(canvas: HTMLCanvasElement, card: HTMLElement, data: NewYearWish) {
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D is unavailable");

  const style = getComputedStyle(card);
  const color = (name: string) => style.getPropertyValue("--hydro-2027-" + name).trim();
  const ink = color("ink");
  const muted = color("muted");
  const rule = color("rule");
  const paper = context.createLinearGradient(0, 0, width, height);
  paper.addColorStop(0, color("card-paper"));
  paper.addColorStop(1, color("paper"));
  context.fillStyle = paper;
  context.fillRect(0, 0, width, height);

  // Dots are painted once on export and need no image assets.
  context.save();
  context.globalAlpha = 0.1;
  context.fillStyle = muted;
  for (let i = 0; i < 10000; i += 1) {
    context.fillRect((i * 7573) % width, (i * i * 2179 + i * 3011) % height, 1, 1);
  }
  context.restore();
  context.strokeStyle = rule;
  context.lineWidth = 2;
  context.strokeRect(36, 36, width - 72, height - 72);
  context.beginPath();
  context.moveTo(98, 182);
  context.lineTo(width - 98, 182);
  context.moveTo(98, 1294);
  context.lineTo(width - 98, 1294);
  context.stroke();

  context.textBaseline = "alphabetic";
  context.fillStyle = ink;
  context.font = "700 31px " + monospace;
  context.fillText("HYDRO-MINIM", 100, 137);
  context.textAlign = "right";
  context.font = "400 26px " + monospace;
  context.fillStyle = muted;
  context.fillText("NEW YEAR SPECIAL · 2027", width - 100, 137);
  context.textAlign = "center";

  context.font = "700 248px " + monospace;
  context.fillStyle = ink;
  context.fillText("2027", width / 2, 413);

  drawDawn(context, card, color);
  context.fillStyle = ink;
  context.font = "700 49px " + monospace;
  context.fillText("A New Beginning.", width / 2, 732);
  context.font = "400 36px " + systemChinese;
  context.fillText(card.querySelector("[data-card-opening]")?.textContent ?? "", width / 2, 790);

  const messages = layoutMessages(context, data);
  const messageX = 130;
  const wishY = 921;
  const greetingLabelY = wishY + messages.wish.length * messages.lineHeight + 9;

  context.textAlign = "left";
  context.fillStyle = muted;
  context.font = "700 25px " + monospace;
  context.fillText("MY WISH FOR 2027", messageX, 861);
  context.fillText("A LITTLE MESSAGE FOR YOU", messageX, greetingLabelY);

  context.fillStyle = ink;
  context.font = "400 " + messages.size + "px " + systemChinese;
  messages.wish.forEach((line, index) => context.fillText(line, messageX, wishY + index * messages.lineHeight, 940));
  context.font = "400 " + (messages.size - 4) + "px " + systemChinese;
  messages.greeting.forEach((line, index) => {
    context.fillText(line, messageX, greetingLabelY + 50 + index * messages.lineHeight, 940);
  });

  context.textAlign = "center";
  context.fillStyle = muted;
  context.font = "400 28px " + monospace;
  context.fillText("May 2027 be a beautiful page.", width / 2, 1360);
  context.font = "700 22px " + monospace;
  context.fillText("HYDRO-MINIM · 2027", width / 2, 1414);
}

export async function exportNewYearPng(card: HTMLElement, data: NewYearWish, signal: AbortSignal) {
  if (document.fonts) {
    await Promise.allSettled([
      document.fonts.load("700 248px " + monospace, "2027"),
      document.fonts.load("400 40px " + systemChinese, data.wish + data.greeting),
    ]);
  }
  if (signal.aborted) return;

  const canvas = document.createElement("canvas");
  renderCard(canvas, card, data);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((image) => (image ? resolve(image) : reject(new Error("PNG encoding failed"))), "image/png");
  });
  if (signal.aborted) return;

  const link = document.createElement("a");
  if (!("download" in link)) throw new Error("PNG download is unavailable");
  link.download = "hydro-2027-wish.png";
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.hidden = true;
  card.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}
