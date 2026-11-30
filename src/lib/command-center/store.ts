import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { fileExtension } from "@/lib/schemas/files";
import type {
  AiTask,
  AllowedFileExtension,
  ChatAttachment,
  ChatMessage,
  ChatSession,
} from "@/features/command-center/types/api";

/**
 * AI Command Center uchun MOCK ombor (xotirada, `globalThis` da): suhbatlar, biriktirilgan fayllar va
 * AI vazifalar. Haqiqiy backend (FastAPI) ulanganda `/api/v1/*` shu fayl o'rniga unga proksi qilinadi.
 * Server qayta ishga tushsa, boshlang'ich holatga qaytadi.
 */
export const ORG_ID = "org_main";

type StoredFile = {
  meta: ChatAttachment;
  ownerId: string;
  bytes: Uint8Array;
  chatId: string | null;
};
type Store = {
  chats: Map<string, ChatSession[]>;
  files: Map<string, StoredFile>;
  tasks: AiTask[];
};

const KEY = Symbol.for("aiops.mock.commandCenter");
type Holder = { [KEY]?: Store };

const MAX_CHATS_PER_USER = 100;
const MAX_MESSAGES_PER_CHAT = 200;
const FILES_LIMIT_BYTES = 20 * 1024 * 1024;
const ORPHAN_TTL_MS = 60 * 60 * 1000;

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

function seedTasks(): AiTask[] {
  const steps = (labels: string[], done: number, h: number) =>
    labels.map((label, i) => ({
      label,
      completed: i < done,
      ...(i < done ? { timestamp: hoursAgo(Math.max(h - i * 0.3, 0.1)) } : {}),
    }));
  const base = {
    organizationId: ORG_ID,
    errorReason: null,
    completedAt: null,
  };
  return [
    {
      ...base,
      id: "aitask_1",
      title: "Haftalik vazifalar hisoboti",
      category: "analytics",
      agentName: "Tahlil agenti",
      status: "Completed",
      startedAt: hoursAgo(30),
      completedAt: hoursAgo(29),
      summary: "Oxirgi 7 kundagi bajarilgan va kechikkan vazifalar jamlandi.",
      resultDetail:
        "Bajarilgan vazifalar o'tgan haftadan ko'p. Kechikishlar asosan moliya bo'limida to'plangan.",
      requiresHumanApproval: false,
      approvalActionLabel: null,
      steps: steps(["Ma'lumot yig'ish", "Hisoblash", "Hisobot tayyorlash"], 3, 30),
    },
    {
      ...base,
      id: "aitask_2",
      title: "Yetkazib beruvchi shartnomasini tekshirish",
      category: "compliance",
      agentName: "Moslik agenti",
      status: "Awaiting Approval",
      startedAt: hoursAgo(5),
      summary:
        "Shartnoma bandlari reglamentga solishtirildi, 2 ta band tuzatish talab qiladi.",
      resultDetail:
        "To'lov muddati (4-band) va javobgarlik (9-band) reglamentga mos emas. Tuzatilgan matn tayyor.",
      requiresHumanApproval: true,
      approvalActionLabel: "Tuzatilgan shartnomani tasdiqlash",
      steps: steps(
        ["Shartnomani o'qish", "Reglament bilan solishtirish", "Tasdiq kutilmoqda"],
        2,
        5,
      ),
    },
    {
      ...base,
      id: "aitask_3",
      title: "Yangi xodim uchun ish joyi so'rovi",
      category: "hr",
      agentName: "Kadrlar agenti",
      status: "Awaiting Approval",
      startedAt: hoursAgo(3),
      summary: "Kompyuter va hisob ochish so'rovi tayyorlandi, rahbar tasdig'i kerak.",
      resultDetail:
        "So'rov IT bo'limiga yuboriladi: noutbuk, korporativ email va panelga kirish.",
      requiresHumanApproval: true,
      approvalActionLabel: "So'rovni yuborish",
      steps: steps(["Ma'lumotni yig'ish", "So'rov tuzish", "Tasdiq kutilmoqda"], 2, 3),
    },
    {
      ...base,
      id: "aitask_4",
      title: "Ombor qoldiqlarini solishtirish",
      category: "logistics",
      agentName: "Logistika agenti",
      status: "Running",
      startedAt: hoursAgo(1),
      summary: "Ombor jadvali va hisob-faktura ma'lumotlari solishtirilmoqda.",
      resultDetail: null,
      requiresHumanApproval: false,
      approvalActionLabel: null,
      steps: steps(["Jadvalni yuklash", "Solishtirish", "Farqlarni belgilash"], 1, 1),
    },
    {
      ...base,
      id: "aitask_5",
      title: "Operatsion xarajatlar tahlili",
      category: "operations",
      agentName: "Tahlil agenti",
      status: "Pending",
      startedAt: hoursAgo(0.2),
      summary: "Navbatda: oylik xarajatlar toifalar bo'yicha tahlil qilinadi.",
      resultDetail: null,
      requiresHumanApproval: false,
      approvalActionLabel: null,
      steps: steps(["Xarajatlarni yig'ish", "Toifalash", "Xulosa"], 0, 0),
    },
    {
      ...base,
      id: "aitask_6",
      title: "Soliq deklaratsiyasi qoralamasini tayyorlash",
      category: "compliance",
      agentName: "Moslik agenti",
      status: "Failed",
      startedAt: hoursAgo(20),
      completedAt: hoursAgo(19),
      summary: "Qoralama tayyorlanmadi: kerakli hisobot fayli topilmadi.",
      resultDetail: null,
      errorReason: "Kirish ma'lumoti yetishmayapti: choraklik hisobot fayli yuklanmagan.",
      requiresHumanApproval: false,
      approvalActionLabel: null,
      steps: steps(["Hisobotni topish", "Qoralama tuzish"], 0, 20),
    },
  ];
}

