export const greetings = [
  "愿你在新的一年，依然有好奇心，也有奔赴远方的勇气。",
  "愿你写下的每一个想法，都有机会成为现实。",
  "不必追赶所有人的脚步，按照自己的节奏，也能走得很远。",
  "愿你能把一点热爱放进每一天，即使只是很小的一点。",
  "愿新的一年，有新的故事，也有值得珍藏的瞬间。",
  "愿你在忙碌的世界里，依然保留属于自己的自由时间。",
  "愿每一次认真记录，都能在未来成为温柔的回忆。",
  "愿你敢于开始，也允许自己慢慢成长。",
  "愿案头那封写了一半的信，等得到一个适合寄出的晴天。",
  "愿你遇到答不上来的问题时，先觉得有趣，再慢慢寻找答案。",
  "愿你愿意把半成品分享给信任的人，也听见他们真诚的回应。",
  "愿你在赶路的日子里，偶尔记得抬头认一认今天的云。",
  "愿你有勇气结束不合适的事，也有余裕庆祝很小的进步。",
  "愿你那些没被催促的下午，长出几件自己真心喜欢的作品。",
  "愿新的一年，有人听你讲琐碎的日常，也有人陪你安静地散步。",
  "愿你每天留一点力气给生活，去吃好一顿饭，读完几页书。",
  "愿你翻看旧笔记时，发现曾经难懂的事，已经成了手边的本领。",
  "愿你保留一点出发的冲动，哪怕目的地只是隔壁陌生的街角。",
] as const;

export const wishStorageKey = "hydro-2027-new-year-wish";
const wishLimit = 80;
const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter() : null;

export interface NewYearWish {
  version: 1;
  wish: string;
  greeting: string;
  savedAt: number;
}

export function* graphemes(value: string) {
  if (!segmenter) {
    yield* value;
    return;
  }

  for (const { segment } of segmenter.segment(value)) yield segment;
}

export function splitWish(value: string) {
  let count = 0;
  let end = 0;
  for (const character of graphemes(value)) {
    if (count === wishLimit) break;
    count += 1;
    end += character.length;
  }
  return { text: value.slice(0, end), remaining: wishLimit - count };
}

export function pickGreeting(previous: string, random = Math.random): string {
  const choices = greetings.filter((greeting) => greeting !== previous);
  return choices[Math.floor(random() * choices.length)];
}

export function getWishStorage(preview: boolean) {
  if (preview) return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readWish(storage: Storage | null): NewYearWish | null {
  try {
    const raw = storage?.getItem(wishStorageKey);
    if (!raw) return null;
    const record = JSON.parse(raw) as Partial<NewYearWish> | null;
    if (
      record?.version !== 1 ||
      typeof record.wish !== "string" ||
      !record.wish.trim() ||
      splitWish(record.wish.trim()).text !== record.wish ||
      !greetings.some((greeting) => greeting === record.greeting) ||
      typeof record.savedAt !== "number" ||
      !Number.isFinite(record.savedAt) ||
      record.savedAt < 1
    ) {
      return null;
    }
    return record as NewYearWish;
  } catch {
    return null;
  }
}

export function writeWish(storage: Storage | null, record: NewYearWish | null) {
  if (!storage) return false;
  try {
    if (record) storage.setItem(wishStorageKey, JSON.stringify(record));
    else storage.removeItem(wishStorageKey);
    return true;
  } catch {
    return false;
  }
}
