"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUpDown,
  Check,
  Copy,
  Download,
  FileText,
  History,
  Paperclip,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  Square,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { Translations } from "../i18n/translations";
import { apiClient, ApiClientError } from "../lib/apiClient";
import {
  formatFileSize,
  MAX_ATTACHMENTS_PER_MESSAGE,
  validateAttachmentFile,
} from "../lib/fileValidation";
import type {
  ApiMode,
  ChatAttachment,
  ChatMessage,
  ChatSession,
  ChatSortOrder,
  Locale,
} from "../types/api";
import { SafeMarkdown } from "./SafeMarkdown";

interface CommandCenterPageProps {
  chats: ChatSession[];
  activeChatId: string | null;
  organizationId: string;
  locale: Locale;
  apiMode: ApiMode;
  canUploadFiles?: boolean;
  t: Translations;
  onSelectChat: (chatId: string) => void;
  onCreateChat: () => string;
  onRenameChat: (chatId: string, title: string) => void;
  onDeleteChat: (chatId: string) => void;
  onUpdateChatMessages: (
    chatId: string,
    updater: (prev: ChatMessage[]) => ChatMessage[],
    autoTitle?: string,
  ) => void;
}

function createMessageId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export const CommandCenterPage: React.FC<CommandCenterPageProps> = ({
  chats,
  activeChatId,
  organizationId,
  locale,
  apiMode,
  canUploadFiles = true,
  t,
  onSelectChat,
  onCreateChat,
  onRenameChat,
  onDeleteChat,
  onUpdateChatMessages,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<ChatSortOrder>("newest");
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [deletingChatId, setDeletingChatId] = useState<string | null>(null);

  const [draft, setDraft] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);

  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const streamAbortRef = useRef<AbortController | null>(null);
  const uploadAbortMapRef = useRef<Map<string, AbortController>>(new Map());
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeChatId) ?? null,
    [chats, activeChatId],
  );

  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = chats.filter((chat) => {
      if (!q) return true;
      if (chat.title.toLowerCase().includes(q)) return true;
      return chat.messages.some((m) => m.content.toLowerCase().includes(q));
    });

    return [...matched].sort((a, b) => {
      const timeA = new Date(a.updatedAt).getTime();
      const timeB = new Date(b.updatedAt).getTime();
      return sortOrder === "newest" ? timeB - timeA : timeA - timeB;
    });
  }, [chats, searchQuery, sortOrder]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
  }, [activeChat?.messages.length, isStreaming]);

  // Cancel active stream & pending uploads if org changes or component unmounts
  useEffect(() => {
    const uploadMap = uploadAbortMapRef.current;
    return () => {
      streamAbortRef.current?.abort();
      for (const ctrl of uploadMap.values()) {
        ctrl.abort();
      }
      uploadMap.clear();
    };
  }, [organizationId]);

  const adjustTextareaHeight = (el: HTMLTextAreaElement) => {
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  };

  const handleFilesSelected = async (fileList: FileList | File[]) => {
    setUploadError(null);
    if (!canUploadFiles) {
      setUploadError(t.chat.uploadPermissionDenied);
      return;
    }
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const currentActiveCount = attachments.filter(
      (a) => a.status === "ready" || a.status === "uploading",
    ).length;

    if (currentActiveCount + files.length > MAX_ATTACHMENTS_PER_MESSAGE) {
      setUploadError(
        locale === "uz"
          ? `Bir xabarga ko‘pi bilan ${MAX_ATTACHMENTS_PER_MESSAGE} ta fayl biriktirish mumkin.`
          : locale === "ru"
            ? `Можно прикрепить не более ${MAX_ATTACHMENTS_PER_MESSAGE} файлов.`
            : `Maximum ${MAX_ATTACHMENTS_PER_MESSAGE} files per message.`,
      );
      return;
    }

    for (const file of files) {
      const validation = validateAttachmentFile(file, locale);
      if (!validation.valid || !validation.extension) {
        setUploadError(validation.errorMessage ?? "Invalid file.");
        continue;
      }

      const tempId = `att_tmp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const controller = new AbortController();
      uploadAbortMapRef.current.set(tempId, controller);

      const pendingItem: ChatAttachment = {
        id: tempId,
        organizationId,
        fileName: validation.sanitizedName,
        extension: validation.extension,
        mimeType: file.type || "application/octet-stream",
        sizeBytes: file.size,
        uploadedAt: new Date().toISOString(),
        status: "uploading",
        progress: 5,
      };

      setAttachments((prev) => [...prev, pendingItem]);

      try {
        const uploaded = await apiClient.uploadAttachment(
          file,
          organizationId,
          (progress) => {
            setAttachments((prev) =>
              prev.map((item) => (item.id === tempId ? { ...item, progress } : item)),
            );
          },
          {
            signal: controller.signal,
            organizationId,
          },
        );

        setAttachments((prev) =>
          prev.map((item) => (item.id === tempId ? uploaded : item)),
        );
      } catch (err) {
        if (err instanceof ApiClientError && err.isAborted) {
          setAttachments((prev) => prev.filter((item) => item.id !== tempId));
        } else {
          const msg = err instanceof Error ? err.message : t.chat.errorFallback;
          setAttachments((prev) =>
            prev.map((item) =>
              item.id === tempId ? { ...item, status: "error", errorMessage: msg } : item,
            ),
          );
          setUploadError(msg);
        }
      } finally {
        uploadAbortMapRef.current.delete(tempId);
      }
    }
  };

  const handleCancelOrRemoveAttachment = (id: string) => {
    const controller = uploadAbortMapRef.current.get(id);
    if (controller) {
      controller.abort();
      uploadAbortMapRef.current.delete(id);
    }
    setAttachments((prev) => prev.filter((item) => item.id !== id));
  };

  const executeStreamRequest = async (
    targetChatId: string,
    promptText: string,
    readyAttachments: ChatAttachment[],
    assistantMsgId: string,
    historySnapshot: Array<{ role: ChatMessage["role"]; content: string }>,
  ) => {
    const controller = new AbortController();
    streamAbortRef.current = controller;
    setIsStreaming(true);

    await apiClient.streamChat(
      {
        chatId: targetChatId,
        organizationId,
        message: promptText,
        history: historySnapshot,
        attachments: readyAttachments.map((a) => ({
          id: a.id,
          fileName: a.fileName,
          extension: a.extension,
          sizeBytes: a.sizeBytes,
          sha256: a.sha256,
        })),
        locale,
      },
      {
        onMeta: (meta) => {
          onUpdateChatMessages(targetChatId, (prev) =>
            prev.map((m) =>
              m.id === assistantMsgId ? { ...m, agentName: meta.agentName } : m,
            ),
          );
        },
        onDelta: (chunk) => {
          onUpdateChatMessages(targetChatId, (prev) =>
            prev.map((m) =>
              m.id === assistantMsgId ? { ...m, content: `${m.content}${chunk}` } : m,
            ),
          );
        },
        onDone: () => {
          setIsStreaming(false);
          streamAbortRef.current = null;
          onUpdateChatMessages(targetChatId, (prev) =>
            prev.map((m) =>
              m.id === assistantMsgId ? { ...m, status: "completed" } : m,
            ),
          );
        },
        onError: (err) => {
          setIsStreaming(false);
          streamAbortRef.current = null;
          onUpdateChatMessages(targetChatId, (prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    status: err.isAborted ? "stopped" : "error",
                    errorMessage: err.isAborted ? undefined : err.message,
                  }
                : m,
            ),
          );
        },
      },
      {
        signal: controller.signal,
        organizationId,
      },
    );
  };

  const handleSendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? draft).trim();
    const readyAttachments = attachments.filter((a) => a.status === "ready");
    const hasUploading = attachments.some((a) => a.status === "uploading");

    if (isStreaming || hasUploading) return;
    if (!text && readyAttachments.length === 0) return;

    const targetChatId = activeChat?.id ?? onCreateChat();
    const existingMessages = activeChat?.messages ?? [];

    const userMessage: ChatMessage = {
      id: createMessageId("msg_u"),
      role: "user",
      content: text || readyAttachments.map((a) => a.fileName).join(", "),
      createdAt: new Date().toISOString(),
      status: "completed",
      attachments: readyAttachments.length > 0 ? readyAttachments : undefined,
    };

    const assistantMsgId = createMessageId("msg_a");
    const assistantPlaceholder: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      content: "",
      createdAt: new Date().toISOString(),
      status: "streaming",
      agentName: "AI Ops Agent",
    };

    const autoTitle =
      existingMessages.length === 0
        ? (text || readyAttachments[0]?.fileName || t.chat.newChat).slice(0, 48)
        : undefined;

    onUpdateChatMessages(
      targetChatId,
      (prev) => [...prev, userMessage, assistantPlaceholder],
      autoTitle,
    );

    if (!overrideText) {
      setDraft("");
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }
    }
    setAttachments([]);
    setUploadError(null);

    const historySnapshot = existingMessages.slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    await executeStreamRequest(
      targetChatId,
      userMessage.content,
      readyAttachments,
      assistantMsgId,
      historySnapshot,
    );
  };

  const handleStopStreaming = () => {
    streamAbortRef.current?.abort();
  };

  const handleRetryMessage = async (failedMsgId: string) => {
    if (!activeChat || isStreaming) return;
    const msgIdx = activeChat.messages.findIndex((m) => m.id === failedMsgId);
    if (msgIdx <= 0) return;

    // Find preceding user message
    let userMsg: ChatMessage | null = null;
    for (let i = msgIdx - 1; i >= 0; i -= 1) {
      if (activeChat.messages[i].role === "user") {
        userMsg = activeChat.messages[i];
        break;
      }
    }
    if (!userMsg) return;

    onUpdateChatMessages(activeChat.id, (prev) =>
      prev.map((m) =>
        m.id === failedMsgId
          ? { ...m, content: "", status: "streaming", errorMessage: undefined }
          : m,
      ),
    );

    const historySnapshot = activeChat.messages
      .slice(0, msgIdx - 1)
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));

    await executeStreamRequest(
      activeChat.id,
      userMsg.content,
      userMsg.attachments ?? [],
      failedMsgId,
      historySnapshot,
    );
  };

  const handleCopyMessage = async (msgId: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMessageId(msgId);
      setTimeout(() => setCopiedMessageId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const startRename = (chat: ChatSession) => {
    setEditingChatId(chat.id);
    setEditingTitle(chat.title);
    setDeletingChatId(null);
  };

  const commitRename = (chatId: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      onRenameChat(chatId, trimmed);
    }
    setEditingChatId(null);
  };

  const historySidebarContent = (
    <div className="bg-surface flex h-full flex-col">
      <div className="border-border space-y-2.5 border-b p-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-text text-sm font-semibold">{t.chat.historyTitle}</h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                setSortOrder((prev) => (prev === "newest" ? "oldest" : "newest"))
              }
              title={sortOrder === "newest" ? t.chat.sortNewest : t.chat.sortOldest}
              className="border-border text-muted hover:border-accent/40 hover:bg-surface-2 inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors"
            >
              <ArrowUpDown className="h-3 w-3" />
              <span>
                {sortOrder === "newest" ? t.chat.sortNewest : t.chat.sortOldest}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                onCreateChat();
                setMobileHistoryOpen(false);
              }}
              aria-label={t.chat.newChat}
              className="border-accent/40 bg-accent hover:bg-accent/90 rounded-md border p-1.5 text-white transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="text-muted pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.chat.searchPlaceholder}
            aria-label={t.chat.searchPlaceholder}
            className="border-border bg-surface-2 text-text placeholder:text-muted focus:border-border focus:bg-surface w-full rounded-lg border py-1.5 pr-3 pl-8 text-xs focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto p-2.5">
        {filteredChats.length === 0 ? (
          <p className="text-muted px-2 py-6 text-center text-xs">
            {t.chat.emptyHistory}
          </p>
        ) : (
          filteredChats.map((chat) => {
            const isSelected = chat.id === activeChat?.id;
            const isEditing = editingChatId === chat.id;
            const isConfirmingDelete = deletingChatId === chat.id;

            return (
              <div
                key={chat.id}
                className={`group rounded-lg border p-2.5 transition-colors ${
                  isSelected
                    ? "border-accent/40 bg-accent/5"
                    : "hover:bg-bg/80 border-transparent"
                }`}
              >
                {isEditing ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commitRename(chat.id);
                        if (e.key === "Escape") setEditingChatId(null);
                      }}
                      autoFocus
                      className="border-accent bg-surface text-text min-w-0 flex-1 rounded border px-2 py-1 text-xs focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => commitRename(chat.id)}
                      aria-label={t.chat.save}
                      className="text-success hover:bg-success/10 rounded p-1"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingChatId(null)}
                      aria-label={t.chat.cancel}
                      className="text-muted hover:bg-border rounded p-1"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : isConfirmingDelete ? (
                  <div className="space-y-2">
                    <p className="text-text truncate text-xs font-medium">{chat.title}</p>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteChat(chat.id);
                          setDeletingChatId(null);
                        }}
                        className="rounded bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700"
                      >
                        {t.chat.confirmDelete}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingChatId(null)}
                        className="border-border text-muted hover:bg-bg rounded border px-2.5 py-1 text-xs font-medium"
                      >
                        {t.chat.cancel}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectChat(chat.id);
                        setMobileHistoryOpen(false);
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="text-text truncate text-xs font-semibold">
                        {chat.title}
                      </p>
                      <p className="text-muted mt-1 font-mono text-[11px] tabular-nums">
                        {chat.updatedAt.slice(0, 10)} · {chat.messages.length}
                      </p>
                    </button>
                    <div className="flex shrink-0 items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                      <button
                        type="button"
                        onClick={() => startRename(chat)}
                        aria-label={t.chat.renameChat}
                        title={t.chat.renameChat}
                        className="text-muted hover:bg-border hover:text-text rounded p-1"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingChatId(chat.id)}
                        aria-label={t.chat.deleteChat}
                        title={t.chat.deleteChat}
                        className="text-muted hover:bg-danger/10 hover:text-danger rounded p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div
      className="relative flex h-full w-full overflow-hidden"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) {
          setIsDraggingOver(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingOver(false);
        if (e.dataTransfer.files?.length) {
          void handleFilesSelected(e.dataTransfer.files);
        }
      }}
    >
      {/* Desktop Chat History Pane */}
      <div className="border-border hidden w-72 shrink-0 border-r md:block">
        {historySidebarContent}
      </div>

      {/* Mobile Chat History Drawer */}
      {mobileHistoryOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileHistoryOpen(false)}
            aria-hidden="true"
          />
          <div className="border-border relative z-10 w-80 max-w-[85vw] border-r shadow-xl">
            {historySidebarContent}
          </div>
        </div>
      )}

      {/* Drag & Drop Visual Overlay */}
      {isDraggingOver && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-[1px]">
          <div className="border-accent bg-surface flex flex-col items-center gap-2 rounded-xl border-2 border-dashed px-8 py-6 text-center shadow-lg">
            <Upload className="text-text h-7 w-7" />
            <p className="text-text text-sm font-semibold">{t.chat.dropFilesHere}</p>
            <p className="text-muted text-xs">{t.chat.supportedFormatsHint}</p>
          </div>
        </div>
      )}

      {/* Main Conversation Column */}
      <div className="bg-surface-2 flex min-w-0 flex-1 flex-col">
        {/* Sub-toolbar for mobile history toggle & mode note */}
        <div className="border-border bg-surface flex items-center justify-between border-b px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileHistoryOpen(true)}
              className="border-border text-text inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium md:hidden"
            >
              <History className="h-3.5 w-3.5" />
              <span>{t.chat.historyTitle}</span>
            </button>
            <h1 className="text-text truncate text-sm font-semibold">
              {activeChat?.title ?? t.chat.newChat}
            </h1>
          </div>
          <span className="text-muted shrink-0 text-xs">
            {apiMode === "unconnected" ? t.header.unconnectedBanner : t.header.liveBanner}
          </span>
        </div>

        {/* Messages Viewport */}
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          <div className="mx-auto max-w-3xl space-y-5">
            {!activeChat || activeChat.messages.length === 0 ? (
              <div className="border-border bg-surface rounded-xl border p-6 sm:p-8">
                <h2 className="text-text text-xl font-bold">
                  {t.chat.emptyConversationTitle}
                </h2>
                <p className="text-muted mt-1.5 text-sm">
                  {t.chat.emptyConversationSubtitle}
                </p>
                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {t.chat.prompts.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => void handleSendMessage(item.prompt)}
                      className="border-border bg-surface-2 hover:border-accent/40 hover:bg-accent/5 rounded-lg border p-3.5 text-left transition-colors"
                    >
                      <p className="text-text text-xs font-semibold">{item.title}</p>
                      <p className="text-muted mt-1 line-clamp-3 text-xs">
                        {item.prompt}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeChat.messages.map((message) => {
                const isUser = message.role === "user";
                return (
                  <div
                    key={message.id}
                    className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`w-full rounded-xl border p-4 sm:p-5 ${
                        isUser
                          ? "border-border bg-surface-2 max-w-2xl"
                          : "border-border bg-surface"
                      }`}
                    >
                      <div className="text-muted mb-2 flex items-center justify-between gap-2 text-xs">
                        <span className="text-text font-medium">
                          {isUser ? "Operator" : (message.agentName ?? "AI Ops Agent")}
                        </span>
                        <span className="font-mono tabular-nums">
                          {message.createdAt.slice(11, 16)}
                        </span>
                      </div>

                      {message.attachments && message.attachments.length > 0 && (
                        <div className="mb-3 flex flex-wrap gap-2">
                          {message.attachments.map((att) => (
                            <div
                              key={att.id}
                              className="border-border bg-surface text-text inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs"
                            >
                              <FileText className="text-text h-3.5 w-3.5" />
                              <span className="max-w-[180px] truncate font-medium">
                                {att.fileName}
                              </span>
                              <span className="text-muted font-mono text-[11px] tabular-nums">
                                {formatFileSize(att.sizeBytes)}
                              </span>
                              {att.downloadUrl &&
                                att.downloadUrl.startsWith("/api/v1/files/") && (
                                  <a
                                    href={att.downloadUrl}
                                    download={att.fileName}
                                    aria-label={t.chat.downloadFile}
                                    title={t.chat.downloadFile}
                                    className="text-muted hover:bg-bg hover:text-text rounded p-0.5"
                                  >
                                    <Download className="h-3 w-3" />
                                  </a>
                                )}
                            </div>
                          ))}
                        </div>
                      )}

                      {isUser ? (
                        <p className="text-text text-[15px] leading-relaxed whitespace-pre-wrap">
                          {message.content}
                        </p>
                      ) : (
                        <>
                          {message.content ? (
                            <SafeMarkdown content={message.content} />
                          ) : message.status === "streaming" ? (
                            <p className="text-muted text-sm">{t.chat.streamingLabel}</p>
                          ) : null}

                          {message.status === "stopped" && (
                            <p className="text-warning mt-3 text-xs font-medium">
                              {t.chat.stoppedNotice}
                            </p>
                          )}

                          {message.status === "error" && (
                            <div className="border-danger/30 bg-danger/10 text-danger mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs">
                              <span className="flex items-center gap-1.5">
                                <AlertCircle className="h-4 w-4 shrink-0" />
                                <span>
                                  {message.errorMessage ?? t.chat.errorFallback}
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleRetryMessage(message.id)}
                                className="inline-flex items-center gap-1 rounded bg-red-700 px-2.5 py-1 font-medium text-white hover:bg-red-800"
                              >
                                <RotateCcw className="h-3 w-3" />
                                <span>{t.chat.retry}</span>
                              </button>
                            </div>
                          )}

                          {message.status !== "streaming" && message.content && (
                            <div className="border-border mt-3 flex items-center justify-end gap-2 border-t pt-2.5">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopyMessage(message.id, message.content)
                                }
                                className="text-muted hover:bg-bg hover:text-text inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors"
                              >
                                {copiedMessageId === message.id ? (
                                  <>
                                    <Check className="text-success h-3.5 w-3.5" />
                                    <span>{t.chat.copied}</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3.5 w-3.5" />
                                    <span>{t.chat.copy}</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Composer */}
        <div className="border-border bg-surface border-t px-4 py-3.5 sm:px-6">
          <div className="mx-auto max-w-3xl space-y-2.5">
            {uploadError && (
              <div
                role="alert"
                className="border-danger/30 bg-danger/10 text-danger flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
              >
                <span className="flex items-center gap-1.5">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{uploadError}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setUploadError(null)}
                  aria-label="Dismiss error"
                  className="hover:bg-danger/20 rounded p-0.5"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="border-border bg-surface-2 flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs"
                  >
                    <FileText className="text-text h-3.5 w-3.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-text max-w-[160px] truncate font-medium">
                        {att.fileName}
                      </p>
                      <p className="text-muted font-mono text-[11px] tabular-nums">
                        {att.status === "uploading"
                          ? `${t.chat.uploadingFile} ${att.progress}%`
                          : `${att.extension.toUpperCase()} · ${formatFileSize(att.sizeBytes)}${
                              att.hasExtractedContent
                                ? ` · ${t.chat.contentReadyHint}`
                                : ""
                            }`}
                      </p>
                      {att.status === "uploading" && (
                        <div className="bg-border mt-1 h-1 w-24 overflow-hidden rounded-full">
                          <div
                            className="bg-accent h-full transition-all"
                            style={{ width: `${att.progress}%` }}
                          />
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCancelOrRemoveAttachment(att.id)}
                      aria-label={
                        att.status === "uploading"
                          ? t.chat.cancelUpload
                          : t.chat.removeAttachment
                      }
                      title={
                        att.status === "uploading"
                          ? t.chat.cancelUpload
                          : t.chat.removeAttachment
                      }
                      className="text-muted hover:bg-border hover:text-text rounded p-1"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="border-border bg-surface-2 focus-within:border-border focus-within:bg-surface flex items-end gap-2 rounded-xl border p-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                disabled={!canUploadFiles}
                accept=".pdf,.docx,.xlsx,.csv,.txt,.png,.jpg,.jpeg"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void handleFilesSelected(e.target.files);
                    e.target.value = "";
                  }
                }}
                className="hidden"
              />
              <button
                type="button"
                disabled={!canUploadFiles}
                onClick={() => fileInputRef.current?.click()}
                aria-label={t.chat.attachFiles}
                title={
                  canUploadFiles
                    ? `${t.chat.attachFiles} (${t.chat.supportedFormatsHint})`
                    : t.chat.uploadPermissionDenied
                }
                className="text-muted hover:bg-border/70 hover:text-text flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Paperclip className="h-4 w-4" />
              </button>

              <textarea
                ref={textareaRef}
                rows={1}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  adjustTextareaHeight(e.target);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendMessage();
                  }
                }}
                placeholder={t.chat.composerPlaceholder}
                aria-label={t.chat.composerPlaceholder}
                className="text-text placeholder:text-muted max-h-44 min-h-[40px] flex-1 resize-none bg-transparent py-2 text-sm focus:outline-none max-sm:overflow-hidden max-sm:text-ellipsis max-sm:placeholder:whitespace-nowrap"
              />

              {isStreaming ? (
                <button
                  type="button"
                  onClick={handleStopStreaming}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-red-600 px-3.5 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-red-700 max-sm:w-10 max-sm:justify-center max-sm:px-0"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span className="max-sm:sr-only">{t.chat.stop}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSendMessage()}
                  disabled={
                    (!draft.trim() &&
                      attachments.filter((a) => a.status === "ready").length === 0) ||
                    attachments.some((a) => a.status === "uploading")
                  }
                  className="border-accent/40 bg-accent hover:bg-accent/90 inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-4 text-xs font-semibold whitespace-nowrap text-white transition-colors disabled:cursor-not-allowed disabled:opacity-45 max-sm:w-10 max-sm:justify-center max-sm:px-0"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span className="max-sm:sr-only">{t.chat.send}</span>
                </button>
              )}
            </div>

            <p className="text-muted text-xs">{t.chat.supportedFormatsHint}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
