"use client";

import { SiteToggle } from "./site-toggle";

import { useCallback, useEffect, useEffectEvent, useId, useRef, useState, useSyncExternalStore } from "react";
import { Building2, FolderClosed, CalendarDays, Plus, ArrowUpRight, History, UserRound, X, Menu, ChevronDown } from "lucide-react";
import { DialogueRailToggle } from "./dialogue-rail-toggle";
import { DialogueAssistantThread } from "./dialogue-assistant-thread";
import { DialogueStudioActions, DialogueStudioAgents, DialogueStudioBar, DialogueStudioFiles } from "./dialogue-studio";
import { createDialogueSession } from "./dialogue-session";
import { DialogueHistory } from "./dialogue-history";
import { DialogueModal } from "./dialogue-modal";
import { isStandaloneImage, type DialogueCard, type DialogueThread } from "./dialogue-model";
import { ModuleSelect } from "./module-select";
import { DialogueRecentThreads } from "./dialogue-recent-threads";
import { DialogueThreadDialog, type ThreadAction } from "./dialogue-thread-actions";
import { DialogueSettingsPopover } from "./dialogue-settings-popover";
import { DialogueResultsMenu } from "./dialogue-results-menu";
import { DialogueResultPreview } from "./dialogue-result-preview";
import { DialogueResultActions } from "./dialogue-result-actions";
import { ImageLightbox } from "./image-lightbox";
import { isImageEditRequest, isMaterialEditRequest, requestedLogoChange, resolveDialogueTool, TOPICS_STARTER } from "./dialogue-starters";
import { dialogueImageSourceUrl, latestDialogueImage, type DialogueImageSource } from "./dialogue-image-source";
import { DialogueImageAttachment } from "./dialogue-image-attachment";
import { DialogueCardGenerationDialog } from "./dialogue-card-generation-dialog";
import { cardGenerationDefaults, cardGenerationRequest, type CardGenerationChoices, type CardGenerationKind } from "./dialogue-card-generation";
import {
  DEFAULT_GENERATION_SETTINGS, FORMAT_OPTIONS, TONE_OPTIONS, LENGTH_OPTIONS,
  TOPIC_COUNT_OPTIONS, IMAGE_ASPECT_OPTIONS, IMAGE_FORMAT_OPTIONS, IMAGE_STYLE_OPTIONS, IMAGE_KIND_OPTIONS, CAROUSEL_COUNT_OPTIONS, CAROUSEL_TEMPLATE_OPTIONS, IMAGE_TEXT_OPTIONS, LOGO_PLACEMENT_OPTIONS, LOGO_POSITION_OPTIONS, AUTHOR_POSITION_OPTIONS, settingsForTool,
  type GenerationSettings,
} from "./dialogue-generation-settings";
import type { DialogueWorkspaceProps } from "./dialogue-workspace-types";
// Shared workspace modules still need their dialogue palette and layout.
import "./dialogue.css";
import "./dialogue-chatkit.css";
import "./dialogue-module-theme.css";
import "./dialogue-assistant.css";
import "./dialogue-glass.css";
import "./dialogue-sections.css";
import "./dialogue-controls.css";
import "./dialogue-collapsible-rail.css";
import "./dialogue-typography.css";

type MutationResult = {
  thread: DialogueThread;
  generation?: {
    id: string;
    title: string;
    body: string;
    imageUrl: string;
    brandId: string | null;
  };
  selectedId?: string;
};

async function readJson<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => ({}))) as T & {
    error?: string;
  };
  if (!response.ok)
    throw new Error(payload.error || "Не удалось выполнить действие.");
  return payload;
}

function cardFrom(thread: DialogueThread, cardId: string) {
  return thread.data.cards.find((card) => card.id === cardId) || null;
}

function actionPayload(action: { payload?: Record<string, unknown> }) {
  return {
    threadId:
      typeof action.payload?.threadId === "string"
        ? action.payload.threadId
        : "",
    cardId:
      typeof action.payload?.cardId === "string" ? action.payload.cardId : "",
  };
}