function store(): Store {
  const holder = globalThis as typeof globalThis & Holder;
  holder[KEY] ??= { chats: new Map(), files: new Map(), tasks: seedTasks() };
  return holder[KEY];
}

// ---------------------------------------------------------------- suhbatlar

const SAFE_ID = /^[\w-]{1,80}$/;

export function listChats(userId: string): ChatSession[] {
  return [...(store().chats.get(userId) ?? [])].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

export function findChat(userId: string, chatId: string): ChatSession | undefined {
  return store()
    .chats.get(userId)
    ?.find((chat) => chat.id === chatId);
}

export function createChat(
  userId: string,
  input: { id?: string; title?: string },
): ChatSession | null {
  const list = store().chats.get(userId) ?? [];
  const requested = input.id && SAFE_ID.test(input.id) ? input.id : null;
  const existing = requested ? list.find((chat) => chat.id === requested) : undefined;
  if (existing) return existing;
  if (list.length >= MAX_CHATS_PER_USER) return null;

  // Boshqa foydalanuvchida shu id bo'lsa ham, har kimning suhbati o'zining ro'yxatida; id to'qnashuvi xavfsiz.
  const now = new Date().toISOString();
  const chat: ChatSession = {
    id: requested ?? `chat_${randomUUID()}`,
    organizationId: ORG_ID,
    userId,
    title: (input.title ?? "").trim().slice(0, 80) || "Yangi suhbat",
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
  store().chats.set(userId, [chat, ...list]);
  return chat;
}

export function renameChat(userId: string, chatId: string, title: string) {
  const chat = findChat(userId, chatId);
  if (!chat) return null;
  chat.title = title.trim().slice(0, 80) || chat.title;
  chat.updatedAt = new Date().toISOString();
  return chat;
}

export function deleteChat(userId: string, chatId: string): boolean {
  const list = store().chats.get(userId) ?? [];
  if (!list.some((chat) => chat.id === chatId)) return false;
  store().chats.set(
    userId,
    list.filter((chat) => chat.id !== chatId),
  );
  for (const [id, file] of store().files) {
    if (file.ownerId === userId && file.chatId === chatId) store().files.delete(id);
  }
  return true;
}

export function appendMessage(
  chat: ChatSession,
  message: Omit<ChatMessage, "id" | "createdAt"> & { id?: string },
): ChatMessage {
  const full: ChatMessage = {
    ...message,
    id: message.id ?? `msg_${randomUUID()}`,
    createdAt: new Date().toISOString(),
  };
  chat.messages.push(full);
  if (chat.messages.length > MAX_MESSAGES_PER_CHAT) chat.messages.shift();
  chat.updatedAt = full.createdAt;
  return full;
}

// ---------------------------------------------------------------- fayllar

const TEXT_EXTENSIONS: AllowedFileExtension[] = ["txt", "csv"];

function prune() {
  const now = Date.now();
  for (const [id, file] of store().files) {
    if (!file.chatId && now - Date.parse(file.meta.uploadedAt) > ORPHAN_TTL_MS) {
      store().files.delete(id);
    }
  }
}

function usedBytes() {
  let total = 0;
  for (const file of store().files.values()) total += file.bytes.byteLength;
  return total;
}

export function saveAttachment(
  ownerId: string,
  name: string,
  mime: string,
  bytes: Uint8Array,
): ChatAttachment | null {
  prune();
  if (usedBytes() + bytes.byteLength > FILES_LIMIT_BYTES) return null;
  const extension = fileExtension(name) as AllowedFileExtension;
  const isText = TEXT_EXTENSIONS.includes(extension);
  const text = isText ? new TextDecoder("utf-8", { fatal: false }).decode(bytes) : "";
  const meta: ChatAttachment = {
    id: `att_${randomUUID()}`,
    organizationId: ORG_ID,
    fileName: name,
    extension,
    mimeType: mime.split(";")[0],
    sizeBytes: bytes.byteLength,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    hasExtractedContent: isText,
    ...(isText ? { contentPreview: text.slice(0, 200) } : {}),
    uploadedAt: new Date().toISOString(),
    status: "ready",
    progress: 100,
  };
  store().files.set(meta.id, { meta, ownerId, bytes, chatId: null });
  return meta;
}

export function findAttachment(ownerId: string, id: string): StoredFile | undefined {
  const file = store().files.get(id);
  return file && file.ownerId === ownerId ? file : undefined;
}

export function bindAttachments(ownerId: string, ids: string[], chatId: string) {
  for (const id of ids) {
    const file = findAttachment(ownerId, id);
    if (file) file.chatId = chatId;
  }
}

/** Faqat matnli fayllar (TXT, CSV) modelga o'qiladi; boshqalari uchun bo'sh qator. */
export function extractedText(file: StoredFile, maxChars: number): string {
  if (!file.meta.hasExtractedContent) return "";
  return new TextDecoder("utf-8", { fatal: false }).decode(file.bytes).slice(0, maxChars);
}

// ---------------------------------------------------------------- AI vazifalar

export function listAiTasks(): AiTask[] {
  return store().tasks.map((task) => ({
    ...task,
    steps: task.steps.map((s) => ({ ...s })),
  }));
}

export function decideAiTask(
  id: string,
  decision: "approve" | "reject",
  note: string | undefined,
): { task: AiTask } | { error: "NOT_FOUND" | "INVALID_STATE" } {
  const task = store().tasks.find((t) => t.id === id);
  if (!task) return { error: "NOT_FOUND" };
  if (task.status !== "Awaiting Approval" || !task.requiresHumanApproval) {
    return { error: "INVALID_STATE" };
  }
  const now = new Date().toISOString();
  task.requiresHumanApproval = false;
  task.completedAt = now;
  task.approvalNote = note?.trim() || undefined;
  if (decision === "approve") {
    task.status = "Completed";
    task.steps = task.steps.map((s) => ({
      ...s,
      completed: true,
      timestamp: s.timestamp ?? now,
    }));
  } else {
    task.status = "Cancelled";
  }
  return { task: { ...task, steps: task.steps.map((s) => ({ ...s })) } };
}