function NativeWorkspace(props: DialogueWorkspaceProps) {
  const { beforeProfile } = props;
  const [historyRevision, setHistoryRevision] = useState(0);
  const chatReady = true;
  const [historyOpen, setHistoryOpen] = useState(false);
  const [brandMenuOpen, setBrandMenuOpen] = useState(false);
  const chatShellRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const shell = chatShellRef.current?.closest<HTMLElement>(".workspace-shell");
    const viewport = window.visualViewport;
    if (!props.visible || !shell || !viewport) return;

    const mobile = window.matchMedia("(max-width: 820px)");
    const fitViewport = () => {
      if (mobile.matches && viewport.scale === 1) {
        shell.style.setProperty("--dialogue-viewport-height", `${viewport.height}px`);
      } else {
        shell.style.removeProperty("--dialogue-viewport-height");
      }
    };
    fitViewport();
    viewport.addEventListener("resize", fitViewport);
    mobile.addEventListener("change", fitViewport);
    return () => {
      viewport.removeEventListener("resize", fitViewport);
      mobile.removeEventListener("change", fitViewport);
      shell.style.removeProperty("--dialogue-viewport-height");
    };
  }, [props.visible]);
  const brandMenu = useRef<HTMLDivElement>(null);
  const brandMenuId = useId();
  useEffect(() => {
    if (!brandMenuOpen) return;
    const outside = (event: PointerEvent) => {
      if (!brandMenu.current?.contains(event.target as Node)) setBrandMenuOpen(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setBrandMenuOpen(false);
      brandMenu.current?.querySelector<HTMLButtonElement>('[aria-label="Выбрать бизнес"]')?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", key);
    };
  }, [brandMenuOpen]);
  const [useBrandContext, setUseBrandContext] = useState(false);
  const [railOpen, setRailOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [toolChoice, setSelectedTool] = useState<string | null>(null);
  // Kept for compatibility with saved composer state; the advanced panel is
  // intentionally hidden from the dialogue UI.
  const [settingsExpanded, setSettingsExpanded] = useState(false);
  const [generationSettings, setGenerationSettings] = useState(DEFAULT_GENERATION_SETTINGS);
  const [cardGeneration, setCardGeneration] = useState<{ card: DialogueCard; threadId: string; view: number; kind: CardGenerationKind; initial: CardGenerationChoices } | null>(null);
  const generationSettingsRef = useRef(generationSettings);
  const [editCard, setEditCard] = useState<DialogueCard | null>(null);
  const [editThreadId, setEditThreadId] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");
  const [previewImage, setPreviewImage] = useState<{ card: DialogueCard; threadId: string; pureImage: boolean; src?: string } | null>(null);
  const [previewResult, setPreviewResult] = useState<{ card: DialogueCard; threadId: string } | null>(null);
  const closeResult = useCallback(() => setPreviewResult(null), []);
  const closeImage = useCallback(() => setPreviewImage(null), []);
  const closePreviews = useCallback(() => { setPreviewResult(null); setPreviewImage(null); }, []);
  const [threadAction, setThreadAction] = useState<{ action: ThreadAction; thread: DialogueThread } | null>(null);
  const storageKey = `klio-chatkit:${props.userKey}:${props.brandId || "personal"}`;
  const [session] = useState(() => createDialogueSession({
    brandId: props.brandId || null, storageKey,
    onChange: () => setHistoryRevision((value) => value + 1),
  }));
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getServerSnapshot);
  const [upload, setUpload] = useState<{ view: number; busy: boolean } | null>(null);
  const imageSource = snapshot.imageSource;
  const selectedTool = toolChoice ?? (imageSource ? "image" : null);
  const imageUploading = upload?.view === snapshot.view && upload.busy;
  const updateUsage = useEffectEvent(() => { if (snapshot.thread) props.onUsage(); });
  useEffect(() => {
    // Updating the global account rerenders the whole workspace. Coalesce it
    // after the composer has docked instead of blocking its first frames.
    if (!snapshot.thread?.data.messages.length) return;
    const timer = window.setTimeout(() => updateUsage(), 450);
    return () => window.clearTimeout(timer);
  }, [snapshot.thread?.id, snapshot.thread?.revision, snapshot.thread?.status, snapshot.thread?.data.messages.length]);
  const activeThreadId = snapshot.selectedId;
  const activeThreadRef = useRef(activeThreadId);
  useEffect(() => { activeThreadRef.current = activeThreadId; }, [activeThreadId]);
  useEffect(() => { session.start(); return () => session.stop(); }, [session]);
  useEffect(() => { if (props.visible) void session.refresh(); }, [props.visible, session]);
  const operationLock = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const changeSetting = useCallback(<K extends keyof GenerationSettings,>(key: K, value: GenerationSettings[K]) => {
    const next = { ...generationSettingsRef.current, [key]: value };
    generationSettingsRef.current = next;
    setGenerationSettings(next);
  }, []);

  const loadThread = useCallback(async (threadId: string) => {
    return readJson<{ thread: DialogueThread }>(
      await fetch(`/api/dialogue?id=${encodeURIComponent(threadId)}`, {
        cache: "no-store",
      }),
    ).then((payload) => {
      if ((payload.thread.brandId || null) !== (props.brandId || null)) throw new Error("Диалог недоступен в этом пространстве.");
      return payload.thread;
    });
  }, [props.brandId]);

  const mutate = useCallback(
    async (
      thread: DialogueThread,
      action: string,
      extra: Record<string, unknown> = {},
    ) =>
      readJson<MutationResult>(
        await fetch("/api/dialogue", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            id: thread.id,
            revision: thread.revision,
            ...extra,
          }),
        }),
      ).then((result) => {
        if ((result.thread.brandId || null) === (props.brandId || null)) session.accept(result.thread);
        setHistoryRevision((value) => value + 1);
        return result;
      }),
    [session, props.brandId],
  );

  const sendText = useCallback(async (text: string, requestedTool?: string) => {
    if (imageUploading) return false;
    setError(""); setNotice("");
    const before = session.getSnapshot();
    const latestImage = latestDialogueImage(before.thread?.data);
    const previousTool = selectedTool === "image" && generationSettingsRef.current.imageKind === "carousel" ? "carousel" : selectedTool;
    const hasMaterials = Boolean(before.thread?.data.cards.length);
    const latestCardId = before.thread?.data.cards.at(-1)?.id || "";
    const tool = resolveDialogueTool(text, previousTool, requestedTool, Boolean(latestImage), hasMaterials, Boolean(imageSource));
    if (!requestedTool) {
      if (tool === "chat" && selectedTool && selectedTool !== "chat") {
        setSelectedTool(null);
        session.setImageSource(null);
        setNotice("Перешли к общению. Настройки генерации сохранены.");
      } else if (tool !== "chat") {
        if (tool === "image" || tool === "carousel") changeSetting("imageKind", tool === "carousel" ? "carousel" : "single");
        setSelectedTool(tool === "carousel" ? "image" : tool);
      }
    }
    const source = tool === "image" ? imageSource || (!requestedTool && isImageEditRequest(text) ? latestImage : null) : null;
    const logoChange = tool === "image" ? requestedLogoChange(text) : null;
    if (logoChange !== null) changeSetting("useLogo", logoChange);
    const context = Boolean(props.brandId) && useBrandContext;
    const prompt = text.trim() || (tool === "topics" ? TOPICS_STARTER : "");
    // Image text defaults are automatic. Explicit requests such as a title
    // are interpreted by the server from the current material context.
    const contextCardId = source?.cardId || (isMaterialEditRequest(text) ? latestCardId : "");
    const sent = await session.send(prompt, {
      mode: tool === "carousel" ? "carousel" : tool.startsWith("image-card:") || tool === "image" ? "image" : tool === "topics" ? "topics" : ["text", "topic-post", "topic-article"].includes(tool) ? "text" : "chat",
      ...(tool.startsWith("image-card:") ? { cardId: tool.slice("image-card:".length) } : {}),
      ...(contextCardId ? { cardId: contextCardId } : {}),
      ...(source ? { imageSource: source } : {}),
      useBrandContext: context, settings: settingsForTool(tool, generationSettingsRef.current, props.hasLogo),
    }, context ? beforeProfile : undefined);
    if (sent) {
      if (!text.trim() && !session.getSnapshot().draft.trim()) session.setDraft("");
      setSettingsExpanded(false);
    }
    return sent;
  }, [beforeProfile, changeSetting, imageSource, imageUploading, props.brandId, props.hasLogo, selectedTool, session, useBrandContext]);
  // Actions on cards use the same local runtime and the same server contract.
  const dialogue = {
    setThreadId: session.open, fetchUpdates: session.refresh,
  };
  async function applyProfile(messageId: string) {
    if (operationLock.current || !snapshot.thread) return;
    operationLock.current = true; setActionBusy(true); setError("");
    try {
      if (!await beforeProfile()) throw new Error("Сначала сохраните текущие правки профиля бизнеса.");
      const result = await mutate(snapshot.thread, "profile", { messageId }) as MutationResult & { brand?: unknown };
      if (!mounted.current) return;
      if (result.brand) {
        // Applying a suggested profile can create a business and move the
        // thread out of personal space. Restore it in the new space as well.
        try {
          localStorage.setItem(`klio-chatkit:${props.userKey}:${result.thread.brandId || "personal"}`, result.thread.id);
          if ((result.thread.brandId || "") !== (props.brandId || "")) localStorage.removeItem(storageKey);
        } catch { /* Optional selection cache. */ }
        props.onProfile(result.brand);
      }
      setNotice("Профиль бренда обновлён");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Не удалось применить профиль."); }
    finally { operationLock.current = false; setActionBusy(false); }
  }
  const imported = useRef(0);
  useEffect(() => {
    const request = props.importMaterial;
    if (!request || imported.current === request.nonce || snapshot.loading || snapshot.sending || snapshot.thread?.status === "processing" || operationLock.current) return;
    imported.current = request.nonce;
    operationLock.current = true; setActionBusy(true);
    void session.ensureThread().then((thread) => mutate(thread, "import", { generationId: request.id }))
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Не удалось импортировать материал."))
      .finally(() => { operationLock.current = false; setActionBusy(false); });
  }, [props.importMaterial, snapshot.loading, snapshot.sending, snapshot.thread?.status, session, mutate]);

  const handleWidgetAction = async (action: { type: string; payload?: Record<string, unknown> }) => {
      if (operationLock.current || session.getSnapshot().sending) return;
      const { threadId, cardId } = actionPayload(action);
      if (!threadId || !cardId) return;
      operationLock.current = true;
      setActionBusy(true);
      setError("");
      setNotice("");
      try {
        if (action.type === "klio.copy") {
          const currentCard = session.getSnapshot().thread?.data.cards.find((card) => card.id === cardId);
          const preview = [previewResult, previewImage].find((item) => item?.threadId === threadId && item.card.id === cardId) || (currentCard ? { card: currentCard } : null);
          if (!preview) throw new Error("Откройте материал для копирования.");
          if (!navigator.clipboard?.writeText) throw new Error("Браузер не разрешил копирование. Выделите текст в просмотре и скопируйте его.");
          // Copy the visible text before any fetch can consume Safari's user activation.
          await navigator.clipboard.writeText(`${preview.card.title}\n\n${preview.card.body}`.trim());
          setNotice("Текст скопирован");
          return;
        }
        const thread = await loadThread(threadId);
        if (!mounted.current) return;
        const card = cardFrom(thread, cardId);
        if (!card) throw new Error("Материал не найден в этом диалоге.");
        if (action.type === "klio.refine_image") {
          if (session.getSnapshot().selectedId !== threadId) return;
          const slideIndex = Number.isInteger(action.payload?.slideIndex) ? Number(action.payload?.slideIndex) : undefined;
          const source: DialogueImageSource = { cardId, ...(slideIndex === undefined ? {} : { slideIndex }), purpose: "edit" };
          if (!dialogueImageSourceUrl(source, thread.data)) throw new Error("Выберите изображение или конкретный слайд.");
          session.setImageSource(source);
          setSelectedTool("image"); changeSetting("imageKind", "single");
          setSettingsExpanded(false); closePreviews();
          requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>("textarea.klio-aui-input")?.focus());
          return;
        }
        if (action.type === "klio.view_result") {
          if (isStandaloneImage(thread, card)) setPreviewImage({ card, threadId, pureImage: true });
          else setPreviewResult({ card, threadId });
          return;
        }
        if (action.type === "klio.edit") {
          closePreviews();
          setEditCard(card);
          setEditThreadId(threadId);
          setEditTitle(card.title);
          setEditBody(card.body);
          return;
        }
        if (action.type === "klio.open_image") {
          const index = Number(action.payload?.slideIndex);
          const src = Number.isInteger(index) && index >= 0 ? card.slides?.[index]?.imageUrl : undefined;
          if (card.imageUrl) { closeResult(); setPreviewImage({ card, threadId, pureImage: isStandaloneImage(thread, card), src }); }
          return;
        }
        if (["klio.image", "klio.topic_post", "klio.topic_article"].includes(action.type)) {
          const current = session.getSnapshot();
          if (current.selectedId !== threadId) return;
          setCardGeneration({ card, threadId, view: current.view, kind: action.type === "klio.image" ? "image" : "text", initial: {
            settings: cardGenerationDefaults(action.type, generationSettingsRef.current),
            useBrandContext: Boolean(props.brandId) && useBrandContext,
          } });
          closePreviews();
          return;
        }
        if (action.type === "klio.topic_generator") {
          await props.onGenerateTopic?.({ title: card.title, body: card.body, useBrandContext });
          closePreviews();
          return;
        }
        if (action.type === "klio.save" || action.type === "klio.publish") {
          const result = await mutate(thread, "save", { cardId: card.id });
          if (!mounted.current) return;
          if (result.generation) props.onSaved(result.generation);
          props.onUsage();
          if (action.type === "klio.publish" && result.generation) {
            const pureImage = isStandaloneImage(thread, card);
            closePreviews();
            props.onSchedule({
              generationId: result.generation.id,
              title: pureImage ? "" : result.generation.title,
              body: pureImage ? "" : result.generation.body,
              imageUrl: result.generation.imageUrl,
            });
          } else {
            setNotice("Сохранено в материалах");
            const updated = cardFrom(result.thread, cardId);
            if (updated) {
              setPreviewResult((current) => current?.threadId === threadId && current.card.id === cardId ? { ...current, card: updated } : current);
              setPreviewImage((current) => current?.threadId === threadId && current.card.id === cardId ? { ...current, card: updated } : current);
            }
          }
          await dialogue.fetchUpdates();
        }
      } catch (caught) {
        setError(
          caught instanceof Error
            ? caught.message
            : "Не удалось выполнить действие.",
        );
      } finally {
        operationLock.current = false;
        setActionBusy(false);
      }
    };

  async function confirmCardGeneration(choices: CardGenerationChoices) {
    const current = session.getSnapshot();
    if (!cardGeneration || current.selectedId !== cardGeneration.threadId || current.view !== cardGeneration.view)
      throw new Error("Диалог изменился. Откройте настройки у нужной карточки ещё раз.");
    if (operationLock.current || current.sending) throw new Error("Дождитесь завершения текущего действия.");
    operationLock.current = true; setActionBusy(true); setError(""); setNotice("");
    try {
      const request = cardGenerationRequest(cardGeneration.kind, cardGeneration.card, choices, { id: props.brandId, name: props.brandName, hasLogo: props.hasLogo });
      const sent = await session.send(request.text, request.options, request.options.useBrandContext ? beforeProfile : undefined);
      if (!sent) throw new Error(session.getSnapshot().error || "Не удалось начать генерацию. Попробуйте ещё раз.");
      if (!mounted.current) return true;
      // A material title is scoped to this card, never silently reused for a new scene.
      const nextSettings = choices.settings.imageTextMode === "title" ? { ...choices.settings, imageTextMode: "auto" } : choices.settings;
      generationSettingsRef.current = nextSettings;
      setGenerationSettings(nextSettings);
      setUseBrandContext(request.options.useBrandContext);
      setSelectedTool(cardGeneration.kind);
      setCardGeneration(null);
      return true;
    } finally { operationLock.current = false; if (mounted.current) setActionBusy(false); }
  }

  async function startNewThread() {
    if (operationLock.current || snapshot.sending) return;
    try {
      await dialogue.setThreadId(null);
      setSelectedTool(null);
      setSettingsExpanded(false);
      setError("");
      setNotice("");
      setRailOpen(false);
    } catch {
      setError("Не удалось открыть новый диалог. Попробуйте ещё раз.");
    }
  }

  async function openRecentThread(threadId?: string) {
    if (operationLock.current || snapshot.sending) return;
    try {
      if (threadId) await dialogue.setThreadId(threadId);
      else setHistoryOpen(true);
      setRailOpen(false);
      setError("");
      setNotice("");
    } catch {
      setError("Не удалось открыть диалог. Попробуйте ещё раз.");
    }
  }

  async function prepareThreadAction(action: ThreadAction, id: string) {
    if (operationLock.current) return;
    operationLock.current = true;
    setActionBusy(true); setError("");
    setRailOpen(false);
    try {
      // Capture the version shown in the confirmation. A later change in
      // another tab must not be silently overwritten or deleted.
      const thread = await loadThread(id);
      if (thread.status === "processing") throw new Error("Дождитесь ответа КЛИО, затем измените диалог.");
      setThreadAction({ action, thread });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Не удалось открыть диалог.");
    } finally { operationLock.current = false; setActionBusy(false); }
  }

  async function submitThreadAction(title: string) {
    if (!threadAction) return;
    const { action, thread } = threadAction;
    if (action === "rename") await mutate(thread, "rename", { title });
    else await readJson<{ deletedId: string }>(await fetch("/api/dialogue", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", id: thread.id, revision: thread.revision }),
    }));
    setThreadAction(null);
    setHistoryRevision((value) => value + 1);
    setNotice(action === "rename" ? "Название диалога сохранено" : "Диалог удалён. Сохранённые материалы остались доступны.");
    try {
      if (activeThreadRef.current === thread.id) {
        if (action === "delete") {
          try { localStorage.removeItem(storageKey); } catch { /* Storage can be disabled. */ }
          await dialogue.setThreadId(null);
        } else await dialogue.fetchUpdates();
      }
    } catch {
      setError("Изменения сохранены. Обновите страницу, чтобы обновить ленту диалога.");
    }
  }

  async function saveEdit() {
    if (!editCard || !editThreadId || operationLock.current) return;
    if (!editTitle.trim() || !editBody.trim()) {
      setError("Добавьте название и текст.");
      return;
    }
    operationLock.current = true;
    setActionBusy(true);
    setError("");
    try {
      const thread = await loadThread(editThreadId);
      const latest = cardFrom(thread, editCard.id);
      if (!latest || latest.title !== editCard.title || latest.body !== editCard.body || latest.imageUrl !== editCard.imageUrl) throw new Error("Материал изменён в другом окне. Скопируйте свои правки и откройте его заново.");
      await mutate(thread, "edit", {
        cardId: editCard.id,
        title: editTitle,
        body: editBody,
      });
      setEditCard(null);
      setEditThreadId("");
      setNotice("Изменения сохранены");
      await dialogue.fetchUpdates();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Не удалось сохранить изменения.",
      );
    } finally {
      operationLock.current = false;
      setActionBusy(false);
    }
  }

  const activeTool = selectedTool === "image" && generationSettings.imageKind === "carousel" ? "carousel" : selectedTool;
  function chooseTool(tool: string | null) {
    if (imageUploading) return;
    session.setImageSource(null);
    setSelectedTool(tool);
    if (tool === "image" || tool === "carousel") changeSetting("imageKind", tool === "carousel" ? "carousel" : "single");
    setSettingsExpanded(false);
  }

  return (
    <div
      ref={chatShellRef}
      className={`klio-chatkit-shell klio-glass klio-studio ${railOpen ? "rail-open" : ""}`}
      hidden={!props.visible}
    >
      <aside className="klio-chatkit-rail" aria-label="Разделы КЛИО">
        <div className="klio-chatkit-rail-head">
          <span className="klio-glass-rail-caption">Ваше пространство</span>
          {props.onRailToggle && <DialogueRailToggle collapsed={Boolean(props.railCollapsed)} onToggle={() => { setBrandMenuOpen(false); props.onRailToggle?.(); }}/>}
          <button className="klio-chatkit-close-rail icon-only-button"
            type="button"
            aria-label="Закрыть меню"
            onClick={() => setRailOpen(false)}
          >
            <X size={16} aria-hidden="true" strokeWidth={2.5}/>
          </button>
        </div>
        <button
          type="button"
          className="klio-chatkit-new"
          aria-label="Новый диалог" title="Новый диалог"
          disabled={snapshot.sending || actionBusy}
          onClick={() => void startNewThread()}
        >
          <span className="klio-glass-new-icon" aria-hidden="true"><Plus size={18}/></span><span className="klio-compact-label">Новый диалог</span>
        </button>
        <nav>
          <button type="button" aria-label="Мой бизнес" title="Мой бизнес" onClick={() => props.onNavigate("brand")}>
            <span className="klio-glass-nav-icon" aria-hidden="true"><Building2 size={18}/></span><span>Мой бизнес</span><ArrowUpRight className="klio-glass-nav-arrow" size={14} aria-hidden="true"/>
          </button>
          <button type="button" aria-label="Материалы" title="Материалы" onClick={() => props.onNavigate("history")}>
            <span className="klio-glass-nav-icon" aria-hidden="true"><FolderClosed size={18}/></span><span>Материалы</span><ArrowUpRight className="klio-glass-nav-arrow" size={14} aria-hidden="true"/>
          </button>
          <button
            type="button"
            onClick={() => props.onNavigate("publications")}
            aria-label="Публикации"
            title="Публикации"
          >
            <span className="klio-glass-nav-icon" aria-hidden="true"><CalendarDays size={18}/></span><span>Публикации</span><ArrowUpRight className="klio-glass-nav-arrow" size={14} aria-hidden="true"/>
          </button>
        </nav>
        <DialogueRecentThreads
          brandId={props.brandId}
          activeThreadId={activeThreadId}
          ready={chatReady}
          visible={props.visible}
          revision={historyRevision}
          onOpen={(id) => void openRecentThread(id)}
          onHistory={() => void openRecentThread()}
          onAction={(action, id) => void prepareThreadAction(action, id)}
        />
        <button type="button" className="klio-compact-history" aria-label="История диалогов" title="История диалогов" onClick={() => void openRecentThread()}><History size={19}/><span className="klio-compact-label">История диалогов</span></button>
        <div ref={brandMenu} className="klio-chatkit-brand">
          <span>Ваш бизнес</span>
          <div className="klio-chatkit-brand-select">
            <button
              type="button"
              aria-label="Выбрать бизнес"
              aria-expanded={brandMenuOpen}
              aria-controls={brandMenuOpen ? brandMenuId : undefined}
              aria-haspopup="listbox"
              disabled={snapshot.sending || actionBusy}
              onClick={() => setBrandMenuOpen((open) => !open)}
            >
              <i>{props.brandLogoUrl ? <span className="klio-chatkit-brand-logo" style={{ backgroundImage: `url("${props.brandLogoUrl}"), linear-gradient(145deg, #dce5f5 0%, #bfcee7 52%, #aebfdd 100%)` }} /> : (props.brandName || "Л").trim().charAt(0).toUpperCase()}</i>
              <span title={props.brandName || "Личное пространство"}>{props.brandName || "Личное пространство"}</span>
              <em className="icon-mark" aria-hidden="true"><ChevronDown size={12} aria-hidden="true"/></em>
            </button>
            {brandMenuOpen && <div id={brandMenuId} className="klio-chatkit-brand-options">
              {props.brands.length > 0 && <div role="listbox" aria-label="Выберите бизнес">
                {props.brands.map((brand) => <button type="button" role="option" aria-selected={brand.id === props.brandId} key={brand.id} onClick={() => {
                  setBrandMenuOpen(false);
                  props.onBrandChange(brand.id);
                }}>{brand.name}</button>)}
              </div>}
              <button type="button" onClick={() => { setBrandMenuOpen(false); props.onNavigate("brand"); }}>{props.brands.length ? "Управление бизнесами" : "Добавить бизнес"} →</button>
            </div>}
          </div>
        </div>
        <a className="klio-chatkit-account" href="/account" aria-label="Тариф и аккаунт" title="Тариф и аккаунт">
          <UserRound size={18}/><span>Тариф и аккаунт</span>
        </a>
      </aside>
      <button
        className="klio-chatkit-backdrop"
        type="button"
        aria-label="Закрыть меню"
        onClick={() => setRailOpen(false)}
      />
      <main className="klio-chatkit-main">
        <div className="klio-chatkit-toolbar">
        <button
          type="button"
          className="klio-chatkit-mobile-menu icon-only-button"
          aria-label="Открыть меню КЛИО"
          onClick={() => setRailOpen(true)}
        >
          <Menu size={16} aria-hidden="true"/>
        </button>
          <DialogueStudioBar brandName={props.brandName} brandId={props.brandId} brands={props.brands} disabled={snapshot.sending || actionBusy} tool={activeTool}
            onBrandChange={props.onBrandChange} onManageBrands={() => props.onNavigate("brand")} onNew={() => void startNewThread()} onTool={chooseTool}/>
          <div className="klio-chatkit-toolbar-spacer" />
          <DialogueResultsMenu
            key={activeThreadId || "new"}
            threadId={activeThreadId}
            ready={chatReady}
            visible={props.visible}
            revision={historyRevision}
            onOpen={(card) => {
              const target = document.getElementById(`klio-chat-card-${card.id}`);
              if (target) {
                target.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "center" });
                target.focus({ preventScroll: true });
              } else { void session.refresh(); setNotice("Обновляю результаты диалога. Выберите материал ещё раз."); }
            }}
          />
          <button className="klio-chatkit-history-button icon-only-button" type="button" aria-label="История диалогов" title="История диалогов" disabled={!chatReady} onClick={() => void openRecentThread()}>
            <History size={20} aria-hidden="true"/>
          </button>
          <DialogueStudioActions disabled={!chatReady} onHistory={() => void openRecentThread()} onPublications={() => props.onNavigate("publications")} onMaterials={() => props.onNavigate("history")} onBrand={() => props.onNavigate("brand")}/>
        </div>
        {(notice || error || snapshot.error) && (
          <div
            className={`klio-chatkit-toast ${error || snapshot.error ? "is-error" : ""}`}
            role={error || snapshot.error ? "alert" : "status"}
          >
            {error || snapshot.error || notice}
            {snapshot.error && snapshot.selectedId && <button type="button" onClick={() => void session.refresh()}>Обновить диалог</button>}
          </div>
        )}
        <DialogueAssistantThread key={snapshot.view} session={session} snapshot={snapshot} tool={activeTool} onTool={chooseTool} attachment={<DialogueImageAttachment key={snapshot.view} source={imageSource} url={imageSource ? dialogueImageSourceUrl(imageSource, snapshot.thread?.data) : ""} busy={imageUploading || actionBusy || snapshot.sending} onBusy={(busy) => setUpload({ view: snapshot.view, busy })} onChange={source => { session.setImageSource(source); if (source) { setSelectedTool("image"); changeSetting("imageKind", "single"); } }} />} onSend={sendText} busy={actionBusy || imageUploading} onAction={(type, cardId, slideIndex) => { if (activeThreadId) void handleWidgetAction({ type, payload: { threadId: activeThreadId, cardId, slideIndex } }); }} onProfile={(messageId) => void applyProfile(messageId)} options={
<div className="klio-chatkit-composer-options">

          <label className="klio-chatkit-brand-context">
            <input type="checkbox" role="switch" aria-label="Использовать профиль бренда" checked={useBrandContext} disabled={!props.brandId} onChange={(event) => setUseBrandContext(event.target.checked)} />
            <span>Профиль бренда</span>
            {useBrandContext && props.brandName && <strong title={props.brandName}>{props.brandName}</strong>}
          </label>
        {selectedTool && ["topics", "text", "image"].includes(selectedTool) && (
          <span style={{ display: "none" }} aria-hidden="true"><DialogueSettingsPopover open={settingsExpanded && props.visible} onOpenChange={setSettingsExpanded} title={selectedTool === "image" ? "Параметры изображения" : selectedTool === "topics" ? "Параметры тем" : "Параметры текста"}>
              {(selectedTool === "topics" || selectedTool === "text") && <ModuleSelect variant="chatkit" label="Формат" value={generationSettings.format} options={FORMAT_OPTIONS} onChange={(value) => changeSetting("format", value)} />}
              {selectedTool === "topics" && <ModuleSelect variant="chatkit" label="Количество тем" value={generationSettings.topicCount} options={TOPIC_COUNT_OPTIONS} onChange={(value) => changeSetting("topicCount", value)} />}
              {selectedTool === "text" && <>
                <ModuleSelect variant="chatkit" label="Авторская позиция" value={useBrandContext && props.brandId ? generationSettings.authorPosition || "brand" : generationSettings.authorPosition === "brand" ? "neutral" : generationSettings.authorPosition || "neutral"} options={AUTHOR_POSITION_OPTIONS.filter((option) => useBrandContext && props.brandId || option.value !== "brand")} onChange={(value) => changeSetting("authorPosition", value)} help="Определяет, от чьего лица будет написан текст. При включённом профиле по умолчанию КЛИО пишет от имени бренда." />
                <ModuleSelect variant="chatkit" label="Тон" value={generationSettings.tone} options={TONE_OPTIONS} onChange={(value) => changeSetting("tone", value)} />
                <ModuleSelect variant="chatkit" label="Объём" value={generationSettings.length} options={LENGTH_OPTIONS} onChange={(value) => changeSetting("length", value)} />
              </>}
              {selectedTool === "image" && <>
                <ModuleSelect variant="chatkit" label="Результат" value={generationSettings.imageKind} options={IMAGE_KIND_OPTIONS} onChange={(value) => changeSetting("imageKind", value)} />
                {generationSettings.imageKind === "carousel" && <>
                   <ModuleSelect variant="chatkit" label="Количество слайдов" value={generationSettings.carouselSlideCount} options={CAROUSEL_COUNT_OPTIONS} onChange={(value) => changeSetting("carouselSlideCount", value)} />
                   <ModuleSelect variant="chatkit" label="Шаблон карусели" value={generationSettings.carouselTemplate || "editorial"} options={CAROUSEL_TEMPLATE_OPTIONS.map(({ value, label }) => ({ value, label }))} onChange={(value) => changeSetting("carouselTemplate", value as GenerationSettings["carouselTemplate"])} />
                   <ModuleSelect variant="chatkit" label="Обозначение на слайдах" value={generationSettings.carouselIndicatorMode || "numbers"} options={[{ value: "numbers", label: `Номера · 01 / ${String(generationSettings.carouselSlideCount || "5").padStart(2, "0")}` }, { value: "dots", label: "Точки прогресса · ● ○ ○ ○ ○" }]} onChange={(value) => changeSetting("carouselIndicatorMode", value as GenerationSettings["carouselIndicatorMode"])} help="Метка появится внутри каждого изображения в одном и том же месте." />
                   <small>Первый слайд — обложка, дальше текстовые слайды. Один слайд — один материал из лимита.</small>
                </>}
                <ModuleSelect variant="chatkit" label="Стиль изображения" value={generationSettings.imageStyle || ""} options={IMAGE_STYLE_OPTIONS.map(({ value, label }) => ({ value, label }))} onChange={(value) => changeSetting("imageStyle", value)} />
                <ModuleSelect variant="chatkit" label="Ориентация" value={generationSettings.imageAspectRatio} options={IMAGE_ASPECT_OPTIONS} onChange={(value) => changeSetting("imageAspectRatio", value)} />
                <ModuleSelect variant="chatkit" label="Формат файла" value={generationSettings.imageOutputFormat} options={IMAGE_FORMAT_OPTIONS} onChange={(value) => changeSetting("imageOutputFormat", value)} />
                {props.hasLogo ? <label className="klio-chatkit-settings-logo"><SiteToggle checked={generationSettings.useLogo} onChange={(event) => changeSetting("useLogo", event.target.checked)} />Логотип на изображении</label> : <button type="button" className="klio-chatkit-settings-logo" onClick={() => props.onNavigate("brand")}>＋ Добавить логотип</button>}
                {generationSettings.imageKind !== "carousel" && <>
                  <ModuleSelect variant="chatkit" label="Текст на изображении" help="На обычной картинке надписи не будет, если вы не попросили о ней в описании. Для обложки статьи КЛИО может использовать её заголовок." value={generationSettings.imageTextMode || "auto"} options={IMAGE_TEXT_OPTIONS.filter(option => option.value !== "title")} onChange={value => changeSetting("imageTextMode", value)} />
                  {generationSettings.imageTextMode === "custom" && <label className="klio-image-text-setting">Текст для изображения<textarea rows={2} maxLength={200} value={generationSettings.imageText || ""} onChange={event => changeSetting("imageText", event.target.value)} /></label>}
                  {props.hasLogo && generationSettings.useLogo && <>
                    <ModuleSelect variant="chatkit" label="Размещение логотипа" help="Можно встроить знак в сцену, поставить его отдельно в углу или использовать оба способа." value={generationSettings.logoPlacement || "scene"} options={LOGO_PLACEMENT_OPTIONS} onChange={value => changeSetting("logoPlacement", value)} />
                    {(generationSettings.logoPlacement === "corner" || generationSettings.logoPlacement === "both") && <>
                      <ModuleSelect variant="chatkit" label="Угол для логотипа" value={generationSettings.logoPosition || "bottom-right"} options={LOGO_POSITION_OPTIONS} onChange={value => changeSetting("logoPosition", value)} />
                    </>}
                    <small>{generationSettings.logoPlacement === "both" ? "Один логотип станет частью сцены, второй будет отдельным знаком в выбранном углу." : generationSettings.logoPlacement === "corner" ? "Логотип будет отдельным небольшим знаком в выбранном углу." : "Логотип станет частью сцены."} Модель может немного изменить мелкие детали.</small>
                  </>}
                </>}
              </>}
          </DialogueSettingsPopover></span>
        )}
        <small className="klio-aui-quota" aria-hidden="true" style={{ display: "none" }}>
          {selectedTool === "topics" ? `Подбор тем: осталось ${props.researchRemaining ?? "—"} запусков`
            : selectedTool === "image" || selectedTool === "text" ? `Материалы: осталось ${props.generationsRemaining ?? "—"}${selectedTool === "image" && generationSettings.imageKind === "carousel" ? ` · на карусель нужно ${generationSettings.carouselSlideCount}` : ""}`
            : `Общение: осталось ${props.dialogueRemaining ?? "—"} ответов`}
        </small>
        </div>
        } />
        <DialogueStudioAgents tool={activeTool} onTool={(tool) => { chooseTool(tool); requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>(".klio-chatkit-shell .klio-aui-input")?.focus()); }}/>
        <DialogueStudioFiles brandName={props.brandName} brandLogoUrl={props.brandLogoUrl} onMaterials={() => props.onNavigate("history")} onBrand={() => props.onNavigate("brand")}/>
        <span className="klio-chatkit-thread-state" aria-live="polite">
          {actionBusy
            ? "Выполняем…"
            : activeThreadId
              ? ""
              : "Новый диалог"}
        </span>
      </main>
      {cardGeneration && props.visible && cardGeneration.view === snapshot.view && <DialogueCardGenerationDialog
        key={`${cardGeneration.threadId}:${cardGeneration.card.id}:${cardGeneration.kind}`}
        kind={cardGeneration.kind} title={cardGeneration.card.title} initial={cardGeneration.initial}
        brandName={props.brandName} hasBrand={Boolean(props.brandId)} hasLogo={props.hasLogo}
        remaining={props.generationsRemaining} onClose={() => setCardGeneration(null)} onSubmit={confirmCardGeneration}
      />}
      {editCard && (
        <DialogueModal title="Редактировать материал" busy={actionBusy} onClose={() => {
          if ((editTitle !== editCard.title || editBody !== editCard.body) && !window.confirm("Закрыть без сохранения правок?")) return;
          setEditCard(null); setEditThreadId("");
        }}>
          <div className="klio-aui-editor-fields">
            <label>
              <span>Заголовок</span>
              <input
                value={editTitle}
                onChange={(event) => setEditTitle(event.target.value)}
              />
            </label>
            <label>
              <span>Текст</span>
              <textarea
                rows={14}
                value={editBody}
                onChange={(event) => setEditBody(event.target.value)}
              />
            </label>
            <footer>
              {error && <p role="alert">{error}</p>}
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => {
                  if ((editTitle !== editCard.title || editBody !== editCard.body) && !window.confirm("Закрыть без сохранения правок?")) return;
                  setEditCard(null);
                  setEditThreadId("");
                }}
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void saveEdit()}
              >
                Сохранить
              </button>
            </footer>
          </div>
        </DialogueModal>
      )}
      {previewImage && props.visible && <ImageLightbox src={previewImage.src || previewImage.card.imageUrl} alt="Изображение из диалога" onClose={closeImage} actions={<DialogueResultActions card={previewImage.card} pureImage={previewImage.pureImage} busy={actionBusy} error={error} notice={notice} onAction={(type) => void handleWidgetAction({ type, payload: { threadId: previewImage.threadId, cardId: previewImage.card.id } })} />} />}
      {previewResult && props.visible && <DialogueResultPreview card={previewResult.card} onClose={closeResult} onImage={() => void handleWidgetAction({ type: "klio.open_image", payload: { threadId: previewResult.threadId, cardId: previewResult.card.id } })}
        actions={<DialogueResultActions card={previewResult.card} pureImage={false} busy={actionBusy} error={error} notice={notice} onAction={(type) => void handleWidgetAction({ type, payload: { threadId: previewResult.threadId, cardId: previewResult.card.id } })} />} />}
      {threadAction && props.visible && <DialogueThreadDialog key={`${threadAction.action}:${threadAction.thread.id}`} thread={threadAction.thread} action={threadAction.action} onClose={() => setThreadAction(null)} onSubmit={submitThreadAction} />}
      {historyOpen && props.visible && <DialogueHistory activeThreadId={activeThreadId || undefined} brandId={props.brandId} onClose={() => setHistoryOpen(false)} onOpen={(id) => { setHistoryOpen(false); void openRecentThread(id); }} />}
    </div>
  );
}

export function DialogueWorkspace(props: DialogueWorkspaceProps) {
  return <NativeWorkspace key={`${props.userKey}:${props.brandId || "personal"}`} {...props} />;
}
