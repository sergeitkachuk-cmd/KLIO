"use client";

import "./professional-workspace.css";
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode, TextareaHTMLAttributes } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Check, FileText, LayoutTemplate, Megaphone, MessageSquareText, Shuffle, UserRound, X, Minus, Plus, ChevronDown } from "lucide-react";
import { KbArcPicker, KbDial, KbDots, KbGauge, KbOrbit, KbRadar, KbRange, KbSignal } from "./kb-bento";
import { BufferedWorkspaceInput, WorkspaceInput, WorkspaceTextarea } from "./workspace-text-field";
import { BrandCreateDialog } from "./brand-create-dialog";
import { WorkspaceNews } from "./workspace-news";
import "./workspace-polish.css";
import { WorkspaceWritingGlow } from "./workspace-writing-glow";
import { DialogueRailToggle } from "./dialogue-rail-toggle";
import { NoirBreath, NoirDesk, NoirStage, WorkspaceIntro } from "./noir-desk";
import { WorkspaceBrandContext } from "./workspace-brand-context";
import { EditorialVisualCarousel } from "./editorial-visual-carousel";
import { KlioActivity } from "./klio-activity";
import { KlioTextManuscript, KlioRevisionCompare } from "./klio-text-desk";
import { ImageCreationFlow } from "./image-creation-flow";
import { ImageCanvasPreview } from "./image-canvas-preview";
import { DialogueMaterialGallery } from "./dialogue-material-gallery";
import { DialoguePublicationCalendar } from "./dialogue-publication-calendar";
import { DialogueWorkspace } from "./dialogue-workspace";
import { ContentPlanDeck } from "./content-plan-deck";
import { SiteToggle } from "./site-toggle";
import { ProfileField } from "./profile-field";
import { BrandProfileCanvas } from "./brand-profile-canvas";
import { BrandPhotoCard } from "./brand-photo-card";
import { createWorkspaceSaveQueue } from "./workspace-save-queue";
import { HelpTip } from "./help-tip";
import { ModuleSelect } from "./module-select";
import { IMAGE_STYLE_OPTIONS, IMAGE_TEXT_OPTIONS, LOGO_PLACEMENT_OPTIONS, LOGO_POSITION_OPTIONS } from "./dialogue-generation-settings";
import { CAROUSEL_TEMPLATE_OPTIONS, DEFAULT_CAROUSEL_TEMPLATE, MAX_CAROUSEL_SOURCE_CHARACTERS, type CarouselSlideIndicatorMode, type CarouselTemplateId } from "./carousel-templates";
import { PublicationImagePicker } from "./publication-image-picker";
import { ImageLightbox } from "./image-lightbox";
import ImageMaskEditor from "./image-mask-editor";
import { LandingImageShowcase } from "./landing-image-showcase";
import { startFeedbackSync } from "./feedback-sync";
import { FOUNDATION_FIELDS, VOICE_FIELDS, mergeProfileFill, missingVoiceFoundation } from "./brand-profile-fill";
import { russianGeoTree } from "./geo-data";
import { ADAPTATION_PLANS, TONE_PLANS } from "./content-plans";
import { publicationBodyWithSignature, publicationBodyWithoutTrailingSignature } from "./publication-signature";
import { PLAN_RULES, type PlanId } from "./plans";
import { BILLING_PERIODS, PLAN_PRICES, periodAmount, LAUNCH_DISCOUNT_PERCENT, type BillingPeriod } from "./billing-pricing";
import { KlioMark as KlioKMark } from "./klio-mark";
import "./workspace-noir.css";
import "./workspace-noir-light.css";
import "./workspace-mobile.css";

// startViewTransition isn't in every TS lib.dom.d.ts snapshot yet and
// isn't implemented in every browser either (Safari/Firefox caught up
// 2024-2025, but this still needs a runtime feature check, not just a
// type one) - toggleTheme below checks for it at call time and falls
// back to an instant theme switch when it's missing.
type DocumentWithViewTransition = Document & {
  startViewTransition?: (callback: () => void) => { ready: Promise<void>; finished: Promise<void> };
};

type Format = "seo" | "social" | "ads" | "landing";
type GenerationMode = "example" | "demo" | "ai";
type BrandTab = "foundation" | "voice";
type ProfileMode = "quick" | "expert";
type SemanticMode = "idle" | "demo" | "ai";
type AiConnection = "checking" | "connected" | "disconnected";
type CompetitorMode = "example" | "demo" | "ai";
type CompetitorFocusSource = "manual" | "semantics" | "brand";
type CompetitorMarketScope = "national" | "demand" | "brand";
type ContentPlanMode = "idle" | "demo" | "ai";
type WorkspaceModule = "start" | "brand" | "generator" | "images" | "semantics" | "competitors" | "content-plan" | "adaptation" | "history" | "publications";

const WORKSPACE_MODULE_STORAGE_KEY = "klio-workspace-active-module";
const MAX_IMAGE_UPLOAD_BYTES = 15 * 1024 * 1024;
const WORKSPACE_MODULES = new Set<WorkspaceModule>(["start", "brand", "generator", "images", "semantics", "competitors", "content-plan", "adaptation", "history", "publications"]);

function isWorkspaceModule(value: string | null): value is WorkspaceModule {
  return value !== null && WORKSPACE_MODULES.has(value as WorkspaceModule);
}
// Matches every sidebar/bottom-nav <a href="#..."> exactly - see the
// nav markup and openModule/the hash-sync effect below. Kept as one map
// instead of scattering the mapping across those three places.
const WORKSPACE_MODULE_HASH: Record<WorkspaceModule, string> = {
  start: "#start",
  brand: "#brand-profile",
  generator: "#generator",
  images: "#images",
  "content-plan": "#content-plan",
  adaptation: "#adaptation",
  semantics: "#semantics",
  competitors: "#competitors",
  publications: "#publications",
  history: "#history",
};
type ContentPlanStatus = "Запланировано" | "В работе" | "Готово";
const CONTENT_PLAN_STATUS_OPTIONS = [
  { value: "Запланировано", label: "Запланировано" },
  { value: "В работе", label: "В работе" },
  { value: "Готово", label: "Готово" },
];
type AdaptationGoal = keyof typeof ADAPTATION_PLANS;
type AdaptationMode = "example" | "demo" | "ai";

type SemanticGeo = { cityIds: string[] };

type LegacySemanticGeo = Record<"district" | "region" | "city", { enabled: boolean; value: string }>;

type GeoScope = {
  key: string;
  label: string;
  detail: string;
  cityIds: string[];
};

type SemanticKeyword = {
  id: string;
  phrase: string;
  cluster: string;
  intent: "Информационный" | "Коммерческий" | "Транзакционный" | "Смешанный" | "Навигационный";
  role: "Основной" | "Поддерживающий" | "Вопрос" | "Гео";
  relation: "Ядро" | "Синоним" | "Проблема" | "Решение" | "Смежный" | "Вопрос" | "Бренд" | "Гео";
  breadth: "Широкий" | "Средний" | "Узкий";
  recommended: boolean;
  note?: string;
  frequency?: number;
};

type SemanticResult = {
  primaryQuery: string;
  intent: {
    label: string;
    stage: string;
    summary: string;
  };
  suggestedTopic: string;
  recommendedLength: number;
  dataNote: string;
  keywords: SemanticKeyword[];
};

type CompetitorEntry = {
  id: string;
  label: string;
  url: string;
  origin?: "manual" | "ai";
  segment?: "industry_leader" | "regional_competitor" | "market_competitor";
  note?: string;
};

type CompetitorSerpItem = {
  rank: number;
  title: string;
  url: string;
  kind: "brand" | "competitor" | "aggregator" | "candidate" | "other";
};

type CompetitorCoverage = "strong" | "partial" | "missing" | "unknown";

type CompetitorSource = CompetitorEntry & {
  status: "loaded" | "unavailable" | "blocked" | "example";
};

type CompetitorTopic = {
  id: string;
  title: string;
  cluster: string;
  priority: "Высокий" | "Средний" | "Дополнительный";
  rationale: string;
  brandCoverage: CompetitorCoverage;
  brandEvidence?: string;
  coverage: Record<string, CompetitorCoverage>;
  coverageEvidence?: Record<string, string>;
  opportunity: string;
  recommended: boolean;
};

function isCompetitorArticleOpportunity(topic: CompetitorTopic) {
  const brandHasGap = topic.brandCoverage === "missing" || topic.brandCoverage === "partial";
  const competitorsCoverTopic = Object.values(topic.coverage).some((coverage) => coverage === "strong" || coverage === "partial");
  return brandHasGap && competitorsCoverTopic;
}

type CompetitorResult = {
  query: string;
  competitors: CompetitorSource[];
  topics: CompetitorTopic[];
  commonTopics: string[];
  gaps: string[];
  suggestedTitle: string;
  suggestedStructure: string[];
  dataNote: string;
};

type ContentPlanItem = {
  id: string;
  title: string;
  subtitle: string;
  cluster: string;
  format: "SEO‑статья" | "Экспертный разбор" | "FAQ" | "Сравнение" | "Кейс" | "Посадочная страница" | "Рекламный текст" | "Пост";
  intent: "Информационный" | "Коммерческий" | "Транзакционный" | "Смешанный" | "Навигационный";
  stage: "Знакомство" | "Выбор" | "Решение" | "Удержание";
  priority: "Высокий" | "Средний" | "Дополнительный";
  pillar: "продукт" | "экспертиза" | "аудитория" | "сервис" | "бренд";
  angle: string;
  objective: string;
  primaryKeyword: string;
  lsi: string[];
  audience: string;
  metaTitle: string;
  metaDescription: string;
  structure: string[];
  cta: string;
  evidenceNeeded: string[];
  sources: string[];
  status: ContentPlanStatus;
};

type ContentPlanResult = {
  query: string;
  items: ContentPlanItem[];
  clusters: string[];
  dataNote: string;
  researchSources?: Array<{ title: string; url: string }>;
};

type ContentPlanGoal = "mixed" | "seo" | "social" | "landing" | "ads";

type BrandProfile = {
  name: string;
  website: string;
  description: string;
  positioning: string;
  audience: string;
  advantages: string;
  products: string;
  services: string;
  proof: string;
  geography: string;
  vocabulary: string;
  cta: string;
  voice: string;
  restrictions: string;
  signature: string;
  prohibited: string;
  // Set only by uploadBrandBook() after a successful attach — see
  // api/brand/analyze-pdf/route.ts. brandBookKey is an opaque S3 object
  // key, never a fetchable URL directly (the object is private; see
  // api/brand/book/route.ts, the only thing that ever reads it back).
  brandBookFileName: string;
  brandBookKey: string;
  // Same private-S3-key pattern as the brand book above (see
  // api/brand/logo/route.ts) - lets image generation attach the real
  // logo (via OpenAI's edit endpoint) instead of the model inventing one
  // from the prompt alone (site owner: "чтобы он каждый раз сам не
  // придумывал логотип при генерации изображения").
  logoFileName: string;
  logoKey: string;
  photoKey: string;
  photoFileName: string;
};

type GeneratedMaterial = {
  title: string;
  body: string;
  subtitle: string;
  metaTitle: string;
  metaDescription: string;
  editorialComment: string;
};

type GenerationCoverage = {
  topic: string;
  subjectApplied: boolean;
  subjectSections: number;
  editorialFocusTotal: number;
  editorialFocusApplied: string[];
  editorialFocusMissing: string[];
  geographyApplied: string[];
  keywordTotal: number;
  keywordApplied: string[];
  keywordMissing: string[];
};

type AdaptedMaterial = GeneratedMaterial & {
  changes: string[];
};

type WorkspaceAccount = {
  planId: PlanId;
  planName: string;
  generationsUsed: number;
  generationLimit: number;
  generationsRemaining: number;
  researchUsed: number;
  researchLimit: number;
  researchRemaining: number;
  editorActionsUsed: number;
  editorActionLimit: number;
  editorActionsRemaining: number;
  dialogueActionsUsed: number;
  dialogueActionLimit: number;
  dialogueActionsRemaining: number;
  // Lifetime totals, never reset by the monthly/trial period rollover —
  // only used for the "Ваша статистика" bar. generationsUsed etc. above
  // stay period-scoped and keep driving the quota widgets (sidebar,
  // /account) exactly as before.
  lifetimeGenerationsUsed: number;
  lifetimeResearchUsed: number;
  lifetimeEditorActionsUsed: number;
  lifetimeDialogueActionsUsed: number;
  daysWithKlio: number;
  brandCount: number;
  brandLimit: number;
  seatLimit: 1;
  period: string;
  // Drives the launch-discount banner below .workspace-heading — see
  // accountSummary() in api/_lib/workspace-account.ts for the eligibility
  // rule (launch window still open, discount not already used).
  launchDiscountAvailable: boolean;
  // Own upload (served through /api/account/avatar) or an auto-captured
  // Yandex/VK photo - see accountSummary()'s own comment for which wins.
  // Null falls back to the initials circle, same as before this existed.
  avatarUrl: string | null;
};

// Mirrors a row of feedbackMessages (db/schema.ts) — one message in this
// visitor's own "Задать вопрос" thread, tagged by who sent it. Ordered
// oldest-first by the API (see api/feedback/route.ts's GET) for a
// Telegram-style top-to-bottom read.
type FeedbackMessageRecord = { id: string; sender: "client" | "admin" | "bot"; body: string; createdAt: string };

// Mirrors a row of announcements (db/schema.ts) — the opposite direction of
// FeedbackMessageRecord above (site owner writing to clients, not replying
// to their questions). One-way: no reply field, nothing to answer here.
type AnnouncementRecord = { id: string; message: string; createdAt: string };

type BrandWorkspaceSnapshot = {
  useBrand?: boolean;
  profileMode?: ProfileMode;
  semantics?: {
    query?: string;
    geo?: SemanticGeo;
    result?: SemanticResult;
    selectedIds?: string[];
    mode?: SemanticMode;
    needsRefresh?: boolean;
  };
  competitors?: {
    query?: string;
    focusSource?: CompetitorFocusSource;
    entries?: CompetitorEntry[];
    comment?: string;
    result?: CompetitorResult;
    selectedIds?: string[];
    mode?: CompetitorMode;
    needsRefresh?: boolean;
  };
  contentPlan?: {
    query?: string;
    count?: number;
    result?: ContentPlanResult;
    mode?: ContentPlanMode;
    needsRefresh?: boolean;
  };
  generator?: {
    format?: Format;
    topic?: string;
    keywords?: string;
    tone?: string;
    length?: number;
    customLength?: boolean;
    accent?: string;
    title?: string;
    body?: string;
    subtitle?: string;
    metaTitle?: string;
    metaDescription?: string;
    editorNote?: string;
    generationMode?: GenerationMode;
    coverage?: GenerationCoverage | null;
    useBrandContext?: boolean;
    useSemanticContext?: boolean;
    useCompetitorContext?: boolean;
  };
  adaptation?: {
    source?: string;
    goal?: AdaptationGoal;
    tone?: string;
    keywords?: string;
    instructions?: string;
    result?: AdaptedMaterial | null;
    mode?: AdaptationMode;
  };
};

type WorkspaceBrand = {
  id: string;
  name: string;
  website: string;
  profile: BrandProfile;
  workspace: BrandWorkspaceSnapshot;
  updatedAt: string;
};

type GenerationArchiveItem = {
  id: string;
  brandId: string | null;
  // Real archive rows can hold "external" too — a post added straight from
  // the Публикации calendar rather than generated by KLIO (see the
  // formatLabel special-case where this is displayed) — never a value the
  // generator itself produces, so it stays out of the narrower `Format`
  // union that drives the generator's own format picker.
  format: Format | "external";
  origin?: "generator" | "editor" | "manual";
  topic: string;
  title: string;
  body: string;
  subtitle: string;
  metaTitle: string;
  metaDescription: string;
  editorialComment: string;
  keywords: string;
  tone: string;
  targetLength: number;
  imageUrl: string;
  // Non-empty only for topic:"Карусель" - a JSON-serialized CarouselSlide[]
  // (see api/_lib/carousel.ts). imageUrl above already holds slide 1's own
  // URL for free thumbnail/lightbox/download reuse; this is the full set.
  slidesJson?: string;
  archivedAt: string | null;
  createdAt: string;
};

type CarouselSlide = { headline: string; subtext: string; imageUrl: string; templateId?: CarouselTemplateId; aspectRatio?: string };
type ImageGeneratorMode = "create" | "edit" | "carousel";

const IMAGE_FORMAT_PRESETS = [
  { id: "social-post", label: "Пост VK / Telegram", size: "1024x1024" },
  { id: "story", label: "Сторис", size: "1024x1824" },
  { id: "article-cover", label: "Обложка статьи", size: "1536x1024" },
  { id: "marketplace-card", label: "Карточка маркетплейса", size: "1024x1365" },
  { id: "banner", label: "Баннер", size: "1536x864" },
  { id: "landscape", label: "Альбомный", size: "1536x1024" },
  { id: "portrait", label: "Портретный", size: "1024x1536" },
] as const;

function isSupportedImageCanvasSize(value: string) {
  if (!value || value === "auto") return true;
  const match = /^(\d{3,4})x(\d{3,4})$/.exec(value);
  if (!match) return false;
  const width = Number(match[1]);
  const height = Number(match[2]);
  const ratio = Math.max(width, height) / Math.min(width, height);
  return width <= 3840 && height <= 3840
    && width * height >= 655_360 && width * height <= 8_294_400
    && ratio <= 3;
}

const IMAGE_EDIT_PRESETS: Array<{
  id: string;
  label: string;
  prompt: string;
  background?: "auto" | "transparent";
  requiresAdditionalReference?: boolean;
}> = [
  {
    id: "auto-correction",
    label: "Автокоррекция",
    prompt: "Сделай умеренную профессиональную цветокоррекцию исходной фотографии без изменения сюжета и композиции. Сначала оцени экспозицию главного объекта отдельно от фона. Если главный объект, лицо или кожа заметно темнее естественного из-за недостатка света, мягко осветли только глубокие тени и тёмные средние тона на главном объекте, лице, шее и руках. Не осветляй белые и уже светлые участки и не затемняй весь кадр ради сохранения деталей. Сохрани фактуру и градации в белой одежде, коже и других светлых объектах: яркие участки не должны становиться чисто белыми, плоскими или пересвеченными. Мягко выровняй светлые участки и убери локальные пересветы, особенно на воде, небе, одежде и других белых объектах, без сильного затемнения или осветления всего кадра. Сохрани естественные средние тона. Проверь баланс белого по нейтральным участкам и убери жёлтый или синий оттенок. Если в кадре есть человек, мягко выровняй освещение кожи и лица: ослабь глубокие и резкие тени, приглуши слишком яркие участки и блики, чтобы тон кожи был ровным и естественным без белёсых, серых, жёлтых или красных пятен. Не добавляй на лицо новые тени, не усиливай существующие и не повышай локальный контраст кожи. Сохрани естественный индивидуальный цвет кожи, черты лица, мягкий объём и настоящую текстуру без пластиковой ретуши. Удали цифровой и цветовой шум с сохранением текстур и мелких деталей. Если главный объект слегка мягкий, мутный или немного смазан, очень умеренно повысь только на нём локальную резкость, микроконтраст и читаемость деталей. Если объект уже резкий, не усиливай резкость. Сохрани естественные отдельные пряди волос, мелкие волоски, линию причёски и чистую границу волос с фоном; не склеивай волосы в гладкую массу, не размывай их и не дорисовывай новую причёску. Не дорисовывай отсутствующие детали, не меняй черты лица, форму и текстуры объекта, не создавай ореолы, двойные контуры, лишнее зерно или эффект перешарпа. Добавь чуть более сильное естественное размытие заднего плана с мягким боке, оставив главный объект, волосы и их края резкими; не размывай сам объект и не превращай фон в искусственную сплошную заливку. Не меняй лица, форму объектов, цвета предметов и исходную композицию.",
  },
  {
    id: "remove-background",
    label: "Убрать фон",
    prompt: "Аккуратно отдели главный объект от фона, убери фон полностью и сохрани чистые естественные края объекта. Не изменяй сам объект.",
    background: "transparent",
  },
  {
    id: "blur-background",
    label: "Размыть фон",
    prompt: "Размой фон с естественной глубиной резкости, оставь главный объект и его контуры резкими. Не меняй объект, лицо, одежду и композицию.",
  },
  {
    id: "denoise",
    label: "Убрать шум",
    prompt: "Убери цифровой шум и цветовой шум, сохрани мелкие детали, текстуры, естественную кожу и резкость исходного изображения.",
  },
  {
    id: "sharpen",
    label: "Повысить резкость",
    prompt: "Аккуратно повысь резкость и микроконтраст, восстанови читаемость деталей без ореолов, перешарпа и неестественной кожи.",
  },
  {
    id: "remove-object",
    label: "Убрать объект",
    prompt: "Удали объект, выделенный кистью, и естественно восстанови фон за ним. Остальные объекты, лица и композицию не изменяй.",
  },
  {
    id: "replace-sky",
    label: "Заменить небо",
    prompt: "Замени только небо на естественное выразительное небо, согласуй свет, цвет и отражения со сценой. Не меняй землю, здания, людей и основные объекты.",
  },
  {
    id: "studio-background",
    label: "Студийный фон",
    prompt: "Замени фон на чистый профессиональный студийный фон с мягким светом и естественной тенью. Сохрани объект, лицо, позу, одежду и пропорции без изменений.",
  },
  {
    id: "portrait-enhance",
    label: "Улучшить портрет",
    prompt: "Аккуратно улучши портрет: естественно выровняй тон кожи, свет и детализацию, убери мелкие технические дефекты. Сохрани лицо, возраст, мимику, черты и личность человека.",
  },
  {
    id: "restore-damage",
    label: "Восстановить область",
    prompt: "Восстанови повреждённую или испорченную область изображения, продолжив окружающие текстуры, линии и свет. Не меняй остальные части кадра.",
  },
  {
    id: "marketplace-prep",
    label: "Для маркетплейса",
    prompt: "Подготовь изображение товара для карточки маркетплейса: чистый нейтральный фон, товар полностью в кадре, ровный свет, высокая детализация и аккуратные края. Не меняй форму, цвет и маркировку товара.",
  },
  {
    id: "combine-references",
    label: "Объединить референсы",
    prompt: "Объедини объекты и визуальные элементы из прикреплённых изображений в одну цельную сцену. Используй первое изображение как основу, а второе как дополнительный референс. Сохрани узнаваемость объектов и естественные масштаб, свет и перспективу.",
    requiresAdditionalReference: true,
  },
];

function readCarouselSlides(value?: string): CarouselSlide[] {
  try {
    const parsed: unknown = JSON.parse(value || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is CarouselSlide => {
      if (!item || typeof item !== "object") return false;
      const slide = item as Partial<CarouselSlide>;
      return typeof slide.imageUrl === "string" && Boolean(slide.imageUrl.trim())
        && typeof slide.headline === "string" && typeof slide.subtext === "string";
    });
  } catch {
    return [];
  }
}

function isImageMaterial(item: Pick<GenerationArchiveItem, "topic">): boolean {
  return item.topic === "Изображение" || item.topic === "Карусель";
}

type SavedMaterialType = "semantics" | "competitors" | "content_plan";
type MaterialsFilter = "all" | "article" | "image" | "dialogue_topic" | "dialogue_note" | SavedMaterialType | "archived";
type MaterialsDateRange = "all" | "today" | "yesterday" | "week" | "month" | "lastMonth" | "quarter" | "year";

const MATERIALS_DATE_RANGE_OPTIONS: { value: MaterialsDateRange; label: string }[] = [
  { value: "all", label: "Все даты" },
  { value: "today", label: "Сегодня" },
  { value: "yesterday", label: "Вчера" },
  { value: "week", label: "Эта неделя" },
  { value: "month", label: "Этот месяц" },
  { value: "lastMonth", label: "Прошлый месяц" },
  { value: "quarter", label: "Этот квартал" },
  { value: "year", label: "Год" },
];

// Публикации' time field: <WorkspaceInput type="time">'s own dropdown is a native
// system widget with no CSS hook at all, but a single flat ModuleSelect
// covering every minute (or even a 30-minute-step compromise, tried and
// rejected — real feedback: too restrictive, 14:07 needs to be pickable)
// isn't the fix either. Two small ModuleSelects side by side — hour,
// minute — give every exact time while staying fully our own styled
// dropdown, same component already used for Стиль/Объём.
const PUBLICATION_HOUR_OPTIONS: { value: string; label: string }[] = Array.from({ length: 24 }, (_, hour) => {
  const value = String(hour).padStart(2, "0");
  return { value, label: value };
});
const PUBLICATION_MINUTE_OPTIONS: { value: string; label: string }[] = Array.from({ length: 60 }, (_, minute) => {
  const value = String(minute).padStart(2, "0");
  return { value, label: value };
});

function isWithinMaterialsDateRange(value: string, range: MaterialsDateRange): boolean {
  if (range === "all") return true;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return true;
  const now = new Date();
  const startOfDay = (source: Date) => new Date(source.getFullYear(), source.getMonth(), source.getDate());
  const today = startOfDay(now);
  const itemDay = startOfDay(date);

  if (range === "today") return itemDay.getTime() === today.getTime();
  if (range === "yesterday") {
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    return itemDay.getTime() === yesterday.getTime();
  }
  if (range === "week") {
    const offset = (today.getDay() + 6) % 7; // Monday-start week
    const monday = new Date(today);
    monday.setDate(monday.getDate() - offset);
    return itemDay.getTime() >= monday.getTime();
  }
  if (range === "month") return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  if (range === "lastMonth") {
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return date.getFullYear() === lastMonth.getFullYear() && date.getMonth() === lastMonth.getMonth();
  }
  if (range === "quarter") return date.getFullYear() === now.getFullYear() && Math.floor(date.getMonth() / 3) === Math.floor(now.getMonth() / 3);
  if (range === "year") return date.getFullYear() === now.getFullYear();
  return true;
}

type SavedWorkspaceMaterial = {
  id: string;
  brandId: string;
  type: SavedMaterialType;
  title: string;
  status: string;
  payload: Record<string, unknown>;
  groupId: string;
  versionNumber: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type ContentPlanReplacement = {
  sourceId: string;
  alternatives: ContentPlanItem[];
};

const defaultBrand: BrandProfile = {
  name: "Санаторий «Марциальные воды»",
  website: "marcwater.com",
  description: "Бальнеологический санаторий в Карелии, первый российский курорт. Лечение, реабилитация и восстановление круглый год.",
  positioning: "Исторический курорт с сильной медицинской базой, природными лечебными факторами и внимательным отношением к гостю.",
  audience: "Взрослые 35–70 лет: санаторное лечение, восстановление после нагрузки, профилактика и спокойный отдых в Карелии.",
  advantages: "Программа «Здоровый позвоночник»: бассейн, озонотерапия, подводное вытяжение позвоночника, ручной массаж, габозерские лечебные грязи и тренажёр Маркелова; курс программы «Здоровый позвоночник» — 13 суток; для программы требуется МРТ не старше одного года и полужёсткий корсет; марциальная железистая вода; габозерские лечебные грязи; медицинские специалисты; широкий набор процедур; историческое наследие первого российского курорта; природа Карелии.",
  products: "Санаторные путёвки и программы восстановления.",
  services: "Лечение, реабилитация, профилактика, процедуры и консультации специалистов.",
  proof: "Природные лечебные факторы, медицинские специалисты и условия программ — только после подтверждения профильными документами.",
  geography: "Карелия; территорию целевого спроса задавайте отдельно в семантике.",
  vocabulary: "восстановление; программа; консультация; процедуры; спокойный отдых",
  cta: "Узнать условия программы и получить консультацию.",
  voice: "Экспертно, понятно и доброжелательно. Сложное объяснять простыми словами, без канцеляризмов и рекламного давления.",
  restrictions: "Не обещать исцеление, не ставить диагнозы, не придумывать показания, цены, сроки и медицинские факты.",
  signature: "С заботой о вашем здоровье и отдыхе, санаторий «Марциальные воды» — первый российский курорт.",
  prohibited: "гарантированное исцеление; чудодейственный; лучший санаторий; уникальный результат; успейте любой ценой",
  brandBookFileName: "",
  brandBookKey: "",
  logoFileName: "",
  logoKey: "",
  photoKey: "",
  photoFileName: "",
};

// Demo data belongs only to the public example. A brand created in a real
// workspace must never inherit those facts or be saved as the user's data.
function emptyBrandProfile(name = "Мой бренд"): BrandProfile {
  return {
    name,
    website: "",
    description: "",
    positioning: "",
    audience: "",
    advantages: "",
    products: "",
    services: "",
    proof: "",
    geography: "",
    vocabulary: "",
    cta: "",
    voice: "",
    restrictions: "",
    signature: "",
    prohibited: "",
    brandBookFileName: "",
    brandBookKey: "",
    logoFileName: "",
    logoKey: "",
  photoKey: "",
  photoFileName: "",
  };
}

const defaultSemanticResult: SemanticResult = {
  primaryQuery: "",
  intent: {
    label: "",
    stage: "",
    summary: "",
  },
  suggestedTopic: "",
  recommendedLength: 8400,
  dataNote: "",
  keywords: [],
};

const defaultCompetitors: CompetitorEntry[] = [
  { id: "competitor-1", label: "Конкурент 1", url: "" },
  { id: "competitor-2", label: "Конкурент 2", url: "" },
  { id: "competitor-3", label: "Конкурент 3", url: "" },
];

const defaultCompetitorResult: CompetitorResult = {
  query: "санаторий для восстановления",
  competitors: [
    { id: "example-a", label: "Санаторий A", url: "Демонстрационная страница", status: "example" },
    { id: "example-b", label: "Санаторий B", url: "Демонстрационная страница", status: "example" },
    { id: "example-c", label: "Санаторий C", url: "Демонстрационная страница", status: "example" },
  ],
  topics: [
    {
      id: "choice",
      title: "Критерии выбора санатория",
      cluster: "Выбор",
      priority: "Высокий",
      rationale: "Напрямую отвечает на поисковый интент и помогает читателю сравнить варианты.",
      brandCoverage: "partial",
      coverage: { "example-a": "strong", "example-b": "partial", "example-c": "missing" },
      opportunity: "Собрать критерии в понятный чек‑лист и связать их с подтверждёнными фактами бренда.",
      recommended: true,
    },
    {
      id: "medical",
      title: "Медицинский профиль и специалисты",
      cluster: "Лечение",
      priority: "Высокий",
      rationale: "Показывает, соответствует ли предложение задаче восстановления.",
      brandCoverage: "strong",
      coverage: { "example-a": "strong", "example-b": "strong", "example-c": "partial" },
      opportunity: "Не перечислять всё подряд, а объяснить роль специалистов в выборе программы.",
      recommended: true,
    },
    {
      id: "program",
      title: "Состав программы и процедур",
      cluster: "Лечение",
      priority: "Высокий",
      rationale: "Одна из главных коммерческих тем перед бронированием.",
      brandCoverage: "partial",
      coverage: { "example-a": "strong", "example-b": "partial", "example-c": "strong" },
      opportunity: "Показать логику назначения процедур, не придумывая состав конкретной путёвки.",
      recommended: true,
    },
    {
      id: "nature",
      title: "Природные лечебные факторы",
      cluster: "Преимущества",
      priority: "Средний",
      rationale: "Помогает отличить курортное предложение от обычного размещения.",
      brandCoverage: "strong",
      coverage: { "example-a": "partial", "example-b": "missing", "example-c": "partial" },
      opportunity: "Раскрыть подтверждённые природные факторы как сильный смысловой акцент бренда.",
      recommended: true,
    },
    {
      id: "documents",
      title: "Документы и подготовка к поездке",
      cluster: "Подготовка",
      priority: "Средний",
      rationale: "Снимает практические вопросы и повышает полезность материала.",
      brandCoverage: "missing",
      coverage: { "example-a": "missing", "example-b": "partial", "example-c": "missing" },
      opportunity: "Свободная тема: добавить проверяемый список вопросов до бронирования.",
      recommended: true,
    },
    {
      id: "booking",
      title: "Стоимость и условия бронирования",
      cluster: "Решение",
      priority: "Средний",
      rationale: "Поддерживает коммерческую часть интента.",
      brandCoverage: "partial",
      coverage: { "example-a": "strong", "example-b": "strong", "example-c": "partial" },
      opportunity: "Указать только доступные условия или сформулировать вопросы для уточнения.",
      recommended: false,
    },
  ],
  commonTopics: ["Медицинский профиль", "Состав программы", "Условия бронирования"],
  gaps: ["Документы до поездки", "Логика выбора процедур", "Роль природных факторов"],
  suggestedTitle: "Как выбрать санаторий для восстановления: критерии и вопросы до бронирования",
  suggestedStructure: [
    "С какой цели начинается выбор",
    "Как проверить медицинский профиль",
    "Что важно узнать о программе",
    "Какие документы подготовить",
    "Что уточнить до бронирования",
  ],
  dataNote: "Сейчас показан демонстрационный пример. Добавьте 2–5 ссылок: КЛИО прочитает доступные страницы и отдельно отметит те, которые не удалось проверить.",
};

const emptyCompetitorResult: CompetitorResult = {
  query: "",
  competitors: [],
  topics: [],
  commonTopics: [],
  gaps: [],
  suggestedTitle: "Матрица появится после анализа",
  suggestedStructure: [],
  dataNote: "Добавьте 2–5 открытых страниц по текущей теме и запустите анализ.",
};

const emptyContentPlanResult: ContentPlanResult = {
  query: "",
  items: [],
  clusters: [],
  dataNote: "",
};

const geoCityId = (region: string, city: string) => `${region}::${city}`;
const geoRegionIndex = new Map(
  russianGeoTree.flatMap((district) => district.regions.map((region) => [region.name, { district: district.name, region }] as const)),
);
const geoDistrictIndex = new Map(russianGeoTree.map((district) => [district.name, district] as const));
const allGeoCityIds = new Set(
  russianGeoTree.flatMap((district) => district.regions.flatMap((region) => region.cities.map((city) => geoCityId(region.name, city)))),
);
const kareliaCityIds = geoRegionIndex.get("Республика Карелия")?.region.cities.map((city) => geoCityId("Республика Карелия", city)) ?? [];

const defaultSemanticGeo: SemanticGeo = { cityIds: kareliaCityIds };

function idsForRegion(regionName: string) {
  const region = geoRegionIndex.get(regionName)?.region;
  return region?.cities.map((city) => geoCityId(regionName, city)) ?? [];
}

function idsForDistrict(districtName: string) {
  const district = geoDistrictIndex.get(districtName);
  return district?.regions.flatMap((region) => region.cities.map((city) => geoCityId(region.name, city))) ?? [];
}

function geoSelectionState(selected: Set<string>, ids: string[]) {
  const count = ids.reduce((total, id) => total + (selected.has(id) ? 1 : 0), 0);
  return { checked: ids.length > 0 && count === ids.length, mixed: count > 0 && count < ids.length };
}

function semanticGeoScopes(geo: SemanticGeo): GeoScope[] {
  const selected = new Set(geo.cityIds.filter((id) => allGeoCityIds.has(id)));
  const scopes: GeoScope[] = [];

  for (const district of russianGeoTree) {
    const districtIds = idsForDistrict(district.name);
    const districtState = geoSelectionState(selected, districtIds);
    if (districtState.checked) {
      scopes.push({
        key: `district:${district.name}`,
        label: district.name,
        detail: `${district.regions.length} регионов`,
        cityIds: districtIds,
      });
      continue;
    }

    for (const region of district.regions) {
      const regionIds = idsForRegion(region.name);
      const regionState = geoSelectionState(selected, regionIds);
      if (regionState.checked) {
        scopes.push({
          key: `region:${region.name}`,
          label: region.name,
          detail: district.name.replace(" федеральный округ", " ФО"),
          cityIds: regionIds,
        });
        continue;
      }

      for (const city of region.cities) {
        const id = geoCityId(region.name, city);
        if (!selected.has(id)) continue;
        scopes.push({
          key: `city:${id}`,
          label: city,
          detail: region.name,
          cityIds: [id],
        });
      }
    }
  }

  return scopes;
}

function normalizeStoredGeo(value: unknown, fallbackRegion?: string): SemanticGeo {
  if (value && typeof value === "object" && Array.isArray((value as { cityIds?: unknown }).cityIds)) {
    const cityIds = (value as { cityIds: unknown[] }).cityIds
      .filter((id): id is string => typeof id === "string" && allGeoCityIds.has(id));
    return { cityIds: [...new Set(cityIds)] };
  }

  const legacy = value as Partial<LegacySemanticGeo> | null;
  const selected = new Set<string>();
  if (legacy?.district?.enabled) idsForDistrict(legacy.district.value).forEach((id) => selected.add(id));
  if (legacy?.region?.enabled) idsForRegion(legacy.region.value).forEach((id) => selected.add(id));
  if (legacy?.city?.enabled) {
    const preferredRegion = legacy.region?.value || fallbackRegion || "";
    const preferredId = geoCityId(preferredRegion, legacy.city.value);
    if (allGeoCityIds.has(preferredId)) selected.add(preferredId);
    else {
      const matchingId = [...allGeoCityIds].find((id) => id.endsWith(`::${legacy.city?.value}`));
      if (matchingId) selected.add(matchingId);
    }
  }
  if (!selected.size && fallbackRegion) idsForRegion(fallbackRegion).forEach((id) => selected.add(id));
  return selected.size ? { cityIds: [...selected] } : defaultSemanticGeo;
}

const adaptationGoalIds: AdaptationGoal[] = [
  "proofread", "clarity", "deepen", "rewrite", "shorten", "opening", "closing",
  "review", "social", "seo", "landing", "ads", "cold_email", "brand_voice", "change_tone",
];

const adaptationGoals: { id: AdaptationGoal; label: string; detail: string }[] = adaptationGoalIds
  .map((id) => ({ id, label: ADAPTATION_PLANS[id].title, detail: ADAPTATION_PLANS[id].detail }));

function isAdaptationGoal(value: unknown): value is AdaptationGoal {
  return typeof value === "string" && adaptationGoalIds.includes(value as AdaptationGoal);
}

const defaultAdaptationSource = `Как выбрать санаторий для восстановления

При выборе санатория многие смотрят прежде всего на стоимость путёвки и фотографии номеров. Однако для восстановления важно учитывать медицинский профиль здравницы, природные лечебные факторы, квалификацию специалистов и состав программы.

Санаторий «Марциальные воды» находится в Карелии и является первым российским курортом. Здесь используются марциальная железистая вода и габозерские лечебные грязи, работают медицинские специалисты, доступны программы лечения, профилактики и восстановления.

Перед бронированием стоит уточнить, какие документы потребуются, что входит в путёвку, как назначаются процедуры и можно ли скорректировать программу после консультации врача. Также имеют значение питание, расположение корпусов и продолжительность курса.`;

const legacyDefaultFields: Partial<Record<keyof BrandProfile, string>> = {
  description: "Первый российский курорт в Карелии. Бальнеологический санаторий с сильной медицинской базой, природными лечебными факторами и программами лечения, реабилитации и восстановления круглый год.",
  positioning: "Санаторий с историей и душой: опытный и заботливый хозяин помогает гостю подобрать понятный путь к лечению, восстановлению и спокойному отдыху в Карелии.",
  audience: "Взрослые 35–70 лет, которые выбирают санаторное лечение, восстановление после нагрузки, профилактические программы и спокойный отдых в Карелии.",
  voice: "Экспертно, понятно, доброжелательно и располагающе. Объяснять пользу без перегруженной медицинской терминологии. В финале уместна короткая фирменная подпись от санатория.",
  restrictions: "Не обещать гарантированное лечение или исцеление. Не ставить диагнозы. Не придумывать показания, цены, сроки программ и медицинские факты. Избегать канцеляризмов и агрессивных продаж.",
};

function migrateStoredBrand(profile: BrandProfile) {
  const migrated = { ...profile };
  (Object.keys(legacyDefaultFields) as Array<keyof BrandProfile>).forEach((field) => {
    if (profile[field] === legacyDefaultFields[field]) migrated[field] = defaultBrand[field];
  });
  return migrated;
}

const formats: { id: Format; label: string }[] = [
  { id: "seo", label: "SEO‑статья" },
  { id: "social", label: "Пост для соцсетей" },
  { id: "ads", label: "Рекламный текст" },
  { id: "landing", label: "Текст для сайта" },
];

// "external" is an internal format code (a post pasted straight into the
// Публикации calendar, or a standalone image - both bypass the generator,
// so neither has a real Format). Showing that raw code as a material's
// title/badge instead of resolving it here reads as a bug (site owner
// screenshot: a material's editor titled itself literally "external").
function materialFormatLabel(item: { format: string; topic: string }): string {
  if (item.topic === "Изображение") return "Изображение";
  if (item.topic === "Карусель") return "Карусель";
  if (item.topic === "Тема из диалога") return "Тема";
  if (item.topic === "Заметка из диалога") return "Заметка";
  if (item.topic === "Пост из диалога") return "Публикация";
  if (item.format === "external") return "Добавлено вручную";
  return formats.find((candidate) => candidate.id === item.format)?.label || item.format;
}

const styles = Object.keys(TONE_PLANS);

const lengthPresets: Record<Format, { value: number; label: string }[]> = {
  seo: [
    { value: 3500, label: "3 500 · заметка" },
    { value: 5600, label: "5 600 · краткая статья" },
    { value: 8400, label: "8 400 · стандарт" },
    { value: 12600, label: "12 600 · подробно" },
    { value: 17500, label: "17 500 · лонгрид" },
    { value: 28000, label: "28 000 · спецпроект" },
  ],
  social: [
    { value: 600, label: "600 · очень короткий" },
    // 1 000, not 1 050 — Telegram's caption limit for a post with an
    // attached image is 1 024 characters; 1 050 already guarantees an
    // overflow the moment the post carries a picture, defeating the
    // "оптимальный" label. 1 000 leaves headroom under that limit.
    { value: 1000, label: "1 000 · оптимальный" },
    { value: 2100, label: "2 100 · развёрнутый" },
    { value: 3500, label: "3 500 · экспертный" },
  ],
  ads: [
    { value: 350, label: "350 · короткий" },
    { value: 700, label: "700 · стандарт" },
    { value: 1400, label: "1 400 · подробно" },
    { value: 2100, label: "2 100 · серия тезисов" },
  ],
  landing: [
    { value: 2100, label: "2 100 · один блок" },
    { value: 3500, label: "3 500 · короткая страница" },
    { value: 5600, label: "5 600 · стандарт" },
    { value: 8400, label: "8 400 · подробно" },
    { value: 12600, label: "12 600 · большая страница" },
  ],
};

// Quick mode doesn't ask for a format up front (KLIO infers it from the
// free-text task), so its length picker can't key off lengthPresets[format]
// the way Advanced's "Объём" select does. A small format-agnostic scale
// covers the same range instead — "Автоматически" keeps today's behavior
// (server infers a target from the task) unchanged.
const QUICK_LENGTH_OPTIONS = [
  { value: "auto", label: "Автоматически" },
  { value: "600", label: "≈ 600 · короткий пост" },
  // Matches the "оптимальный" social-post default elsewhere (lengthPresets.social) —
  // Telegram's caption limit for a post with an image is 1 024 characters,
  // and this scale had nothing between 600 and 1 500 to fit under it.
  { value: "1000", label: "≈ 1 000 · пост с картинкой" },
  { value: "1500", label: "≈ 1 500 · пост или тезисы" },
  { value: "3500", label: "≈ 3 500 · статья" },
  { value: "6000", label: "≈ 6 000 · подробная статья" },
  { value: "10000", label: "≈ 10 000 · лонгрид" },
  { value: "custom", label: "Свой объём…" },
];

const defaultLengthByFormat: Record<Format, number> = {
  seo: 8400,
  social: 1000,
  ads: 700,
  landing: 3500,
};

// Контент-план works with its own, more editorial set of formats (SEO-
// статья, кейс, FAQ...); the generator only knows the four production
// formats above. Without this map, "В генератор" always sent every plan
// item — including social posts — in as an SEO article at 8 400 characters,
// which is unusable for a "Пост" item. Anything long-form-article-shaped
// maps to seo; every format with a direct generator equivalent maps
// straight to it.
const contentPlanFormatToGeneratorFormat: Record<ContentPlanItem["format"], Format> = {
  "SEO‑статья": "seo",
  "Экспертный разбор": "seo",
  FAQ: "seo",
  Сравнение: "seo",
  Кейс: "seo",
  "Посадочная страница": "landing",
  "Рекламный текст": "ads",
  Пост: "social",
};

// What the whole plan is *for* — sent to /api/content-plan so the AI
// strategist either balances formats across the funnel as before
// ("mixed") or sticks to one production format throughout, matching how
// the person actually intends to use the plan (e.g. filling an SMM
// calendar shouldn't hand back landing-page topics).
const CONTENT_PLAN_GOALS: { id: ContentPlanGoal; label: string; hint: string }[] = [
  { id: "social", label: "Посты для соцсетей", hint: "План только из постов — готово для SMM‑календаря." },
  { id: "seo", label: "SEO‑статьи", hint: "План только из статей для блога или сайта." },
  { id: "landing", label: "Посадочные страницы", hint: "План только из продающих лендингов." },
  { id: "ads", label: "Рекламные тексты", hint: "План только из коротких рекламных текстов." },
  { id: "mixed", label: "Смешанный", hint: "КЛИО сама балансирует форматы по этапам воронки — как раньше." },
];

const CONTENT_PLAN_GOAL_ICONS: Record<ContentPlanGoal, typeof FileText> = { social: MessageSquareText, seo: FileText, landing: LayoutTemplate, ads: Megaphone, mixed: Shuffle };

const sample: Record<Format, { title: string; body: string }> = {
  seo: {
    title: "Как выбрать санаторий для восстановления: практическое руководство",
    body: "Выбор санатория начинается не с фотографий номера, а с цели поездки. Восстановление после нагрузки, профилактика хронических состояний и реабилитация требуют разных программ — поэтому сначала стоит сопоставить медицинский профиль курорта со своими задачами.\n\nОбратите внимание на три блока: квалификацию специалистов, состав процедур и природные лечебные факторы. Сильная программа объединяет диагностику, дозированную нагрузку и отдых, а не предлагает одинаковый набор услуг каждому гостю.\n\nДо бронирования уточните, какие документы и результаты обследований понадобятся врачу. Это поможет использовать время поездки эффективнее и получить персональный план восстановления уже в первые дни.",
  },
  social: {
    title: "Отдых, после которого действительно больше сил",
    body: "Иногда организму нужен не насыщенный отпуск, а продуманная перезагрузка. Консультация врача, лечебные процедуры, прогулки и спокойный ритм помогают восстановить сон и вернуться к привычной жизни с новым ресурсом.\n\nВыберите программу под свою задачу — от короткого восстановительного курса до полноценного санаторного лечения.",
  },
  ads: {
    title: "Восстановление в Карелии — с программой под ваше здоровье",
    body: "Лечебные программы, природные факторы Карелии и сопровождение специалистов. Выберите продолжительность поездки и получите персональный план процедур. Узнайте свободные даты и рассчитайте стоимость отдыха.",
  },
  landing: {
    title: "Санаторное восстановление с вниманием к вашему состоянию",
    body: "Мы объединяем медицинскую экспертизу, природные лечебные ресурсы и спокойный ритм Карелии. Врач изучает ваши задачи и формирует индивидуальную программу процедур, чтобы каждый день поездки работал на результат.\n\nВыберите подходящее направление восстановления и получите предварительную консультацию специалиста.",
  },
};

const modules = [
  ["01", "Профиль компании", "Загрузите PDF, описание бизнеса, скриншоты сайта и примеры текстов. КЛИО определит аудиторию, сильные стороны, услуги и тон коммуникации — все материалы будут звучать как ваш бренд."],
  ["02", "Поисковые запросы", "Введите тему и географию. КЛИО найдёт реальные запросы, подскажет самые перспективные направления для статей и не даст смешать разные темы в одном тексте."],
  ["03", "Анализ конкурентов · по желанию", "Необязательный углублённый режим для SEO‑задач: добавьте 2–5 прямых страниц, найдите смысловые пробелы и при необходимости передайте выбранные выводы в дополнительный акцент материала."],
  ["04", "Готовая статья по ключам", "Выберите ключевые слова, объём и стиль. Сервис подготовит цельный материал с SEO‑заголовком, метаописанием, подзаголовками и естественным распределением семантики."],
  ["05", "План статей", "Получите понятную очередь тем для сайта. КЛИО сама разделит их по задачам читателей: выберите нужную тему — и отправьте её в генератор статьи."],
  ["06", "Редакторы КЛИО", "15 редакторских режимов: от вычитки и ясности до содержательного углубления темы, SEO‑пересборки, адаптации под голос бренда и смены интонации."],
];

// Teaser cards for the workspace's "Начните здесь" tab — same six modules
// as the sidebar nav, described in plain language. Cards only describe and
// link to a module (openModule); they never render the module itself, per
// explicit feedback that this tab must stay a guide, not another module.
const WORKSPACE_MODULE_GUIDE: Array<{
  id: "generator" | "brand" | "semantics" | "competitors" | "content-plan" | "adaptation" | "publications";
  // "+" is a sentinel, not a real step marker to display — only
  // "generator" has an actual sequence number ("01"); every other card
  // renders no badge at all (see the "+" !== check at the map call
  // below) rather than a "+" nobody could read a meaning into.
  step: string;
  title: string;
  text: string;
  cta: string;
}> = [
  // Same order as the sidebar nav (brand -> generator -> content-plan ->
  // adaptation -> semantics -> competitors -> publications), not the old
  // required-first/optional-after grouping - the sidebar is what people
  // actually navigate by, so the cards should read the same way.
  { id: "brand", step: "+", title: "Профиль бренда", text: "Один раз опишите компанию: аудиторию, сильные стороны и тон общения. Пока профиль включён, КЛИО учитывает его в каждой новой генерации.", cta: "Заполнить профиль" },
  { id: "generator", step: "01", title: "Генератор текстов", text: "Укажите тему и ключевые слова — КЛИО подготовит черновик с заголовком, метаописанием и подзаголовками. Профиль бренда можно подключить, но он не обязателен.", cta: "Написать материал" },
  { id: "content-plan", step: "+", title: "Контент‑план", text: "Соберите очередь тем для публикаций. Семантика и анализ конкурентов необязательны, но помогут точнее выбрать темы. Любую строку можно сразу отправить в генератор.", cta: "Собрать план" },
  { id: "adaptation", step: "+", title: "Редакторы КЛИО", text: "Улучшайте готовый текст: проверьте ошибки, измените тон, адаптируйте под площадку или пересоберите материал для SEO. Подойдёт новый текст или материал из архива.", cta: "Открыть редакторы" },
  { id: "semantics", step: "+", title: "Семантика", text: "Введите тему и географию — КЛИО найдёт реальные поисковые запросы и сгруппирует их по смыслу. Так каждая статья будет отвечать на один понятный запрос читателя.", cta: "Найти запросы" },
  { id: "competitors", step: "+", title: "Анализ конкурентов", text: "КЛИО может сама подобрать лидеров отрасли и ближайших конкурентов по вашей теме и географии. Вы также можете добавить нужные сайты вручную. Затем сервис покажет, какие темы уже раскрыты и где ваш материал может быть полезнее.", cta: "Подобрать конкурентов" },
  { id: "publications", step: "+", title: "Публикации", text: "Ставьте готовый материал в календарь на нужную дату и время. Telegram публикует текст и изображения; VK временно публикует только текст.", cta: "Открыть календарь" },
];

const WORKSPACE_USE_CASES = [
  { kind: "Задача", id: "content-plan", task: "Нужно регулярно публиковаться, но темы заканчиваются", solution: "Соберёт контент-план с темами под задачи читателя — выберите любую и сразу отправьте в генератор.", cta: "Собрать план" },
  { kind: "Задача", id: "generator", task: "Нужно быстро подготовить материал для сайта", solution: "Создаст цельный черновик с SEO-заголовком, метаописанием и структурой — от темы и ключевых слов.", cta: "Написать материал" },
  { kind: "Задача", id: "adaptation", task: "Есть черновик, который хочется сделать сильнее", solution: "Проверит текст, настроит тон, адаптирует под площадку или пересоберёт его для SEO.", cta: "Открыть редакторы" },
  { kind: "Задача", id: "brand", task: "Тексты должны звучать узнаваемо, как ваш бренд", solution: "Поможет описать аудиторию, сильные стороны и тон общения, чтобы учитывать их в новых материалах.", cta: "Заполнить профиль" },
  { kind: "Задача", id: "semantics", task: "Нужно понять, что именно ищут будущие клиенты", solution: "Соберёт поисковые запросы по теме и географии, сгруппирует их по смыслу и поможет выбрать фокус статьи.", cta: "Найти запросы" },
  { kind: "Задача", id: "competitors", task: "Хочется найти свободный угол в теме, а не повторять конкурентов", solution: "Покажет, какие темы уже раскрыты у конкурентов и где ваш материал может быть полезнее читателю.", cta: "Посмотреть конкурентов" },
  { kind: "Совет", id: "content-plan", task: "Хотите точнее получить результат контент-плана?", solution: "Заполните поле «Тема или фокус»: например, укажите услугу, сезонную кампанию или нужную аудиторию. Так КЛИО сделает акцент именно на этом.", cta: "Уточнить фокус" },
  { kind: "Совет", id: "generator", task: "В режиме «Одним запросом» достаточно описать задачу своими словами", solution: "Расскажите КЛИО, какой материал вам нужен. Если хотите задать формат, ключи и стиль отдельно, выберите «По полям».", cta: "Открыть генератор" },
  { kind: "Совет", id: "brand", task: "Не хотите заполнять профиль бренда вручную?", solution: "Впишите адрес сайта и нажмите «Заполнить по сайту с КЛИО». КЛИО предложит основу профиля, а вам останется проверить и дополнить важные детали.", cta: "Заполнить по сайту" },
] as const;

// Rotates on the "Начните здесь" tab (see tipIndex below) — short,
// practical notes on copywriting/SMM, in KLIO's own voice. Not tied to any
// account data, just a changing point of interest on an otherwise static
// overview tab.
const KLIO_TIPS = [
  "Заголовок решает, откроют ли текст. Формулируйте его как ответ на конкретный вопрос читателя, а не как красивую метафору.",
  "Первый абзац — это не разгон, а обещание. Скажите в нём, что человек получит, если дочитает до конца.",
  "В соцсетях короткое предложение работает лучше длинного — особенно первое, до кнопки «Ещё».",
  "Конкретные цифры и факты убеждают сильнее, чем «лучший» и «уникальный». Замените эпитет на пример.",
  "Один текст — одна мысль. Если тема расползается на две-три, значит, это уже два-три материала.",
  "Призыв к действию должен говорить, что делать дальше, а не просто «узнать больше».",
  "Пишите так, будто отвечаете одному конкретному клиенту, а не всей аудитории сразу — так текст звучит честнее.",
  "Экспертность видна не в терминах, а в деталях: один конкретный кейс убеждает больше, чем общее утверждение.",
  "Прочитайте текст вслух перед публикацией — если фраза не звучит в разговоре, она вряд ли сработает в посте.",
  "Хороший SEO‑текст сначала отвечает на вопрос человека и только потом — на алгоритм поиска.",
  "Не обещайте в заголовке то, чего нет в тексте — это самая частая причина, по которой читатель уходит на середине.",
  "Разбивайте длинные абзацы: в ленте и в поиске побеждает текст, который легко просматривается за пару секунд.",
];

// Alternates with KLIO_TIPS on the same "Начните здесь" rotator (see
// tipIndex below) — warmer and less actionable on purpose, so the two
// pools read as two different registers of the same voice, not one flat
// list of advice.
const KLIO_INSPIRATION = [
  "Каждый бренд — это история, которая ждёт своего рассказчика. Сегодня эта роль ваша.",
  "Хороший текст не кричит громче других — он звучит точнее и оттого запоминается.",
  "Слова, подобранные с заботой, работают дольше, чем любая реклама.",
  "Ваш голос уникален — задача не заглушить его правилами, а помочь ему прозвучать яснее.",
  "Лучшие бренды не продают — они рассказывают, во что стоит поверить.",
  "Одна честная история стоит десяти громких обещаний.",
  "Аудитория запоминает не факты, а то, как вы заставили её почувствовать себя рядом с брендом.",
  "Мастерство — это не талант с рождения, а тексты, доведённые до ясности раз за разом.",
  "Смысл важнее объёма: короткая точная мысль живёт дольше длинного текста ни о чём.",
  "Ваша экспертиза уже готова стать историей — осталось её рассказать.",
];

const landingUseCases = [
  {
    number: "01", label: "Для сайта", title: "Запустить раздел статей, который приводит новых посетителей",
    text: "Не нужно придумывать десятки тем вручную. КЛИО находит, что люди ищут по вашей теме, и превращает это в понятную очередь публикаций.",
    result: "План статей, где каждая тема отвечает на отдельный вопрос потенциального клиента.",
    preview: ["Поисковые запросы", "восстановление в санатории", "программы оздоровления", "отдых с лечением"],
    steps: [["Опишите услугу или тему", "Например: «санаторий для восстановления» или «ремонт квартир под ключ»."], ["Нажмите «Найти темы»", "КЛИО покажет реальные запросы и выделит направления для новой аудитории."], ["Получите план статей", "Сервис сам разложит найденные темы по отдельным будущим публикациям."], ["Выберите тему и создайте статью", "В генератор попадут только запросы, нужные именно для неё."]],
    href: "/workspace#semantics", cta: "Собрать план статей",
  },
  {
    number: "02", label: "Для поиска", title: "Привлекать людей, которые ещё не знают ваш бренд",
    text: "КЛИО помогает увидеть не только запросы с названием компании, но и более широкие темы, по которым вас могут найти будущие клиенты.",
    result: "Приоритетные темы для новой аудитории — от первого интереса до выбора решения.",
    preview: ["Новая аудитория", "как выбрать санаторий", "санаторий для восстановления", "отдых и оздоровление"],
    steps: [["Укажите тему и рынок", "Выберите всю Россию, регион или город, где хотите находить клиентов."], ["Посмотрите направления", "КЛИО отделит запросы про бренд от тем для роста новой аудитории."], ["Возьмите подходящую тему", "Сервис подскажет главный запрос и близкие формулировки."], ["Опубликуйте полезный ответ", "Статья будет отвечать на вопрос читателя, а не повторять ключевые слова."]],
    href: "/workspace#semantics", cta: "Найти темы для роста",
  },
  {
    number: "03", label: "Без рутины", title: "Регулярно выпускать статьи без редактора в штате",
    text: "Контент‑план — это не отчёт. Это очередь публикаций: откройте следующую тему, получите черновик и доведите его до своего голоса.",
    result: "Готовая тема, структура, запросы и подсказки по фактам вместо чистого листа.",
    preview: ["План статей", "Как выбрать программу", "Что взять с собой", "Восстановление после нагрузки"],
    steps: [["Соберите план", "Начните с найденных запросов или с общего плана по профилю компании."], ["Отметьте следующую тему", "У каждой темы есть цель, аудитория и короткий план."], ["Нажмите «В генератор»", "КЛИО заполнит тему, структуру и подходящие запросы автоматически."], ["Проверьте и сохраните", "Добавьте факты компании и сохраните готовый материал."]],
    href: "/workspace#content-plan", cta: "Открыть план статей",
  },
  {
    number: "04", label: "Для готового текста", title: "Превратить черновик в понятный материал для сайта",
    text: "Есть текст от сотрудника, подрядчика или ИИ? Не начинайте заново: загрузите его в КЛИО и выберите нужный результат.",
    result: "Более ясный текст, адаптированный для сайта, поиска или социальных сетей.",
    preview: ["Редактор КЛИО", "Сделать понятнее", "Подготовить для поиска", "Адаптировать для сайта"],
    steps: [["Вставьте текст", "Подойдёт черновик, старая статья или описание услуги."], ["Выберите изменение", "Например: сделать понятнее, сократить или подготовить для поиска."], ["Получите новую версию", "КЛИО сохранит смысл и предложит переработанный материал."], ["Сравните и используйте", "Добавьте свои факты и отправьте текст на сайт."]],
    href: "/workspace#adaptation", cta: "Открыть редактор",
  },
];

const audiences = [
  {
    number: "01",
    title: "Владельцам бизнеса",
    text: "Чтобы регулярно выходить в поиск и соцсети без отдельной редакции: КЛИО превращает задачи бизнеса в готовые материалы с единым голосом бренда.",
    result: "Системный контент без расширения штата",
  },
  {
    number: "02",
    title: "Маркетологам",
    text: "Чтобы связать семантику, анализ конкурентов, контент‑план и производство текстов в одном управляемом процессе.",
    result: "От поискового спроса — к публикации",
  },
  {
    number: "03",
    title: "Экспертам и авторам",
    text: "Чтобы масштабировать собственную экспертизу, сохраняя интонацию, фактуру и узнаваемый авторский стиль.",
    result: "Ваши идеи звучат как ваши",
  },
  {
    number: "04",
    title: "Агентствам",
    text: "Чтобы вести несколько брендов, согласовывать материалы с клиентами и выпускать больше контента без потери качества.",
    result: "Больше проектов в одной редакции",
  },
];

const faq = [
  {
    question: "КЛИО просто генерирует текст по одному запросу?",
    answer: "Нет. Платформа учитывает профиль компании, выбранные ключи, материалы конкурентов, формат и голос бренда, а если подключена семантика — ещё и подтверждённый поисковый спрос. Поэтому результат формируется как редакционный материал под конкретную бизнес‑задачу, а не текст по одному запросу.",
  },
  {
    question: "Можно ли редактировать готовый материал?",
    answer: "Да. Заголовок и основной текст доступны для редактирования прямо в рабочем поле. Поле автоматически увеличивается по мере добавления текста, а после правок материал можно скопировать или экспортировать.",
  },
  {
    question: "Служебный комментарий копируется вместе со статьёй?",
    answer: "Нет. Параметры генерации и редакционный комментарий находятся в отдельном блоке и не входят в текст при копировании.",
  },
  {
    question: "Подходит ли сервис для нескольких компаний?",
    answer: "Да. Тариф «Профи» поддерживает до 5 брендов, «Агентство» — до 10. Статьи, семантика, планы и конкурентные исследования каждого бренда хранятся в его собственном разделе «Материалы». На всех тарифах предусмотрен доступ одного пользователя.",
  },
  {
    question: "Как расходуются лимиты?",
    answer: "Создание статьи, поста, рекламы или текста для сайта расходует один материал. Семантика, контент‑план и анализ конкурентов расходуют по одному исследованию. AI‑доработка текста или пакетная замена до пяти тем расходует одно редакторское действие. Ручные правки, сохранение, открытие, копирование и экспорт бесплатны.",
  },
  {
    question: "Можно ли начать без готового семантического ядра?",
    answer: "Да. Достаточно указать тему или основной запрос. КЛИО поможет собрать связанные поисковые фразы, понять задачу читателя и использовать выбранные запросы в материале. Точные показатели спроса появляются только при подключённом поисковом источнике.",
  },
];

// Prices themselves come from PLAN_PRICES (billing-pricing.ts) — the same
// source the account cabinet and /invoice use — so this marketing copy can
// never drift from what a customer is actually charged there. The limit
// numbers used to be a separate hand-typed string here that could silently
// drift from PLAN_RULES (app/plans.ts), the numbers actually enforced —
// found during the 2026-09-20 quota rework, alongside adding the dialogue
// pool that wasn't mentioned here at all before. Built from PLAN_RULES
// directly now; only the landing-page-only fields (description, features)
// stay hand-written here.
const formatPlanLimit = (value: number) => value.toLocaleString("ru-RU");
const planLimitSummary = (rule: (typeof PLAN_RULES)[PlanId]) =>
  `${formatPlanLimit(rule.generationLimit)} материалов · ${formatPlanLimit(rule.researchLimit)} исследований · ${formatPlanLimit(rule.editorActionLimit)} AI‑правок · ${formatPlanLimit(rule.dialogueActionLimit)} диалоговых ответов`;
const pricing = [
  {
    name: PLAN_PRICES.start.name,
    description: "Для эксперта и небольшого проекта",
    monthly: PLAN_PRICES.start.monthly,
    yearly: PLAN_PRICES.start.yearly,
    limit: planLimitSummary(PLAN_RULES.start),
    planId: "start" as PlanId,
    features: ["Все форматы контента: тексты, изображения и карусели", "Автопубликации", "Диалог с ИИ на любые вопросы", "1 профиль бренда", "1 пользователь", "Семантика, контент‑план и конкуренты", "Редакторы КЛИО, материалы и экспорт"],
  },
  {
    name: PLAN_PRICES.pro.name,
    description: "Для маркетолога и контент‑команды",
    monthly: PLAN_PRICES.pro.monthly,
    yearly: PLAN_PRICES.pro.yearly,
    limit: planLimitSummary(PLAN_RULES.pro),
    planId: "pro" as PlanId,
    features: ["Все форматы контента: тексты, изображения и карусели", "Автопубликации", "Диалог с ИИ на любые вопросы", "5 профилей бренда", "1 пользователь", "Семантика, контент‑план и конкуренты", "Редакторы КЛИО, материалы и экспорт"],
  },
  {
    name: PLAN_PRICES.agency.name,
    description: "Для нескольких клиентов и процессов",
    monthly: PLAN_PRICES.agency.monthly,
    yearly: PLAN_PRICES.agency.yearly,
    planId: "agency" as PlanId,
    limit: planLimitSummary(PLAN_RULES.agency),
    features: ["Все форматы контента: тексты, изображения и карусели", "Автопубликации", "Диалог с ИИ на любые вопросы", "10 профилей бренда", "1 пользователь", "Семантика, контент‑план и конкуренты", "Редакторы КЛИО, материалы и экспорт"],
    popular: true,
  },
];

// Short labels for the 4-way billing-period toggle — BILLING_PERIODS'
// own .label ("3 месяца", "12 месяцев"...) reads fine as a single dropdown
// option (see account/billing-actions.tsx) but is too wide for four
// side-by-side segments here.
const BILLING_TOGGLE_LABELS: Record<BillingPeriod, string> = {
  monthly: "Месяц",
  quarterly: "3 мес",
  halfyear: "6 мес",
  annual: "Год",
};

const marqueeItems = ["SEO‑СТАТЬИ", "ПОСТЫ", "РЕКЛАМА", "КОНТЕНТ‑ПЛАН", "АНАЛИЗ КОНКУРЕНТОВ", "ПРОФИЛЬ БРЕНДА"];

// Cycle spans ~9s (6 steps × 1.8s) before landing on the last, open-ended
// label — long enough that a quick post/ad generation shows real
// progression instead of jumping straight to "still working", but short
// enough that a long SEO article (which can run a websearch-backed
// generation plus a synchronous correction pass — a minute or more) settles
// on a plausible "still working" message rather than looking frozen at an
// earlier, now-stale step. See the indeterminate progress-bar animation
// next to its usage for the same problem on the visual side.
const busySteps = ["Изучаю профиль бренда", "Ищу актуальные факты", "Проектируем структуру", "Собираю черновик", "Проверяю ключи и объём", "Дорабатываем детали"];

const competitorCoverageMeta: Record<CompetitorCoverage, { label: string }> = {
  strong: { label: "Раскрыто" },
  partial: { label: "Частично" },
  missing: { label: "Не найдено" },
  unknown: { label: "Не проверено" },
};

function normalizeForSearch(value: string) {
  return value.toLocaleLowerCase("ru-RU").replace(/ё/g, "е").replace(/\s+/g, " ");
}

function uniqueText(values: string[]) {
  return values.filter((item, index, all) => {
    const normalized = normalizeForSearch(item.trim());
    return normalized && all.findIndex((candidate) => normalizeForSearch(candidate.trim()) === normalized) === index;
  });
}

function compactUrl(value: string) {
  if (!/^https?:/i.test(value)) return value;
  try {
    const url = new URL(value);
    return `${url.hostname}${url.pathname === "/" ? "" : url.pathname}`;
  } catch {
    return value;
  }
}

function brandComparisonTheme(brand: BrandProfile) {
  const category = (brand.description || brand.positioning)
    .split(/[.!?\n]/)
    .map((item) => item.trim())
    .find(Boolean) || "";
  return category ? `${brand.name}: ${category}`.slice(0, 260) : brand.name.slice(0, 260);
}

function comparableUrl(value: string) {
  try {
    const url = new URL(value.trim());
    url.hash = "";
    return `${url.hostname.replace(/^www\./, "")}${url.pathname.replace(/\/$/, "")}`.toLocaleLowerCase("ru-RU");
  } catch {
    return value.trim().toLocaleLowerCase("ru-RU");
  }
}

function cleanContentPlanTitle(value: string) {
  const withoutBrackets = value
    .replace(/\s*\((?:комментарий|инструкция|пояснение)[^)]*\)/gi, "")
    .replace(/\s*\[(?:комментарий|инструкция|пояснение)[^\]]*\]/gi, "")
    .replace(/\s*[—–|]\s*(?:комментарий|инструкция|пояснение)\b.*$/i, "")
    .trim();
  const editorialDivider = withoutBrackets.match(/^(.{8,120}?):\s*(?:конкурент|раскрыть|добавить|использовать|сделать акцент|редакцион)/i);
  return (editorialDivider?.[1] || withoutBrackets).trim();
}

function normalizeStoredSemanticResult(value: unknown): SemanticResult | null {
  if (!value || typeof value !== "object") return null;
  const source = value as Omit<Partial<SemanticResult>, "keywords"> & { keywords?: Array<Partial<SemanticKeyword> & { demand?: string }> };
  if (!Array.isArray(source.keywords) || !source.keywords.length) return null;
  const keywords = source.keywords.map((item, index) => ({
    id: typeof item.id === "string" && item.id ? item.id : `semantic-${index + 1}`,
    phrase: typeof item.phrase === "string" ? item.phrase : "",
    cluster: typeof item.cluster === "string" && item.cluster ? item.cluster : "Основная тема",
    intent: ["Информационный", "Коммерческий", "Транзакционный", "Смешанный", "Навигационный"].includes(item.intent || "")
      ? item.intent as SemanticKeyword["intent"]
      : "Смешанный",
    role: ["Основной", "Поддерживающий", "Вопрос", "Гео"].includes(item.role || "")
      ? item.role as SemanticKeyword["role"]
      : "Поддерживающий",
    relation: ["Ядро", "Синоним", "Проблема", "Решение", "Смежный", "Вопрос", "Бренд", "Гео"].includes(item.relation || "")
      ? item.relation as SemanticKeyword["relation"]
      : item.role === "Основной" ? "Ядро" : item.role === "Вопрос" ? "Вопрос" : item.role === "Гео" ? "Гео" : "Синоним",
    breadth: ["Широкий", "Средний", "Узкий"].includes(item.breadth || "")
      ? item.breadth as SemanticKeyword["breadth"]
      : item.demand === "Низкий" || item.demand === "Нишевый" ? "Узкий" : "Средний",
    recommended: Boolean(item.recommended),
    note: typeof item.note === "string" ? item.note : "",
    frequency: typeof item.frequency === "number" && Number.isFinite(item.frequency) ? item.frequency : undefined,
  })).filter((item) => item.phrase.trim());
  if (!keywords.length) return null;
  return {
    primaryQuery: typeof source.primaryQuery === "string" ? source.primaryQuery : "",
    intent: {
      label: typeof source.intent?.label === "string" ? source.intent.label : "",
      stage: typeof source.intent?.stage === "string" ? source.intent.stage : "",
      summary: typeof source.intent?.summary === "string" ? source.intent.summary : "",
    },
    suggestedTopic: typeof source.suggestedTopic === "string" ? source.suggestedTopic : "",
    // Older saved semantic cards stored the recommendation in words. Convert
    // them once on read so they remain useful after the switch to characters.
    recommendedLength: typeof source.recommendedLength === "number"
      ? (source.recommendedLength < 3000 ? source.recommendedLength * 7 : source.recommendedLength)
      : 8400,
    dataNote: typeof source.dataNote === "string" ? source.dataNote : "",
    keywords,
  };
}

function normalizeContentPlanItem(value: Partial<ContentPlanItem>, index: number): ContentPlanItem {
  const title = cleanContentPlanTitle(typeof value.title === "string" ? value.title : "");
  return {
    id: typeof value.id === "string" && value.id ? value.id : `plan-${index + 1}`,
    title,
    subtitle: typeof value.subtitle === "string" ? value.subtitle : "",
    cluster: typeof value.cluster === "string" && value.cluster ? value.cluster : "Основная тема",
    format: ["SEO‑статья", "Экспертный разбор", "FAQ", "Сравнение", "Кейс", "Посадочная страница", "Рекламный текст", "Пост"].includes(value.format || "")
      ? value.format as ContentPlanItem["format"]
      : "SEO‑статья",
    intent: ["Информационный", "Коммерческий", "Транзакционный", "Смешанный", "Навигационный"].includes(value.intent || "")
      ? value.intent as ContentPlanItem["intent"]
      : "Смешанный",
    stage: ["Знакомство", "Выбор", "Решение", "Удержание"].includes(value.stage || "")
      ? value.stage as ContentPlanItem["stage"]
      : "Выбор",
    priority: ["Высокий", "Средний", "Дополнительный"].includes(value.priority || "")
      ? value.priority as ContentPlanItem["priority"]
      : "Средний",
    pillar: ["продукт", "экспертиза", "аудитория", "сервис", "бренд"].includes(value.pillar || "")
      ? value.pillar as ContentPlanItem["pillar"]
      : "экспертиза",
    angle: typeof value.angle === "string" && value.angle ? value.angle : "Предметный ракурс по исходной теме",
    objective: typeof value.objective === "string" && value.objective ? value.objective : "Закрыть задачу аудитории по теме материала",
    primaryKeyword: typeof value.primaryKeyword === "string" ? value.primaryKeyword : "",
    lsi: Array.isArray(value.lsi) ? value.lsi.filter((item): item is string => typeof item === "string") : [],
    audience: typeof value.audience === "string" ? value.audience : "",
    metaTitle: cleanContentPlanTitle(typeof value.metaTitle === "string" ? value.metaTitle : title),
    metaDescription: typeof value.metaDescription === "string" ? value.metaDescription : "",
    structure: Array.isArray(value.structure) ? value.structure.filter((item): item is string => typeof item === "string") : [],
    cta: typeof value.cta === "string" ? value.cta : "",
    evidenceNeeded: Array.isArray(value.evidenceNeeded) ? value.evidenceNeeded.filter((item): item is string => typeof item === "string") : [],
    sources: Array.isArray(value.sources) ? value.sources.filter((item): item is string => typeof item === "string") : [],
    status: value.status === "В работе" || value.status === "Готово" ? value.status : "Запланировано",
  };
}

function normalizeStoredContentPlanResult(value: unknown): ContentPlanResult | null {
  if (!value || typeof value !== "object") return null;
  const source = value as Partial<ContentPlanResult>;
  if (!Array.isArray(source.items) || !source.items.length) return null;
  const items = source.items.map((item, index) => normalizeContentPlanItem(item, index)).filter((item) => item.title);
  if (!items.length) return null;
  return {
    query: typeof source.query === "string" ? source.query : "",
    items,
    clusters: Array.isArray(source.clusters) ? source.clusters.filter((item): item is string => typeof item === "string") : [...new Set(items.map((item) => item.cluster))],
    dataNote: typeof source.dataNote === "string" ? source.dataNote : "",
    researchSources: Array.isArray(source.researchSources) ? source.researchSources.filter((item): item is { title: string; url: string } => Boolean(item && typeof item === "object" && typeof (item as { title?: unknown }).title === "string" && typeof (item as { url?: unknown }).url === "string")) : [],
  };
}

function normalizeWorkspaceBrand(value: unknown): WorkspaceBrand | null {
  if (!value || typeof value !== "object") return null;
  const source = value as Record<string, unknown>;
  const id = typeof source.id === "string" ? source.id : "";
  if (!id) return null;
  const rawProfile = source.profile && typeof source.profile === "object" ? source.profile as Partial<BrandProfile> : {};
  const profile = migrateStoredBrand({ ...defaultBrand, ...rawProfile });
  return {
    id,
    name: typeof source.name === "string" ? source.name : profile.name,
    website: typeof source.website === "string" ? source.website : profile.website,
    profile,
    workspace: source.workspace && typeof source.workspace === "object" ? source.workspace as BrandWorkspaceSnapshot : {},
    updatedAt: typeof source.updatedAt === "string" ? source.updatedAt : new Date().toISOString(),
  };
}

// A connection killed mid-response (proxy/gateway timeout, network drop)
// makes response.json() throw, which used to skip past the "не удалось…"
// fallback message entirely and surface a blank error line. Parsing safely
// here means callers always get *something* to show, even on a timeout.
async function safeJson(response: Response): Promise<Record<string, unknown>> {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => { setTimeout(resolve, ms); });
}

// "Публикации" module — plain, stable top-level helpers (date math, the
// actual fetch) rather than functions defined inside the component: the
// calendar effect below calls these directly without listing them as
// dependencies, which is only safe for react-hooks/exhaustive-deps because
// they're free module-scope bindings, not closures recreated every render.
type PubChannel = { id: string; brandId: string; platform: "telegram" | "vk"; label: string; avatarUrl: string; createdAt: string; vkPhotoReady?: boolean };

function PublicationPlatformIcon({ platform }: { platform: PubChannel["platform"] }) {
  if (platform === "telegram") {
    return <span className="publication-platform-icon telegram" aria-label="Telegram">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.7 3.7 3.9 10.2c-1.1.4-1.1 1.1-.2 1.4l4.3 1.3 1.7 5.2c.2.6.1.8.7.8.4 0 .6-.2.9-.5l2.1-2 4.4 3.2c.8.5 1.4.3 1.6-.8l2.9-13.7c.3-1.3-.5-1.9-1.4-1.5Z"/></svg>
    </span>;
  }
  return <span className="publication-platform-icon vk" aria-label="VK">VK</span>;
}
type PubStatus = "scheduled" | "publishing" | "published" | "failed";
type PubItem = {
  id: string;
  brandId: string;
  generationId: string;
  channelId: string;
  scheduledAt: string;
  telegramDeliveryMode: "photo_continue" | "text_only";
  status: PubStatus;
  providerPostId: string | null;
  providerPostUrl: string | null;
  errorMessage: string | null;
  retryCount: number;
  publishedAt: string | null;
  title: string;
  body: string;
  imageUrl: string;
  channel: PubChannel | null;
};

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}
// Monday-start week, matching the "Пн Вт Ср…" header the grid renders.
function startOfWeek(date: Date) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const isoDay = (result.getDay() + 6) % 7; // 0 = Monday
  result.setDate(result.getDate() - isoDay);
  return result;
}
function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}
function addMonths(date: Date, months: number) {
  const targetMonth = date.getMonth() + months;
  const lastDay = new Date(date.getFullYear(), targetMonth + 1, 0).getDate();
  return new Date(date.getFullYear(), targetMonth, Math.min(date.getDate(), lastDay));
}
// en-CA formats as YYYY-MM-DD in the viewer's own local timezone — a
// reliable zero-dependency way to bucket an ISO instant onto a calendar day
// without pulling in a date library for one string.
function localDayKey(date: Date) {
  // Do not depend on Intl's locale-specific ordering: some Windows browsers
  // return MM/DD/YYYY for en-CA, while drag targets are parsed as YYYY-MM-DD.
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => index === 0 ? String(part) : String(part).padStart(2, "0"))
    .join("-");
}

async function requestPublications(brandId: string, from: string, to: string) {
  const response = await fetch(`/api/publications?brandId=${encodeURIComponent(brandId)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, {
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  const payload = await safeJson(response) as { error?: string; channels?: PubChannel[]; publications?: PubItem[]; channelLimit?: number };
  if (!response.ok) throw new Error(payload.error || "Не удалось загрузить публикации.");
  return { channels: payload.channels || [], publications: payload.publications || [], channelLimit: payload.channelLimit ?? 0 };
}

// Polls a background job (see app/api/_lib/async-jobs.ts) started by a
// route that returns { jobId } instead of the result directly. Exists
// because some AI work (content-plan generation especially) can
// legitimately run for minutes — long enough that keeping one HTTP
// request open end to end risks the hosting platform's own proxy timeout
// killing the connection first (surfaced to a user as a bare "failed to
// fetch", not a real error from the AI or this app).
async function pollAsyncJob<T extends Record<string, unknown>>(statusUrl: string, jobId: string): Promise<T> {
  const startedAt = Date.now();
  const maxWaitMs = 6 * 60_000;
  const intervalMs = 3000;
  while (Date.now() - startedAt < maxWaitMs) {
    await sleep(intervalMs);
    const response = await fetch(`${statusUrl}?id=${encodeURIComponent(jobId)}`);
    const payload = await safeJson(response) as { status?: string; error?: string };
    if (payload.status === "done") return payload as T;
    if (payload.status === "failed" || (!response.ok && payload.status !== "processing" && payload.status !== "pending")) {
      throw new Error(payload.error || "Не удалось выполнить задание.");
    }
    // "pending" / "processing" — keep polling.
  }
  throw new Error("Задание выполняется необычно долго. Попробуйте ещё раз чуть позже.");
}

function archiveDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}

function nameInitials(value: string) {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  return (parts.slice(0, 2).map((item) => item[0]?.toLocaleUpperCase("ru-RU") || "").join("") || "К").slice(0, 2);
}

function Icon({ name }: { name: "arrow" | "spark" | "check" | "copy" | "edit" | "erase" | "sun" | "moon" | "home" | "building" | "list" | "search" | "barChart" | "calendar" | "folder" | "image" | "telegram" | "trash" | "download" | "refresh" }) {
  const paths = {
    arrow: <><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></>,
    spark: <><path d="m12 2 1.7 5.3L19 9l-5.3 1.7L12 16l-1.7-5.3L5 9l5.3-1.7L12 2Z"/><path d="m5 16 .7 2.3L8 19l-2.3.7L5 22l-.7-2.3L2 19l2.3-.7L5 16Z"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    copy: <><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></>,
    edit: <><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></>,
    erase: <><path d="m18 6-12 12"/><path d="m6 6 12 12"/></>,
    sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></>,
    moon: <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"/>,
    // Sidebar nav module icons — one per WorkspaceModule, replacing the
    // unreadable "+" placeholder (see the nav JSX). generator/adaptation
    // reuse spark/edit above instead of adding near-duplicates.
    home: <><path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/></>,
    building: <><rect x="4" y="3" width="16" height="18" rx="1"/><path d="M9 21v-4h6v4"/><path d="M9 7h1"/><path d="M14 7h1"/><path d="M9 11h1"/><path d="M14 11h1"/></>,
    list: <><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/></>,
    search: <><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></>,
    barChart: <><path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></>,
    calendar: <><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/></>,
    folder: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/>,
    // "Генерация изображений. СКОРО" teaser nav item — not a real module
    // yet (see the nav JSX), just a plain picture glyph.
    image: <><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></>,
    // Paper-plane glyph for the "Telegram КЛИО" header link — lets the
    // mobile header keep a compact icon-only button instead of hiding the
    // link entirely for lack of space (site owner: reported it missing on
    // phones).
    telegram: <><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></>,
    // Material card "Удалить" button, icon-only now — shortens the button
    // so all four card actions fit one row on mobile instead of wrapping
    // to a second (site owner request), same reasoning as the calendar
    // chip/publications-badge passes above.
    trash: <><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M10 11v6"/><path d="M14 11v6"/></>,
    download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></>,
    // Was two separate curved-arrow paths (a fuller "cycle" glyph) - busy
    // enough at 18px inside a 38px circle that the site owner couldn't
    // tell what it meant. One arrow chasing most of a circle (the
    // standard browser-reload convention) reads clearly at that size.
    refresh: <><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function CoverageIcon({ coverage }: { coverage: CompetitorCoverage }) {
  const paths = {
    strong: <path d="m7.5 12.2 2.8 2.8 6.4-7"/>,
    partial: <><path d="M12 7a5 5 0 1 1-5 5"/><path d="M12 7v5H7"/></>,
    missing: <path d="M8.2 12h7.6"/>,
    unknown: <><path d="M9.7 9.4a2.55 2.55 0 0 1 4.85 1.1c0 1.7-2.55 1.9-2.55 3.25"/><path d="M12 17h.01"/></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.6" opacity=".28"/>{paths[coverage]}</svg>;
}

function Brand() {
  // The circle holds the SVG «К» mark (aria-hidden), so crawlers still read
  // one name: «КЛИО».
  return <span className="brand" role="img" aria-label="КЛИО — цифровая редакция"><i aria-hidden="true" className="has-klio-k"><KlioKMark/></i><b>КЛИО<span aria-hidden="true">.</span></b><small>Цифровая редакция</small></span>;
}

// Same "КЛИО." wordmark as Brand() (bold name + accent dot), for the few
// spots where the name stands alone as a display mark rather than a
// logo lockup - a mid-sentence mention ("КЛИО находит...", toasts,
// error strings) stays plain text, since a period there would just be a
// punctuation bug, not a stylistic touch.
function KlioMark() {
  return <>КЛИО<span className="klio-mark-dot" aria-hidden="true">.</span></>;
}

type AutoTextareaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value"> & {
  value: string;
};

function resizeTextarea(textarea: HTMLTextAreaElement | null) {
  if (!textarea) return;
  const safetySpace = textarea.classList.contains("result-body") ? 28 : textarea.classList.contains("result-title") ? 8 : 3;
  textarea.style.height = "auto";
  const computed = window.getComputedStyle(textarea);
  const minHeight = Number.parseFloat(computed.minHeight) || 0;
  const maxHeight = Number.parseFloat(computed.maxHeight);
  const contentHeight = Math.ceil(textarea.scrollHeight + safetySpace);
  const nextHeight = Number.isFinite(maxHeight)
    ? Math.min(Math.max(contentHeight, minHeight), maxHeight)
    : Math.max(contentHeight, minHeight);
  textarea.style.height = `${nextHeight}px`;
  textarea.style.overflowY = Number.isFinite(maxHeight) && contentHeight > maxHeight ? "auto" : "hidden";
}

function AutoTextarea({ value, className, onInput, ...props }: AutoTextareaProps) {
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    resizeTextarea(fieldRef.current);
    const frame = window.requestAnimationFrame(() => resizeTextarea(fieldRef.current));
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (!cancelled) resizeTextarea(fieldRef.current);
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
    };
  }, [className, value]);

  useEffect(() => {
    const resize = () => resizeTextarea(fieldRef.current);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  // `window.resize` does not fire when a field changes width because its
  // parent panel opens, a grid column changes, or the mobile bottom bar
  // changes the available space. The same text can wrap to a different
  // number of lines in all of those cases, so observe its container too.
  // Only react to width changes: this avoids an observer loop caused by our
  // own height update while still covering desktop and mobile reflows.
  useEffect(() => {
    const textarea = fieldRef.current;
    const container = textarea?.parentElement;
    if (!textarea || !container || typeof ResizeObserver === "undefined") return;

    let previousWidth = container.getBoundingClientRect().width;
    let frame = 0;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry?.contentRect.width ?? container.getBoundingClientRect().width;
      if (Math.abs(width - previousWidth) < 0.5) return;
      previousWidth = width;
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => resizeTextarea(textarea));
    });
    observer.observe(container);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, []);

  return <WorkspaceTextarea
    {...props}
    ref={fieldRef}
    className={className}
    value={value}
    data-autosize="true"
    // Chrome/Edge restore typed field values after a plain page reload
    // (separate from autofill/localStorage — the browser caches and
    // replays them itself, dispatching a real input event React then
    // treats as user input). autoComplete="off" is what stops that, so a
    // reload actually starts clean instead of resurrecting the last
    // session's topic/keywords/draft.
    autoComplete="off"
    onInput={(event) => {
      resizeTextarea(event.currentTarget);
      onInput?.(event);
    }}
  />;
}

function MarqueeGroup({ hidden = false }: { hidden?: boolean }) {
  return <div className="marquee-group" aria-hidden={hidden || undefined}>{marqueeItems.map((item) => <span key={item}><b>{item}</b><i>✦</i></span>)}</div>;
}

export default function TextoraExperience({ workspace = false }: { workspace?: boolean }) {
  // Browsers restore the previous vertical offset after a hard reload. In the
  // workspace that leaves the first heading hidden under the fixed top bar,
  // so every fresh app mount intentionally starts from the page top.
  useLayoutEffect(() => {
    const previousScrollRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    const frame = window.requestAnimationFrame(() => window.scrollTo(0, 0));
    return () => {
      window.cancelAnimationFrame(frame);
      window.history.scrollRestoration = previousScrollRestoration;
    };
  }, []);

  const [intro, setIntro] = useState(true);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [format, setFormat] = useState<Format>("seo");
  const [topic, setTopic] = useState(workspace ? "" : "Как выбрать санаторий для восстановления");
  const [keywords, setKeywords] = useState(workspace ? "" : "санаторий для восстановления, лечение в Карелии, лечебные программы");
  const [tone, setTone] = useState("Экспертный");
  const [authorPosition, setAuthorPosition] = useState("brand");
  const [length, setLength] = useState(8400);
  const [customLength, setCustomLength] = useState(false);
  const [accent, setAccent] = useState("");
  const [editorialBrief, setEditorialBrief] = useState<Record<string, unknown> | null>(null);
  const [brand, setBrand] = useState<BrandProfile>(defaultBrand);
  const [useBrand, setUseBrand] = useState(true);
  // Which single workspace module is on screen — "start" is the overview
  // shown when the page first loads (see the workspace-start block).
  // Only one of these is ever visible at once; opening another module
  // implicitly closes whichever was open, so the page never becomes a
  // long stacked feed of expanded sections. openModule below is what
  // every navigation call site in this file now goes through — every
  // module (Материалы included, now that it's a real sidebar/bottom-nav
  // entry instead of a header-only toggle button) is reached and left the
  // same way, so there's no separate toggle-to-close behavior anywhere.
  const [activeModule, setActiveModule] = useState<WorkspaceModule>("start");
  const workspaceContentRef = useRef<HTMLElement>(null);
  const workspaceNavigationRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const content = workspaceContentRef.current;
    if (!workspace || !content || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animation = content.animate([
      { opacity: .55, transform: "translateY(6px)" },
      { opacity: 1, transform: "translateY(0)" },
    ], { duration: 380, easing: "cubic-bezier(.22,1,.36,1)" });
    return () => animation.cancel();
  }, [activeModule, workspace]);
  const [workspaceModuleRestored, setWorkspaceModuleRestored] = useState(false);
  // Also pushes a browser history entry (via the hash) so the phone/
  // browser back button steps between modules instead of leaving the
  // page entirely - previously nothing here ever touched history, so
  // opening a module the user reached as a detour (Материалы chief
  // among them) and then pressing back skipped straight past the app to
  // whatever was open before it, reading as the site itself closing
  // (site owner: "переходишь на закрытие вкладки сайта"). The
  // hashchange effect below is what turns that same back/forward
  // navigation back into the matching setActiveModule call.
  function openModule(id: WorkspaceModule) {
    setActiveModule(id);
    if (workspace) {
      const hash = WORKSPACE_MODULE_HASH[id];
      if (window.location.hash !== hash) {
        if (workspaceMode === "professional") window.history.pushState(null, "", hash);
        else window.location.hash = hash;
      }
      if (workspaceMode === "professional") window.scrollTo({ top: 0, behavior: "instant" });
    }
  }

  // Keep the same workspace tool open when this browser tab is refreshed.
  // sessionStorage intentionally resets with the tab, so a later fresh visit
  // still starts from the calm overview rather than a stale work surface.
  useEffect(() => {
    if (!workspace) {
      setWorkspaceModuleRestored(true);
      return;
    }
    try {
      const saved = window.sessionStorage.getItem(WORKSPACE_MODULE_STORAGE_KEY);
      if (isWorkspaceModule(saved)) {
        setActiveModule(saved);
        // Sync the *current* history entry's hash to match - replaceState,
        // not openModule's pushState-via-hash-assignment, so a refresh
        // doesn't itself add a step to walk back through. Without this,
        // refreshing mid-module then opening another one left the entry
        // being returned to on back mismatched (empty hash, "start")
        // against the module actually restored here.
        const hash = WORKSPACE_MODULE_HASH[saved];
        if (window.location.hash !== hash) window.history.replaceState(null, "", hash);
      }
    } catch {
      // Private browsing can reject storage; the default "start" is safe.
    }
    setWorkspaceModuleRestored(true);
  }, [workspace]);

  useEffect(() => {
    if (!workspace || !workspaceModuleRestored) return;
    try {
      window.sessionStorage.setItem(WORKSPACE_MODULE_STORAGE_KEY, activeModule);
    } catch {
      // Keeping the workspace usable matters more than persistence.
    }
  }, [activeModule, workspace, workspaceModuleRestored]);
  // Starts on a tip picked by the day (so it reads as "updated" on return
  // visits without needing a backend), then just cycles forward on click.
  // Even values read from KLIO_TIPS, odd ones from KLIO_INSPIRATION — see
  // tipIsInspiration/tipText below — so the two pools alternate instead
  // of playing back to back.
  const [tipIndex, setTipIndex] = useState(() => Math.floor(Date.now() / 86400000));
  // Auto-advances the tip on its own, but only while "Начните здесь" is
  // actually on screen (no point ticking a hidden tab) - the manual
  // "Следующий совет" button next to it still works at any time, it just
  // restarts this same interval rather than fighting it.
  useEffect(() => {
    if (activeModule !== "start") return;
    const timer = window.setInterval(() => setTipIndex((current) => current + 1), 10000);
    return () => window.clearInterval(timer);
  }, [activeModule]);
  // A different case is selected for every new visit. While the overview is
  // open it advances on its own, so the marketing block stays useful rather
  // than becoming a static list of features.
  const [useCaseIndex, setUseCaseIndex] = useState(0);
  useEffect(() => {
    if (activeModule !== "start") return;
    const timer = window.setInterval(() => setUseCaseIndex((current) => current + 1), 16000);
    return () => window.clearInterval(timer);
  }, [activeModule]);
  const [brandSaved, setBrandSaved] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [replaceFoundation, setReplaceFoundation] = useState(false);
  const [replaceVoice, setReplaceVoice] = useState(false);
  const brandFillLock = useRef(false);
  const brandBookInputRef = useRef<HTMLInputElement | null>(null);
  const brandFillEpoch = useRef(0);
  const [brandAnalyzeBusy, setBrandAnalyzeBusy] = useState(false);
  const [brandAnalyzeError, setBrandAnalyzeError] = useState("");
  const brandLogoInputRef = useRef<HTMLInputElement | null>(null);
  const [brandLogoBusy, setBrandLogoBusy] = useState(false);
  const [brandLogoError, setBrandLogoError] = useState("");
  const [semanticQuery, setSemanticQuery] = useState("");
  const [semanticGeo, setSemanticGeo] = useState<SemanticGeo>(defaultSemanticGeo);
  const [semanticGeoOpen, setSemanticGeoOpen] = useState(false);
  const [semanticGeoSearch, setSemanticGeoSearch] = useState("");
  const [openGeoDistricts, setOpenGeoDistricts] = useState<string[]>(["Северо-Западный федеральный округ"]);
  const [openGeoRegions, setOpenGeoRegions] = useState<string[]>(["Республика Карелия"]);
  const [semanticResult, setSemanticResult] = useState<SemanticResult>(defaultSemanticResult);
  const [semanticMode, setSemanticMode] = useState<SemanticMode>("idle");
  const [aiConnection, setAiConnection] = useState<AiConnection>("checking");
  const [semanticBusy, setSemanticBusy] = useState(false);
  const [semanticArticleBusy, setSemanticArticleBusy] = useState(false);
  const [semanticError, setSemanticError] = useState("");
  const [semanticNeedsRefresh, setSemanticNeedsRefresh] = useState(true);
  const [activeSemanticCluster, setActiveSemanticCluster] = useState("Все группы");
  const [selectedSemanticIds, setSelectedSemanticIds] = useState<string[]>(
    defaultSemanticResult.keywords.filter((item) => item.recommended).map((item) => item.id),
  );
  const [competitorQuery, setCompetitorQuery] = useState("");
  const [competitorFocusSource, setCompetitorFocusSource] = useState<CompetitorFocusSource>("manual");
  const [competitorMarketScope, setCompetitorMarketScope] = useState<CompetitorMarketScope>("national");
  const [competitorMarketRegion, setCompetitorMarketRegion] = useState("");
  const [competitors, setCompetitors] = useState<CompetitorEntry[]>(defaultCompetitors);
  const [competitorComment, setCompetitorComment] = useState("");
  const [competitorResult, setCompetitorResult] = useState<CompetitorResult>(workspace ? emptyCompetitorResult : defaultCompetitorResult);
  const [competitorMode, setCompetitorMode] = useState<CompetitorMode>("example");
  const [competitorBusy, setCompetitorBusy] = useState(false);
  const [competitorDiscoveryBusy, setCompetitorDiscoveryBusy] = useState(false);
  const [competitorDiscoveryNote, setCompetitorDiscoveryNote] = useState("");
  const [competitorSerp, setCompetitorSerp] = useState<CompetitorSerpItem[]>([]);
  const [competitorError, setCompetitorError] = useState("");
  const [competitorNeedsRefresh, setCompetitorNeedsRefresh] = useState(false);
  // Hoisted above the rest of the Публикации block (below) instead of
  // staying next to workspaceBrands where it originally lived — every
  // handler here reads it, and a useEffect dependency array is evaluated
  // immediately as the effect is registered, not deferred like an effect
  // body/closure would be, so TypeScript's block-scoped-use check
  // genuinely needs the real declaration before this point, not just
  // "before it runs".
  const [activeBrandId, setActiveBrandId] = useState("");
  const activeBrandIdRef = useRef("");
  const [pubChannels, setPubChannels] = useState<PubChannel[]>([]);
  const [pubItems, setPubItems] = useState<PubItem[]>([]);
  const [pubChannelLimit, setPubChannelLimit] = useState(0);
  const [pubLoading, setPubLoading] = useState(false);
  const [pubError, setPubError] = useState("");
  const [pubView, setPubView] = useState<"month" | "week" | "list">("month");
  // Opens with today already selected (and its post list already showing
  // below the calendar) instead of an empty "Выберите день" state the
  // person had to click through every time just to see today's posts.
  const [pubSelectedDayKey, setPubSelectedDayKey] = useState<string | null>(() => localDayKey(new Date()));
  // Any date within the visible month/week — navigation just moves this,
  // the grid itself is always derived from it (see pubGridDays below).
  const [pubCursor, setPubCursor] = useState(() => new Date());
  const [, setPubDraggingId] = useState<string | null>(null);
  const [pubDropDayKey, setPubDropDayKey] = useState<string | null>(null);
  const [pubMovingId, setPubMovingId] = useState<string | null>(null);
  const pubPointerDragRef = useRef<{
    item: PubItem;
    pointerId: number;
    pointerType: string;
    target: HTMLElement;
    startX: number;
    startY: number;
    active: boolean;
    timer: number;
  } | null>(null);
  const pubSuppressClickRef = useRef(false);
  const [pubChannelModalOpen, setPubChannelModalOpen] = useState(false);
  const [pubChannelPlatform, setPubChannelPlatform] = useState<"telegram" | "vk">("telegram");
  const [pubChannelTelegram, setPubChannelTelegram] = useState({ botToken: "", chatId: "" });
  const [pubChannelVk, setPubChannelVk] = useState({ groupId: "", accessToken: "" });
  const [pubChannelBusy, setPubChannelBusy] = useState(false);
  const [pubChannelError, setPubChannelError] = useState("");
  // A generated text can start the publishing flow before any channel exists.
  // Keep it here while the person connects the first channel, then reopen the
  // prepared post instead of dropping them back onto an empty calendar.
  const [pubPendingDraft, setPubPendingDraft] = useState<{ title: string; body: string; generationId: string | null; imageUrl?: string } | null>(null);
  const [pubImageUploadBusy, setPubImageUploadBusy] = useState(false);
  const [pubImageUploadError, setPubImageUploadError] = useState("");
  // null = closed. `id` set means editing an already-scheduled row (single
  // channel, reassignable); `id` null means composing a new one, where
  // channelIds can hold several — one `publications` row gets created per
  // selected channel (see the "schedule" action in api/publications/route.ts).
  const [pubEditor, setPubEditor] = useState<{
    id: string | null;
    generationId: string | null;
    status: PubStatus | null;
    providerPostUrl: string | null;
    retryCount: number;
    telegramDeliveryMode: "photo_continue" | "text_only";
    telegramDeliveryChoice: "photo_continue" | "text_only" | "adapt" | null;
    title: string;
    body: string;
    signatureEnabled: boolean;
    signatureText: string;
    imageUrl: string;
    date: string;
    time: string;
    channelIds: string[];
    busy: boolean;
    error: string;
  } | null>(null);
  // The latest generator result already has a row in Materials. Keep its id
  // so an editor result can be saved as a real next version, not merely
  // offered for copying.
  const [generatedArchiveId, setGeneratedArchiveId] = useState<string | null>(null);
  const [generatedResultSnapshot, setGeneratedResultSnapshot] = useState<Pick<GenerationArchiveItem, "title" | "body" | "subtitle" | "metaTitle" | "metaDescription" | "editorialComment" | "tone"> | null>(null);
  const [generatedResultSaving, setGeneratedResultSaving] = useState(false);

  const pubGridDays = useMemo(() => {
    const start = pubView === "week" ? startOfWeek(pubCursor) : startOfWeek(startOfMonth(pubCursor));
    const count = pubView === "week" ? 7 : 42;
    return Array.from({ length: count }, (_, index) => addDays(start, index));
  }, [pubView, pubCursor]);

  // A day selection belongs to the visible period; moving the calendar starts
  // a new selection instead of leaving a stale list from the previous month.
  // Compares against the last *actual* pubCursor/pubView instead of a plain
  // "has this run before" boolean: React 18 Strict Mode double-invokes a
  // fresh effect in dev (setup, cleanup, setup again) within the same mount,
  // which defeats a boolean ready-flag - the second invocation would still
  // see it flipped from the first and reset anyway. pubCursor keeps the same
  // object reference across that double-invoke (it only changes when
  // setPubCursor actually runs), so comparing references only ever
  // "changes" on a real navigation, mount included.
  const pubSelectionCursorRef = useRef(pubCursor);
  const pubSelectionViewRef = useRef(pubView);
  useEffect(() => {
    if (pubSelectionCursorRef.current === pubCursor && pubSelectionViewRef.current === pubView) return;
    pubSelectionCursorRef.current = pubCursor;
    pubSelectionViewRef.current = pubView;
    setPubSelectedDayKey(null);
  }, [pubCursor, pubView]);

  // Auto-loads whenever the calendar's visible range or brand changes. Not
  // extracted into a named async function the effect calls (see the
  // "Публикации" top-level helpers comment above sleep()) — inlined here so
  // react-hooks/exhaustive-deps only ever needs the primitives already
  // listed, never a function identity that would be new every render.
  useEffect(() => {
    if ((activeModule !== "publications" && activeModule !== "start") || !activeBrandId) return;
    const gridStart = activeModule === "start" ? new Date() : pubView === "week" ? startOfWeek(pubCursor) : startOfWeek(startOfMonth(pubCursor));
    const gridEnd = addDays(gridStart, pubView === "week" ? 7 : 42);
    let cancelled = false;
    setPubLoading(true);
    setPubError("");
    requestPublications(activeBrandId, gridStart.toISOString(), gridEnd.toISOString())
      .then((data) => {
        if (cancelled) return;
        setPubChannels(data.channels);
        setPubItems(data.publications);
        setPubChannelLimit(data.channelLimit);
      })
      .catch((error) => {
        if (!cancelled) setPubError(error instanceof Error ? error.message : "Не удалось загрузить публикации.");
      })
      .finally(() => {
        if (!cancelled) setPubLoading(false);
      });
    return () => { cancelled = true; };
  }, [activeModule, activeBrandId, pubView, pubCursor]);

  // Called from action handlers after a mutation (schedule/update/delete/
  // connect) to bring the calendar back in sync — a plain function, not a
  // hook, so calling it from an event handler needs no dependency array.
  async function refreshPublications() {
    if (!activeBrandId) return;
    const gridStart = pubView === "week" ? startOfWeek(pubCursor) : startOfWeek(startOfMonth(pubCursor));
    const gridEnd = addDays(gridStart, pubView === "week" ? 7 : 42);
    try {
      const data = await requestPublications(activeBrandId, gridStart.toISOString(), gridEnd.toISOString());
      setPubChannels(data.channels);
      setPubItems(data.publications);
      setPubChannelLimit(data.channelLimit);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось обновить календарь.");
    }
  }

  async function movePubItem(item: PubItem, scheduledAt: string) {
    setPubMovingId(item.id);
    try {
      const response = await fetch("/api/publications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          id: item.id,
          scheduledAt,
          channelId: item.channelId,
          telegramDeliveryMode: item.telegramDeliveryMode,
        }),
      });
      const payload = await safeJson(response) as { error?: string };
      if (!response.ok) throw new Error(payload.error || "Не удалось перенести публикацию.");
      setPubItems((current) => current.map((currentItem) => currentItem.id === item.id ? { ...currentItem, scheduledAt } : currentItem));
      showToast("Публикация перенесена");
      await refreshPublications();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось перенести публикацию.");
      throw error;
    } finally {
      setPubMovingId(null);
    }
  }

  function movePublicationToDay(item: PubItem, day: Date) {
    const previous = new Date(item.scheduledAt);
    const next = new Date(day);
    next.setHours(previous.getHours(), previous.getMinutes(), previous.getSeconds(), previous.getMilliseconds());
    if (next.getTime() === previous.getTime()) return;
    void movePubItem(item, next.toISOString()).catch(() => undefined);
  }

  function suppressPublicationClick() {
    pubSuppressClickRef.current = true;
    window.setTimeout(() => { pubSuppressClickRef.current = false; }, 0);
  }

  function publicationDayFromKey(dayKey: string) {
    const [year, month, day] = dayKey.split("-").map(Number);
    return Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day)
      ? new Date(year, month - 1, day)
      : null;
  }

  function handlePublicationPointerDown(event: ReactPointerEvent<HTMLElement>, item: PubItem) {
    if (event.pointerType === "mouse" || item.status !== "scheduled" || pubMovingId) return;
    const target = event.currentTarget;
    target.setPointerCapture?.(event.pointerId);
    const timer = window.setTimeout(() => {
      const drag = pubPointerDragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      drag.active = true;
      suppressPublicationClick();
      setPubDraggingId(item.id);
      target.setPointerCapture?.(event.pointerId);
    }, 320);
    pubPointerDragRef.current = {
      item,
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      target,
      startX: event.clientX,
      startY: event.clientY,
      active: false,
      timer,
    };
  }

  function handlePublicationPointerMove(event: ReactPointerEvent<HTMLElement>) {
    const drag = pubPointerDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.active) {
      const moved = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 8;
      if (moved) {
        if (drag.pointerType === "mouse") {
          window.clearTimeout(drag.timer);
          drag.active = true;
          suppressPublicationClick();
          setPubDraggingId(drag.item.id);
          drag.target.setPointerCapture?.(event.pointerId);
        } else {
          window.clearTimeout(drag.timer);
          pubPointerDragRef.current = null;
        }
      }
      if (!drag.active) return;
    }
    event.preventDefault();
    const element = document.elementFromPoint(event.clientX, event.clientY);
    const dayElement = element?.closest<HTMLElement>("[data-publication-day]");
    setPubDropDayKey(dayElement?.dataset.publicationDay || null);
  }

  function handlePublicationPointerUp(event: ReactPointerEvent<HTMLElement>) {
    const drag = pubPointerDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    window.clearTimeout(drag.timer);
    pubPointerDragRef.current = null;
    if (!drag.active) return;
    event.preventDefault();
    suppressPublicationClick();
    const element = document.elementFromPoint(event.clientX, event.clientY);
    const dayKey = element?.closest<HTMLElement>("[data-publication-day]")?.dataset.publicationDay;
    const day = dayKey ? publicationDayFromKey(dayKey) : null;
    setPubDraggingId(null);
    setPubDropDayKey(null);
    if (day) movePublicationToDay(drag.item, day);
  }

  function handlePublicationPointerCancel(event: ReactPointerEvent<HTMLElement>) {
    const drag = pubPointerDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    window.clearTimeout(drag.timer);
    pubPointerDragRef.current = null;
    if (drag.active) suppressPublicationClick();
    setPubDraggingId(null);
    setPubDropDayKey(null);
  }

  function openPubEditor(day: Date, existing?: PubItem) {
    if (!pubChannels.length) {
      showToast("Сначала подключите канал VK или Telegram");
      setPubChannelModalOpen(true);
      return;
    }
    const base = existing ? new Date(existing.scheduledAt) : (() => {
      const withTime = new Date(day);
      withTime.setHours(12, 0, 0, 0);
      return withTime;
    })();
    setPubEditor({
      id: existing?.id ?? null,
      generationId: existing?.generationId ?? null,
      status: existing?.status ?? null,
      providerPostUrl: existing?.providerPostUrl ?? null,
      retryCount: existing?.retryCount ?? 0,
      telegramDeliveryMode: existing?.telegramDeliveryMode ?? "photo_continue",
      telegramDeliveryChoice: null,
      title: existing?.title ?? "",
      body: existing?.body ?? "",
      signatureEnabled: !existing && Boolean(effectiveBrand.signature.trim()),
      signatureText: effectiveBrand.signature.trim(),
      imageUrl: existing?.imageUrl ?? "",
      date: localDayKey(base),
      time: `${String(base.getHours()).padStart(2, "0")}:${String(base.getMinutes()).padStart(2, "0")}`,
      channelIds: existing ? [existing.channelId] : [pubChannels[0].id],
      busy: false,
      error: existing?.errorMessage ?? "",
    });
  }

  // publishNow only ever applies to a brand-new entry (pubEditor.id is
  // null) — an existing one already has its own dedicated "Опубликовать
  // сейчас" button once saved once, since editing text isn't the same
  // intent as "post this right now". Added after a real report: creating
  // a new post only ever offered "Сохранить", which schedules it for
  // whatever date/time the fields happened to show (today, 12:00 by
  // default) — it never actually published, and nothing else fires that
  // automatically without the publish-due cron configured. This gives
  // the same immediate path new posts get once reopened, without making
  // someone save, close, and reopen the same entry first.
  async function submitPubEditor(publishNow = false) {
    if (!pubEditor || !activeBrandId) return;
    const publicationBody = publicationBodyWithSignature(pubEditor.body, pubEditor.signatureEnabled, pubEditor.signatureText);
    if (!pubEditor.channelIds.length) {
      setPubEditor((current) => current && { ...current, error: "Выберите хотя бы один канал." });
      return;
    }
    const scheduledAt = new Date(`${pubEditor.date}T${pubEditor.time || "00:00"}`);
    if (Number.isNaN(scheduledAt.getTime())) {
      setPubEditor((current) => current && { ...current, error: "Укажите корректные дату и время." });
      return;
    }
    setPubEditor((current) => current && { ...current, busy: true, error: "" });
    try {
      if (pubEditor.id) {
        const response = await fetch("/api/publications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "update",
            id: pubEditor.id,
            scheduledAt: scheduledAt.toISOString(),
            channelId: pubEditor.channelIds[0],
            title: pubEditor.title,
            body: publicationBody,
            imageUrl: pubEditor.imageUrl,
            telegramDeliveryMode: pubEditor.telegramDeliveryMode,
          }),
        });
        const payload = await safeJson(response) as { error?: string; forkedFromPublicationId?: string };
        if (!response.ok) throw new Error(payload.error || "Не удалось сохранить публикацию.");
        showToast(payload.forkedFromPublicationId ? "Создана новая запланированная публикация. Исходная осталась в истории." : "Публикация обновлена");
      } else {
        const response = await fetch("/api/publications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "schedule",
            brandId: activeBrandId,
            generationId: pubEditor.generationId,
            title: pubEditor.title,
            body: publicationBody,
            imageUrl: pubEditor.imageUrl,
            telegramDeliveryMode: pubEditor.telegramDeliveryMode,
            channelIds: pubEditor.channelIds,
            scheduledAt: scheduledAt.toISOString(),
          }),
        });
        const payload = await safeJson(response) as { error?: string; publications?: { id: string }[] };
        if (!response.ok) throw new Error(payload.error || "Не удалось запланировать публикацию.");
        if (publishNow && payload.publications?.length) {
          // One row per selected channel — publish every one of them, not
          // just the first, so picking two channels and "опубликовать
          // сейчас" doesn't silently skip the second.
          await Promise.all(payload.publications.map((row) => publishPubNow(row.id)));
        } else {
          showToast(pubEditor.channelIds.length > 1 ? "Публикация добавлена в несколько каналов" : "Публикация добавлена в календарь");
        }
      }
      setPubEditor(null);
      await refreshPublications();
    } catch (error) {
      setPubEditor((current) => current && { ...current, busy: false, error: error instanceof Error ? error.message : "Не удалось сохранить публикацию." });
    }
  }

  async function adaptPubForTelegram() {
    if (!pubEditor) return;
    const sourceText = `${pubEditor.title}\n\n${publicationBodyWithSignature(pubEditor.body, pubEditor.signatureEnabled, pubEditor.signatureText)}`.trim();
    setPubEditor((current) => current && { ...current, busy: true, error: "" });
    try {
      const startResponse = await fetch("/api/adapt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceText,
          goal: "social",
          maxCharacters: 950,
          tone: adaptationTone,
          keywords: "",
          authorPosition: "brand",
          brand: effectiveBrand,
          useBrand: true,
          instructions: "Адаптируй текст для Telegram без потери смысла, фактов и интонации. Итог вместе с заголовком — не более 950 символов. Не используй Markdown-символы, не добавляй новых фактов и не пиши служебных пояснений.",
        }),
      });
      const startPayload = await safeJson(startResponse) as { error?: string; jobId?: string };
      if (!startResponse.ok || !startPayload.jobId) throw new Error(startPayload.error || "Не удалось запустить подготовку короткой версии.");
      // See pollAsyncJob's own comment: the editor pass can take up to a
      // minute or so, long enough that this shouldn't be one held-open
      // request — startResponse above only confirms the job was accepted.
      const payload = await pollAsyncJob<{ error?: string; material?: AdaptedMaterial; usage?: { account?: WorkspaceAccount } | null }>("/api/adapt/status", startPayload.jobId);
      if (!payload.material) throw new Error(payload.error || "Не удалось подготовить короткую версию.");
      const length = `${payload.material.title}\n\n${payload.material.body}`.trim().length;
      if (length > 1024) throw new Error("Короткая версия всё ещё слишком длинная. Попробуйте сократить текст вручную.");
      if (payload.usage?.account) setWorkspaceAccount(payload.usage.account);
      setPubEditor((current) => current && { ...current, title: payload.material!.title, body: payload.material!.body, telegramDeliveryMode: "photo_continue", telegramDeliveryChoice: "adapt", busy: false });
      showToast("Подготовлена короткая версия для Telegram. Проверьте текст перед сохранением.");
    } catch (error) {
      setPubEditor((current) => current && { ...current, busy: false, error: error instanceof Error ? error.message : "Не удалось подготовить короткую версию." });
    }
  }

  async function deletePubItem(id: string) {
    try {
      const response = await fetch("/api/publications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id }),
      });
      const payload = await safeJson(response) as { error?: string };
      if (!response.ok) throw new Error(payload.error || "Не удалось удалить публикацию.");
      setPubItems((current) => current.filter((item) => item.id !== id));
      showToast("Публикация удалена");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось удалить публикацию.");
    }
  }

  async function publishPubNow(id: string) {
    setPubItems((current) => current.map((item) => item.id === id ? { ...item, status: "publishing" } : item));
    try {
      const response = await fetch("/api/publications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "publish_now", id }),
      });
      const payload = await safeJson(response) as { error?: string };
      if (!response.ok) throw new Error(payload.error || "Публикация не удалась.");
      showToast("Опубликовано");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Публикация не удалась.");
    } finally {
      await refreshPublications();
    }
  }

  // Uploads straight from the person's disk to Timeweb S3 (api/uploads ->
  // api/_lib/storage.ts) and stores the resulting URL in imageUrl. Pasting
  // an external URL directly used to be supported here too, but the site
  // owner asked to drop it (upload-only is simpler, and the raw URL text
  // wasn't something a client needed to see or edit by hand).
  async function uploadPubImage(file: File) {
    setPubImageUploadError("");
    setPubImageUploadBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/uploads", { method: "POST", body: form, signal: AbortSignal.timeout(120_000) });
      const payload = await safeJson(response) as { error?: string; url?: string };
      if (!response.ok || !payload.url) throw new Error(payload.error || "Не удалось загрузить картинку.");
      setPubEditor((current) => current && { ...current, imageUrl: payload.url as string });
    } catch (error) {
      const message = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")
        ? "Загрузка картинки не завершилась за две минуты. Проверьте соединение и попробуйте снова."
        : error instanceof Error ? error.message : "Не удалось загрузить картинку.";
      setPubImageUploadError(message);
      showToast(message);
    } finally {
      setPubImageUploadBusy(false);
    }
  }

  async function connectPubChannel() {
    if (!activeBrandId) return;
    setPubChannelBusy(true);
    setPubChannelError("");
    try {
      const response = await fetch("/api/publications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "connect_channel",
          brandId: activeBrandId,
          platform: pubChannelPlatform,
          telegram: pubChannelPlatform === "telegram" ? pubChannelTelegram : undefined,
          vk: pubChannelPlatform === "vk" ? pubChannelVk : undefined,
        }),
      });
      const payload = await safeJson(response) as { error?: string; channel?: PubChannel };
      if (!response.ok || !payload.channel) throw new Error(payload.error || "Не удалось подключить канал.");
      const channel = payload.channel as PubChannel;
      setPubChannels((current) => [channel, ...current]);
      setPubChannelModalOpen(false);
      setPubChannelTelegram({ botToken: "", chatId: "" });
      setPubChannelVk({ groupId: "", accessToken: "" });
      if (pubPendingDraft) {
        const now = new Date();
        now.setMinutes(Math.ceil(now.getMinutes() / 5) * 5, 0, 0);
        setPubEditor({
          id: null,
          generationId: pubPendingDraft.generationId,
          status: null,
          providerPostUrl: null,
          retryCount: 0,
          telegramDeliveryMode: "photo_continue",
          telegramDeliveryChoice: null,
          title: pubPendingDraft.title,
          body: publicationBodyWithoutTrailingSignature(pubPendingDraft.body, effectiveBrand.signature),
          signatureEnabled: Boolean(effectiveBrand.signature.trim()),
          signatureText: effectiveBrand.signature.trim(),
          imageUrl: pubPendingDraft.imageUrl || "",
          date: localDayKey(now),
          time: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
          channelIds: [channel.id],
          busy: false,
          error: "",
        });
        setPubPendingDraft(null);
        showToast(`Канал «${channel.label}» подключён — текст уже в редакторе публикации`);
      } else {
        showToast(`Канал «${channel.label}» подключён`);
      }
    } catch (error) {
      setPubChannelError(error instanceof Error ? error.message : "Не удалось подключить канал.");
    } finally {
      setPubChannelBusy(false);
    }
  }

  async function removePubChannel(id: string, label: string) {
    if (!window.confirm(`Отключить канал «${label}»? Запланированные публикации останутся в календаре как требующие выбора другого канала.`)) return;
    try {
      const response = await fetch("/api/publications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "remove_channel", id }),
      });
      const payload = await safeJson(response) as { error?: string };
      if (!response.ok) throw new Error(payload.error || "Не удалось отключить канал.");
      setPubChannels((current) => current.filter((item) => item.id !== id));
      await refreshPublications();
      showToast(`Канал «${label}» отключён`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось отключить канал.");
    }
  }
  const [generatorMode, setGeneratorMode] = useState<"quick" | "advanced">("quick");
  // A content-plan handoff already supplies a complete editorial brief. Keep
  // the free-form beginner mode out of that path so the user is not asked to
  // type the same topic again.
  const [generatorHandoff, setGeneratorHandoff] = useState<"content-plan" | null>(null);
  const [quickPrompt, setQuickPrompt] = useState("");
  const [quickLength, setQuickLength] = useState("auto");
  // Mirrors length/customLength/manualLengthInput below (Advanced mode's
  // own custom-length trio) — kept separate because quickLength's value
  // must stay one of QUICK_LENGTH_OPTIONS' own values ("auto", a preset,
  // or "custom"), not a raw character count.
  const [quickCustomLength, setQuickCustomLength] = useState(3500);
  const [quickCustomLengthInput, setQuickCustomLengthInput] = useState("3500");
  const [quickBusy, setQuickBusy] = useState(false);
  const [quickError, setQuickError] = useState("");
  const [generatorUseBrand, setGeneratorUseBrand] = useState(true);
  const [generatorUseSemantics, setGeneratorUseSemantics] = useState(false);
  const [generatorUseCompetitors, setGeneratorUseCompetitors] = useState(false);
  const [selectedCompetitorTopicIds, setSelectedCompetitorTopicIds] = useState<string[]>(
    workspace ? [] : defaultCompetitorResult.topics.filter((item) => item.recommended).map((item) => item.id),
  );
  const [contentPlanQuery, setContentPlanQuery] = useState("");
  const [contentPlanGoal, setContentPlanGoal] = useState<ContentPlanGoal>("social");
  const [contentPlanCount, setContentPlanCount] = useState(25);
  // Deliberately not persisted to localStorage/workspace snapshot like
  // goal/count above — it's a one-off "this run only" cost toggle (forces
  // the server's existing web-research call toward news/trends instead of
  // general audience questions, see isCurrentIndustryFocus in
  // content-plan/route.ts), not a lasting preference worth restoring.
  const [contentPlanNewsAware, setContentPlanNewsAware] = useState(false);
  const [manualLengthInput, setManualLengthInput] = useState("8400");
  const [contentPlanResult, setContentPlanResult] = useState<ContentPlanResult>(emptyContentPlanResult);
  const [contentPlanMode, setContentPlanMode] = useState<ContentPlanMode>("idle");
  const [contentPlanBusy, setContentPlanBusy] = useState(false);
  const [contentPlanArchiveStatus, setContentPlanArchiveStatus] = useState<"saving" | "saved" | "modified" | "failed" | "needs-brand" | null>(null);
  const [contentPlanError, setContentPlanError] = useState("");
  const [expandedPlanItem, setExpandedPlanItem] = useState<string | null>(null);
  const [contentPlanNeedsRefresh, setContentPlanNeedsRefresh] = useState(true);
  const [selectedPlanItemIds, setSelectedPlanItemIds] = useState<string[]>([]);
  const [planReplacementOpen, setPlanReplacementOpen] = useState(false);
  const [planReplacementPreference, setPlanReplacementPreference] = useState("Другой ракурс");
  const [planReplacementComment, setPlanReplacementComment] = useState("");
  const [planReplacementBusy, setPlanReplacementBusy] = useState(false);
  const [planReplacementError, setPlanReplacementError] = useState("");
  const [planReplacements, setPlanReplacements] = useState<ContentPlanReplacement[]>([]);
  // Empty, not a friendly placeholder sentence, on purpose: title/body feed
  // both the header's character count and every "material exists" check
  // (disabled={!title && !body} on Очистить/Копировать/В публикацию below,
  // hasQualityMaterial). A non-empty default made all of those read as if
  // a real material already existed before the first generation - the
  // header showed a live character count against the target range, and
  // the result actions were clickable, on an empty workspace. The hint
  // text itself still shows via the AutoTextarea's own placeholder prop.
  const [title, setTitle] = useState(workspace ? "" : sample.seo.title);
  const [body, setBody] = useState(workspace ? "" : sample.seo.body);
  const [subtitle, setSubtitle] = useState("");
  const [metaTitle, setMetaTitle] = useState(workspace ? "" : sample.seo.title.slice(0, 70));
  const [metaDescription, setMetaDescription] = useState(workspace ? "" : "Как выбрать санаторий для восстановления: медицинский профиль, лечебные факторы, программа и документы для поездки.");
  const [editorNote, setEditorNote] = useState(workspace ? "" : "Материал подготовлен в стиле «экспертный» с целевым объёмом 8 400 знаков с пробелами. Ключевые темы: санаторий для восстановления, лечение в Карелии, лечебные программы.");
  const [busy, setBusy] = useState(false);
  const [busyStep, setBusyStep] = useState(0);
  const [generationMode, setGenerationMode] = useState<GenerationMode>("example");
  const [generationError, setGenerationError] = useState("");
  const [toast, setToast] = useState("");
  // Proactive, dismissible advice banners ("давай сделаем ... советы
  // всплывающими шапками ... от нашего ии и на базе анализа ии") — a
  // toast is too transient for advice meant to actually be read and acted
  // on (2.8s auto-dismiss), so this is its own, separate mechanism: an
  // inline banner near the relevant module's result, dismissed by hand
  // and remembered per tip id so it never nags twice. See renderAdviceTip.
  const [dismissedTips, setDismissedTips] = useState<string[]>([]);
  // All 4 real billing periods (1/3/6/12 months, 0/5/10/20% discount) —
  // was just a monthly/annual boolean, which is where the landing page's
  // pricing drifted from the account cabinet's actual picker (same
  // BILLING_PERIODS import there, see billing-actions.tsx) and hid two
  // real, cheaper options (3 and 6 months) from a visitor comparing plans
  // before ever reaching the cabinet.
  const [billing, setBilling] = useState<BillingPeriod>("monthly");
  // Bumped on every completed generation (quick, advanced, or from
  // semantics/competitors) so the result-panel scroll effect below can
  // tell "a fresh result just landed" apart from every other re-render.
  const [resultRevealTick, setResultRevealTick] = useState(0);
  const [imageResultRevealTick, setImageResultRevealTick] = useState(0);
  const [adaptationSource, setAdaptationSource] = useState(workspace ? "" : defaultAdaptationSource);
  const [adaptationGoal, setAdaptationGoal] = useState<AdaptationGoal>("proofread");
  const [adaptationTone, setAdaptationTone] = useState("Экспертный");
  const [adaptationKeywords, setAdaptationKeywords] = useState(workspace ? "" : "санаторий в Карелии, санаторий для восстановления");
  const [adaptationInstructions, setAdaptationInstructions] = useState(workspace ? "" : "Сохранить медицинскую корректность и спокойную экспертную интонацию.");
  const [adaptationResult, setAdaptationResult] = useState<AdaptedMaterial | null>(null);
  const [adaptationBusy, setAdaptationBusy] = useState(false);
  const [adaptationMode, setAdaptationMode] = useState<AdaptationMode>("example");
  const [adaptationError, setAdaptationError] = useState("");
  const [workspaceAccount, setWorkspaceAccount] = useState<WorkspaceAccount>({
    planId: "start",
    planName: PLAN_RULES.start.name,
    generationsUsed: 0,
    generationLimit: PLAN_RULES.start.generationLimit,
    generationsRemaining: PLAN_RULES.start.generationLimit,
    researchUsed: 0,
    researchLimit: PLAN_RULES.start.researchLimit,
    researchRemaining: PLAN_RULES.start.researchLimit,
    editorActionsUsed: 0,
    editorActionLimit: PLAN_RULES.start.editorActionLimit,
    editorActionsRemaining: PLAN_RULES.start.editorActionLimit,
    dialogueActionsUsed: 0,
    dialogueActionLimit: PLAN_RULES.start.dialogueActionLimit,
    dialogueActionsRemaining: PLAN_RULES.start.dialogueActionLimit,
    lifetimeGenerationsUsed: 0,
    lifetimeResearchUsed: 0,
    lifetimeEditorActionsUsed: 0,
    lifetimeDialogueActionsUsed: 0,
    daysWithKlio: 0,
    brandCount: 0,
    brandLimit: PLAN_RULES.start.brandLimit,
    seatLimit: 1,
    period: "",
    launchDiscountAvailable: false,
    avatarUrl: null,
  });
  const [workspaceBrands, setWorkspaceBrands] = useState<WorkspaceBrand[]>([]);
  const workspaceSaveQueue = useRef(createWorkspaceSaveQueue());
  const workspaceVersions = useRef(new Map<string, string>());
  const [workspaceHistory, setWorkspaceHistory] = useState<GenerationArchiveItem[]>([]);
  const pubMaterialImages = useMemo(
    () => workspaceHistory.filter((item) => item.imageUrl && item.topic === "Изображение" && (!activeBrandId || item.brandId === activeBrandId)),
    [workspaceHistory, activeBrandId],
  );
  // Read-only preview only - resolveImageUrls (api/_lib/publish-attempt.ts)
  // is the actual source of truth for what gets sent, re-derived
  // independently at send time from the same generation row by the exact
  // same "still equals slide 1" rule below. This just keeps the composer
  // from silently showing one picture while N are about to go out. Keyed
  // off generationId/imageUrl specifically (not the whole pubEditor
  // object) so it doesn't re-derive on every title/body keystroke, and it
  // covers every place pubEditor gets built (new draft, reopening a
  // scheduled entry from the calendar, the pending-draft promotion) since
  // it reads the already-open editor state instead of the source event.
  const pubCarouselSlideUrls = useMemo(() => {
    const generationId = pubEditor?.generationId;
    const imageUrl = pubEditor?.imageUrl;
    if (!generationId) return [];
    const source = workspaceHistory.find((item) => item.id === generationId);
    if (source?.topic !== "Карусель") return [];
    let slides: CarouselSlide[] = [];
    try { slides = JSON.parse(source.slidesJson || "[]"); } catch { slides = []; }
    return slides[0]?.imageUrl === imageUrl ? slides.map((slide) => slide.imageUrl).filter(Boolean) : [];
  }, [pubEditor?.generationId, pubEditor?.imageUrl, workspaceHistory]);
  const [imagePrompt, setImagePrompt] = useState("");
  const [imageSourceTitle, setImageSourceTitle] = useState("");
  const [imageAspectRatio] = useState<"1:1" | "3:4" | "4:3" | "4:5" | "16:9" | "9:16">("4:3");
  const [imageCanvasSize, setImageCanvasSize] = useState("");
  const [imageOutputFormat, setImageOutputFormat] = useState<"png" | "jpeg" | "webp">("png");
  const [imageBackground, setImageBackground] = useState<"auto" | "transparent">("auto");
  const [imageStyle, setImageStyle] = useState("");
  const [imageGeneratorMode, setImageGeneratorMode] = useState<ImageGeneratorMode>("create");
  const [imageTextMode, setImageTextMode] = useState("auto");
  const [imageText, setImageText] = useState("");
  const [logoPlacement, setLogoPlacement] = useState("scene");
  const [logoPosition, setLogoPosition] = useState("bottom-right");
  const [useLogoInImage, setUseLogoInImage] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState("");
  const [imageResult, setImageResult] = useState<GenerationArchiveItem | null>(null);
  // The edit form clears its source after a successful request. Keep only
  // the URL used for that completed edit so the result can still show a
  // before/after comparison without treating the old source as a new input.
  const [imageComparisonSourceUrl, setImageComparisonSourceUrl] = useState("");
  const [imageComparisonPosition, setImageComparisonPosition] = useState(50);
  const [imageEditSourceId, setImageEditSourceId] = useState<string | null>(null);
  const [imageReferenceUrl, setImageReferenceUrl] = useState("");
  // A freshly selected source already exists in the browser. Show that local
  // file immediately instead of waiting for S3 and then downloading the same
  // bytes back through /api/uploads just to paint the preview.
  const [imageReferencePreviewUrl, setImageReferencePreviewUrl] = useState("");
  const imageReferencePreviewUrlRef = useRef("");
  const [imageReferenceSourceId, setImageReferenceSourceId] = useState("");
  const [imageEditMask, setImageEditMask] = useState("");
  const [imageStreamPreview, setImageStreamPreview] = useState("");
  const [imageReferenceBusy, setImageReferenceBusy] = useState(false);
  const [imageReferenceError, setImageReferenceError] = useState("");
  const imageErrorRef = useRef<HTMLParagraphElement | null>(null);
  const imageReferenceErrorRef = useRef<HTMLElement | null>(null);
  const [imageAdditionalReferences, setImageAdditionalReferences] = useState<Array<{ url: string; title: string; purpose: "object" | "style" }>>([]);
  const imageReferenceInputRef = useRef<HTMLInputElement | null>(null);
  const imageAdditionalReferenceInputRef = useRef<HTMLInputElement | null>(null);
  const imageReferenceDisplayUrl = imageReferencePreviewUrl || imageReferenceUrl || (imageEditSourceId ? imageResult?.imageUrl || "" : "");

  function replaceImageReferencePreviewUrl(nextUrl: string) {
    const previousUrl = imageReferencePreviewUrlRef.current;
    if (previousUrl && previousUrl !== nextUrl) URL.revokeObjectURL(previousUrl);
    imageReferencePreviewUrlRef.current = nextUrl;
    setImageReferencePreviewUrl(nextUrl);
  }

  const imageComparisonSourceUrlRef = useRef("");
  function replaceImageComparisonSourceUrl(nextUrl: string) {
    const previousUrl = imageComparisonSourceUrlRef.current;
    if (previousUrl.startsWith("blob:") && previousUrl !== nextUrl) URL.revokeObjectURL(previousUrl);
    imageComparisonSourceUrlRef.current = nextUrl;
    setImageComparisonSourceUrl(nextUrl);
  }

  useEffect(() => () => {
    if (imageReferencePreviewUrlRef.current) URL.revokeObjectURL(imageReferencePreviewUrlRef.current);
    imageReferencePreviewUrlRef.current = "";
    if (imageComparisonSourceUrlRef.current.startsWith("blob:")) URL.revokeObjectURL(imageComparisonSourceUrlRef.current);
    imageComparisonSourceUrlRef.current = "";
  }, []);
  const [carouselSlideCount, setCarouselSlideCount] = useState("5");
  const [carouselIndicatorMode, setCarouselIndicatorMode] = useState<CarouselSlideIndicatorMode>("numbers");
  const [carouselAspectRatio, setCarouselAspectRatio] = useState<"1:1" | "3:4" | "4:3" | "4:5" | "16:9" | "9:16">("1:1");
  const [carouselTemplate, setCarouselTemplate] = useState<CarouselTemplateId>(DEFAULT_CAROUSEL_TEMPLATE);
  const [carouselBusy, setCarouselBusy] = useState(false);
  const [carouselSlideBusy, setCarouselSlideBusy] = useState<number | null>(null);
  const [carouselLightboxIndex, setCarouselLightboxIndex] = useState<number | null>(null);
  const [carouselError, setCarouselError] = useState("");
  const [carouselResult, setCarouselResult] = useState<{ slides: CarouselSlide[]; archive: GenerationArchiveItem } | null>(null);
  const carouselSlidesTotal = carouselResult?.slides.length ?? 0;
  const carouselLightboxNavigation = useMemo(() => {
    if (carouselLightboxIndex === null || carouselSlidesTotal === 0) return undefined;
    return {
      current: carouselLightboxIndex + 1,
      total: carouselSlidesTotal,
      onPrevious: () => setCarouselLightboxIndex(index => index === null ? null : Math.max(0, index - 1)),
      onNext: () => setCarouselLightboxIndex(index => index === null ? null : Math.min(carouselSlidesTotal - 1, index + 1)),
    };
  }, [carouselLightboxIndex, carouselSlidesTotal]);
  const carouselLightboxSlide = carouselResult?.slides[carouselLightboxIndex ?? -1] ?? null;
  const [pendingCarouselSource, setPendingCarouselSource] = useState<{ generationId: string } | { text: string } | null>(null);
  const imageSourceMaterial = useMemo(() => {
    const sourceId = pendingCarouselSource && "generationId" in pendingCarouselSource
      ? pendingCarouselSource.generationId
      : "";
    if (!sourceId || !imageResult?.imageUrl) return null;
    const source = workspaceHistory.find(item => item.id === sourceId);
    if (!source || source.topic === "Изображение" || source.topic === "Карусель" || !source.body.trim()) return null;
    return source;
  }, [imageResult?.imageUrl, pendingCarouselSource, workspaceHistory]);
  const imageReferenceMaterials = useMemo(
    () => workspaceHistory.filter(item => Boolean(item.imageUrl)).slice(0, 30),
    [workspaceHistory],
  );
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [materialCarouselLightbox, setMaterialCarouselLightbox] = useState<{ slides: CarouselSlide[]; index: number; title: string } | null>(null);
  const materialCarouselLightboxSlide = materialCarouselLightbox?.slides[materialCarouselLightbox.index] ?? null;
  const materialCarouselLightboxNavigation = useMemo(() => {
    if (!materialCarouselLightbox || materialCarouselLightbox.slides.length < 2) return undefined;
    return {
      current: materialCarouselLightbox.index + 1,
      total: materialCarouselLightbox.slides.length,
      onPrevious: () => setMaterialCarouselLightbox(current => current ? { ...current, index: Math.max(0, current.index - 1) } : current),
      onNext: () => setMaterialCarouselLightbox(current => current ? { ...current, index: Math.min(current.slides.length - 1, current.index + 1) } : current),
    };
  }, [materialCarouselLightbox]);
  const [workspaceMaterials, setWorkspaceMaterials] = useState<SavedWorkspaceMaterial[]>([]);
  const [workspaceUserName, setWorkspaceUserName] = useState("Сергей");
  const [workspaceUserKey, setWorkspaceUserKey] = useState("");
  const [workspaceMode, setWorkspaceMode] = useState<"dialogue" | "professional">("professional");
  const [dialogueRailCollapsed, setDialogueRailCollapsed] = useState(true);
  const [professionalRailCollapsed, setProfessionalRailCollapsed] = useState(false);

  const [modeSaving, setModeSaving] = useState(false);
  const [dialogueImport, setDialogueImport] = useState<{ id: string; nonce: number } | null>(null);
  const [workspaceReady, setWorkspaceReady] = useState(!workspace);
  useLayoutEffect(() => {
    if (!workspace || !workspaceReady || workspaceMode !== "professional") return;
    const rail = document.querySelector<HTMLElement>(".workspace-shell.is-professional .workspace-sidebar");
    if (!rail) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const top = Math.max(16, rail.getBoundingClientRect().top);
      const space = `${Math.max(0, Math.floor(window.innerHeight - top - 16))}px`;
      if (rail.style.getPropertyValue("--professional-rail-space") !== space) rail.style.setProperty("--professional-rail-space", space);
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(measure); };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [workspace, workspaceReady, workspaceMode, activeModule, professionalRailCollapsed]);

  const [workspaceSaving, setWorkspaceSaving] = useState(false);
  const [workspaceDataError, setWorkspaceDataError] = useState("");
  const historyOpen = activeModule === "history";
  const [archivePage, setArchivePage] = useState<{ brandId: string; history: string | null; materials: string | null } | null>(null);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [archiveLoadError, setArchiveLoadError] = useState("");
  const archiveRequest = useRef(0);
  const [materialsFilter, setMaterialsFilter] = useState<MaterialsFilter>("all");
  const [materialsDateRange, setMaterialsDateRange] = useState<MaterialsDateRange>("all");
  const [moduleMaterialSources, setModuleMaterialSources] = useState<Partial<Record<SavedMaterialType, string>>>({});
  const [materialSavingType, setMaterialSavingType] = useState<SavedMaterialType | null>(null);
  // Keep topic-status writes for one saved plan in order. Without a small
  // per-material queue, clicking several topics quickly makes concurrent
  // read-modify-write requests overwrite one another in the database.
  const savedPlanStatusQueue = useRef(new Map<string, Promise<void>>());
  // Which saved content-plan card (if any) has its full topic list expanded
  // in the Материалы list — see the material-content_plan card below. Only
  // one at a time; "В модуль" already exists for reopening the whole plan,
  // this is for picking a single topic without round-tripping through it.
  const [expandedPlanMaterialId, setExpandedPlanMaterialId] = useState<string | null>(null);
  const [archiveEditorItem, setArchiveEditorItem] = useState<GenerationArchiveItem | null>(null);
  const [archiveEditorOriginal, setArchiveEditorOriginal] = useState<GenerationArchiveItem | null>(null);
  const [archiveEditorSaving, setArchiveEditorSaving] = useState(false);
  const [archiveEditorBusy, setArchiveEditorBusy] = useState(false);
  const [archiveEditorError, setArchiveEditorError] = useState("");
  const [archiveEditorChanges, setArchiveEditorChanges] = useState<string[]>([]);
  const [archiveEditorTone, setArchiveEditorTone] = useState("Экспертный");
  const [archiveTransformGoal, setArchiveTransformGoal] = useState<AdaptationGoal>("proofread");
  const [brandCreatorOpen, setBrandCreatorOpen] = useState(false);
  const [brandMenuOpen, setBrandMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const [feedbackError, setFeedbackError] = useState("");
  const [feedbackHistory, setFeedbackHistory] = useState<FeedbackMessageRecord[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  // Separate counts (and separate account-menu rows below), not one
  // combined badge - "Новости" (one-way, from the KLIO team) and
  // "Обращения" (this visitor's own Q&A) are different things with
  // different unread meanings; site owner asked for them as two rows, not
  // tabs sharing one entry point ("разными строками в меню лк, а не
  // разными вкладками в одной").
  const [feedbackUnreadReplies, setFeedbackUnreadReplies] = useState(0);
  const [feedbackUnreadNews, setFeedbackUnreadNews] = useState(0);
  const [feedbackTab, setFeedbackTab] = useState<"support" | "news">("support");
  const feedbackThreadRef = useRef<HTMLDivElement | null>(null);
  const [newBrandName, setNewBrandName] = useState("");
  const [brandSwitchBusy, setBrandSwitchBusy] = useState(false);
  // Scroll target for resultRevealTick below - the top of the result
  // panel, so a fresh generation on mobile (where the brief and result
  // stack vertically) scrolls the result into view instead of finishing
  // off-screen below the fold.
  const resultPanelRef = useRef<HTMLDivElement>(null);
  const imageGeneratorPreviewRef = useRef<HTMLDivElement>(null);
  const geoPickerRef = useRef<HTMLDivElement>(null);
  const brandPickerRef = useRef<HTMLDivElement>(null);
  const dialogueBrandPickerRef = useRef<HTMLDivElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  // The generator's target is the ready-to-publish text, not merely the
  // body: Telegram and other channels receive the headline and hook too.
  const characters = useMemo(() => [title, subtitle, body].filter(Boolean).join("\n\n").trim().length, [body, subtitle, title]);
  useEffect(() => {
    if (!resultRevealTick || !resultPanelRef.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animation = resultPanelRef.current.animate([
      { opacity: 0, transform: "translateX(24px)" },
      { opacity: 1, transform: "translateX(0)" },
    ], { duration: 580, easing: "cubic-bezier(.16,1,.3,1)" });
    return () => animation.cancel();
  }, [resultRevealTick]);

  const hasGeneratedResult = Boolean(title.trim() || body.trim() || generationMode === "ai" || generationMode === "demo");
  const generatedResultDirty = Boolean(generatedArchiveId && generatedResultSnapshot && (
    title !== generatedResultSnapshot.title || body !== generatedResultSnapshot.body ||
    subtitle !== generatedResultSnapshot.subtitle || metaTitle !== generatedResultSnapshot.metaTitle ||
    metaDescription !== generatedResultSnapshot.metaDescription
  ));
  const foundationReady = Boolean(
    brand.name.trim()
    && brand.description.trim()
    && brand.positioning.trim()
    && brand.audience.trim()
    && brand.advantages.trim(),
  );
  const effectiveBrand = brand;
  const voiceMissing = missingVoiceFoundation(brand);
  const brandChecklist = useMemo(() => [
    {
      label: "Основа",
      detail: "название, описание и позиционирование",
      complete: Boolean(effectiveBrand.name.trim() && effectiveBrand.description.trim() && effectiveBrand.positioning.trim()),
    },
    {
      label: "Аудитория и факты",
      detail: "кому говорим и чем подтверждаем",
      complete: Boolean(effectiveBrand.audience.trim() && effectiveBrand.advantages.trim()),
    },
    {
      label: "Голос и безопасность",
      detail: "интонация, ограничения и стоп-слова",
      complete: Boolean(effectiveBrand.voice.trim() && effectiveBrand.restrictions.trim() && effectiveBrand.prohibited.trim()),
    },
  ], [effectiveBrand]);
  const brandScore = Math.round((brandChecklist.filter((item) => item.complete).length / brandChecklist.length) * 100);
  const semanticClusters = useMemo(() => [
    "Все группы",
    ...Array.from(new Set(semanticResult.keywords.map((item) => item.cluster))),
  ], [semanticResult]);
  const visibleSemanticKeywords = useMemo(
    () => activeSemanticCluster === "Все группы"
      ? semanticResult.keywords
      : semanticResult.keywords.filter((item) => item.cluster === activeSemanticCluster),
    [activeSemanticCluster, semanticResult],
  );
  const selectedSemanticKeywords = useMemo(
    () => semanticResult.keywords.filter((item) => selectedSemanticIds.includes(item.id)),
    [selectedSemanticIds, semanticResult],
  );
  const selectedClusters = useMemo(
    () => new Set(selectedSemanticKeywords.map((item) => item.cluster)).size,
    [selectedSemanticKeywords],
  );
  const semanticAnalysisReady = semanticMode !== "idle" && !semanticNeedsRefresh;
  const selectedGeoCityIds = useMemo(() => new Set(semanticGeo.cityIds), [semanticGeo]);
  const selectedGeoScopes = useMemo(() => semanticGeoScopes(semanticGeo), [semanticGeo]);
  const semanticRegion = useMemo(() => {
    return selectedGeoScopes.length ? selectedGeoScopes.map((scope) => scope.label).join(", ") : "Россия";
  }, [selectedGeoScopes]);
  const semanticGeoSummary = useMemo(() => {
    if (!selectedGeoScopes.length) return "Вся Россия";
    const visible = selectedGeoScopes.slice(0, 2).map((scope) => scope.label);
    return selectedGeoScopes.length > 2
      ? `${visible.join(", ")} и ещё ${selectedGeoScopes.length - 2}`
      : visible.join(", ");
  }, [selectedGeoScopes]);
  const visibleGeoTree = useMemo(() => {
    const query = normalizeForSearch(semanticGeoSearch);
    if (!query) return russianGeoTree;
    return russianGeoTree.flatMap((district) => {
      if (normalizeForSearch(district.name).includes(query)) return [district];
      const regions = district.regions.flatMap((region) => {
        if (normalizeForSearch(region.name).includes(query)) return [region];
        const cities = region.cities.filter((city) => normalizeForSearch(city).includes(query));
        return cities.length ? [{ ...region, cities }] : [];
      });
      return regions.length ? [{ ...district, regions }] : [];
    });
  }, [semanticGeoSearch]);
  const adaptationSourceWords = useMemo(
    () => adaptationSource.trim().split(/\s+/).filter(Boolean).length,
    [adaptationSource],
  );
  const selectedCompetitorTopics = useMemo(
    () => competitorResult.topics.filter((item) => selectedCompetitorTopicIds.includes(item.id)),
    [competitorResult, selectedCompetitorTopicIds],
  );
  const selectedCompetitorArticleTopics = useMemo(
    () => selectedCompetitorTopics.filter(isCompetitorArticleOpportunity),
    [selectedCompetitorTopics],
  );
  const competitorArticleOpportunities = useMemo(
    () => competitorResult.topics.filter(isCompetitorArticleOpportunity),
    [competitorResult.topics],
  );
  const competitorSerpRecommendation = useMemo(() => {
    const brandRank = competitorSerp.find((item) => item.kind === "brand")?.rank;
    const directCompetitors = competitorSerp.filter((item) => item.kind === "competitor").length;
    const salesPlatforms = competitorSerp.filter((item) => item.kind === "aggregator").length;
    if (brandRank && brandRank <= 3) return {
      title: `Ваш сайт уже в верхней части выдачи — позиция ${brandRank}`,
      text: "Не создавайте дубль страницы под этот же запрос. Матрица ниже поможет проверить, есть ли смысл усилить существующую страницу или перейти к другому кластеру.",
    };
    if (brandRank) return {
      title: `Ваш сайт найден на позиции ${brandRank}`,
      text: "Проверьте в матрице, чего не хватает вашей странице. Если разрывов нет, для роста лучше выбрать другой поисковый кластер, а не писать похожую статью.",
    };
    if (directCompetitors > 0) return {
      title: "Ваш сайт не попал в первые 10 результатов",
      text: "В выдаче есть прямые конкуренты. Сначала проверьте в матрице, есть ли подтверждённый смысловой разрыв; только тогда создавайте новый материал.",
    };
    if (salesPlatforms >= 3) return {
      title: "В выдаче преобладают площадки продаж",
      text: "По этому запросу люди чаще ищут бронирование или сравнение предложений, а не статью. Проверьте карточки и условия продаж; для контента выберите более информационный запрос.",
    };
    return {
      title: "Ваш сайт не найден в первых 10 результатах",
      text: "Проверьте, какую задачу решают страницы в выдаче, и выберите подходящий поисковый кластер в семантике. Матрица подскажет, есть ли тема для нового материала.",
    };
  }, [competitorSerp]);
  const generatorBrandReady = useBrand && Boolean(effectiveBrand.name.trim());
  const generatorSemanticsReady = semanticAnalysisReady && selectedSemanticKeywords.length > 0;
  const generatorCompetitorsReady = competitorMode !== "example" && !competitorNeedsRefresh && selectedCompetitorArticleTopics.length > 0;
  const generatorBrandContextDescription = generatorUseBrand
    ? generatorBrandReady ? `Учитывать профиль «${effectiveBrand.name}»` : "Включите и заполните профиль бренда"
    : "Добавить данные профиля бренда";
  const generatorSemanticsContextDescription = generatorSemanticsReady
    ? generatorUseSemantics ? `Учитывать выбранные фразы · ${selectedSemanticKeywords.length}` : `Добавить выбранные фразы · ${selectedSemanticKeywords.length}`
    : generatorUseSemantics
      ? semanticNeedsRefresh ? "Обновите запросы в разделе «Семантика»" : "Выберите запросы в разделе «Семантика»"
      : "Использовать запросы из раздела «Семантика»";
  const generatorCompetitorsContextDescription = generatorCompetitorsReady
    ? generatorUseCompetitors ? `Учитывать выбранные выводы · ${selectedCompetitorTopics.length}` : `Добавить выбранные выводы · ${selectedCompetitorTopics.length}`
    : generatorUseCompetitors
      ? "Постройте матрицу и выберите выводы"
      : "Использовать выводы из анализа конкурентов";
  const contentPlanProgress = useMemo(() => ({
    ready: contentPlanResult.items.filter((item) => item.status === "Готово").length,
    working: contentPlanResult.items.filter((item) => item.status === "В работе").length,
  }), [contentPlanResult.items]);
  const loadedCompetitorSources = useMemo(
    () => competitorResult.competitors.filter((item) => item.status === "loaded" || item.status === "example").length,
    [competitorResult],
  );
  const validCompetitorEntries = useMemo(
    () => competitors.filter((item) => /^https?:\/\//i.test(item.url.trim())).length,
    [competitors],
  );
  const activeAdaptationPlan = ADAPTATION_PLANS[adaptationGoal];
  const activeArchivePlan = ADAPTATION_PLANS[archiveTransformGoal];
  const workspaceSnapshot = useMemo<BrandWorkspaceSnapshot>(() => ({
    useBrand,
    profileMode: "expert",
    semantics: {
      query: semanticQuery,
      geo: semanticGeo,
      result: semanticResult,
      selectedIds: selectedSemanticIds,
      mode: semanticMode,
      needsRefresh: semanticNeedsRefresh,
    },
    competitors: {
      query: competitorQuery,
      focusSource: competitorFocusSource,
      entries: competitors,
      comment: competitorComment,
      result: competitorResult,
      selectedIds: selectedCompetitorTopicIds,
      mode: competitorMode,
      needsRefresh: competitorNeedsRefresh,
    },
    contentPlan: {
      query: contentPlanQuery,
      count: contentPlanCount,
      result: contentPlanResult,
      mode: contentPlanMode,
      needsRefresh: contentPlanNeedsRefresh,
    },
    // The generator's brief/result is deliberately NOT part of the saved
    // snapshot (see applyWorkspaceBrand's matching reset below) — unlike
    // semantics/competitors/content-plan/adaptation, which are ongoing
    // setup work worth keeping, a generator draft left over from an
    // earlier topic silently reappearing on the next visit or brand
    // switch was creating confusing "mixed" briefs (reported by the site
    // owner: an old topic bleeding into an unrelated new one).
    adaptation: {
      source: adaptationSource,
      goal: adaptationGoal,
      tone: adaptationTone,
      keywords: adaptationKeywords,
      instructions: adaptationInstructions,
      result: adaptationResult,
      mode: adaptationMode,
    },
  }), [
    adaptationGoal, adaptationInstructions, adaptationKeywords, adaptationMode, adaptationResult, adaptationSource, adaptationTone,
    competitorComment, competitorFocusSource, competitorMode, competitorNeedsRefresh, competitorQuery, competitorResult,
    competitors, contentPlanCount, contentPlanMode, contentPlanNeedsRefresh, contentPlanQuery, contentPlanResult,
    selectedCompetitorTopicIds, selectedSemanticIds, semanticGeo, semanticMode, semanticNeedsRefresh, semanticQuery, semanticResult,
    useBrand,
  ]);
  const workspaceSnapshotJson = useMemo(() => JSON.stringify(workspaceSnapshot), [workspaceSnapshot]);
  const latestBrandSaveSnapshot = useRef("");
  latestBrandSaveSnapshot.current = useMemo(() => JSON.stringify({ action: "save_brand", brandId: activeBrandId, profile: effectiveBrand, workspace: workspaceSnapshot }), [activeBrandId, effectiveBrand, workspaceSnapshot]);
  const activeWorkspaceBrand = useMemo(
    () => workspaceBrands.find((item) => item.id === activeBrandId) ?? null,
    [activeBrandId, workspaceBrands],
  );
  const activeBrandLogoUrl = activeBrandId && (activeWorkspaceBrand?.profile.logoKey || brand.logoKey)
    ? `/api/brand/logo?brandId=${encodeURIComponent(activeBrandId)}`
    : "";
  // Raw brand-scoped lists, archived items included — the "Архив" tab and
  // its count need these; every other tab works off the *Live variants
  // below instead, so an archived item doesn't linger in "Все материалы"
  // or inflate its count (the whole point of archiving is that it stops
  // "hanging around" there — see archiveArchiveItem/archiveSavedMaterial).
  const activeBrandArticles = useMemo(
    // item.brandId is nullable (a material generated with no brand active -
    // now a fully supported path, see generate()/generateQuick() - stores
    // null), while activeBrandId is always a plain string ("" when no
    // brand is selected). Comparing them directly left every brandless
    // material invisible here (null !== "") - it saved fine, just looked
    // like it vanished from "Материалы" the moment nothing else was
    // showing it back.
    () => workspaceHistory.filter((item) => (item.brandId ?? "") === activeBrandId),
    [activeBrandId, workspaceHistory],
  );
  const activeBrandSavedMaterials = useMemo(
    () => workspaceMaterials.filter((item) => item.brandId === activeBrandId),
    [activeBrandId, workspaceMaterials],
  );
  const activeBrandArticlesLive = useMemo(
    () => activeBrandArticles.filter((item) => !item.archivedAt),
    [activeBrandArticles],
  );
  const activeBrandSavedMaterialsLive = useMemo(
    () => activeBrandSavedMaterials.filter((item) => !item.archivedAt),
    [activeBrandSavedMaterials],
  );
  const archivedBrandArticles = useMemo(
    () => activeBrandArticles.filter((item) => item.archivedAt),
    [activeBrandArticles],
  );
  const archivedBrandSavedMaterials = useMemo(
    () => activeBrandSavedMaterials.filter((item) => item.archivedAt),
    [activeBrandSavedMaterials],
  );
  const materialsFilterOptions = useMemo(() => [
    { id: "all" as const, label: "Все материалы", count: activeBrandArticlesLive.length + activeBrandSavedMaterialsLive.length },
    { id: "article" as const, label: "Статьи и тексты", count: activeBrandArticlesLive.filter(item => item.topic !== "Тема из диалога" && item.topic !== "Заметка из диалога" && !isImageMaterial(item)).length },
    { id: "image" as const, label: "Изображения", count: activeBrandArticlesLive.filter(isImageMaterial).length },
    { id: "dialogue_topic" as const, label: "Темы", count: activeBrandArticlesLive.filter(item => item.topic === "Тема из диалога").length },
    { id: "dialogue_note" as const, label: "Заметки", count: activeBrandArticlesLive.filter(item => item.topic === "Заметка из диалога").length },
    { id: "content_plan" as const, label: "Контент‑планы", count: activeBrandSavedMaterialsLive.filter((item) => item.type === "content_plan").length },
    { id: "semantics" as const, label: "Семантика", count: activeBrandSavedMaterialsLive.filter((item) => item.type === "semantics").length },
    { id: "competitors" as const, label: "Анализ конкурентов", count: activeBrandSavedMaterialsLive.filter((item) => item.type === "competitors").length },
    { id: "archived" as const, label: "Архив", count: archivedBrandArticles.length + archivedBrandSavedMaterials.length },
  ], [activeBrandArticlesLive, activeBrandSavedMaterialsLive, archivedBrandArticles, archivedBrandSavedMaterials]);
  const visibleBrandArticles = (materialsFilter === "archived"
    ? archivedBrandArticles
    : materialsFilter === "all" ? activeBrandArticlesLive
    : materialsFilter === "article" ? activeBrandArticlesLive.filter(item => item.topic !== "Тема из диалога" && item.topic !== "Заметка из диалога" && !isImageMaterial(item))
    : materialsFilter === "image" ? activeBrandArticlesLive.filter(isImageMaterial)
    : materialsFilter === "dialogue_topic" ? activeBrandArticlesLive.filter(item => item.topic === "Тема из диалога")
    : materialsFilter === "dialogue_note" ? activeBrandArticlesLive.filter(item => item.topic === "Заметка из диалога") : [])
    .filter((item) => isWithinMaterialsDateRange(item.createdAt, materialsDateRange));
  const visibleBrandSavedMaterials = (materialsFilter === "archived"
    ? archivedBrandSavedMaterials
    : materialsFilter === "all"
      ? activeBrandSavedMaterialsLive
      : materialsFilter === "article"
        ? []
        : activeBrandSavedMaterialsLive.filter((item) => item.type === materialsFilter))
    .filter((item) => isWithinMaterialsDateRange(item.createdAt, materialsDateRange));
  const normalizedContentPlanQuery = contentPlanQuery.trim();
  const semanticPlanQuery = (semanticResult.primaryQuery || semanticQuery).trim();
  const brandPlanBasisSelected = Boolean(useBrand && !normalizedContentPlanQuery);
  const semanticPlanBasisSelected = Boolean(semanticPlanQuery && normalizedContentPlanQuery === semanticPlanQuery);
  const visibleMaterials = [
    ...visibleBrandArticles.map((item) => ({ kind: "article" as const, item })),
    ...visibleBrandSavedMaterials.map((item) => ({ kind: "saved" as const, item })),
  ].sort((left, right) => new Date(right.item.createdAt).getTime() - new Date(left.item.createdAt).getTime());
  // Excludes archived items, same reasoning as materialsFilterOptions above
  // — the header/sidebar "Материалы N" badge shouldn't count something the
  // person specifically moved out of their way.
  const activeMaterialCount = activeBrandArticlesLive.length + activeBrandSavedMaterialsLive.length;
  const generationProgress = Math.min(100, Math.round((workspaceAccount.generationsUsed / Math.max(workspaceAccount.generationLimit, 1)) * 100));
  const researchProgress = Math.min(100, Math.round((workspaceAccount.researchUsed / Math.max(workspaceAccount.researchLimit, 1)) * 100));
  const editorProgress = Math.min(100, Math.round((workspaceAccount.editorActionsUsed / Math.max(workspaceAccount.editorActionLimit, 1)) * 100));
  const archiveEditorDirty = Boolean(archiveEditorItem && archiveEditorOriginal && [
    archiveEditorItem.title !== archiveEditorOriginal.title,
    archiveEditorItem.body !== archiveEditorOriginal.body,
    archiveEditorItem.metaTitle !== archiveEditorOriginal.metaTitle,
    archiveEditorItem.metaDescription !== archiveEditorOriginal.metaDescription,
    archiveEditorItem.editorialComment !== archiveEditorOriginal.editorialComment,
    archiveEditorTone !== (archiveEditorOriginal.tone || "Экспертный"),
  ].some(Boolean));

  useEffect(() => {
    // Keep the pre-paint document theme, saved preference and toggle state in
    // agreement, including after hydration recovery and client navigation.
    // Deferred a tick (rather than calling setTheme directly in the
    // effect body) purely to satisfy react-hooks/set-state-in-effect,
    // which flags any synchronous setState in an effect on the
    // assumption it causes a cascading render loop - not a real concern
    // for a []-dependency, mount-only, hydration-safety sync like this
    // one, but queueing it keeps the codebase's zero-eslint-disable
    // baseline intact instead of carving out an exception.
    queueMicrotask(() => {
      const root = document.documentElement;
      let initialTheme: "light" | "dark" = root.dataset.theme === "light" ? "light" : "dark";
      try {
        const savedTheme = window.localStorage.getItem("klio-theme");
        if (savedTheme === "light" || savedTheme === "dark") initialTheme = savedTheme;
      } catch {
        // Keep the theme already applied to the document if storage is blocked.
      }
      // Also repair the DOM after hydration/client navigation, not just the
      // toggle icon: all module palettes must read the same theme as React.
      root.setAttribute("data-theme", initialTheme);
      setTheme(initialTheme);
    });
    queueMicrotask(() => {
      try {
        const saved = window.localStorage.getItem("clio-dismissed-tips-v1");
        if (saved) setDismissedTips(JSON.parse(saved));
      } catch {
        // A tip just shows again this visit — not worth failing hydration over.
      }
    });
  }, []);

  // The plain CSS transition this used to lean on (background-color/
  // color/border-color on every element) looked like a stutter rather
  // than a fade in practice: almost every card here paints its surface
  // with a multi-stop background: radial-gradient(...), linear-
  // gradient(...), and gradients don't have a well-defined CSS
  // interpolation — browsers mostly just snap them instantly — while
  // plain solid colors on the same page (text, borders) DID fade
  // smoothly, so the two kinds of elements visibly disagreed mid-
  // transition. The View Transitions API sidesteps that entirely: it
  // diffs two full-page screenshots (before/after the DOM mutation)
  // instead of animating individual CSS properties, so it doesn't care
  // how many gradients are involved. --theme-x/-y/-r (click position +
  // distance to the farthest corner) drive a clip-path circle the new
  // screenshot wipes in with — see the ::view-transition-new(root)
  // keyframe in globals.css. Falls back to an instant switch (no
  // animation, same as before this feature existed) on browsers without
  // startViewTransition.
  function toggleTheme(event?: ReactMouseEvent<HTMLButtonElement>) {
    const next = theme === "dark" ? "light" : "dark";
    const x = event?.clientX ?? window.innerWidth;
    const y = event?.clientY ?? 0;
    const radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    const root = document.documentElement;
    root.style.setProperty("--theme-x", `${x}px`);
    root.style.setProperty("--theme-y", `${y}px`);
    root.style.setProperty("--theme-r", `${radius}px`);

    const applyTheme = () => {
      root.setAttribute("data-theme", next);
      try {
        window.localStorage.setItem("klio-theme", next);
      } catch {
        // Non-fatal — the toggle still works for the rest of this visit,
        // it just won't be remembered on the next one.
      }
    };

    const withViewTransition = (document as DocumentWithViewTransition).startViewTransition;
    if (withViewTransition) withViewTransition.call(document, applyTheme);
    else applyTheme();
    setTheme(next);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => setIntro(false), 1200);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/ai-status", { cache: "no-store", headers: { Accept: "application/json" } })
      .then(async (response) => {
        if (!response.ok) throw new Error("AI status unavailable");
        return response.json() as Promise<{ connected?: boolean }>;
      })
      .then((status) => {
        if (cancelled) return;
        setAiConnection(status.connected ? "connected" : "disconnected");
      })
      .catch(() => {
        if (!cancelled) setAiConnection("disconnected");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!workspace) return;
    let cancelled = false;

    const loadWorkspace = async () => {
      setWorkspaceReady(false);
      setWorkspaceDataError("");
      try {
        const response = await fetch("/api/workspace", { cache: "no-store", headers: { Accept: "application/json" } });
        if (response.status === 401) {
          window.location.assign("/login?return_to=%2Fworkspace");
          return;
        }
        const payload = await safeJson(response) as {
          error?: string;
          user?: { displayName?: string };
          account?: WorkspaceAccount;
          brands?: unknown[];
          workspaceMode?: "dialogue" | "professional";
          history?: GenerationArchiveItem[];
          materials?: SavedWorkspaceMaterial[];
        };
        if (!response.ok || !payload.account) throw new Error(payload.error || "Не удалось загрузить кабинет.");
        const records = (payload.brands ?? []).map(normalizeWorkspaceBrand).filter((item): item is WorkspaceBrand => Boolean(item));
        const account = payload.account;

        if (cancelled) return;
        setWorkspaceUserName(payload.user?.displayName || "Пользователь");
        setWorkspaceUserKey((payload.user as { email?: string } | undefined)?.email || "account");
        setWorkspaceMode(payload.workspaceMode === "dialogue" ? "dialogue" : "professional");
        setWorkspaceAccount(account);
        setWorkspaceBrands(records);
        setWorkspaceHistory(Array.isArray(payload.history) ? payload.history : []);
        setWorkspaceMaterials(Array.isArray(payload.materials) ? payload.materials : []);
        const remembered = window.localStorage.getItem("clio-active-brand-id-v1");
        const selected = records.find((item) => item.id === remembered) ?? records[0];
        if (selected) applyWorkspaceBrand(selected);
        else {
          activeBrandIdRef.current = "";
          setActiveBrandId("");
          window.localStorage.removeItem("clio-active-brand-id-v1");
          setBrand(emptyBrandProfile());
          setWorkspaceReady(true);
        }
      } catch (error) {
        if (cancelled) return;
        setWorkspaceDataError(error instanceof Error ? error.message : "Не удалось загрузить кабинет.");
        setWorkspaceReady(true);
      }
    };

    void loadWorkspace();
    return () => {
      cancelled = true;
    };
  }, [workspace]);

  // Refresh replies while the chat is open, and badges in the background.
  // Pause during a send so an older snapshot cannot overwrite its result.
  useEffect(() => {
    if (!workspace || feedbackBusy) return;
    const activeKind = feedbackOpen ? feedbackTab : null;
    return startFeedbackSync((snapshot) => {
      // Keep the same array when displayed messages are unchanged, so a
      // poll doesn't scroll someone back down while reading older replies.
      setFeedbackHistory(current => current.length === snapshot.messages.length && current.every((message, index) => {
        const next = snapshot.messages[index];
        return message.id === next.id && message.sender === next.sender && message.body === next.body && message.createdAt === next.createdAt;
      }) ? current : snapshot.messages);
      setAnnouncements(snapshot.announcements);
      setFeedbackUnreadReplies(activeKind === "support" ? 0 : snapshot.unreadRepliesCount);
      setFeedbackUnreadNews(activeKind === "news" ? 0 : snapshot.unreadAnnouncementsCount);
    }, activeKind);
  }, [workspace, feedbackOpen, feedbackTab, feedbackBusy]);

  const signOutOfWorkspace = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/");
    }
  };

  // Shared by both account-menu rows ("Новости"/"Обращения" below) — opens
  // the same modal already showing the right content, and marks only that
  // row's own badge as seen (api/feedback/route.ts's PATCH takes `kind` for
  // exactly this - opening one must never clear the other's unread count).
  // Optimistic clear so the badge doesn't flash while the request is in flight.
  function openFeedback(kind: "news" | "support") {
    setAccountMenuOpen(false);
    setFeedbackTab(kind);
    setFeedbackOpen(true);
    setFeedbackError("");
    if (kind === "news") setFeedbackUnreadNews(0); else setFeedbackUnreadReplies(0);
  }

  async function submitFeedback() {
    const message = feedbackMessage.trim();
    if (!message) {
      setFeedbackError("Напишите сообщение.");
      return;
    }
    setFeedbackBusy(true);
    setFeedbackError("");
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Не удалось отправить сообщение.");
      // Appended, not prepended - the thread reads oldest-first now, newest
      // bubble at the bottom. The bot's ack rides along in the same
      // response (see api/feedback/route.ts's POST) so it shows up in the
      // same tick as the visitor's own message, not on a later refetch.
      const botMessage = payload.botMessage as FeedbackMessageRecord | null | undefined;
      setFeedbackHistory((current) => [
        ...current,
        { id: `local-${Date.now()}`, sender: "client", body: message, createdAt: new Date().toISOString() },
        ...(botMessage ? [botMessage] : []),
      ]);
      setFeedbackMessage("");
      showToast("Сообщение отправлено");
    } catch (error) {
      setFeedbackError(error instanceof Error ? error.message : "Не удалось отправить сообщение.");
    } finally {
      setFeedbackBusy(false);
    }
  }

  // Keeps the open thread scrolled to its newest bubble, like a real chat -
  // on first opening it and every time a message is appended (the
  // visitor's own submitFeedback above, or a fresh background refetch).
  useEffect(() => {
    if (!feedbackOpen || feedbackTab !== "support") return;
    const node = feedbackThreadRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [feedbackOpen, feedbackTab, feedbackHistory]);

  useEffect(() => {
    if (workspace) return;
    let frame = 0;
    try {
      const saved = window.localStorage.getItem("clio-brand-profile-v1");
      if (saved) {
        const parsed = migrateStoredBrand({ ...defaultBrand, ...(JSON.parse(saved) as Partial<BrandProfile>) });
        frame = window.requestAnimationFrame(() => {
          setBrand(parsed);
          window.localStorage.setItem("clio-brand-profile-v1", JSON.stringify(parsed));
          setBrandSaved(true);
        });
      }
    } catch {
      window.localStorage.removeItem("clio-brand-profile-v1");
    }
    return () => window.cancelAnimationFrame(frame);
  }, [workspace]);

  useEffect(() => {
    // Calls setActiveModule directly (not the openModule helper, which
    // would just set the same hash again). Re-run this when the shared
    // component changes between the public page and /workspace: Next can
    // preserve the component instance during a client-side back/forward,
    // so a listener initialized only on the first mount would miss the
    // workspace hash that appears in the address bar after returning.
    // Hashchange is also what fires on a plain browser back/forward between
    // two module hashes openModule pushed - this is the other half of that:
    // the empty-hash case below is what a phone's back button lands on
    // after leaving the very first module opened this visit, so it goes
    // to "Начните здесь" instead of falling out of the app.
    //
    // The very first call (on mount) skips an empty hash rather than
    // forcing "start": a plain reload has no hash to restore from, and
    // this runs after the sessionStorage-restore effect above - treating
    // "no hash yet" as "go to start" here would stomp on whatever module
    // that effect just restored. Only a later, real hashchange back to
    // empty (the user actually navigating back with the phone/browser
    // button) should reset to "start".
    let mounting = true;
    const openFromHash = () => {
      const hash = window.location.hash;
      if (!hash) {
        if (!mounting) setActiveModule("start");
        mounting = false;
        return;
      }
      mounting = false;
      const entry = (Object.entries(WORKSPACE_MODULE_HASH) as [WorkspaceModule, string][])
        .find(([, value]) => value === hash);
      if (entry) setActiveModule(entry[0]);
    };
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, [workspace]);

  // Lands here once, after the full-page redirect round trip through VK's
  // consent screen and back (api/auth/vk/publish/callback) — a query param,
  // not a hash, so it survives alongside #publications (openFromHash above
  // only ever reads the hash). No explicit refetch needed: the redirect's
  // #publications hash already drives openFromHash to activeModule
  // "publications", and the existing auto-load effect further below (keyed
  // on activeModule) picks up the freshly connected channel on its own.
  // Stripped from the URL immediately after showing the toast so a later
  // refresh of this same page doesn't re-show a stale result.
  useEffect(() => {
    if (!workspace) return;
    const params = new URLSearchParams(window.location.search);
    const vkPhoto = params.get("vk_photo");
    if (!vkPhoto) return;
    showToast(vkPhoto === "connected"
      ? "VK подключён — изображения будут публиковаться как настоящие фото"
      : params.get("vk_photo_message") || "Не удалось подключить фото VK. Попробуйте ещё раз.");
    const url = new URL(window.location.href);
    url.searchParams.delete("vk_photo");
    url.searchParams.delete("vk_photo_message");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, [workspace]);

  useEffect(() => {
    if (workspace) return;
    let frame = 0;
    try {
      const saved = window.localStorage.getItem("clio-semantics-v1");
      if (!saved) return;
      const parsed = JSON.parse(saved) as {
        schemaVersion?: number;
        query?: string;
        region?: string;
        geo?: unknown;
        result?: SemanticResult;
        selectedIds?: string[];
        mode?: SemanticMode;
        needsRefresh?: boolean;
      };
      frame = window.requestAnimationFrame(() => {
        if (parsed.query) setSemanticQuery(parsed.query);
        if (parsed.geo) setSemanticGeo(normalizeStoredGeo(parsed.geo, parsed.region));
        else if (parsed.region && parsed.region !== "Россия") setSemanticGeo(normalizeStoredGeo(null, parsed.region));
        const storedResult = normalizeStoredSemanticResult(parsed.result);
        if (storedResult) setSemanticResult(storedResult);
        if (Array.isArray(parsed.selectedIds)) setSelectedSemanticIds(parsed.selectedIds);
        if (parsed.mode === "ai" && storedResult) setSemanticMode("ai");
        const queryMatches = Boolean(
          parsed.query
          && parsed.result?.primaryQuery
          && normalizeForSearch(parsed.query) === normalizeForSearch(parsed.result.primaryQuery),
        );
        setSemanticNeedsRefresh(parsed.schemaVersion !== 4 || parsed.mode !== "ai" || parsed.needsRefresh !== false || !queryMatches);
      });
    } catch {
      window.localStorage.removeItem("clio-semantics-v1");
    }
    return () => window.cancelAnimationFrame(frame);
  }, [workspace]);

  useEffect(() => {
    if (workspace) return;
    let frame = 0;
    try {
      const saved = window.localStorage.getItem("clio-competitors-v1");
      if (!saved) return;
      const parsed = JSON.parse(saved) as {
        query?: string;
        focusSource?: CompetitorFocusSource;
        marketScope?: CompetitorMarketScope;
        marketRegion?: string;
        competitors?: CompetitorEntry[];
        comment?: string;
        result?: CompetitorResult;
        selectedIds?: string[];
        mode?: CompetitorMode;
        needsRefresh?: boolean;
      };
      frame = window.requestAnimationFrame(() => {
        if (parsed.query) setCompetitorQuery(parsed.query);
        if (parsed.focusSource === "manual" || parsed.focusSource === "semantics" || parsed.focusSource === "brand") setCompetitorFocusSource(parsed.focusSource);
        if (parsed.marketScope === "national" || parsed.marketScope === "demand" || parsed.marketScope === "brand") setCompetitorMarketScope(parsed.marketScope);
        if (typeof parsed.marketRegion === "string") setCompetitorMarketRegion(parsed.marketRegion);
        if (Array.isArray(parsed.competitors) && parsed.competitors.length) setCompetitors(parsed.competitors.slice(0, 5));
        if (typeof parsed.comment === "string") setCompetitorComment(parsed.comment);
        if (parsed.result?.topics?.length && parsed.result?.competitors?.length) setCompetitorResult(parsed.result);
        if (Array.isArray(parsed.selectedIds)) setSelectedCompetitorTopicIds(parsed.selectedIds);
        if (parsed.mode === "demo" || parsed.mode === "ai") setCompetitorMode(parsed.mode);
        if (typeof parsed.needsRefresh === "boolean") setCompetitorNeedsRefresh(parsed.needsRefresh);
      });
    } catch {
      window.localStorage.removeItem("clio-competitors-v1");
    }
    return () => window.cancelAnimationFrame(frame);
  }, [workspace]);

  useEffect(() => {
    if (workspace) return;
    let frame = 0;
    try {
      const saved = window.localStorage.getItem("clio-content-plan-v1");
      if (!saved) return;
      const parsed = JSON.parse(saved) as {
        query?: string;
        goal?: ContentPlanGoal;
        count?: number;
        result?: ContentPlanResult;
        mode?: ContentPlanMode;
        needsRefresh?: boolean;
      };
      frame = window.requestAnimationFrame(() => {
        if (typeof parsed.query === "string") setContentPlanQuery(parsed.query);
        if (CONTENT_PLAN_GOALS.some((goal) => goal.id === parsed.goal)) setContentPlanGoal(parsed.goal as ContentPlanGoal);
        if (parsed.count === 10 || parsed.count === 15 || parsed.count === 25) setContentPlanCount(parsed.count);
        const storedResult = normalizeStoredContentPlanResult(parsed.result);
        if (storedResult && parsed.mode === "ai") setContentPlanResult(storedResult);
        if (parsed.mode === "ai" && storedResult) setContentPlanMode("ai");
        setContentPlanNeedsRefresh(parsed.mode !== "ai" || parsed.needsRefresh !== false);
      });
    } catch {
      window.localStorage.removeItem("clio-content-plan-v1");
    }
    return () => window.cancelAnimationFrame(frame);
  }, [workspace]);

  useEffect(() => {
    if (!busy) return;
    const timer = window.setInterval(() => setBusyStep((value) => Math.min(value + 1, busySteps.length - 1)), 1800);
    return () => window.clearInterval(timer);
  }, [busy]);

  const autosaveWorkspace = useEffectEvent(() => { void saveActiveWorkspaceBrand(false, true); });

  async function loadArchivePage(brandId: string, next: typeof archivePage = null) {
    const requestId = ++archiveRequest.current;
    setArchiveLoading(true);
    setArchiveLoadError("");
    try {
      const params = new URLSearchParams({ archiveBrandId: brandId });
      if (next) {
        params.set("historyBefore", next.history ?? "done");
        params.set("materialsBefore", next.materials ?? "done");
      }
      const response = await fetch(`/api/workspace?${params}`, { cache: "no-store" });
      const payload = await safeJson(response) as { error?: string; history?: GenerationArchiveItem[]; materials?: SavedWorkspaceMaterial[]; next?: { history: string | null; materials: string | null } };
      if (!response.ok || !payload.next) throw new Error(payload.error || "Не удалось загрузить архив.");
      if (requestId !== archiveRequest.current) return;
      // A late page must not undo a locally saved edit.
      setWorkspaceHistory(current => [...current, ...(payload.history ?? []).filter(row => !current.some(item => item.id === row.id))]);
      setWorkspaceMaterials(current => [...current, ...(payload.materials ?? []).filter(row => !current.some(item => item.id === row.id))]);
      setArchivePage({ brandId, ...payload.next });
    } catch (error) {
      if (requestId === archiveRequest.current) setArchiveLoadError(error instanceof Error ? error.message : "Не удалось загрузить архив.");
    } finally {
      if (requestId === archiveRequest.current) setArchiveLoading(false);
    }
  }
  const openArchivePage = useEffectEvent((brandId: string) => { void loadArchivePage(brandId); });
  useEffect(() => {
    if (!workspace || !historyOpen || !activeBrandId) return;
    openArchivePage(activeBrandId);
    // This is a request generation counter, not a DOM ref. Invalidate the
    // most recent request, including a subsequent "load more" operation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return () => { archiveRequest.current++; };
  }, [workspace, historyOpen, activeBrandId]);

  useEffect(() => {
    if (!workspace || !workspaceReady || !activeBrandId || brandSwitchBusy) return;
    const timer = window.setTimeout(() => {
      autosaveWorkspace();
    }, 650);
    return () => window.clearTimeout(timer);
  }, [activeBrandId, brandSwitchBusy, effectiveBrand, workspace, workspaceReady, workspaceSnapshotJson]);

  useEffect(() => {
    if (!semanticGeoOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!geoPickerRef.current?.contains(event.target as Node)) setSemanticGeoOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSemanticGeoOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [semanticGeoOpen]);

  useEffect(() => {
    if (!brandMenuOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!brandPickerRef.current?.contains(target) && !dialogueBrandPickerRef.current?.contains(target)) setBrandMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setBrandMenuOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [brandMenuOpen]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!accountMenuRef.current?.contains(event.target as Node)) setAccountMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAccountMenuOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [accountMenuOpen]);

  // Every full-screen "archive-editor-overlay" backdrop dismisses on a click
  // outside the modal card. Closing straight from onMouseDown used to unmount
  // the overlay before the browser's own mouseup/click for that same press
  // ever fired - hit-testing for those trailing events is redone live, so
  // they landed on whatever was directly underneath in the page behind it
  // (a nav link, a mode toggle, a per-card button), triggering it as a ghost
  // click the user never intended (reported: closing the professional
  // material editor over "Материалы" left the workspace switched into
  // dialogue mode - a button in that list, not the editor, was the real
  // click target). Recording the mousedown target and only closing once the
  // matching click arrives defers the unmount until after that click has
  // already been fully dispatched, so there is nothing left underneath for a
  // trailing event to hit.
  const backdropDownTarget = useRef<EventTarget | null>(null);
  function handleOverlayBackdropDown(event: ReactMouseEvent<HTMLDivElement>) {
    backdropDownTarget.current = event.target === event.currentTarget ? event.currentTarget : null;
  }
  function handleOverlayBackdropClick(event: ReactMouseEvent<HTMLDivElement>, close: () => void) {
    const matched = backdropDownTarget.current === event.currentTarget && event.target === event.currentTarget;
    backdropDownTarget.current = null;
    if (matched) close();
  }

  useEffect(() => {
    if (!archiveEditorItem) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || archiveEditorBusy || archiveEditorSaving) return;
      if (archiveEditorDirty && !window.confirm("Закрыть редактор без сохранения изменений?")) return;
      setArchiveEditorItem(null);
      setArchiveEditorOriginal(null);
      setArchiveEditorChanges([]);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [archiveEditorBusy, archiveEditorDirty, archiveEditorItem, archiveEditorSaving]);

  // Scrolls the result panel into view on a fresh generation - mainly for
  // mobile, where the brief and result stack vertically and a generation
  // used to finish with the new text sitting below the fold, unseen.
  useEffect(() => {
    if (resultRevealTick === 0) return;
    const panel = resultPanelRef.current;
    if (panel && panel.getBoundingClientRect().top >= window.innerHeight) {
      panel.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
    }
  }, [resultRevealTick]);

  useEffect(() => {
    if (imageResultRevealTick === 0) return;
    imageGeneratorPreviewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [imageResultRevealTick]);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  }

  function dismissTip(id: string) {
    setDismissedTips((current) => {
      if (current.includes(id)) return current;
      const next = [...current, id];
      try {
        window.localStorage.setItem("clio-dismissed-tips-v1", JSON.stringify(next));
      } catch {
        // Dismissal just doesn't survive a reload this time — not worth
        // blocking the UI update over.
      }
      return next;
    });
  }

  // Proactive advice, not a fact/status note (see .content-plan-note for
  // that) — a distinct visual language (violet, "КЛИО" badge) so the two
  // don't blur together. Any module can call this the same way; content
  // plan is the first (site owner: "и так же по другим модулям").
  function renderAdviceTip(id: string, text: ReactNode) {
    if (dismissedTips.includes(id)) return null;
    return (
      <div className="advice-tip" key={id}>
        <span className="advice-tip-badge">КЛИО</span>
        <p>{text}</p>
        <button type="button" className="advice-tip-dismiss icon-only-button" onClick={() => dismissTip(id)} aria-label="Скрыть совет"><X size={16} aria-hidden="true"/></button>
      </div>
    );
  }

  // Mirrors brandProfileCompletion in app/admin/page.tsx (same 16 fields,
  // same "% заполнен" idea) — kept as a plain duplicate rather than a
  // shared import since that file is server-only (reads brands.profileJson
  // directly from the DB) while this one already has the parsed object in
  // memory as BrandProfile, so there's nothing to actually share besides
  // the field list itself.
  function brandProfileFillRatio(profile: BrandProfile): number {
    const fields: (keyof BrandProfile)[] = ["name", "website", "description", "positioning", "audience", "advantages", "products", "services", "proof", "geography", "vocabulary", "cta", "voice", "restrictions", "signature", "prohibited"];
    let filled = 0;
    for (const field of fields) if (profile[field].trim()) filled += 1;
    return Math.round((filled / fields.length) * 100);
  }

  function copyPlainText(value: string, label: string) {
    if (!value.trim()) {
      showToast(`${label}: поле пока пустое`);
      return;
    }
    navigator.clipboard?.writeText(value);
    showToast(`${label} скопирован${label.endsWith("е") ? "о" : ""}`);
  }

  function applyWorkspaceBrand(record: WorkspaceBrand) {
    if (record.updatedAt) workspaceVersions.current.set(record.id, record.updatedAt);
    const snapshot = record.workspace ?? {};
    const semantics = snapshot.semantics ?? {};
    const competitorState = snapshot.competitors ?? {};
    const planState = snapshot.contentPlan ?? {};
    const adaptationState = snapshot.adaptation ?? {};
    setWorkspaceReady(false);
    activeBrandIdRef.current = record.id;
    setActiveBrandId(record.id);
    setMaterialsFilter("all");
    setModuleMaterialSources({});
    setSelectedPlanItemIds([]);
    setPlanReplacementOpen(false);
    setPlanReplacements([]);
    setPlanReplacementError("");
    window.localStorage.setItem("clio-active-brand-id-v1", record.id);
    setBrand(migrateStoredBrand({ ...defaultBrand, ...record.profile }));
    setBrandSaved(true);
    setUseBrand(snapshot.useBrand !== false);
    brandFillEpoch.current += 1;
    setReplaceFoundation(false);
    setReplaceVoice(false);
    setVoiceError("");
    setBrandAnalyzeError("");

    setSemanticQuery(semantics.query ?? "");
    setSemanticGeo(semantics.geo ? normalizeStoredGeo(semantics.geo) : defaultSemanticGeo);
    const storedSemanticResult = normalizeStoredSemanticResult(semantics.result);
    setSemanticResult(storedSemanticResult ?? defaultSemanticResult);
    setSelectedSemanticIds(Array.isArray(semantics.selectedIds) ? semantics.selectedIds : []);
    setSemanticMode(semantics.mode === "ai" && storedSemanticResult ? "ai" : "idle");
    setSemanticNeedsRefresh(semantics.mode !== "ai" || semantics.needsRefresh !== false);
    setSemanticError("");

    setCompetitorQuery(competitorState.query ?? "");
    setCompetitorFocusSource(competitorState.focusSource === "semantics" || competitorState.focusSource === "brand" ? competitorState.focusSource : "manual");
    setCompetitors(Array.isArray(competitorState.entries) && competitorState.entries.length ? competitorState.entries : defaultCompetitors);
    setCompetitorComment(competitorState.comment ?? "");
    setCompetitorResult(competitorState.result?.topics?.length ? competitorState.result : emptyCompetitorResult);
    setSelectedCompetitorTopicIds(Array.isArray(competitorState.selectedIds) ? competitorState.selectedIds : []);
    setCompetitorMode(competitorState.mode === "ai" || competitorState.mode === "demo" ? competitorState.mode : "example");
    setCompetitorNeedsRefresh(competitorState.needsRefresh !== false);
    setCompetitorError("");

    const storedPlan = normalizeStoredContentPlanResult(planState.result);
    setContentPlanQuery(planState.query ?? "");
    setContentPlanCount(planState.count === 10 || planState.count === 15 || planState.count === 25 ? planState.count : 25);
    setContentPlanResult(planState.mode === "ai" && storedPlan ? storedPlan : emptyContentPlanResult);
    setContentPlanMode(planState.mode === "ai" && storedPlan ? "ai" : "idle");
    setContentPlanNeedsRefresh(planState.mode !== "ai" || planState.needsRefresh !== false);
    setContentPlanArchiveStatus(null);
    setExpandedPlanItem(null);
    setContentPlanError("");

    // Generator brief/result is never restored from a saved snapshot — see
    // the comment on workspaceSnapshot above. Every load or brand switch
    // starts it exactly as empty as the "Начать заново" button leaves it,
    // on purpose: a previous topic/keywords/draft quietly reappearing was
    // the actual bug being fixed here, not a feature to preserve.
    setFormat("seo");
    setTopic("");
    setKeywords("");
    setTone("Экспертный");
    setLength(defaultLengthByFormat.seo);
    setCustomLength(false);
    setAccent("");
    setTitle("");
    setBody("");
    setSubtitle("");
    setMetaTitle("");
    setMetaDescription("");
    setEditorNote("");
    setGenerationMode("example");
    setGeneratorUseBrand(true);
    setGeneratorUseSemantics(false);
    setGeneratorUseCompetitors(false);
    setGeneratorHandoff(null);
    setQuickPrompt("");
    setQuickLength("auto");
    setQuickError("");
    setGenerationError("");

    setAdaptationSource(adaptationState.source ?? "");
    setAdaptationGoal(isAdaptationGoal(adaptationState.goal) ? adaptationState.goal : "proofread");
    setAdaptationTone(adaptationState.tone && styles.includes(adaptationState.tone) ? adaptationState.tone : "Экспертный");
    setAdaptationKeywords(adaptationState.keywords ?? "");
    setAdaptationInstructions(adaptationState.instructions ?? "");
    setAdaptationResult(adaptationState.mode === "ai" ? adaptationState.result ?? null : null);
    setAdaptationMode(adaptationState.mode === "ai" ? "ai" : "example");
    setAdaptationError("");

    window.requestAnimationFrame(() => setWorkspaceReady(true));
  }

  async function saveActiveWorkspaceBrand(showConfirmation = false, silent = false) {
    if (!activeBrandId) return true;
    // Capture this render's brand and snapshot; a later brand switch must
    // never change the destination of an already queued save.
    const snapshot = { action: "save_brand", brandId: activeBrandId, profile: effectiveBrand, workspace: workspaceSnapshot };
    const initialVersion = workspaceBrands.find(item => item.id === activeBrandId)?.updatedAt;
    return workspaceSaveQueue.current(async () => {
    setWorkspaceSaving(true);
    try {
      const response = await fetch("/api/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...snapshot, expectedUpdatedAt: workspaceVersions.current.get(snapshot.brandId) ?? initialVersion }),
      });
      const payload = await safeJson(response) as { error?: string; brand?: unknown; account?: WorkspaceAccount };
      if (!response.ok) throw new Error(payload.error || "Не удалось сохранить бренд.");
      const saved = normalizeWorkspaceBrand(payload.brand);
      if (saved) workspaceVersions.current.set(saved.id, saved.updatedAt);
      if (saved) setWorkspaceBrands((current) => current.map((item) => item.id === saved.id ? saved : item));
      if (payload.account) setWorkspaceAccount(payload.account);
      setBrandSaved(latestBrandSaveSnapshot.current === JSON.stringify(snapshot));
      setWorkspaceDataError("");
      if (showConfirmation) showToast("Профиль и рабочие данные бренда сохранены");
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Не удалось сохранить бренд.";
      setBrandSaved(false);
      setWorkspaceDataError(message);
      if (!silent) showToast(message);
      return false;
    } finally {
      setWorkspaceSaving(false);
    }
    });
  }

  async function switchWorkspaceBrand(id: string) {
    if (!id || id === activeBrandId || brandSwitchBusy) return;
    const target = workspaceBrands.find((item) => item.id === id);
    if (!target) return;
    setBrandMenuOpen(false);
    setBrandSwitchBusy(true);
    const saved = await saveActiveWorkspaceBrand(false);
    if (saved) {
      applyWorkspaceBrand(target);
      showToast(`Открыт бренд «${target.name}»`);
    }
    setBrandSwitchBusy(false);
  }

  async function createWorkspaceBrand() {
    if (brandSwitchBusy) return;
    const name = newBrandName.trim();
    if (!name) {
      showToast("Введите название нового бренда");
      return;
    }
    if (workspaceBrands.length >= workspaceAccount.brandLimit) {
      showToast(`На тарифе «${workspaceAccount.planName}» доступно до ${workspaceAccount.brandLimit} брендов`);
      return;
    }
    const blankProfile = emptyBrandProfile(name);
    setBrandSwitchBusy(true);
    try {
      if (!await saveActiveWorkspaceBrand(false)) return;
      const response = await fetch("/api/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create_brand", profile: blankProfile, workspace: { useBrand: true, profileMode: "expert" } }),
      });
      const payload = await safeJson(response) as { error?: string; brand?: unknown; account?: WorkspaceAccount };
      const created = normalizeWorkspaceBrand(payload.brand);
      if (!response.ok || !created) throw new Error(payload.error || "Не удалось создать бренд.");
      setWorkspaceBrands((current) => [...current, created]);
      if (payload.account) setWorkspaceAccount(payload.account);
      setNewBrandName("");
      setBrandCreatorOpen(false);
      applyWorkspaceBrand(created);
      showToast(`Бренд «${created.name}» создан`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось создать бренд.");
    } finally {
      setBrandSwitchBusy(false);
    }
  }

  function openArchiveItem(item: GenerationArchiveItem) {
    if (!item.brandId || item.brandId !== activeBrandId) {
      showToast("Этот материал относится к другому кабинету бренда");
      return;
    }
    if (item.imageUrl && item.topic === "Изображение") {
      openImageEditorForSource(item);
      return;
    }
    const editable = { ...item };
    setArchiveEditorItem(editable);
    setArchiveEditorOriginal({ ...item });
    setArchiveEditorError("");
    setArchiveEditorChanges([]);
    setArchiveEditorTone(styles.includes(item.tone) ? item.tone : "Экспертный");
    setArchiveTransformGoal("proofread");
    showToast("Материал открыт в редакторе КЛИО");
  }

  function closeArchiveEditor() {
    if (archiveEditorBusy || archiveEditorSaving) return;
    if (archiveEditorDirty && !window.confirm("Закрыть редактор без сохранения изменений?")) return;
    setArchiveEditorItem(null);
    setArchiveEditorOriginal(null);
    setArchiveEditorChanges([]);
    setArchiveEditorError("");
  }

  async function saveArchiveItem(mode: "update" | "copy" = "update") {
    if (!archiveEditorItem) return;
    if (!archiveEditorItem.title.trim() || !archiveEditorItem.body.trim()) {
      setArchiveEditorError("Для сохранения нужны заголовок и текст материала.");
      return;
    }
    setArchiveEditorSaving(true);
    setArchiveEditorError("");
    try {
      const response = await fetch("/api/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: mode === "copy" ? "copy_generation" : "update_generation",
          expectedGeneration: mode === "update" ? archiveEditorOriginal : undefined,
          generation: {
            id: archiveEditorItem.id,
            title: archiveEditorItem.title,
            body: archiveEditorItem.body,
            subtitle: archiveEditorItem.subtitle,
            metaTitle: archiveEditorItem.metaTitle,
            metaDescription: archiveEditorItem.metaDescription,
            editorialComment: archiveEditorItem.editorialComment,
            tone: archiveEditorTone,
          },
        }),
      });
      const payload = await safeJson(response) as { error?: string; generation?: GenerationArchiveItem };
      if (!response.ok || !payload.generation) throw new Error(payload.error || "Не удалось сохранить материал.");
      const saved = payload.generation;
      setArchiveEditorItem({ ...saved });
      setArchiveEditorOriginal({ ...saved });
      setArchiveEditorChanges([]);
      if (mode === "copy") {
        setWorkspaceHistory((current) => [saved, ...current]);
        showToast("Новая версия сохранена как копия — лимит не изменился");
      } else {
        setWorkspaceHistory((current) => current.map((item) => item.id === saved.id ? saved : item));
        showToast("Материал пересохранён");
      }
    } catch (error) {
      setArchiveEditorError(error instanceof Error ? error.message : "Не удалось сохранить материал.");
    } finally {
      setArchiveEditorSaving(false);
    }
  }

  function copyArchiveItem() {
    if (!archiveEditorItem) return;
    navigator.clipboard?.writeText(`${archiveEditorItem.title}\n\n${archiveEditorItem.body}`);
    showToast("Материал скопирован");
  }

  function restoreArchiveOriginal() {
    if (!archiveEditorOriginal) return;
    setArchiveEditorItem({ ...archiveEditorOriginal });
    setArchiveEditorTone(styles.includes(archiveEditorOriginal.tone) ? archiveEditorOriginal.tone : "Экспертный");
    setArchiveEditorChanges([]);
    setArchiveEditorError("");
    showToast("Возвращена последняя сохранённая версия");
  }

  async function runArchiveEditor() {
    if (!archiveEditorItem) return;
    if (aiConnection !== "connected") {
      setArchiveEditorError("ИИ не подключён. Ручные правки и сохранение доступны, а режимы КЛИО заработают после подключения серверного AI‑доступа.");
      return;
    }
    const archivedBrand = archiveEditorItem.brandId
      ? workspaceBrands.find((item) => item.id === archiveEditorItem.brandId)?.profile
      : null;
    setArchiveEditorBusy(true);
    setArchiveEditorError("");
    try {
      const startResponse = await fetch("/api/adapt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceText: `${archiveEditorItem.title}\n\n${archiveEditorItem.body}`,
          goal: archiveTransformGoal,
          tone: archiveEditorTone,
          keywords: archiveEditorItem.keywords || "",
          authorPosition,
          instructions: "Доработать сохранённый материал внутри редактора. Сохранить подтверждённые факты; текущий черновик генератора не изменять.",
          brand: archivedBrand,
          useBrand: Boolean(archivedBrand),
        }),
      });
      const startPayload = await safeJson(startResponse) as { error?: string; jobId?: string };
      if (!startResponse.ok || !startPayload.jobId) throw new Error(startPayload.error || "Не удалось запустить редактуру.");
      // See pollAsyncJob's own comment: the editor pass can take up to a
      // minute or so, long enough that this shouldn't be one held-open
      // request — startResponse above only confirms the job was accepted.
      const payload = await pollAsyncJob<{ error?: string; mode?: "ai"; material?: AdaptedMaterial; usage?: { account?: WorkspaceAccount } | null }>("/api/adapt/status", startPayload.jobId);
      if (!payload.material || payload.mode !== "ai") throw new Error(payload.error || "Редактор КЛИО не подготовил новую версию.");
      if (payload.usage?.account) setWorkspaceAccount(payload.usage.account);
      setArchiveEditorItem((current) => current ? {
        ...current,
        title: payload.material!.title,
        body: payload.material!.body,
        metaTitle: payload.material!.metaTitle,
        metaDescription: payload.material!.metaDescription,
        editorialComment: payload.material!.editorialComment,
        tone: archiveEditorTone,
      } : current);
      setArchiveEditorChanges(payload.material.changes);
      showToast(`${activeArchivePlan.title} завершил редактуру`);
    } catch (error) {
      setArchiveEditorError(error instanceof Error ? error.message : "Не удалось доработать материал.");
    } finally {
      setArchiveEditorBusy(false);
    }
  }

  function updateBrand(field: keyof BrandProfile, value: string) {
    if (voiceBusy && (FOUNDATION_FIELDS as readonly string[]).includes(field)) {
      brandFillEpoch.current += 1;
      setVoiceError("Основа изменилась во время подбора. Запросите голос заново по обновлённым данным.");
    }
    setBrand((current) => ({ ...current, [field]: value }));
    setBrandSaved(false);
    if (["name", "website", "description", "positioning", "audience", "advantages"].includes(field)) {
      setSemanticNeedsRefresh(true);
      setContentPlanNeedsRefresh(true);
    }
  }

  function changeFormat(nextFormat: Format) {
    setFormat(nextFormat);
    setLength(defaultLengthByFormat[nextFormat]);
    setCustomLength(false);
  }

  function changeLength(value: string) {
    if (value === "custom") {
      setCustomLength(true);
      setManualLengthInput(String(length));
      return;
    }

    setCustomLength(false);
    setLength(Number(value));
  }

  function setManualLength(value: string) {
    setManualLengthInput(value);
    if (!value.trim()) return;
    const nextLength = Number(value);
    if (!Number.isFinite(nextLength)) return;
    setLength(Math.min(30000, Math.max(300, Math.round(nextLength))));
  }

  function commitManualLength() {
    const parsed = Number(manualLengthInput);
    const next = Number.isFinite(parsed) ? Math.min(30000, Math.max(300, Math.round(parsed))) : length;
    setLength(next);
    setManualLengthInput(String(next));
  }

  function setQuickManualLength(value: string) {
    setQuickCustomLengthInput(value);
    if (!value.trim()) return;
    const next = Number(value);
    if (!Number.isFinite(next)) return;
    setQuickCustomLength(Math.min(30000, Math.max(300, Math.round(next))));
  }

  function commitQuickManualLength() {
    const parsed = Number(quickCustomLengthInput);
    const next = Number.isFinite(parsed) ? Math.min(30000, Math.max(300, Math.round(parsed))) : quickCustomLength;
    setQuickCustomLength(next);
    setQuickCustomLengthInput(String(next));
  }

  // The profile module's own "Компания" field (brand-name input) doubles
  // as a brand name, and its own "Сохранить профиль" button is the only
  // save action a person filling this out would reasonably try — nothing
  // here tells them a brand row must exist first via the separate, easy-
  // to-miss "Добавить бренд" sidebar form. saveActiveWorkspaceBrand
  // silently no-ops with no activeBrandId (by design, for its other two
  // call sites — see its own comment), so every field here went
  // unsaved: the "есть несохранённые изменения" dot never cleared, and a
  // refresh lost everything just typed (site owner: exactly this — filled
  // a brand profile, pressed save, nothing happened, refresh wiped it).
  // Create the brand here instead, from whatever's already been typed,
  // rather than bouncing them out to a separate control.
  async function createWorkspaceBrandFromProfile() {
    const name = effectiveBrand.name.trim();
    if (!name) {
      showToast("Укажите название компании в поле «Компания», чтобы сохранить профиль.");
      return;
    }
    if (workspaceBrands.length >= workspaceAccount.brandLimit) {
      showToast(`На тарифе «${workspaceAccount.planName}» доступно до ${workspaceAccount.brandLimit} брендов`);
      return;
    }
    setWorkspaceSaving(true);
    try {
      const response = await fetch("/api/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create_brand", profile: effectiveBrand, workspace: workspaceSnapshot }),
      });
      const payload = await safeJson(response) as { error?: string; brand?: unknown; account?: WorkspaceAccount };
      const created = normalizeWorkspaceBrand(payload.brand);
      if (!response.ok || !created) throw new Error(payload.error || "Не удалось сохранить профиль.");
      setWorkspaceBrands((current) => [...current, created]);
      if (payload.account) setWorkspaceAccount(payload.account);
      workspaceVersions.current.set(created.id, created.updatedAt);
      // Mirrors the server's own adoption of brandless generations into
      // this account's first brand (see create_brand in api/workspace/
      // route.ts) - this is always that first brand, since this function
      // only runs when activeBrandId was empty, which only happens with
      // zero existing brands. Without this, a material made before any
      // brand existed would still be correctly adopted server-side, but
      // would keep looking gone here until the next full page load.
      setWorkspaceHistory((current) => current.map((item) => item.brandId === null ? { ...item, brandId: created.id } : item));
      applyWorkspaceBrand(created);
      showToast(`Бренд «${created.name}» создан, профиль сохранён`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось сохранить профиль.");
    } finally {
      setWorkspaceSaving(false);
    }
  }

  async function saveBrand() {
    setBrand(effectiveBrand);
    if (workspace) {
      if (!activeBrandId) {
        await createWorkspaceBrandFromProfile();
        return;
      }
      await saveActiveWorkspaceBrand(true);
      return;
    }
    window.localStorage.setItem("clio-brand-profile-v1", JSON.stringify(effectiveBrand));
    setBrandSaved(true);
    showToast("Профиль бренда сохранён");
  }

  function restoreBrand() {
    setBrand(defaultBrand);
    brandFillEpoch.current += 1;
    setReplaceFoundation(false);
    setReplaceVoice(false);
    setSemanticNeedsRefresh(true);
    setContentPlanNeedsRefresh(true);
    if (!workspace) window.localStorage.setItem("clio-brand-profile-v1", JSON.stringify(defaultBrand));
    setBrandSaved(true);
    showToast("Базовый профиль восстановлен");
  }

  async function fillBrandTab(tab: BrandTab) {
    if (brandFillLock.current) return;
    const isVoice = tab === "voice";
    const setError = isVoice ? setVoiceError : setBrandAnalyzeError;
    if (aiConnection !== "connected") { setError("КЛИО сейчас недоступна. Попробуйте позже."); return; }
    if (isVoice && voiceMissing.length) { setError(`Заполните ${voiceMissing.join(", ")} на первой вкладке.`); return; }
    if (!isVoice && !brand.website.trim()) { setError("Укажите сайт бренда."); return; }
    const fields = isVoice ? VOICE_FIELDS : FOUNDATION_FIELDS;
    const replace = isVoice ? replaceVoice : replaceFoundation;
    if (!replace && fields.every(key => brand[key].trim())) { setError("Все поля заполнены. Для обновления отметьте «Заменить заполненные поля»."); return; }
    const snapshot = { ...brand };
    const epoch = brandFillEpoch.current;
    brandFillLock.current = true;
    (isVoice ? setVoiceBusy : setBrandAnalyzeBusy)(true);
    setError("");
    try {
      const response = await fetch(isVoice ? "/api/brand/voice" : "/api/brand/analyze", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(snapshot),
      });
      const payload = await safeJson(response) as { error?: string; mode?: string; result?: Partial<BrandProfile>; usage?: { account?: WorkspaceAccount } };
      if (!response.ok || payload.mode !== "ai" || !payload.result || fields.some(key => typeof payload.result?.[key] !== "string")) throw new Error(payload.error || "КЛИО не смогла заполнить раздел. Попробуйте ещё раз.");
      if (payload.usage?.account) setWorkspaceAccount(payload.usage.account);
      if (epoch !== brandFillEpoch.current) return;
      const result = payload.result;
      setBrand(current => mergeProfileFill(current, snapshot, result, fields, replace));
      setBrandSaved(false);
      setSemanticNeedsRefresh(true);
      setContentPlanNeedsRefresh(true);
      (isVoice ? setReplaceVoice : setReplaceFoundation)(false);
      showToast(isVoice ? "Голос подобран. Проверьте поля перед сохранением." : "Основа дополнена по сайту. Проверьте поля перед сохранением.");
    } catch (error) {
      if (epoch === brandFillEpoch.current) setError(error instanceof Error ? error.message : "Не удалось заполнить раздел.");
    } finally {
      brandFillLock.current = false;
      (isVoice ? setVoiceBusy : setBrandAnalyzeBusy)(false);
    }
  }

  // Alternative to fillBrandTab("foundation") for a brand with no website
  // (site owner: "если у бренда нет сайта, только группа или страница в
  // ВК") — shares its busy lock/epoch and error slot rather than adding a
  // second set of each, since the two can't usefully run at once anyway.
  // Always attaches the file first and reports that separately from the
  // auto-fill outcome: api/brand/analyze-pdf/route.ts still returns
  // `book` even when extraction or the AI call failed afterward, and a
  // scanned/image-only brand book is a real, expected case, not an error.
  async function uploadBrandBook(file: File) {
    if (brandFillLock.current) return;
    const maxBytes = 20 * 1024 * 1024;
    if (file.type && file.type !== "application/pdf") { setBrandAnalyzeError("Поддерживаются только PDF-файлы."); return; }
    if (file.size > maxBytes) { setBrandAnalyzeError(`Файл больше ${Math.round(maxBytes / 1024 / 1024)} МБ — уменьшите файл и попробуйте снова.`); return; }
    const snapshot = { ...brand };
    const epoch = brandFillEpoch.current;
    brandFillLock.current = true;
    setBrandAnalyzeBusy(true);
    setBrandAnalyzeError("");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("snapshot", JSON.stringify(snapshot));
      const response = await fetch("/api/brand/analyze-pdf", { method: "POST", body: form });
      const payload = await safeJson(response) as {
        error?: string; mode?: string; note?: string;
        book?: { key: string; fileName: string };
        result?: Partial<BrandProfile>;
        usage?: { account?: WorkspaceAccount };
      };
      if (!response.ok) throw new Error(payload.error || "Не удалось загрузить файл. Попробуйте ещё раз.");
      if (payload.usage?.account) setWorkspaceAccount(payload.usage.account);
      if (epoch !== brandFillEpoch.current) return;

      if (payload.book) {
        const book = payload.book;
        setBrand((current) => ({ ...current, brandBookFileName: book.fileName, brandBookKey: book.key }));
        setBrandSaved(false);
      }
      if (payload.mode === "ai" && payload.result) {
        const result = payload.result;
        setBrand((current) => mergeProfileFill(current, snapshot, result, FOUNDATION_FIELDS, replaceFoundation));
        setSemanticNeedsRefresh(true);
        setContentPlanNeedsRefresh(true);
        setReplaceFoundation(false);
        showToast("Брендбук прикреплён, основа дополнена по файлу. Проверьте поля перед сохранением.");
      } else {
        showToast(payload.note || "Брендбук прикреплён.");
      }
    } catch (error) {
      if (epoch === brandFillEpoch.current) setBrandAnalyzeError(error instanceof Error ? error.message : "Не удалось загрузить файл.");
    } finally {
      brandFillLock.current = false;
      setBrandAnalyzeBusy(false);
    }
  }

  function removeBrandBook() {
    setBrand((current) => ({ ...current, brandBookFileName: "", brandBookKey: "" }));
    setBrandSaved(false);
  }

  // No AI analysis attached (unlike uploadBrandBook above) - a logo is
  // just an asset image generation can reference, not something to read
  // facts out of.
  async function uploadBrandLogo(file: File) {
    if (brandLogoBusy) return;
    const maxBytes = 8 * 1024 * 1024;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) { setBrandLogoError("Поддерживаются только PNG, JPEG, WEBP или GIF."); return; }
    if (file.size > maxBytes) { setBrandLogoError(`Файл больше ${Math.round(maxBytes / 1024 / 1024)} МБ — уменьшите файл и попробуйте снова.`); return; }
    setBrandLogoBusy(true);
    setBrandLogoError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/brand/logo", { method: "POST", body: form });
      const payload = await safeJson(response) as { error?: string; key?: string; fileName?: string };
      if (!response.ok || !payload.key) throw new Error(payload.error || "Не удалось загрузить логотип. Попробуйте ещё раз.");
      setBrand((current) => ({ ...current, logoFileName: payload.fileName || file.name, logoKey: payload.key! }));
      setBrandSaved(false);
      showToast("Логотип добавлен в профиль. Сохранение произойдёт автоматически.");
    } catch (error) {
      setBrandLogoError(error instanceof Error ? error.message : "Не удалось загрузить логотип.");
    } finally {
      setBrandLogoBusy(false);
    }
  }

  function removeBrandLogo() {
    setBrand((current) => ({ ...current, logoFileName: "", logoKey: "" }));
    setBrandSaved(false);
  }

  function persistSemantics(
    result: SemanticResult,
    selectedIds: string[],
    mode: SemanticMode,
    query = semanticQuery,
    region = semanticRegion,
    geo = semanticGeo,
    needsRefresh = semanticNeedsRefresh,
  ) {
    window.localStorage.setItem("clio-semantics-v1", JSON.stringify({ schemaVersion: 4, query, region, geo, result, selectedIds, mode, needsRefresh }));
  }

  function updateSemanticQuery(value: string) {
    setSemanticQuery(value);
    setSemanticNeedsRefresh(true);
    setContentPlanNeedsRefresh(true);
    setSemanticError("");
    persistSemantics(semanticResult, selectedSemanticIds, semanticMode, value, semanticRegion, semanticGeo, true);
  }

  function updateSemanticGeo(ids: string[]) {
    setSemanticNeedsRefresh(true);
    setContentPlanNeedsRefresh(true);
    setSemanticGeo((current) => {
      const selected = new Set(current.cityIds);
      const targetIds = ids.filter((id) => allGeoCityIds.has(id));
      const allSelected = targetIds.length > 0 && targetIds.every((id) => selected.has(id));
      targetIds.forEach((id) => allSelected ? selected.delete(id) : selected.add(id));
      const geo = { cityIds: [...selected] };
      const scopes = semanticGeoScopes(geo);
      const region = scopes.length ? scopes.map((scope) => scope.label).join(", ") : "Россия";
      persistSemantics(semanticResult, selectedSemanticIds, semanticMode, semanticQuery, region, geo, true);
      return geo;
    });
  }

  function removeSemanticGeoScope(scope: GeoScope) {
    setSemanticNeedsRefresh(true);
    setContentPlanNeedsRefresh(true);
    setSemanticGeo((current) => {
      const removed = new Set(scope.cityIds);
      const geo = { cityIds: current.cityIds.filter((id) => !removed.has(id)) };
      const scopes = semanticGeoScopes(geo);
      const region = scopes.length ? scopes.map((item) => item.label).join(", ") : "Россия";
      persistSemantics(semanticResult, selectedSemanticIds, semanticMode, semanticQuery, region, geo, true);
      return geo;
    });
  }

  function clearSemanticGeo() {
    const geo: SemanticGeo = { cityIds: [] };
    setSemanticNeedsRefresh(true);
    setContentPlanNeedsRefresh(true);
    setSemanticGeo(geo);
    persistSemantics(semanticResult, selectedSemanticIds, semanticMode, semanticQuery, "Россия", geo, true);
  }

  function toggleGeoDistrictOpen(name: string) {
    setOpenGeoDistricts((current) => current.includes(name) ? current.filter((item) => item !== name) : [...current, name]);
  }

  function toggleGeoRegionOpen(name: string) {
    setOpenGeoRegions((current) => current.includes(name) ? current.filter((item) => item !== name) : [...current, name]);
  }

  async function analyzeSemantics() {
    if (aiConnection !== "connected") {
      setSemanticError("ИИ не подключён. Семантика не будет подменена тестовым шаблоном: сначала добавьте серверный AI‑ключ.");
      return;
    }
    const cleanQuery = semanticQuery.trim();
    if (!cleanQuery) {
      setSemanticError("Введите основной запрос или тему.");
      return;
    }

    setSemanticBusy(true);
    setSemanticError("");
    try {
      const response = await fetch("/api/semantics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: cleanQuery,
          region: semanticRegion,
          geography: selectedGeoScopes.map(({ key, label, detail }) => ({ key, label, detail })),
          brand: effectiveBrand,
        }),
      });
      const payload = await safeJson(response) as {
        error?: string;
        mode?: "ai";
        result?: SemanticResult;
        usage?: { account?: WorkspaceAccount } | null;
      };
      if (!response.ok || !payload.result?.keywords?.length) {
        throw new Error(payload.error || "Не удалось собрать смысловые группы.");
      }

      if (payload.mode !== "ai") throw new Error("Семантика не получена от AI‑аналитика.");
      const normalizedResult = normalizeStoredSemanticResult(payload.result);
      if (!normalizedResult) throw new Error("AI‑аналитик вернул неполную семантическую карту.");
      const mode: SemanticMode = "ai";
      const recommendedIds = normalizedResult.keywords.filter((item) => item.recommended).map((item) => item.id).slice(0, 8);
      if (payload.usage?.account) setWorkspaceAccount(payload.usage.account);
      setSemanticResult(normalizedResult);
      setSelectedSemanticIds(recommendedIds);
      setSemanticMode(mode);
      setSemanticNeedsRefresh(false);
      setActiveSemanticCluster("Все группы");
      setCompetitorQuery(normalizedResult.primaryQuery || cleanQuery);
      setCompetitorNeedsRefresh(true);
      setContentPlanNeedsRefresh(true);
      persistSemantics(normalizedResult, recommendedIds, mode, cleanQuery, semanticRegion, semanticGeo, false);
      showToast("Семантика подготовлена AI‑аналитиком");
    } catch (error) {
      setSemanticError(error instanceof Error ? error.message : "Не удалось выполнить анализ.");
    } finally {
      setSemanticBusy(false);
    }
  }

  function toggleSemanticKeyword(id: string) {
    setContentPlanNeedsRefresh(true);
    setSelectedSemanticIds((current) => {
      if (current.includes(id)) {
        const next = current.filter((item) => item !== id);
        persistSemantics(semanticResult, next, semanticMode);
        return next;
      }
      if (current.length >= 6) {
        showToast("Для одного материала используйте не более 6 близких фраз");
        return current;
      }
      const nextKeyword = semanticResult.keywords.find((item) => item.id === id);
      const selectedCluster = semanticResult.keywords.find((item) => current.includes(item.id))?.cluster;
      if (nextKeyword && selectedCluster && nextKeyword.cluster !== selectedCluster) {
        showToast(`Одна статья — один кластер. «${nextKeyword.cluster}» создайте отдельной темой.`);
        return current;
      }
      const next = [...current, id];
      persistSemantics(semanticResult, next, semanticMode);
      return next;
    });
  }

  function selectRecommendedSemantics() {
    const primary = semanticResult.keywords.find((item) => item.role === "Основной");
    const next = semanticResult.keywords.filter((item) => item.recommended && item.cluster === primary?.cluster).map((item) => item.id).slice(0, 6);
    setSelectedSemanticIds(next);
    setContentPlanNeedsRefresh(true);
    persistSemantics(semanticResult, next, semanticMode);
    showToast("КЛИО выбрала один кластер: основной и близкие поддерживающие фразы");
  }

  function clearSemanticSelection() {
    setSelectedSemanticIds([]);
    setContentPlanNeedsRefresh(true);
    persistSemantics(semanticResult, [], semanticMode);
  }

  function sendSemanticsToGenerator() {
    if (semanticNeedsRefresh) {
      showToast("Сначала обновите семантику по текущей теме и географии");
      return;
    }
    if (!selectedSemanticKeywords.length) {
      showToast("Сначала выберите хотя бы одну ключевую фразу");
      return;
    }
    setFormat("seo");
    setGeneratorHandoff(null);
    setGeneratorMode("advanced");
    setTopic(semanticResult.suggestedTopic || semanticQuery);
    setKeywords(selectedSemanticKeywords.map((item) => item.phrase).join(", "));
    setLength(Math.min(30000, Math.max(5000, semanticResult.recommendedLength || 8400)));
    setCustomLength(false);
    setGeneratorUseSemantics(true);
    setGenerationMode("example");
    openModule("generator");
    showToast(`${selectedSemanticKeywords.length} фраз и тема переданы в генератор`);
  }

  async function requestGeneratedMaterial(requestBody: {
    format: Format;
    topic: string;
    keywords: string;
    tone: string;
    length: number;
    accent: string;
    useBrand: boolean;
    useSemantics?: boolean;
    useCompetitors?: boolean;
    authorPosition?: string;
    editorialBrief?: Record<string, unknown> | null;
  }) {
    const includeBrand = requestBody.useBrand && generatorBrandReady;
    const includeSemantics = requestBody.useSemantics !== false && generatorSemanticsReady;
    const includeCompetitors = requestBody.useCompetitors !== false && generatorCompetitorsReady;
    const startResponse = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...requestBody,
        brandId: activeBrandId || undefined,
        useBrand: includeBrand,
        useSemantics: includeSemantics,
        useCompetitors: includeCompetitors,
        brand: includeBrand ? effectiveBrand : undefined,
        geography: includeSemantics ? selectedGeoScopes.map(({ key, label, detail }) => ({ key, label, detail })) : [],
        semanticContext: includeSemantics ? {
          query: semanticResult.primaryQuery || semanticQuery,
          intent: semanticResult.intent,
          suggestedTopic: semanticResult.suggestedTopic,
          selectedKeywords: selectedSemanticKeywords.map((item) => ({
            phrase: item.phrase,
            breadth: item.breadth,
            role: item.role,
            cluster: item.cluster,
            intent: item.intent,
          })),
        } : null,
        competitorContext: includeCompetitors ? {
          query: competitorResult.query || competitorQuery,
          selectedTopics: selectedCompetitorTopics.map((item) => ({
            title: item.title,
            cluster: item.cluster,
            priority: item.priority,
            rationale: item.rationale,
            opportunity: item.opportunity,
          })),
          commonTopics: competitorResult.commonTopics,
          gaps: competitorResult.gaps,
          suggestedStructure: competitorResult.suggestedStructure,
        } : null,
        authorPosition: requestBody.authorPosition || authorPosition,
        editorialBrief: requestBody.editorialBrief ?? null,
      }),
    });
    const startPayload = await safeJson(startResponse) as { error?: string; jobId?: string };
    if (!startResponse.ok || !startPayload.jobId) throw new Error(startPayload.error || "Не удалось запустить генерацию материала.");

    // The actual generation (full draft, plus an optional correction and/or
    // condense pass) can legitimately take a minute or two — startResponse
    // above only confirms the job was accepted, not that it's finished. See
    // pollAsyncJob's own comment for why this isn't one long-lived request.
    const payload = await pollAsyncJob<{
      error?: string;
      mode?: "ai";
      material?: GeneratedMaterial;
      coverage?: GenerationCoverage;
      usage?: { account?: WorkspaceAccount; archive?: GenerationArchiveItem } | null;
    }>("/api/generate/status", startPayload.jobId);
    if (!payload.material) throw new Error(payload.error || "Не удалось сформировать материал.");
    if (payload.usage?.account) setWorkspaceAccount(payload.usage.account);
    if (payload.usage?.archive) setWorkspaceHistory((current) => [payload.usage!.archive!, ...current.filter((item) => item.id !== payload.usage!.archive!.id)].slice(0, 60));
    if (payload.mode !== "ai") throw new Error("Материал не получен от AI‑редакции.");
    return { material: payload.material, mode: "ai" as const, coverage: payload.coverage ?? null, archiveId: payload.usage?.archive?.id ?? null };
  }

  async function deleteWorkspaceBrand() {
    const current = activeWorkspaceBrand;
    if (!current || brandSwitchBusy) return;
    const confirmed = window.confirm(`Удалить кабинет «${current.name}»?\n\nБудут удалены его профиль, материалы, подключённые каналы и все запланированные публикации. Аккаунт и тариф останутся.`);
    if (!confirmed) return;
    setBrandSwitchBusy(true);
    try {
      const response = await fetch("/api/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_brand", brandId: current.id }),
      });
      const payload = await safeJson(response) as { error?: string; account?: WorkspaceAccount };
      if (!response.ok) throw new Error(payload.error || "Не удалось удалить кабинет бренда.");
      const remaining = workspaceBrands.filter((item) => item.id !== current.id);
      setWorkspaceBrands(remaining);
      setWorkspaceHistory((items) => items.filter((item) => item.brandId !== current.id));
      setWorkspaceMaterials((items) => items.filter((item) => item.brandId !== current.id));
      if (payload.account) setWorkspaceAccount(payload.account);
      const next = remaining[0];
      if (next) applyWorkspaceBrand(next);
      else {
        activeBrandIdRef.current = "";
        setActiveBrandId("");
        window.localStorage.removeItem("clio-active-brand-id-v1");
        setBrand(emptyBrandProfile());
        setBrandCreatorOpen(true);
        setWorkspaceReady(true);
      }
      showToast(`Кабинет «${current.name}» удалён`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось удалить кабинет бренда.");
    } finally {
      setBrandSwitchBusy(false);
    }
  }

  function applyGeneratedMaterial(material: GeneratedMaterial, mode: "demo" | "ai", archiveId: string | null = null) {
    setTitle(material.title);
    setBody(material.body);
    setSubtitle(material.subtitle);
    setMetaTitle(material.metaTitle);
    setMetaDescription(material.metaDescription);
    setEditorNote(material.editorialComment);
    setGenerationMode(mode);
    setGeneratedArchiveId(archiveId);
    setGeneratedResultSnapshot(archiveId ? {
      title: material.title,
      body: material.body,
      subtitle: material.subtitle,
      metaTitle: material.metaTitle,
      metaDescription: material.metaDescription,
      editorialComment: material.editorialComment,
      tone,
    } : null);
    setResultRevealTick((value) => value + 1);
  }

  async function saveGeneratedResult() {
    if (!generatedArchiveId || !generatedResultSnapshot || generatedResultSaving || !generatedResultDirty) return;
    if (!title.trim() || !body.trim()) {
      showToast("Для сохранения нужны заголовок и текст материала.");
      return;
    }
    setGeneratedResultSaving(true);
    try {
      const response = await fetch("/api/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_generation",
          expectedGeneration: generatedResultSnapshot,
          generation: {
            id: generatedArchiveId,
            title,
            body,
            subtitle,
            metaTitle,
            metaDescription,
            editorialComment: generatedResultSnapshot.editorialComment,
            tone: generatedResultSnapshot.tone,
          },
        }),
      });
      const payload = await safeJson(response) as { error?: string; generation?: GenerationArchiveItem };
      if (!response.ok || !payload.generation) throw new Error(payload.error || "Не удалось сохранить изменения.");
      const saved = payload.generation;
      setWorkspaceHistory((current) => current.map((item) => item.id === saved.id ? saved : item));
      setGeneratedResultSnapshot({
        title: saved.title,
        body: saved.body,
        subtitle: saved.subtitle,
        metaTitle: saved.metaTitle,
        metaDescription: saved.metaDescription,
        editorialComment: saved.editorialComment,
        tone: saved.tone,
      });
      showToast("Изменения сохранены в текущем материале.");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось сохранить изменения.");
    } finally {
      setGeneratedResultSaving(false);
    }
  }

  async function generateFromSemantics() {
    if (aiConnection !== "connected") {
      setSemanticError("ИИ не подключён. Создание статьи отключено, чтобы не выдавать шаблон вместо вашей темы.");
      return;
    }
    if (semanticNeedsRefresh) {
      showToast("Сначала обновите семантику по текущей теме и географии");
      return;
    }
    if (!selectedSemanticKeywords.length) {
      showToast("Сначала выберите хотя бы одну ключевую фразу");
      return;
    }

    const nextTopic = semanticResult.suggestedTopic || semanticQuery;
    const nextKeywords = selectedSemanticKeywords.map((item) => item.phrase).join(", ");
    const nextLength = Math.min(30000, Math.max(5000, semanticResult.recommendedLength || 8400));
    setFormat("seo");
    setTopic(nextTopic);
    setKeywords(nextKeywords);
    setLength(nextLength);
    setCustomLength(false);
    setSemanticArticleBusy(true);
    setSemanticError("");
    try {
      const response = await requestGeneratedMaterial({
        format: "seo",
        topic: nextTopic,
        keywords: nextKeywords,
        tone: "Экспертный",
        length: nextLength,
        accent: "Создать самостоятельную полезную статью по выбранному поисковому интенту",
        useBrand: useBrand && generatorUseBrand,
        useSemantics: true,
        useCompetitors: generatorUseCompetitors,
      });
      applyGeneratedMaterial(response.material, response.mode, response.archiveId);
      openModule("generator");
      showToast(useBrand && generatorUseBrand ? "Статья создана по семантике и профилю бренда" : "Статья создана только по семантике — модуль 01 пропущен");
    } catch (error) {
      setSemanticError(error instanceof Error ? error.message : "Не удалось создать статью по семантике.");
    } finally {
      setSemanticArticleBusy(false);
    }
  }

  function persistCompetitorWorkspace(options: {
    query?: string;
    focusSource?: CompetitorFocusSource;
    marketScope?: CompetitorMarketScope;
    marketRegion?: string;
    entries?: CompetitorEntry[];
    comment?: string;
    result?: CompetitorResult;
    selectedIds?: string[];
    mode?: CompetitorMode;
    needsRefresh?: boolean;
  } = {}) {
    window.localStorage.setItem("clio-competitors-v1", JSON.stringify({
      query: options.query ?? competitorQuery,
      focusSource: options.focusSource ?? competitorFocusSource,
      marketScope: options.marketScope ?? competitorMarketScope,
      marketRegion: options.marketRegion ?? competitorMarketRegion,
      competitors: options.entries ?? competitors,
      comment: options.comment ?? competitorComment,
      result: options.result ?? competitorResult,
      selectedIds: options.selectedIds ?? selectedCompetitorTopicIds,
      mode: options.mode ?? competitorMode,
      needsRefresh: options.needsRefresh ?? competitorNeedsRefresh,
    }));
  }

  function updateCompetitorEntry(id: string, field: "label" | "url", value: string) {
    const next = competitors.map((item) => item.id === id
      ? { ...item, [field]: value, ...(field === "url" ? { origin: "manual" as const } : {}) }
      : item);
    setCompetitors(next);
    setCompetitorNeedsRefresh(true);
    setCompetitorError("");
    persistCompetitorWorkspace({ entries: next, needsRefresh: true });
  }

  function addCompetitorEntry() {
    if (competitors.length >= 5) {
      showToast("В одну матрицу можно добавить до 5 конкурентов");
      return;
    }
    const next = [
      ...competitors,
      { id: `competitor-${Date.now()}`, label: `Конкурент ${competitors.length + 1}`, url: "" },
    ];
    setCompetitors(next);
    setCompetitorNeedsRefresh(true);
    persistCompetitorWorkspace({ entries: next, needsRefresh: true });
  }

  function removeCompetitorEntry(id: string) {
    if (competitors.length <= 2) {
      showToast("Для сравнения оставьте хотя бы две строки");
      return;
    }
    const next = competitors.filter((item) => item.id !== id);
    setCompetitors(next);
    setCompetitorNeedsRefresh(true);
    persistCompetitorWorkspace({ entries: next, needsRefresh: true });
  }

  function useCurrentSemanticsForCompetitors() {
    if (!semanticAnalysisReady) {
      showToast("Сначала соберите актуальную семантику в разделе «Семантика»");
      openModule("semantics");
      return;
    }
    const nextQuery = semanticResult.primaryQuery || semanticQuery;
    setCompetitorQuery(nextQuery);
    setCompetitorFocusSource("semantics");
    setCompetitorNeedsRefresh(true);
    persistCompetitorWorkspace({ query: nextQuery, focusSource: "semantics", needsRefresh: true });
    showToast("Основной запрос из семантики передан в анализ конкурентов");
  }

  function useBrandForCompetitors() {
    const nextQuery = brandComparisonTheme(effectiveBrand);
    if (!nextQuery) {
      showToast("Сначала заполните название и описание бренда в разделе «Профиль бренда»");
      return;
    }
    setUseBrand(true);
    setCompetitorQuery(nextQuery);
    setCompetitorFocusSource("brand");
    setCompetitorNeedsRefresh(true);
    setCompetitorError("");
    persistCompetitorWorkspace({ query: nextQuery, focusSource: "brand", needsRefresh: true });
    showToast("Категория и позиционирование бренда переданы в сравнение");
  }

  function openCompetitorAnalysis() {
    openModule("competitors");
  }

  function chooseCompetitorMarketScope(scope: CompetitorMarketScope) {
    const suggested = scope === "demand"
      ? selectedGeoScopes.map((item) => item.label).join(", ")
      : scope === "brand"
        ? effectiveBrand.geography.trim()
        : "";
    const nextRegion = competitorMarketRegion.trim() || suggested;
    setCompetitorMarketScope(scope);
    setCompetitorMarketRegion(nextRegion);
    setCompetitorNeedsRefresh(true);
    persistCompetitorWorkspace({ marketScope: scope, marketRegion: nextRegion, needsRefresh: true });
  }

  function resetCompetitorSearch() {
    const next = defaultCompetitors.map((item) => ({ ...item, id: `${item.id}-${Date.now()}`, origin: "manual" as const }));
    setCompetitors(next);
    setCompetitorDiscoveryNote("");
    setCompetitorSerp([]);
    setCompetitorError("");
    setCompetitorResult(emptyCompetitorResult);
    setCompetitorMode("example");
    setSelectedCompetitorTopicIds([]);
    setCompetitorNeedsRefresh(false);
    persistCompetitorWorkspace({ entries: next, result: emptyCompetitorResult, mode: "example", selectedIds: [], needsRefresh: false });
  }

  async function discoverCompetitors() {
    if (aiConnection !== "connected") {
      setCompetitorError("Автопоиск требует подключённого ИИ. КЛИО не придумывает ссылки — добавьте их вручную или подключите серверный AI‑доступ.");
      return;
    }
    const cleanQuery = competitorQuery.trim() || brandComparisonTheme(effectiveBrand);
    if (!cleanQuery) {
      setCompetitorError("Укажите тему либо возьмите основу из семантики или профиля бренда.");
      return;
    }

    setCompetitorDiscoveryBusy(true);
    setCompetitorDiscoveryNote("");
    setCompetitorError("");
    try {
      const response = await fetch("/api/competitors/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: cleanQuery,
          // The active brand is always needed as an exclusion rule. It does
          // not change a manually entered query, but prevents the search
          // from returning the brand's own site or pages that only mention it.
          brand: effectiveBrand,
          geography: competitorMarketScope === "national"
            ? []
            : (competitorMarketRegion.trim()
                ? competitorMarketRegion.split(/[,;\n]/).map((label) => ({ label: label.trim(), detail: competitorMarketScope === "demand" ? "География спроса" : "Территория работы бренда" })).filter((item) => item.label)
                : competitorMarketScope === "demand"
                  ? selectedGeoScopes.map(({ label, detail }) => ({ label, detail }))
                  : effectiveBrand.geography.trim()
                    ? [{ label: effectiveBrand.geography.trim().slice(0, 140), detail: "Территория работы бренда" }]
                    : []),
        }),
      });
      const payload = await safeJson(response) as {
        error?: string;
        candidates?: CompetitorEntry[];
        serp?: CompetitorSerpItem[];
        usage?: { account?: WorkspaceAccount } | null;
      };
      if (!response.ok || !payload.candidates?.length) throw new Error(payload.error || "ИИ не нашёл подходящие страницы.");
      if (payload.usage?.account) setWorkspaceAccount(payload.usage.account);

      // Keep only what the visitor typed themselves — re-running discovery
      // is a request for fresh candidates. Previously this kept *every*
      // filled slot (including ones from an earlier discovery) ahead of
      // the new results, so once 5 slots were full, slice(0, 5) silently
      // dropped every new candidate and re-discovery always looked like
      // "the same competitors, every time".
      const manualEntries = competitors.filter((item) => item.origin === "manual" && item.url.trim());
      const used = new Set(manualEntries.map((item) => comparableUrl(item.url)));
      const discovered = payload.candidates.filter((item) => {
        const key = comparableUrl(item.url);
        if (!key || used.has(key)) return false;
        used.add(key);
        return true;
      });
      const next = [...manualEntries, ...discovered].slice(0, 5);
      while (next.length < 2) next.push({ id: `competitor-${Date.now()}-${next.length}`, label: `Конкурент ${next.length + 1}`, url: "", origin: "manual" });

      setCompetitors(next);
      setCompetitorSerp(Array.isArray(payload.serp) ? payload.serp : []);
      setCompetitorNeedsRefresh(true);
      setCompetitorDiscoveryNote(payload.candidates.length < 5
        ? `КЛИО добавил ${payload.candidates.length} проверенных прямых конкурента. Сомнительные сайты, агрегаторы и публикации о бренде исключены — при необходимости добавьте ещё компании вручную.`
        : "КЛИО добавил 5 проверенных прямых конкурентов. При необходимости отредактируйте список и постройте матрицу.");
      persistCompetitorWorkspace({ query: cleanQuery, entries: next, needsRefresh: true });
      showToast(`${payload.candidates.length} страниц конкурентов добавлены из веб‑поиска`);
    } catch (error) {
      setCompetitorError(error instanceof Error ? error.message : "Не удалось найти конкурентов автоматически.");
    } finally {
      setCompetitorDiscoveryBusy(false);
    }
  }

  async function analyzeCompetitors() {
    const cleanQuery = competitorQuery.trim();
    const activeCompetitors = competitors
      .map((item) => ({ ...item, label: item.label.trim(), url: item.url.trim() }))
      .filter((item) => item.url);

    if (!cleanQuery) {
      setCompetitorError("Укажите тему или основной запрос для сравнения.");
      return;
    }
    if (activeCompetitors.length < 2) {
      setCompetitorError("Добавьте ссылки минимум на две страницы конкурентов.");
      return;
    }

    setCompetitorBusy(true);
    setCompetitorError("");
    try {
      const response = await fetch("/api/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: cleanQuery,
          competitors: activeCompetitors,
          semanticKeywords: competitorFocusSource === "semantics" && semanticAnalysisReady
            ? selectedSemanticKeywords.map((item) => ({ phrase: item.phrase, cluster: item.cluster, role: item.role }))
            : [],
          // Unlike discovery (which biases a *search*), the matrix always
          // compares against "Ваш бренд" when the profile is on — that
          // comparison is the point of the table regardless of where the
          // query text came from. Gating this on focusSource too made every
          // brand cell show "?" whenever the query wasn't from the brand.
          brand: useBrand ? effectiveBrand : null,
        }),
      });
      const payload = await safeJson(response) as {
        error?: string;
        mode?: "demo" | "ai";
        result?: CompetitorResult;
        usage?: { account?: WorkspaceAccount } | null;
      };
      if (!response.ok || !payload.result?.topics?.length) throw new Error(payload.error || "Не удалось построить матрицу конкурентов.");

      const mode: CompetitorMode = payload.mode === "ai" ? "ai" : "demo";
      if (payload.usage?.account) setWorkspaceAccount(payload.usage.account);
      const selectedIds = payload.result.topics.filter((item) => item.recommended && isCompetitorArticleOpportunity(item)).map((item) => item.id).slice(0, 6);
      setCompetitorResult(payload.result);
      setSelectedCompetitorTopicIds(selectedIds);
      setCompetitorMode(mode);
      setCompetitorNeedsRefresh(false);
      setContentPlanNeedsRefresh(true);
      persistCompetitorWorkspace({
        query: cleanQuery,
        entries: competitors,
        result: payload.result,
        selectedIds,
        mode,
        needsRefresh: false,
      });
      showToast(payload.result.competitors.some((item) => item.status === "loaded")
        ? "Матрица построена по доступным страницам"
        : "Страницы недоступны — матрица показывает только структуру темы");
    } catch (error) {
      setCompetitorError(error instanceof Error ? error.message : "Не удалось выполнить анализ конкурентов.");
    } finally {
      setCompetitorBusy(false);
    }
  }

  function toggleCompetitorTopic(id: string) {
    setContentPlanNeedsRefresh(true);
    setSelectedCompetitorTopicIds((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id].slice(0, 6);
      if (!current.includes(id) && current.length >= 6) showToast("Для одного брифа выберите не более 6 выводов");
      persistCompetitorWorkspace({ selectedIds: next });
      return next;
    });
  }

  function sendCompetitorInsightsToGenerator() {
    if (competitorNeedsRefresh) {
      if (validCompetitorEntries < 2) {
        setCompetitorError("Добавьте минимум две страницы вручную или найдите их с ИИ, затем постройте матрицу.");
        document.querySelector(".competitor-source-list")?.scrollIntoView({ behavior: "smooth", block: "center" });
        showToast("Для передачи выводов сначала нужны минимум две страницы");
      } else {
        showToast("Сначала обновите матрицу по текущей теме и ссылкам");
      }
      return;
    }
    const automaticTopics = competitorArticleOpportunities.filter((item) => item.recommended).slice(0, 6);
    const topicsForArticle = selectedCompetitorArticleTopics.length ? selectedCompetitorArticleTopics : automaticTopics;
    if (!topicsForArticle.length) {
      showToast("Не удалось подобрать темы для статьи — отметьте подходящие строки в таблице");
      return;
    }
    if (!selectedCompetitorArticleTopics.length) {
      const nextIds = automaticTopics.map((item) => item.id);
      setSelectedCompetitorTopicIds(nextIds);
      setContentPlanNeedsRefresh(true);
      persistCompetitorWorkspace({ selectedIds: nextIds });
    }
    const insightLines = topicsForArticle.map((item) => `• ${item.title}: ${item.opportunity}`);
    const nextAccent = [
      "Использовать выводы матрицы как редакционные ориентиры; не копировать структуру и формулировки конкурентов.",
      ...insightLines,
    ].filter(Boolean).join("\n");
    setFormat("seo");
    setGeneratorHandoff(null);
    setGeneratorMode("advanced");
    setTopic(competitorQuery);
    setAccent(nextAccent);
    setGeneratorUseCompetitors(true);
    setGenerationError("");
    setGenerationMode("example");
    openModule("generator");
    showToast(`Тема и ${topicsForArticle.length} разделов переданы в генератор`);
  }

  function downloadWorkspaceFile(filename: string, content: string, type: string) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // The button label used to say "Скачать PNG" unconditionally - misleading
  // once JPEG/WEBP became selectable, since the actual saved file's
  // extension (set server-side from the real generated bytes, see
  // uploadPublicationImage) could be any of the three. Reading it back off
  // the URL keeps the label honest without threading format state through.
  function imageFormatLabel(imageUrl: string) {
    const extension = imageUrl.split(/[?#]/)[0].split(".").pop()?.toLowerCase();
    if (extension === "jpeg" || extension === "jpg") return "JPEG";
    if (extension === "webp") return "WEBP";
    return "PNG";
  }

  async function saveModuleMaterial(
    type: SavedMaterialType,
    saveMode: "version" | "copy" = "version",
    options: {
      brandId?: string | null;
      sourceId?: string | null;
      silent?: boolean;
      allowDuringContentPlan?: boolean;
      contentPlan?: { query: string; count: number; result: ContentPlanResult; mode: ContentPlanMode; needsRefresh: boolean };
    } = {},
  ): Promise<boolean> {
    const saveBrandId = Object.prototype.hasOwnProperty.call(options, "brandId") ? options.brandId : activeBrandId;
    const sourceId = Object.prototype.hasOwnProperty.call(options, "sourceId") ? options.sourceId : moduleMaterialSources[type];
    if (materialSavingType || (contentPlanBusy && !options.allowDuringContentPlan)) {
      if (!options.silent) showToast("Дождитесь завершения текущего действия.");
      return false;
    }
    if (!saveBrandId) {
      if (!options.silent) showToast("Выберите профиль бренда, чтобы сохранить материал.");
      return false;
    }
    const plan = options.contentPlan ?? {
      query: contentPlanQuery,
      count: contentPlanCount,
      result: contentPlanResult,
      mode: contentPlanMode,
      needsRefresh: contentPlanNeedsRefresh,
    };
    const material = type === "semantics"
      ? {
        type,
        title: semanticResult.suggestedTopic || semanticQuery || "Семантическая карта",
        status: semanticNeedsRefresh ? "Требует обновления" : "Актуально",
        payload: { query: semanticQuery, geo: semanticGeo, result: semanticResult, selectedIds: selectedSemanticIds, mode: semanticMode, needsRefresh: semanticNeedsRefresh },
      }
      : type === "competitors"
        ? {
          type,
          title: competitorResult.query || competitorQuery || "Анализ конкурентов",
          status: competitorNeedsRefresh ? "Требует обновления" : "Актуально",
          payload: { query: competitorQuery, focusSource: competitorFocusSource, entries: competitors, comment: competitorComment, result: competitorResult, selectedIds: selectedCompetitorTopicIds, mode: competitorMode, needsRefresh: competitorNeedsRefresh },
        }
        : {
          type,
          title: plan.result.query || plan.query || "Контент‑план",
          status: `${plan.result.items.filter((item) => item.status === "Готово").length} готово · ${plan.result.items.filter((item) => item.status === "В работе").length} в работе`,
          payload: { query: plan.query, count: plan.count, result: plan.result, mode: plan.mode, needsRefresh: plan.needsRefresh },
        };

    const hasResult = type === "semantics"
      ? semanticAnalysisReady
      : type === "competitors"
        ? competitorMode !== "example" && competitorResult.topics.length > 0
        : plan.mode === "ai" && plan.result.items.length > 0;
    if (!hasResult) {
      if (!options.silent) showToast("Сначала подготовьте результат модуля");
      return false;
    }

    setMaterialSavingType(type);
    if (type === "content_plan" && activeBrandIdRef.current === saveBrandId) setContentPlanArchiveStatus("saving");
    try {
      const response = await fetch("/api/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_material",
          material: { ...material, brandId: saveBrandId, sourceId, saveMode },
        }),
      });
      const payload = await safeJson(response) as { error?: string; material?: SavedWorkspaceMaterial };
      if (!response.ok || !payload.material) throw new Error(payload.error || "Не удалось сохранить материал.");
      setWorkspaceMaterials((current) => [payload.material!, ...current.filter((item) => item.id !== payload.material!.id)].slice(0, 120));
      if (activeBrandIdRef.current === saveBrandId) setModuleMaterialSources((current) => ({ ...current, [type]: payload.material!.id }));
      if (type === "content_plan" && activeBrandIdRef.current === saveBrandId) setContentPlanArchiveStatus("saved");
      if (!options.silent) showToast(sourceId && saveMode === "version" ? `Версия ${payload.material.versionNumber} сохранена` : saveMode === "copy" ? "Материал сохранён отдельной копией" : "Материал добавлен в раздел «Материалы»");
      return true;
    } catch (error) {
      if (type === "content_plan" && activeBrandIdRef.current === saveBrandId) setContentPlanArchiveStatus("failed");
      if (!options.silent) showToast(error instanceof Error ? error.message : "Не удалось сохранить материал.");
      return false;
    } finally {
      setMaterialSavingType(null);
    }
  }

  function openSavedMaterial(item: SavedWorkspaceMaterial) {
    if (item.brandId !== activeBrandId) return;
    setModuleMaterialSources((current) => ({ ...current, [item.type]: item.id }));

    if (item.type === "semantics") {
      const payload = item.payload as BrandWorkspaceSnapshot["semantics"];
      const storedResult = normalizeStoredSemanticResult(payload?.result);
      if (!storedResult) return showToast("Сохранённая семантика повреждена или устарела");
      setSemanticQuery(payload?.query || storedResult.primaryQuery);
      setSemanticGeo(payload?.geo ? normalizeStoredGeo(payload.geo) : defaultSemanticGeo);
      setSemanticResult(storedResult);
      setSelectedSemanticIds(Array.isArray(payload?.selectedIds) ? payload!.selectedIds! : storedResult.keywords.filter((keyword) => keyword.recommended).map((keyword) => keyword.id));
      setSemanticMode("ai");
      setSemanticNeedsRefresh(Boolean(payload?.needsRefresh));
      openModule("semantics");
    } else if (item.type === "competitors") {
      const payload = item.payload as BrandWorkspaceSnapshot["competitors"];
      if (!payload?.result?.topics?.length) return showToast("Сохранённый анализ повреждён или устарел");
      setCompetitorQuery(payload.query || payload.result.query);
      setCompetitorFocusSource(payload.focusSource === "semantics" || payload.focusSource === "brand" ? payload.focusSource : "manual");
      setCompetitors(Array.isArray(payload.entries) && payload.entries.length ? payload.entries : defaultCompetitors);
      setCompetitorComment(payload.comment || "");
      setCompetitorResult(payload.result);
      setSelectedCompetitorTopicIds(Array.isArray(payload.selectedIds) ? payload.selectedIds : []);
      setCompetitorMode(payload.mode === "ai" ? "ai" : "demo");
      setCompetitorNeedsRefresh(Boolean(payload.needsRefresh));
      openModule("competitors");
    } else {
      const payload = item.payload as BrandWorkspaceSnapshot["contentPlan"];
      const storedResult = normalizeStoredContentPlanResult(payload?.result);
      if (!storedResult) return showToast("Сохранённый контент‑план повреждён или устарел");
      setContentPlanQuery(payload?.query || storedResult.query);
      setContentPlanCount(payload?.count === 10 || payload?.count === 15 || payload?.count === 25 ? payload.count : storedResult.items.length >= 25 ? 25 : storedResult.items.length >= 15 ? 15 : 10);
      setContentPlanResult(storedResult);
      setContentPlanMode("ai");
      setContentPlanNeedsRefresh(Boolean(payload?.needsRefresh));
      setContentPlanArchiveStatus("saved");
      setSelectedPlanItemIds([]);
      setPlanReplacements([]);
      openModule("content-plan");
    }
    showToast(`Открыта версия ${item.versionNumber} в модуле КЛИО`);
  }

  function exportSavedMaterial(item: SavedWorkspaceMaterial) {
    if (item.type === "semantics") {
      const result = normalizeStoredSemanticResult((item.payload as BrandWorkspaceSnapshot["semantics"])?.result);
      if (!result) return showToast("Не удалось подготовить экспорт");
      const rows = [["Фраза", "Кластер", "Интент", "Роль", "Связь", "Охват", "Рекомендовано"], ...result.keywords.map((keyword) => [keyword.phrase, keyword.cluster, keyword.intent, keyword.role, keyword.relation, keyword.breadth, keyword.recommended ? "Да" : "Нет"])];
      const csv = `\uFEFF${rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(";")).join("\r\n")}`;
      downloadWorkspaceFile("klio-semantics.csv", csv, "text/csv;charset=utf-8");
    } else if (item.type === "content_plan") {
      const result = normalizeStoredContentPlanResult((item.payload as BrandWorkspaceSnapshot["contentPlan"])?.result);
      if (!result) return showToast("Не удалось подготовить экспорт");
      const rows = [["№", "Статус", "Тема", "Формат", "Кластер", "Интент", "Основной запрос", "Ракурс", "Цель"], ...result.items.map((planItem, index) => [String(index + 1), planItem.status, planItem.title, planItem.format, planItem.cluster, planItem.intent, planItem.primaryKeyword, planItem.angle, planItem.objective])];
      const csv = `\uFEFF${rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(";")).join("\r\n")}`;
      downloadWorkspaceFile("klio-content-plan.csv", csv, "text/csv;charset=utf-8");
    } else {
      const result = (item.payload as BrandWorkspaceSnapshot["competitors"])?.result;
      if (!result?.topics?.length) return showToast("Не удалось подготовить экспорт");
      const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] || character);
      const rows = result.topics.map((topic) => `<tr><td>${escapeHtml(topic.title)}</td><td>${escapeHtml(topic.cluster)}</td><td>${escapeHtml(topic.priority)}</td><td>${escapeHtml(topic.opportunity)}</td></tr>`).join("");
      const documentHtml = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(item.title)}</title><style>body{font-family:Arial,sans-serif;color:#10233d;padding:32px}h1{font-size:26px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #c9d4e2;padding:8px;text-align:left;vertical-align:top}th{background:#eaf0f7}</style></head><body><h1>${escapeHtml(item.title)}</h1><p>${escapeHtml(result.dataNote)}</p><table><thead><tr><th>Тема</th><th>Кластер</th><th>Приоритет</th><th>Редакционная возможность</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
      downloadWorkspaceFile("klio-competitor-analysis.doc", `\uFEFF${documentHtml}`, "application/msword;charset=utf-8");
    }
    showToast("Материал подготовлен к скачиванию");
  }

  async function deleteArchiveItem(item: GenerationArchiveItem) {
    if (!window.confirm(`Удалить «${item.title}»? Это действие необратимо.`)) return;
    try {
      const response = await fetch("/api/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_generation", id: item.id }),
      });
      const payload = await safeJson(response) as { error?: string };
      if (!response.ok) throw new Error(payload.error || "Не удалось удалить материал.");
      setWorkspaceHistory((current) => current.filter((entry) => entry.id !== item.id));
      showToast("Материал удалён");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось удалить материал.");
    }
  }

  async function deleteSavedMaterial(item: SavedWorkspaceMaterial) {
    if (!window.confirm(`Удалить «${item.title}»? Это действие необратимо.`)) return;
    try {
      const response = await fetch("/api/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_material", id: item.id }),
      });
      const payload = await safeJson(response) as { error?: string };
      if (!response.ok) throw new Error(payload.error || "Не удалось удалить материал.");
      setWorkspaceMaterials((current) => current.filter((entry) => entry.id !== item.id));
      showToast("Материал удалён");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось удалить материал.");
    }
  }

  // Reversible move out of the default Материалы list — "типа ты его
  // использовал или опубликовал и чтобы в общем списке он не висел". No
  // confirm() dialog: unlike delete, archiving doesn't lose anything, and
  // the card's own "Из архива" button is right there to undo it.
  async function archiveArchiveItem(item: GenerationArchiveItem, archived: boolean) {
    try {
      const response = await fetch("/api/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "archive_generation", id: item.id, archived }),
      });
      const payload = await safeJson(response) as { error?: string; generation?: GenerationArchiveItem };
      if (!response.ok || !payload.generation) throw new Error(payload.error || "Не удалось изменить статус материала.");
      const saved = payload.generation;
      setWorkspaceHistory((current) => current.map((entry) => entry.id === item.id ? saved : entry));
      showToast(archived ? "Материал отправлен в архив" : "Материал возвращён из архива");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось изменить статус материала.");
    }
  }

  async function archiveSavedMaterial(item: SavedWorkspaceMaterial, archived: boolean) {
    try {
      const response = await fetch("/api/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "archive_material", id: item.id, archived }),
      });
      const payload = await safeJson(response) as { error?: string; material?: SavedWorkspaceMaterial };
      if (!response.ok || !payload.material) throw new Error(payload.error || "Не удалось изменить статус материала.");
      const saved = payload.material;
      setWorkspaceMaterials((current) => current.map((entry) => entry.id === item.id ? saved : entry));
      showToast(archived ? "Материал отправлен в архив" : "Материал возвращён из архива");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось изменить статус материала.");
    }
  }

  function persistContentPlan(options: {
    query?: string;
    goal?: ContentPlanGoal;
    count?: number;
    result?: ContentPlanResult;
    mode?: ContentPlanMode;
    needsRefresh?: boolean;
  } = {}) {
    window.localStorage.setItem("clio-content-plan-v1", JSON.stringify({
      query: options.query ?? contentPlanQuery,
      goal: options.goal ?? contentPlanGoal,
      count: options.count ?? contentPlanCount,
      result: options.result ?? contentPlanResult,
      mode: options.mode ?? contentPlanMode,
      needsRefresh: options.needsRefresh ?? contentPlanNeedsRefresh,
    }));
  }

  function applyCurrentSemanticsForPlan() {
    if (!semanticAnalysisReady) {
      showToast("Сначала соберите актуальную семантику или укажите тему вручную");
      return;
    }
    const nextQuery = semanticResult.primaryQuery || semanticQuery;
    setContentPlanQuery(nextQuery);
    setContentPlanNeedsRefresh(true);
    setContentPlanError("");
    persistContentPlan({ query: nextQuery, needsRefresh: true });
    showToast("КЛИО передала найденные направления в план статей");
  }

  function openSemanticContentPlan() {
    if (!semanticAnalysisReady) {
      showToast("Сначала соберите актуальную семантику");
      return;
    }
    applyCurrentSemanticsForPlan();
    setContentPlanGoal("seo");
    openModule("content-plan");
  }

  function useBrandForPlan() {
    if (!useBrand || !effectiveBrand.name.trim() || !effectiveBrand.description.trim()) {
      showToast("Сначала включите и заполните основу профиля бренда");
      return;
    }
    setContentPlanQuery("");
    setContentPlanNeedsRefresh(true);
    setContentPlanError("");
    persistContentPlan({ query: "", needsRefresh: true });
    showToast("Контент‑план будет построен по полному профилю бренда");
  }

  async function buildContentPlan() {
    if (aiConnection !== "connected") {
      setContentPlanError("ИИ не подключён. Контент‑план не строится по демонстрационным заготовкам — сначала подключите серверный AI‑доступ.");
      return;
    }
    // Was semanticAnalysisReady — true whenever ANY semantic analysis is
    // cached, regardless of whether it's for this plan at all. That let a
    // stale/unrelated semantics query silently become the plan's entire
    // topic (bypassing the brand-profile path server-side, not just
    // adding extra keywords) whenever "По профилю бренда" was pressed
    // (contentPlanQuery reset to "") but old semantics happened to still
    // be cached from an earlier, unrelated analysis (site owner: "я при
    // этом не нажимал кнопку семантика, она просто была в модуле и
    // видимо подтянулась"). semanticPlanBasisSelected — the same signal
    // that drives the "Из найденных тем" button's own pressed state — is
    // only true once contentPlanQuery already matches the semantics
    // module's query, which only happens via applyCurrentSemanticsForPlan
    // (i.e. actually pressing that button).
    const requestedQuery = contentPlanQuery.trim() || (semanticPlanBasisSelected ? semanticResult.primaryQuery || semanticQuery : "");
    const saveBrandId = activeBrandId;
    const saveSourceId = moduleMaterialSources.content_plan;
    const cleanQuery = requestedQuery || (useBrand ? brandComparisonTheme(effectiveBrand) : topic.trim());
    if (!cleanQuery) {
      setContentPlanError("Заполните профиль бренда или укажите тему контент‑плана.");
      return;
    }
    const savedPlanTitles = activeBrandSavedMaterials.flatMap((item) => {
      if (item.type !== "content_plan") return [];
      const payload = item.payload as { result?: { items?: Array<{ title?: unknown }> } };
      return Array.isArray(payload.result?.items)
        ? payload.result.items.map((planItem) => typeof planItem.title === "string" ? planItem.title : "").filter(Boolean)
        : [];
    });
    const existingTitles = uniqueText([
      ...contentPlanResult.items.map((item) => item.title),
      ...activeBrandArticles.map((item) => item.title),
      ...savedPlanTitles,
    ]).slice(0, 50);
    setExpandedPlanItem(null);
    setContentPlanBusy(true);
    setContentPlanError("");
    try {
      const startResponse = await fetch("/api/content-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: requestedQuery,
          goal: contentPlanGoal,
          count: contentPlanCount,
          semantics: semanticPlanBasisSelected ? semanticResult.keywords.map((item) => ({
            phrase: item.phrase,
            cluster: item.cluster,
            intent: item.intent,
            breadth: item.breadth,
            relation: item.relation,
            frequency: item.frequency || 0,
          })) : [],
          geography: selectedGeoScopes.map(({ label, detail }) => ({ label, detail })),
          competitorInsights: !competitorNeedsRefresh ? selectedCompetitorTopics.map((item) => `${item.title}: ${item.opportunity}`) : [],
          brand: useBrand ? effectiveBrand : null,
          existingTitles,
          newsAware: contentPlanNewsAware,
        }),
      });
      const startPayload = await safeJson(startResponse) as { error?: string; jobId?: string };
      if (!startResponse.ok || !startPayload.jobId) throw new Error(startPayload.error || "Не удалось запустить сборку контент‑плана.");

      // The actual generation (web search, up to 25 full plan rows) can run
      // for minutes — startResponse above only confirms the job was
      // accepted, not that it's finished. See pollAsyncJob's own comment.
      const payload = await pollAsyncJob<{
        mode?: "ai";
        result?: Omit<ContentPlanResult, "items"> & { items: Array<Omit<ContentPlanItem, "status">> };
        usage?: { account?: WorkspaceAccount } | null;
      }>("/api/content-plan/status", startPayload.jobId);
      if (!payload.result?.items?.length) throw new Error("Не удалось собрать контент‑план.");
      if (payload.mode !== "ai") throw new Error("Контент‑план не получен от AI‑стратега.");
      if (payload.usage?.account) setWorkspaceAccount(payload.usage.account);
      const result: ContentPlanResult = {
        ...payload.result,
        items: payload.result.items.map((item, index) => normalizeContentPlanItem({ ...item, status: "Запланировано" }, index)),
      };
      const mode: ContentPlanMode = "ai";
      setContentPlanQuery(requestedQuery);
      setContentPlanResult(result);
      setContentPlanMode(mode);
      setContentPlanNeedsRefresh(false);
      setExpandedPlanItem(null);
      setSelectedPlanItemIds([]);
      setPlanReplacements([]);
      setPlanReplacementOpen(false);
      persistContentPlan({ query: requestedQuery, result, mode, needsRefresh: false });
      showToast(`${result.items.length} тем собраны в единую контентную систему`);
      if (activeBrandIdRef.current === saveBrandId) setContentPlanArchiveStatus(saveBrandId ? "saving" : "needs-brand");
      const saved = saveBrandId ? await saveModuleMaterial("content_plan", "version", {
        brandId: saveBrandId,
        sourceId: saveSourceId,
        silent: true,
        allowDuringContentPlan: true,
        contentPlan: { query: requestedQuery, count: contentPlanCount, result, mode, needsRefresh: false },
      }) : false;
      if (!saved && !saveBrandId && activeBrandIdRef.current === saveBrandId) {
        showToast("План готов. Выберите бренд, чтобы сохранить его в «Материалы».");
      } else if (!saved && saveBrandId && activeBrandIdRef.current === saveBrandId) {
        setContentPlanArchiveStatus("failed");
        showToast("План готов, но не сохранился в «Материалы». Можно повторить сохранение под списком тем.");
      }
    } catch (error) {
      setContentPlanError(error instanceof Error ? error.message : "Не удалось собрать контент‑план.");
    } finally {
      setContentPlanBusy(false);
    }
  }

  function updateContentPlanStatus(id: string, status: ContentPlanStatus) {
    const result = {
      ...contentPlanResult,
      items: contentPlanResult.items.map((item) => item.id === id ? { ...item, status } : item),
    };
    setContentPlanResult(result);
    setContentPlanNeedsRefresh(false);
    persistContentPlan({ result });
    if (moduleMaterialSources.content_plan) setContentPlanArchiveStatus("modified");
  }

  function togglePlanItemSelection(id: string) {
    setSelectedPlanItemIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 5) {
        showToast("За одно действие можно заменить не более пяти тем");
        return current;
      }
      return [...current, id];
    });
    setPlanReplacements([]);
    setPlanReplacementError("");
  }

  async function requestPlanReplacements() {
    const selectedItems = contentPlanResult.items.filter((item) => selectedPlanItemIds.includes(item.id));
    if (!selectedItems.length) {
      setPlanReplacementError("Выберите от одной до пяти тем.");
      return;
    }
    setPlanReplacementBusy(true);
    setPlanReplacementError("");
    try {
      const response = await fetch("/api/content-plan/replace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: contentPlanResult.query || contentPlanQuery,
          selectedItems,
          existingTitles: contentPlanResult.items.map((item) => item.title),
          preference: planReplacementPreference,
          comment: planReplacementComment,
          brand: useBrand ? effectiveBrand : null,
        }),
      });
      const payload = await safeJson(response) as {
        error?: string;
        mode?: "ai";
        replacements?: Array<{ sourceId: string; alternatives: Array<Omit<ContentPlanItem, "id" | "status">> }>;
        usage?: { account?: WorkspaceAccount } | null;
      };
      if (!response.ok || payload.mode !== "ai" || !payload.replacements?.length) throw new Error(payload.error || "Не удалось подобрать альтернативы.");
      if (payload.usage?.account) setWorkspaceAccount(payload.usage.account);
      const replacements = payload.replacements.map((group) => {
        const source = contentPlanResult.items.find((item) => item.id === group.sourceId);
        return {
          sourceId: group.sourceId,
          alternatives: group.alternatives.map((alternative, index) => normalizeContentPlanItem({
            ...alternative,
            id: `replacement-${group.sourceId}-${index + 1}`,
            status: source?.status || "Запланировано",
          }, index)),
        };
      });
      setPlanReplacements(replacements);
      showToast(`Подготовлены варианты для ${replacements.length} ${replacements.length === 1 ? "темы" : "тем"}`);
    } catch (error) {
      setPlanReplacementError(error instanceof Error ? error.message : "Не удалось подобрать альтернативы.");
    } finally {
      setPlanReplacementBusy(false);
    }
  }

  function applyPlanReplacement(sourceId: string, alternative: ContentPlanItem) {
    const source = contentPlanResult.items.find((item) => item.id === sourceId);
    if (!source) return;
    const nextItem = { ...alternative, id: sourceId, status: source.status };
    const result = {
      ...contentPlanResult,
      items: contentPlanResult.items.map((item) => item.id === sourceId ? nextItem : item),
      clusters: uniqueText(contentPlanResult.items.map((item) => item.id === sourceId ? nextItem.cluster : item.cluster)),
    };
    setContentPlanResult(result);
    setSelectedPlanItemIds((current) => current.filter((item) => item !== sourceId));
    setContentPlanNeedsRefresh(false);
    setPlanReplacements((current) => current.filter((item) => item.sourceId !== sourceId));
    setExpandedPlanItem(null);
    persistContentPlan({ result, needsRefresh: false });
    if (moduleMaterialSources.content_plan) setContentPlanArchiveStatus("modified");
    showToast("Тема заменена, остальные строки плана сохранены");
  }

  function keepOriginalPlanItem(sourceId: string) {
    setSelectedPlanItemIds((current) => current.filter((item) => item !== sourceId));
    setPlanReplacements((current) => current.filter((item) => item.sourceId !== sourceId));
    showToast("Исходная тема сохранена");
  }

  async function sendDialogueTopicToGenerator(source: { title: string; body: string; useBrandContext: boolean }) {
    if (!await changeWorkspaceMode("professional")) return;
    clearGenerationResultFields();
    setGeneratorMode("advanced");
    setTopic(source.title);
    setAccent(source.body);
    setKeywords("");
    setEditorialBrief(null);
    setFormat("seo");
    setTone("Экспертный");
    setAuthorPosition(source.useBrandContext ? "brand" : "expert");
    setLength(defaultLengthByFormat.seo);
    setCustomLength(false);
    setGeneratorUseBrand(source.useBrandContext);
    if (source.useBrandContext) setUseBrand(true);
    setGeneratorUseSemantics(false);
    setGeneratorUseCompetitors(false);
    setGenerationError("");
    openModule("generator");
    showToast("Тема и описание переданы в генератор. Проверьте параметры перед созданием текста.");
  }

  function sendPlanItemToGenerator(item: ContentPlanItem) {
    setExpandedPlanItem(null);
    clearGenerationResultFields();
    const cleanTitle = cleanContentPlanTitle(item.title);
    const structureLines = item.structure.map((section) => `• ${section}: раскрыть применительно к теме материала и опереться только на подтверждённые факты`);
    const targetFormat = contentPlanFormatToGeneratorFormat[item.format] ?? "seo";
    setFormat(targetFormat);
    setGeneratorHandoff("content-plan");
    // Профиль бренда включён wins outright over the intent-based guess
    // below — site owner: "если включен профиль бренда то... Авторская
    // позиция всегда по умолчанию стоит От лица бренда". Only falls back
    // to the informational-topic-reads-better-as-Эксперт heuristic when
    // brand voice isn't in play at all.
    const defaultAuthorPosition = useBrand ? "brand" : item.intent === "Информационный" ? "expert" : "brand";
    setAuthorPosition(defaultAuthorPosition);
    setEditorialBrief({
      topic: cleanTitle,
      intent: item.intent,
      objective: item.objective,
      audience: item.audience,
      angle: item.angle,
      format: item.format,
      tone,
      authorPosition: defaultAuthorPosition,
      structure: item.structure,
      keyPoints: item.structure,
      keywords: uniqueText([item.primaryKeyword, ...item.lsi]),
      evidenceNeeded: item.evidenceNeeded,
      knownFacts: [],
      unknowns: item.evidenceNeeded,
      objections: [],
      cta: item.cta,
      restrictions: useBrand ? [effectiveBrand.restrictions, effectiveBrand.prohibited].filter(Boolean) : [],
    });
    setGeneratorMode("advanced");
    setTopic(cleanTitle);
    setKeywords(uniqueText([item.primaryKeyword, ...item.lsi]).join(", "));
    setLength(defaultLengthByFormat[targetFormat]);
    setCustomLength(false);
    setAccent([
      `Редакционный интент: ${item.intent}`,
      item.subtitle ? `Предложенная зацепка: ${item.subtitle}` : "",
      useBrand && item.intent !== "Информационный"
        ? `Цель материала: продвигать конкретное предложение бренда ${effectiveBrand.name}; не заменять его общей инструкцией по выбору категории.`
        : "Цель материала: дать самостоятельный экспертный ответ по теме без подмены предмета.",
      `Коммуникационная задача: ${item.objective}`,
      `Редакционный ракурс: ${item.angle}`,
      "Использовать структуру контент‑плана как обязательные редакционные ориентиры.",
      ...structureLines,
      item.cta ? `Желаемый следующий шаг: ${item.cta}` : "",
      item.evidenceNeeded.length ? `Проверить фактуру перед публикацией: ${item.evidenceNeeded.join("; ")}` : "",
      `Комментарий пользователя: Целевая аудитория — ${item.audience}`,
    ].filter(Boolean).join("\n"));
    setGenerationError("");
    setGenerationMode("example");
    updateContentPlanStatus(item.id, "В работе");
    openModule("generator");
    showToast("Тема, ключи и структура переданы в генератор");
  }

  // Patches one topic's status inside an already-saved content-plan
  // material, in place — no new version. sendPlanItemToGenerator's own
  // updateContentPlanStatus only ever touches the *live* Контент‑план
  // module's contentPlanResult (plus its localStorage mirror); a topic
  // read from a saved material's payload (see sendSavedPlanTopicToGenerator
  // below) is a detached copy with no connection to that live state, so
  // without this call the status change had nowhere to land at all (site
  // owner: "если я отправляю тему в генерацию из раздела Материалов...
  // это не учитывается"). Best-effort — a failure here shouldn't block
  // the handoff to the generator, which is the part that actually matters
  // to finish the action; only a toast marks it if the status patch
  // itself didn't stick.
  async function updateSavedPlanItemStatus(material: SavedWorkspaceMaterial, itemId: string, status: ContentPlanStatus) {
    const previous = savedPlanStatusQueue.current.get(material.id) || Promise.resolve();
    const next = previous.catch(() => undefined).then(async () => {
      try {
        const response = await fetch("/api/workspace", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "update_material_item_status", id: material.id, itemId, status }),
        });
        const payload = await safeJson(response) as { error?: string; material?: SavedWorkspaceMaterial };
        if (!response.ok || !payload.material) throw new Error(payload.error || "Не удалось обновить статус темы.");
        const saved = payload.material;
        setWorkspaceMaterials((current) => current.map((entry) => entry.id === material.id ? saved : entry));
      } catch (error) {
        showToast(error instanceof Error ? error.message : "Не удалось обновить статус темы в сохранённом материале.");
      }
    });
    savedPlanStatusQueue.current.set(material.id, next);
    await next;
    if (savedPlanStatusQueue.current.get(material.id) === next) savedPlanStatusQueue.current.delete(material.id);
  }

  // Same handoff as sendPlanItemToGenerator, callable straight from a saved
  // content-plan card in Материалы — see material-content_plan below. Loading
  // the whole plan into the module first ("В модуль") is the right move for
  // bulk work; picking one topic out of a saved plan doesn't need that
  // round trip. Guards on brand the same way openSavedMaterial does — the
  // topic's own editorialBrief would otherwise pair with the wrong brand's
  // profile/voice if the saved material belongs to a different one.
  function sendSavedPlanTopicToGenerator(material: SavedWorkspaceMaterial, item: ContentPlanItem) {
    if (material.brandId !== activeBrandId) {
      showToast("Материал сохранён для другого бренда — сначала переключитесь на него");
      return;
    }
    sendPlanItemToGenerator(item);
    void updateSavedPlanItemStatus(material, item.id, "В работе");
  }

  function exportContentPlan() {
    if (!contentPlanResult.items.length) {
      showToast("Сначала соберите контент‑план");
      return;
    }
    const safeCell = (value: string) => {
      const protectedValue = /^[=+@-]/.test(value.trim()) ? `'${value}` : value;
      return `"${protectedValue.replace(/"/g, '""')}"`;
    };
    const rows = [
      ["№", "Статус", "Тема", "Формат", "Категория", "Кластер", "Интент", "Этап", "Приоритет", "Ракурс", "Цель", "Основной запрос", "Поддерживающая семантика", "Аудитория", "SEO‑заголовок", "Метаописание", "Структура", "CTA", "Фактура для проверки", "Источники"],
      ...contentPlanResult.items.map((item, index) => [
        String(index + 1), item.status, item.title, item.format, item.pillar, item.cluster, item.intent, item.stage, item.priority,
        item.angle, item.objective, item.primaryKeyword, item.lsi.join("; "), item.audience, item.metaTitle, item.metaDescription,
        item.structure.join("; "), item.cta, item.evidenceNeeded.join("; "), item.sources.join("; "),
      ]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map((cell) => safeCell(String(cell))).join(";")).join("\r\n")}`;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "klio-content-plan.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Контент‑план экспортирован в CSV");
  }

  async function generate() {
    if (aiConnection !== "connected") {
      setGenerationError("ИИ не подключён. Демонстрационные статьи отключены, чтобы тема не подменялась шаблонным текстом.");
      return;
    }
    if (!topic.trim()) {
      setGenerationError("Укажите тему материала.");
      return;
    }
    setBusyStep(0);
    setBusy(true);
    setGenerationError("");
    try {
      const response = await requestGeneratedMaterial({
        format,
        topic,
        keywords,
        tone,
        length,
        accent,
        useBrand: useBrand && generatorUseBrand,
        useSemantics: generatorUseSemantics,
        useCompetitors: generatorUseCompetitors,
        authorPosition,
        editorialBrief,
      });
      applyGeneratedMaterial(response.material, response.mode, response.archiveId);
      showToast("Материал создан КЛИО и сохранён в «Материалы»");
    } catch (error) {
      setGenerationError(error instanceof Error ? error.message : "Не удалось сформировать материал.");
    } finally {
      setBusy(false);
    }
  }

  async function generateQuick() {
    if (aiConnection !== "connected") {
      setQuickError("ИИ не подключён. Быстрый режим недоступен, пока не подключён ключ на сервере.");
      return;
    }
    if (quickPrompt.trim().split(/\s+/).filter(Boolean).length < 4) {
      setQuickError("Опишите задачу чуть подробнее — тему, бренд или сайт и что нужно написать.");
      return;
    }
    setQuickBusy(true);
    setQuickError("");
    try {
      const response = await fetch("/api/generate/quick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: quickPrompt,
          brandId: activeBrandId || undefined,
          // Same "Использовать бренд" switch the Advanced tab reads —
          // Quick mode now applies it too instead of always writing generic.
          brand: generatorBrandReady ? effectiveBrand : undefined,
          // "Автоматически" (default) omits this — KLIO keeps inferring a
          // target length from the task, same as before this control existed.
          lengthHint: quickLength === "auto" ? undefined : quickLength === "custom" ? quickCustomLength : Number(quickLength),
        }),
      });
      const payload = await safeJson(response) as {
        error?: string;
        mode?: "ai";
        material?: GeneratedMaterial;
        format?: Format;
        tone?: string;
        targetLength?: number;
        usage?: { account?: WorkspaceAccount; archive?: GenerationArchiveItem } | null;
      };
      if (!response.ok || !payload.material) throw new Error(payload.error || "Не удалось сформировать материал.");
      if (payload.usage?.account) setWorkspaceAccount(payload.usage.account);
      if (payload.usage?.archive) setWorkspaceHistory((current) => [payload.usage!.archive!, ...current.filter((item) => item.id !== payload.usage!.archive!.id)].slice(0, 60));
      if (payload.format && formats.some((item) => item.id === payload.format)) setFormat(payload.format);
      if (payload.tone) setTone(payload.tone);
      setTopic(quickPrompt.trim().slice(0, 300));
      // Быстрый режим не показывает и не отправляет ни объём, ни ключи —
      // без этого объём/SEO‑виджеты справа сравнивали бы результат с тем,
      // что осталось от предыдущей работы в «Эксперте», а не с тем, что
      // реально попросили в свободном поле.
      if (payload.targetLength && payload.targetLength >= 300 && payload.targetLength <= 30000) {
        setLength(Math.round(payload.targetLength));
        setCustomLength(true);
      }
      setKeywords("");
      if (payload.mode !== "ai") throw new Error("Материал не получен от AI‑редакции.");
      applyGeneratedMaterial(payload.material, "ai", payload.usage?.archive?.id ?? null);
      showToast("Материал создан КЛИО и сохранён в «Материалы»");
    } catch (error) {
      setQuickError(error instanceof Error ? error.message : "Не удалось сформировать материал.");
    } finally {
      setQuickBusy(false);
    }
  }

  function copyResult() {
    const material = [title.trim(), subtitle.trim(), body.trim()].filter(Boolean).join("\n\n");
    navigator.clipboard?.writeText(material);
    showToast("Скопированы заголовок, зацепка и текст без служебного комментария");
  }

  async function refreshDialogueUsage() {
    try {
      const response = await fetch("/api/workspace", { cache: "no-store" });
      const payload = await safeJson(response) as { account?: WorkspaceAccount; history?: GenerationArchiveItem[] };
      if (response.ok && payload.account) {
        setWorkspaceAccount(payload.account);
        if (payload.history) setWorkspaceHistory(list => [...payload.history!, ...list.filter(item => !payload.history!.some(newItem => newItem.id === item.id))]);
      }
    } catch { /* Chat result remains available when a quota refresh is offline. */ }
  }

  async function changeWorkspaceMode(mode: "dialogue" | "professional") {
    if (modeSaving) return false;
    if (mode === workspaceMode) return true;
    setModeSaving(true);
    // Both workspaces remain mounted: changing the visible surface needs no
    // server round trip. Keep the current profile in memory and queue its save;
    // beforeProfile still waits for that queue before brand-aware generation.
    setWorkspaceMode(mode);
    if (mode === "dialogue") openModule("start");
    if (activeBrandId) void saveActiveWorkspaceBrand(false);
    void (async () => {
      try {
        const response = await fetch("/api/dialogue", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "mode", mode }), signal: AbortSignal.timeout(15_000) });
        const payload = await safeJson(response) as { error?: string };
        if (!response.ok) throw new Error(payload.error || "Не удалось сохранить режим.");
      } catch {
        // Never switch back underneath an already edited message. The server
        // preference only determines the initial mode on the next visit.
        showToast("Режим открыт, но выбор не сохранился. При следующем входе его может понадобиться переключить снова.");
      } finally { setModeSaving(false); }
    })();
    return true;
  }

  async function openMaterialInDialogue(id: string) {
    if (activeBrandId && !await saveActiveWorkspaceBrand(false)) return;
    if (workspaceMode !== "dialogue" && !await changeWorkspaceMode("dialogue")) return;
    setDialogueImport({ id, nonce: Date.now() });
    openModule("start");
  }

  function buildArticleImagePrompt(title: string, subtitle: string, body: string) {
    return [title, subtitle, body].filter(Boolean).map((part) => part.trim()).filter(Boolean).join("\n\n").slice(0, 1800);
  }

  function buildArticleCarouselSource(title: string, subtitle: string, body: string) {
    return [title, subtitle, body].filter(Boolean).map((part) => part.trim()).filter(Boolean).join("\n\n").slice(0, MAX_CAROUSEL_SOURCE_CHARACTERS);
  }

  function applyImageEditPreset(preset: (typeof IMAGE_EDIT_PRESETS)[number]) {
    if (preset.requiresAdditionalReference && imageAdditionalReferences.length === 0) {
      setImageError("Добавьте второе изображение, чтобы объединить несколько референсов.");
      return;
    }
    if (preset.id === "combine-references") {
      setImageAdditionalReferences(current => current.map(reference => ({ ...reference, purpose: "object" })));
    }
    setImageGeneratorMode("edit");
    // Every quick action is an edit of the selected source.  Keep this state
    // explicit even when the image was previously selected as a visual
    // reference in create mode.
    setImageSourceTitle("");
    setPendingCarouselSource(null);
    setImageError("");
    setCarouselError("");
    setImageBackground(preset.background || "auto");
    if (preset.background === "transparent") setImageOutputFormat("png");
    void generateProfessionalImage({
      prompt: preset.prompt,
      background: preset.background || "auto",
      // Editing keeps the normal high quality setting; PNG preserves the
      // provider's detail without adding JPEG compression.
      outputFormat: "png",
      sourcePurpose: "edit",
    });
  }

  // Every "Создать картинку"/"Создать карусель" button outside this module
  // itself used to call generateProfessionalImage/generateCarousel directly,
  // firing a real (paid) generation before the person had seen the aspect
  // ratio/format/logo/slide-count controls at all (site owner: "не дал
  // выбрать настройки, а сразу начал генерировать"). Both now only land
  // here and prefill the module instead - the actual "Создать изображение"/
  // "Создать карусель" buttons inside it are what starts a generation, same
  // as typing a prompt by hand and clicking one of them yourself.
  // carouselSource is preferred over the built prompt text when generating
  // a carousel (an existing generationId lets the server re-read the
  // article fresh instead of relying on this already-concatenated string),
  // but a manual edit of the textarea below invalidates it - see its
  // onChange.
  function prepareImageGeneration(carouselSource: { generationId: string } | { text: string }, promptText: string, sourceTitle: string, mode: ImageGeneratorMode = "create") {
    setImageGeneratorMode(mode);
    setImagePrompt(promptText);
    setImageSourceTitle(sourceTitle);
    setImageEditSourceId(null);
    setImageReferenceUrl("");
    replaceImageReferencePreviewUrl("");
    setImageReferenceSourceId("");
    setImageEditMask("");
    setImageReferenceError("");
    setImageAdditionalReferences([]);
    setImageCanvasSize("");
    setImageBackground("auto");
    setImageTextMode(current => current === "auto" ? "none" : current);
    setPendingCarouselSource(carouselSource);
    setImageError("");
    setCarouselError("");
    setImageResult(null);
    setCarouselResult(null);
    setCarouselLightboxIndex(null);
    openModule("images");
  }

  async function uploadProfessionalImageReference(file: File) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setImageReferenceError("Выберите изображение PNG, JPEG или WEBP.");
      return;
    }
    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      setImageReferenceError("Изображение больше 15 МБ — уменьшите файл и попробуйте снова.");
      return;
    }
    setImageReferenceBusy(true);
    setImageReferenceError("");
    setImageEditMask("");
    const localPreviewUrl = URL.createObjectURL(file);
    replaceImageReferencePreviewUrl(localPreviewUrl);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("purpose", "image-source");
      const response = await fetch("/api/uploads", { method: "POST", body: form, signal: AbortSignal.timeout(120_000) });
      const payload = await safeJson(response) as { error?: string; url?: string };
      if (!response.ok || !payload.url) throw new Error(payload.error || "Не удалось загрузить исходное изображение.");
      setImageReferenceUrl(payload.url);
      setImageReferenceSourceId("");
      setImageEditSourceId(null);
      setImageEditMask("");
    } catch (error) {
      if (imageReferencePreviewUrlRef.current === localPreviewUrl) replaceImageReferencePreviewUrl("");
      setImageReferenceError(error instanceof Error ? error.message : "Не удалось загрузить исходное изображение.");
    } finally {
      setImageReferenceBusy(false);
    }
  }

  async function uploadAdditionalImageReferences(files: File[]) {
    const available = Math.max(0, 1 - imageAdditionalReferences.length);
    const selected = files.slice(0, available);
    if (!selected.length) {
      setImageReferenceError("Можно добавить один дополнительный референс к исходному изображению.");
      return;
    }
    const invalid = selected.find(file => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > MAX_IMAGE_UPLOAD_BYTES);
    if (invalid) {
      setImageReferenceError(invalid.size > MAX_IMAGE_UPLOAD_BYTES ? "Изображение больше 15 МБ — уменьшите файл и попробуйте снова." : "Выберите изображение PNG, JPEG или WEBP.");
      return;
    }
    setImageReferenceBusy(true);
    setImageReferenceError("");
    try {
      const uploaded: Array<{ url: string; title: string; purpose: "object" | "style" }> = [];
      for (const file of selected) {
        const form = new FormData();
        form.append("file", file);
        form.append("purpose", "image-source");
        const response = await fetch("/api/uploads", { method: "POST", body: form, signal: AbortSignal.timeout(120_000) });
        const payload = await safeJson(response) as { error?: string; url?: string };
        if (!response.ok || !payload.url) throw new Error(payload.error || "Не удалось загрузить дополнительный референс.");
      uploaded.push({ url: payload.url, title: file.name, purpose: "object" });
      }
      setImageAdditionalReferences(current => [...current, ...uploaded].slice(0, 1));
    } catch (error) {
      setImageReferenceError(error instanceof Error ? error.message : "Не удалось загрузить дополнительный референс.");
    } finally {
      setImageReferenceBusy(false);
    }
  }

  useEffect(() => {
    const target = imageError ? imageErrorRef.current : imageReferenceError ? imageReferenceErrorRef.current : null;
    if (!target) return;
    const frame = window.requestAnimationFrame(() => {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      if (target instanceof HTMLElement) target.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [imageError, imageReferenceError]);

  const canGenerateFromVisualReference = imageGeneratorMode !== "carousel"
    && imageGeneratorMode === "create"
    && Boolean(imageReferenceUrl || imageReferenceSourceId || imageEditSourceId);
  const editReferencePurpose = imageAdditionalReferences[0]?.purpose;
  const automaticImagePrompt = canGenerateFromVisualReference
    ? "Создай новое изображение на основе выбранного визуального референса. Сохрани его главный объект и композиционный смысл, применив выбранный стиль изображения."
    : imageGeneratorMode === "edit" && editReferencePurpose === "style"
      ? "Обработай исходное изображение в визуальном стиле дополнительного референса. Перенеси характер обработки, палитру, свет и фактуру, но сохрани людей, предметы, композицию и смысл исходного изображения."
      : imageGeneratorMode === "edit" && editReferencePurpose === "object"
        ? "Добавь в исходное изображение объект из дополнительного референса. Естественно согласуй его масштаб, ракурс, свет, тени и перспективу с исходной сценой, не меняя остальные объекты и композицию."
        : "";
  const canGenerateWithoutImagePrompt = Boolean(automaticImagePrompt);

  async function generateProfessionalImage(overrides?: {
    prompt?: string;
    background?: "auto" | "transparent";
    outputFormat?: "png" | "jpeg" | "webp";
    quality?: "low" | "medium" | "high" | "xhigh" | "max";
    size?: string;
    sourcePurpose?: "edit" | "reference";
  }) {
    const prompt = (overrides?.prompt ?? imagePrompt).trim() || automaticImagePrompt;
    if (prompt.length < 8 || imageBusy) return;
    const requestedSize = (overrides?.size ?? imageCanvasSize).trim();
    if (requestedSize && !isSupportedImageCanvasSize(requestedSize)) {
      setImageError("Укажите ширину и высоту от 300 до 3840 пикселей. Допустимый диапазон — от 655 360 до 8 294 400 пикселей.");
      return;
    }
    if (imageTextMode === "custom" && !imageText.trim()) { setImageError("Введите текст для изображения или выберите «Без текста»."); return; }
    setImageBusy(true);
    setImageError("");
    const effectiveSourcePurpose = overrides?.sourcePurpose || (imageGeneratorMode === "edit" ? "edit" : "reference");
    const completedEditSourceUrl = effectiveSourcePurpose === "edit"
      ? imageEditSourceId ? imageResult?.imageUrl || "" : imageReferenceUrl
      : "";
    // The person's own uploaded file is still in browser memory - reuse it
    // for the "before" side instead of downloading the source back.
    const completedEditLocalUrl = effectiveSourcePurpose === "edit" && !imageEditSourceId ? imageReferencePreviewUrlRef.current : "";
    const keepsSavedEditSource = Boolean(imageEditSourceId && imageResult?.id === imageEditSourceId);
    if (!keepsSavedEditSource) setImageResult(null);
    setImageStreamPreview("");
    setCarouselResult(null);
    const requestId = crypto.randomUUID();
    try {
      const response = await fetch("/api/images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          sourceTitle: imageSourceTitle,
          sourceGenerationId: pendingCarouselSource && "generationId" in pendingCarouselSource ? pendingCarouselSource.generationId : undefined,
          sourceImageGenerationId: imageEditSourceId || imageReferenceSourceId || undefined,
          sourceImageUrl: imageReferenceSourceId || imageEditSourceId ? undefined : imageReferenceUrl || undefined,
          sourceImagePurpose: imageEditSourceId || imageReferenceSourceId || imageReferenceUrl
            ? effectiveSourcePurpose
            : undefined,
          referenceImageUrls: imageAdditionalReferences.map(reference => reference.url),
          referenceImageRoles: imageAdditionalReferences.map(reference => reference.purpose),
          imageEditMask: imageEditMask || undefined,
          // The active brand owns the material even when the person turns
          // off brand context for the prompt.  `useBrand` controls style,
          // site facts and logo guidance; it must not make a generated or
          // edited image brandless.  Otherwise the row is saved with a null
          // brandId and disappears from Materials while that brand is open.
          brandId: activeBrandId || undefined,
          requestId,
          aspectRatio: imageAspectRatio,
          size: requestedSize || undefined,
          outputFormat: overrides?.outputFormat || imageOutputFormat,
          quality: overrides?.quality,
          background: overrides?.background || imageBackground,
          imageStyle,
          useLogo: useBrand && Boolean(brand.logoKey) && useLogoInImage && imageAdditionalReferences.length === 0,
          logoPlacement, logoPosition, imageTextMode, imageText: imageTextMode === "custom" ? imageText.trim() : undefined,
        }),
      });
      let payload: { error?: string; generation?: GenerationArchiveItem; account?: WorkspaceAccount };
      if (response.headers.get("content-type")?.includes("text/event-stream") && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let finalPayload: typeof payload | null = null;
        const handleFrame = (frame: string) => {
          const eventName = frame.match(/^event:\s*(.+)$/m)?.[1]?.trim();
          const dataLine = frame.split(/\r?\n/).find(line => line.startsWith("data:"));
          if (!dataLine) return;
          let data: { image?: unknown; error?: string; generation?: GenerationArchiveItem; account?: WorkspaceAccount };
          try { data = JSON.parse(dataLine.slice(5).trim()); } catch { return; }
          if (eventName === "partial" && typeof data.image === "string") setImageStreamPreview(data.image);
          if (eventName === "result") finalPayload = data;
          if (eventName === "error") throw new Error(data.error || "Не удалось создать изображение.");
        };
        try {
          while (true) {
            const { done, value } = await reader.read();
            buffer += decoder.decode(value, { stream: !done });
            const frames = buffer.split(/\r?\n\r?\n/);
            buffer = frames.pop() || "";
            frames.forEach(handleFrame);
            if (done) break;
          }
          if (buffer.trim()) handleFrame(buffer);
        } finally { reader.releaseLock(); }
        payload = finalPayload || {};
      } else payload = await safeJson(response) as typeof payload;
      if (!response.ok || !payload.generation) throw new Error(payload.error || "Не удалось создать изображение.");
      setImageResult(payload.generation);
      const localStillOwned = Boolean(completedEditLocalUrl) && imageReferencePreviewUrlRef.current === completedEditLocalUrl;
      if (localStillOwned) imageReferencePreviewUrlRef.current = "";
      replaceImageComparisonSourceUrl(localStillOwned ? completedEditLocalUrl : completedEditSourceUrl);
      setImageComparisonPosition(50);
      setImageResultRevealTick((value) => value + 1);
      setImageStreamPreview("");
      setWorkspaceHistory(current => [payload.generation!, ...current.filter(item => item.id !== payload.generation!.id)].slice(0, 60));
      if (payload.account) setWorkspaceAccount(payload.account);
      setImageEditSourceId(null);
      setImageReferenceUrl("");
      replaceImageReferencePreviewUrl("");
      setImageReferenceSourceId("");
      setImageAdditionalReferences([]);
      setImageReferenceError("");
      setImageEditMask("");
      openModule("images");
    } catch (error) {
      setImageError(error instanceof Error ? error.message : "Не удалось создать изображение.");
    } finally {
      setImageBusy(false);
    }
  }

  // Runs as a background job (see api/carousel/route.ts) - unlike the
  // single-image generator above, this is N sequential image calls plus
  // one AI call, easily past a minute, so it uses the same claimAsyncJob +
  // pollAsyncJob pattern as the article generator instead of one long
  // request. Accepts either an existing saved article (generationId - the
  // server re-reads its own title+body) or pasted text.
  async function generateCarousel(source: { generationId: string } | { text: string }) {
    if (carouselBusy) return;
    if ("text" in source && source.text.trim().length < 20) {
      setCarouselError("Добавьте больше текста — этого недостаточно для карусели.");
      return;
    }
    const slideCount = Math.round(Number(carouselSlideCount)) || 5;
    setCarouselBusy(true);
    setCarouselError("");
    setCarouselResult(null);
    setCarouselLightboxIndex(null);
    setImageResult(null);
    replaceImageComparisonSourceUrl("");
    try {
      const startResponse = await fetch("/api/carousel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...source,
          slideCount,
          // Keep the saved carousel under the active brand even when brand
          // context is disabled for the content prompt.
          brandId: activeBrandId || undefined,
          useLogo: useBrand && Boolean(brand.logoKey) && useLogoInImage,
          aspectRatio: carouselAspectRatio,
          outputFormat: imageOutputFormat,
          imageStyle,
          templateId: carouselTemplate,
          indicatorMode: carouselIndicatorMode,
        }),
      });
      const startPayload = await safeJson(startResponse) as { error?: string; jobId?: string };
      if (!startResponse.ok || !startPayload.jobId) throw new Error(startPayload.error || "Не удалось запустить генерацию карусели.");
      const payload = await pollAsyncJob<{
        error?: string;
        slides?: CarouselSlide[];
        usage?: { account?: WorkspaceAccount; archive?: GenerationArchiveItem } | null;
      }>("/api/carousel/status", startPayload.jobId);
      if (!payload.slides || !payload.usage?.archive) throw new Error(payload.error || "Не удалось создать карусель.");
      setCarouselResult({ slides: payload.slides, archive: payload.usage.archive });
      setImageResultRevealTick((value) => value + 1);
      setWorkspaceHistory(current => [payload.usage!.archive!, ...current.filter(item => item.id !== payload.usage!.archive!.id)].slice(0, 60));
      if (payload.usage.account) setWorkspaceAccount(payload.usage.account);
      openModule("images");
    } catch (error) {
      setCarouselError(error instanceof Error ? error.message : "Не удалось создать карусель.");
    } finally {
      setCarouselBusy(false);
    }
  }

  async function regenerateCarouselSlide(slideIndex: number) {
    if (!carouselResult || carouselBusy || carouselSlideBusy !== null) return;
    setCarouselSlideBusy(slideIndex);
    setCarouselError("");
    try {
      const startResponse = await fetch("/api/carousel/slide", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({ generationId: carouselResult.archive.id, slideIndex }),
      });
      const startPayload = await safeJson(startResponse) as { error?: string; jobId?: string };
      if (!startResponse.ok || !startPayload.jobId) throw new Error(startPayload.error || "Не удалось запустить обновление слайда.");
      const payload = await pollAsyncJob<{
        slides?: CarouselSlide[];
        usage?: { account?: WorkspaceAccount; archive?: GenerationArchiveItem };
      }>("/api/carousel/status", startPayload.jobId);
      if (!payload.slides || !payload.usage?.archive) throw new Error("Не удалось сохранить обновлённый слайд.");
      setCarouselResult({ slides: payload.slides, archive: payload.usage.archive });
      setWorkspaceHistory(current => [payload.usage!.archive!, ...current.filter(item => item.id !== payload.usage!.archive!.id)].slice(0, 60));
      if (payload.usage.account) setWorkspaceAccount(payload.usage.account);
    } catch (error) {
      setCarouselError(error instanceof Error ? error.message : "Не удалось обновить слайд.");
    } finally {
      setCarouselSlideBusy(null);
    }
  }

  // Reopen a saved carousel in the same preview so individual slides can be replaced.
  function openCarouselResult(item: GenerationArchiveItem) {
    const slides = readCarouselSlides(item.slidesJson);
    const savedTemplate = slides[0]?.templateId;
    if (savedTemplate && CAROUSEL_TEMPLATE_OPTIONS.some(option => option.value === savedTemplate)) setCarouselTemplate(savedTemplate);
    setImageGeneratorMode("carousel");
    setCarouselResult({ slides, archive: item });
    setCarouselLightboxIndex(null);
    setCarouselError("");
    openModule("images");
  }

  // A carousel's saved generation row keeps the SOURCE article in its own
  // body (carousel.ts needs that for its one AI call) - the slides are the
  // actual publishable content, so the publication draft needs to build its
  // own title/body from them instead of reusing the row's fields (site
  // owner: publishing a carousel sent the source article as the text, only
  // the first slide as the picture). imageUrl here is still just slide 1 -
  // as long as it stays untouched, resolveImageUrls (api/_lib/publish-
  // attempt.ts) independently expands it back to every slide as a real
  // VK album / Telegram media group at send time; pubCarouselSlideUrls
  // above mirrors that same check purely so the composer can preview it.
  function carouselPublicationDraft(slides: CarouselSlide[], archive: GenerationArchiveItem) {
    return {
      title: slides[0]?.headline || archive.title,
      body: slides.map((slide) => `${slide.headline}\n${slide.subtext}`).join("\n\n"),
      generationId: archive.id,
      imageUrl: archive.imageUrl,
    };
  }

  function openPublicationDraftForMaterial(item: GenerationArchiveItem) {
    if (item.topic === "Карусель") {
      let slides: CarouselSlide[] = [];
      try { slides = JSON.parse(item.slidesJson || "[]"); } catch { slides = []; }
      void openPublicationDraft(carouselPublicationDraft(slides, item));
      return;
    }
    const standaloneImage = item.topic === "Изображение";
    void openPublicationDraft({
      title: standaloneImage ? "" : item.title,
      body: standaloneImage ? "" : item.body,
      // A pure image material stores its generation prompt in title/body.
      // The publication only needs the resulting file; detaching it from
      // that source row prevents the prompt from reappearing after reopen.
      generationId: standaloneImage ? null : item.id,
      imageUrl: item.imageUrl,
    });
  }

  function openImagePublicationDraft(withSourceText: boolean) {
    if (!imageResult?.imageUrl) return;
    if (withSourceText && imageSourceMaterial) {
      void openPublicationDraft({
        title: imageSourceMaterial.title,
        body: [imageSourceMaterial.subtitle, imageSourceMaterial.body].filter(Boolean).join("\n\n"),
        generationId: imageSourceMaterial.id,
        imageUrl: imageResult.imageUrl,
      });
      return;
    }
    void openPublicationDraft({ title: "", body: "", generationId: null, imageUrl: imageResult.imageUrl });
  }

  function openImageEditorForSource(source: GenerationArchiveItem) {
    if (!source.imageUrl) return;
    setImageGeneratorMode("edit");
    setImageEditSourceId(source.id);
    setImageReferenceUrl("");
    replaceImageReferencePreviewUrl("");
    setImageReferenceSourceId("");
    setImageEditMask("");
    setImageReferenceError("");
    setImageAdditionalReferences([]);
    setImageCanvasSize("");
    // Keep the background mode of the image being edited. In particular,
    // an image produced by "Убрать фон" must stay transparent when a later
    // brush edit is opened; resetting to auto makes the provider render an
    // opaque replacement (often black) around the masked object.
    setImagePrompt("");
    // Standalone image materials keep the original generation prompt in their
    // title/body for legacy archive compatibility. It must not become the
    // title of the next edited image or reappear in the image editor.
    setImageSourceTitle(source.topic === "Изображение" ? "" : source.title);
    setImageResult({ ...source });
    replaceImageComparisonSourceUrl("");
    setPendingCarouselSource(null);
    setImageError("");
    setCarouselError("");
    openModule("images");
  }

  function startImageEdit() {
    if (!imageResult?.imageUrl) return;
    openImageEditorForSource(imageResult);
  }

  function moveImageComparison(event: ReactPointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (bounds.width <= 0) return;
    const position = ((event.clientX - bounds.left) / bounds.width) * 100;
    setImageComparisonPosition(Math.max(0, Math.min(100, position)));
  }

  function openMaterialImage(item: GenerationArchiveItem) {
    if (item.topic === "Карусель") {
      const slides = readCarouselSlides(item.slidesJson);
      if (slides.length) {
        setLightboxUrl(null);
        setMaterialCarouselLightbox({ slides, index: 0, title: item.title || "Карусель" });
        return;
      }
    }
    setMaterialCarouselLightbox(null);
    setLightboxUrl(item.imageUrl || null);
  }

  function startFreshImage() {
    setImageGeneratorMode("create");
    setImagePrompt("");
    setImageSourceTitle("");
    setImageEditSourceId(null);
    setImageReferenceUrl("");
    replaceImageReferencePreviewUrl("");
    setImageReferenceSourceId("");
    setImageEditMask("");
    setImageReferenceError("");
    setImageAdditionalReferences([]);
    setImageCanvasSize("");
    setImageBackground("auto");
    setImageError("");
    setCarouselError("");
    setImageStreamPreview("");
    setImageResult(null);
    replaceImageComparisonSourceUrl("");
    setCarouselResult(null);
    setPendingCarouselSource(null);
  }

  async function openPublicationDraft(source: { title: string; body: string; generationId?: string | null; imageUrl?: string }) {
    if (!activeBrandId) {
      showToast("Сначала выберите бренд для публикации");
      return;
    }
    let channels = pubChannels;
    if (!channels.length) {
      try {
        const start = startOfWeek(startOfMonth(new Date()));
        const data = await requestPublications(activeBrandId, start.toISOString(), addDays(start, 42).toISOString());
        setPubChannels(data.channels);
        setPubItems(data.publications);
        setPubChannelLimit(data.channelLimit);
        channels = data.channels;
      } catch (error) {
        showToast(error instanceof Error ? error.message : "Не удалось загрузить каналы публикаций");
        return;
      }
    }
    openModule("publications");
    if (!channels.length) {
      setPubPendingDraft({
        title: source.title.trim(),
        body: source.body.trim(),
        generationId: source.generationId ?? null,
        imageUrl: source.imageUrl || workspaceHistory.find(item => item.id === source.generationId)?.imageUrl || "",
      });
      setPubChannelModalOpen(true);
      showToast("Сначала подключите канал VK или Telegram");
      return;
    }
    const now = new Date();
    now.setMinutes(Math.ceil(now.getMinutes() / 5) * 5, 0, 0);
    setPubEditor({
      id: null,
      generationId: source.generationId ?? null,
      status: null,
      providerPostUrl: null,
      retryCount: 0,
      telegramDeliveryMode: "photo_continue",
      telegramDeliveryChoice: null,
      title: source.title.trim(),
      body: publicationBodyWithoutTrailingSignature(source.body, effectiveBrand.signature),
      signatureEnabled: Boolean(effectiveBrand.signature.trim()),
      signatureText: effectiveBrand.signature.trim(),
      imageUrl: source.imageUrl || workspaceHistory.find(item => item.id === source.generationId)?.imageUrl || "",
      date: localDayKey(now),
      time: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
      channelIds: [channels[0].id],
      busy: false,
      error: "",
    });
    showToast("Текст перенесён в новую публикацию");
  }

  // Bridges the generator's result straight into "Редакторы КЛИО" instead
  // of making the person copy-paste it into the adaptation module's blank
  // source field themselves. The material is already auto-saved to
  // «Материалы» at this point (see the archive push inside generate()) —
  // this only carries the text across modules, it doesn't create a second
  // copy anywhere.
  function sendResultToAdaptation() {
    if (!title && !body) return;
    setAdaptationSource(`${title}\n\n${body}`.trim());
    setAdaptationKeywords(keywords);
    setAdaptationInstructions("");
    setAdaptationResult(null);
    setAdaptationMode("example");
    setAdaptationError("");
    openModule("adaptation");
    showToast("Материал передан в «Редакторы КЛИО» — выберите режим адаптации");
  }

  function clearGenerationResultFields() {
    setTitle("");
    setBody("");
    setSubtitle("");
    setMetaTitle("");
    setMetaDescription("");
    setEditorNote("");
    setGenerationMode("example");
    setGeneratedArchiveId(null);
    setGeneratedResultSnapshot(null);
  }

  function clearGeneratedResult() {
    clearGenerationResultFields();
    showToast("Поле результата очищено");
  }

  // Nothing here persists across a real reload (no localStorage) — but a
  // long workspace session never reloads, so a leftover topic/keywords
  // from an earlier test can sit in the brief and quietly bleed into the
  // next generation if a field is forgotten. One button, full reset.
  function resetGeneratorBrief() {
    setTopic("");
    setKeywords("");
    setAccent("");
    setEditorialBrief(null);
    setTone("Экспертный");
    setAuthorPosition("brand");
    setLength(defaultLengthByFormat[format]);
    setCustomLength(false);
    setQuickPrompt("");
    setGeneratorHandoff(null);
    setQuickLength("auto");
    setQuickError("");
    setGenerationError("");
    clearGenerationResultFields();
    showToast("Бриф очищен — можно начинать новую тему");
  }

  async function adaptText() {
    if (aiConnection !== "connected") {
      setAdaptationError("ИИ не подключён. Редакторы КЛИО не запускаются в тестовом режиме, чтобы не искажать исходный материал.");
      return;
    }
    if (adaptationSourceWords < 30) {
      setAdaptationError("Добавьте исходный текст объёмом не менее 30 слов.");
      return;
    }
    setAdaptationBusy(true);
    setAdaptationError("");
    try {
      const startResponse = await fetch("/api/adapt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceText: adaptationSource,
          goal: adaptationGoal,
          tone: adaptationTone,
          keywords: adaptationKeywords,
          instructions: adaptationInstructions,
          authorPosition,
          brand: effectiveBrand,
          useBrand,
        }),
      });
      const startPayload = await safeJson(startResponse) as { error?: string; jobId?: string };
      if (!startResponse.ok || !startPayload.jobId) throw new Error(startPayload.error || "Не удалось запустить редактуру.");
      // See pollAsyncJob's own comment: the editor pass can take up to a
      // minute or so, long enough that this shouldn't be one held-open
      // request — startResponse above only confirms the job was accepted.
      const payload = await pollAsyncJob<{
        error?: string;
        mode?: "ai";
        material?: AdaptedMaterial;
        usage?: { account?: WorkspaceAccount } | null;
      }>("/api/adapt/status", startPayload.jobId);
      if (!payload.material) throw new Error(payload.error || "Не удалось адаптировать текст.");
      setAdaptationResult(payload.material);
      if (payload.mode !== "ai") throw new Error("Материал не получен от редактора КЛИО.");
      if (payload.usage?.account) setWorkspaceAccount(payload.usage.account);
      setAdaptationMode("ai");
      setAdaptationInstructions("");
      await saveAdaptationResult(payload.material);
      showToast(`${activeAdaptationPlan.title} завершил редактуру`);
    } catch (error) {
      setAdaptationError(error instanceof Error ? error.message : "Не удалось адаптировать текст.");
    } finally {
      setAdaptationBusy(false);
    }
  }

  function copyAdaptation() {
    if (!adaptationResult) return;
    navigator.clipboard?.writeText(`${adaptationResult.title}\n\n${adaptationResult.body}`);
    showToast("Адаптированная версия скопирована");
  }

  async function saveAdaptationResult(material: AdaptedMaterial) {
    // Adaptation works from a previously generated material when it is sent
    // here from the generator. Persist that result as its own version so the
    // user never has to copy text just to keep it in Materials.
    if (!generatedArchiveId) return;
    try {
      const response = await fetch("/api/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "copy_generation",
          generation: {
            id: generatedArchiveId,
            title: material.title,
            body: material.body,
            subtitle: material.subtitle,
            metaTitle: material.metaTitle,
            metaDescription: material.metaDescription,
            editorialComment: material.editorialComment,
            tone: adaptationTone,
          },
        }),
      });
      const payload = await safeJson(response) as { error?: string; generation?: GenerationArchiveItem };
      if (!response.ok || !payload.generation) throw new Error(payload.error || "Не удалось сохранить новую версию материала.");
      setWorkspaceHistory((current) => [payload.generation!, ...current.filter((item) => item.id !== payload.generation!.id)].slice(0, 60));
      setGeneratedArchiveId(payload.generation.id);
      showToast("Новая версия сохранена в «Материалы»");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось сохранить новую версию материала.");
    }
  }

  function openLandingModule(number: string) {
    if (number === "01") {
      window.location.assign("/workspace#brand-profile");
      return;
    }
    if (number === "02") {
      window.location.assign("/workspace#semantics");
      return;
    }
    if (number === "03") {
      window.location.assign("/workspace#competitors");
      return;
    }
    if (number === "04") {
      window.location.assign("/workspace#generator");
      return;
    }
    if (number === "05") {
      window.location.assign("/workspace#content-plan");
      return;
    }
    if (number === "06") {
      window.location.assign("/workspace#adaptation");
      return;
    }
    showToast("Откройте рабочее пространство для тестирования модуля");
  }

  // Left over from when modules were a long accordion page: scrolling the
  // clicked module's own top edge to the viewport top made sense when it
  // could be buried under other open modules. Now exactly one module is
  // ever rendered (the rest are display:none), so that same scrollIntoView
  // pushed workspace-heading — which is not part of any module, always
  // rendered, and sits right above it — off the top of the screen instead
  // (site owner: title and brand pill cropped off after switching tabs).
  // Scrolling to the page top keeps the heading and the new module both
  // in view together, which is what "switching tabs" should look like.
  useEffect(() => {
    if (activeModule === "start") return;
    const frame = window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeModule]);

  useEffect(() => {
    const navigation = workspaceNavigationRef.current;
    const activeLink = navigation?.querySelector<HTMLAnchorElement>("a.active");
    if (!navigation || !activeLink || workspaceMode !== "professional" || !window.matchMedia("(max-width: 900px)").matches) return;

    const left = activeLink.offsetLeft;
    const right = left + activeLink.offsetWidth;
    if (left < navigation.scrollLeft || right > navigation.scrollLeft + navigation.clientWidth) {
      navigation.scrollLeft = left - (navigation.clientWidth - activeLink.offsetWidth) / 2;
    }
  }, [activeModule, workspaceMode]);

  if (workspace) {
    // One-line, rule-based (not AI-generated) note for the "Начните здесь"
    // stats block — reads the same account numbers already shown in the
    // sidebar quota widget, just narrated instead of listed.
    const klioComment = !workspaceReady
      ? "Гружу данные кабинета — через мгновение будет видно, на чём вы остановились."
      : workspaceAccount.generationsUsed === 0 && workspaceAccount.researchUsed === 0 && workspaceAccount.editorActionsUsed === 0
      ? "Пока нет ни одной генерации — начните с темы и ключевых слов в генераторе, дальше подскажу по ходу."
      : workspaceAccount.generationsRemaining === 0
      ? "Лимит материалов на этом тарифе исчерпан — на странице тарифов можно перейти на план с бо́льшими лимитами."
      : useBrand && brandScore < 50
      ? `Профиль бренда заполнен на ${brandScore}% — доберите ключевые поля, и тексты точнее зазвучат в вашем голосе.`
      : workspaceAccount.generationsRemaining <= 2
      ? `Материалов до конца периода: ${workspaceAccount.generationsRemaining} из ${workspaceAccount.generationLimit} — успейте использовать оставшиеся.`
      : activeMaterialCount === 0
      ? "Генерации есть, а в архиве этого бренда пока пусто — сохраняйте удачные материалы кнопкой «Сохранить», чтобы не потерять."
      : "Всё идёт ровно — так держать.";

    const tipIsInspiration = tipIndex % 2 === 1;
    const tipPool = tipIsInspiration ? KLIO_INSPIRATION : KLIO_TIPS;
    const tipText = tipPool[Math.floor(tipIndex / 2) % tipPool.length];
    const activeUseCase = WORKSPACE_USE_CASES[useCaseIndex % WORKSPACE_USE_CASES.length];

    if (workspaceDataError && !activeBrandId) {
      return <main className="workspace-shell workspace-loading is-error"><Brand/><div><h1>Кабинет временно недоступен</h1><p>{workspaceDataError}</p><button className="button primary" type="button" onClick={() => window.location.reload()}>Повторить</button></div></main>;
    }

    return <BufferedWorkspaceInput value={workspaceMode === "professional"}><main className={`workspace-shell ${workspaceMode === "dialogue" ? "is-dialogue" : "is-professional"}`} data-active-module={activeModule} data-professional-rail-collapsed={workspaceMode === "professional" && professionalRailCollapsed ? "true" : undefined} data-rail-collapsed={workspaceMode === "dialogue" && dialogueRailCollapsed ? "true" : undefined}>
      <NoirBreath/>
      <WorkspaceIntro/>
      {activeModule !== "brand" && !(feedbackOpen && feedbackTab === "support") && <WorkspaceWritingGlow/>}
      <header className="workspace-header">
        <Link className="wordmark" href="/" aria-label="КЛИО — вернуться на сайт"><Brand/></Link>
        <div className="workspace-header-actions">
          <div className="workspace-mode-switch" role="group" aria-label="Режим работы">
            {/* Two labels, one CSS-shown per breakpoint (mode-switch-full/
                mode-switch-short) - "Профессиональный" alone was the single
                biggest contributor to the mobile header overflowing past
                the viewport with the account avatar pushed off the right
                edge (site owner: "кнопка с открытием личного кабинета
                уехала за край"). No JS/state needed, same pattern as any
                other responsive-text swap in this file. */}
            {(["dialogue", "professional"] as const).map(mode => <button key={mode} type="button" aria-pressed={workspaceMode === mode} disabled={modeSaving} onClick={() => void changeWorkspaceMode(mode)}><span className="mode-switch-full">{mode === "dialogue" ? "Диалоговый" : "Профессиональный"}</span><span className="mode-switch-short">{mode === "dialogue" ? "Диалог" : "Профи"}</span></button>)}
          </div>
          <Link href="/">На главную</Link>
          {/* Back in the header on web only (site owner: "верни в шапку
              как было, только в веб-версии") - the account-menu copy
              below stays for mobile, where header room is tight enough
              that it was moved out in the first place. */}
          <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label={theme === "dark" ? "Включить светлую тему" : "Включить тёмную тему"} title={theme === "dark" ? "Включить светлую тему" : "Включить тёмную тему"}><Icon name={theme === "dark" ? "sun" : "moon"}/></button>
          <a className="telegram-header-link" href="https://t.me/kliopress" target="_blank" rel="noreferrer" aria-label="Telegram КЛИО"><Icon name="telegram"/><span className="telegram-header-link-text">Telegram КЛИО</span></a>
          <div className={`account-menu ${accountMenuOpen ? "is-open" : ""}`} ref={accountMenuRef}>
            <button type="button" className="workspace-account" onClick={() => setAccountMenuOpen((value) => !value)} aria-label={`Меню аккаунта: ${workspaceUserName}`} aria-haspopup="menu" aria-expanded={accountMenuOpen}>
              <i>
                {/* eslint-disable-next-line @next/next/no-img-element -- arbitrary external host (own /api/account/avatar, or Yandex's/VK's own CDN) - not worth a next.config.ts remotePatterns entry for two different providers */}
                {workspaceAccount.avatarUrl ? <img className="workspace-account-avatar-img" src={workspaceAccount.avatarUrl} alt="" /> : nameInitials(workspaceUserName)}
                {feedbackUnreadReplies + feedbackUnreadNews > 0 && <em className="workspace-account-badge">{feedbackUnreadReplies + feedbackUnreadNews}</em>}
              </i><b>{workspaceUserName}</b><small>{workspaceAccount.planName} · 1 пользователь</small><em className="ui-chevron" aria-hidden="true" />
            </button>
            {accountMenuOpen && <div className="account-menu-list" role="menu">
              <Link href="/account" role="menuitem">Личный кабинет</Link>
              {workspaceMode === "professional" && <details className="account-brand-picker" role="group" aria-label="Бренды">
                <summary>
                  <span>Бренды <b>{activeWorkspaceBrand?.name}</b></span>
                  <em className="ui-chevron" aria-hidden="true"/>
                </summary>
                <div className="account-brand-options">
                  {workspaceBrands.map((item) => <button type="button" role="menuitemradio" aria-checked={item.id === activeBrandId} disabled={brandSwitchBusy} key={item.id} onClick={() => {
                    setAccountMenuOpen(false);
                    void switchWorkspaceBrand(item.id);
                  }}><span>{item.name}</span>{item.id === activeBrandId && <Check size={16} aria-hidden="true"/>}</button>)}
                  <button type="button" role="menuitem" disabled={workspaceBrands.length >= workspaceAccount.brandLimit || brandSwitchBusy} onClick={() => {
                    setAccountMenuOpen(false);
                    setBrandCreatorOpen(true);
                  }}>Добавить бренд</button>
                  {activeWorkspaceBrand && <button type="button" role="menuitem" disabled={brandSwitchBusy} onClick={() => void deleteWorkspaceBrand()}>Удалить кабинет бренда</button>}
                </div>
              </details>}
              {/* Mobile-only now (see the header's own .theme-toggle above,
                  hidden on mobile via CSS) - this copy is what the header
                  button was moved into for mobile specifically, where
                  header room stays tight (site owner originally: "чтобы
                  шапка аккуратно смотрелась может переключение темы
                  убрать в меню выпадающее профиля?"; restored to the
                  header on web later, this one kept for mobile). */}
              <button type="button" role="menuitem" className="account-menu-theme-toggle" onClick={() => { toggleTheme(); setAccountMenuOpen(false); }}>
                <span>{theme === "dark" ? "Светлая тема" : "Тёмная тема"}</span><Icon name={theme === "dark" ? "sun" : "moon"}/>
              </button>
              <button type="button" role="menuitem" onClick={() => openFeedback("news")}>Новости{feedbackUnreadNews > 0 && <em className="account-menu-badge">{feedbackUnreadNews}</em>}</button>
              <button type="button" role="menuitem" onClick={() => openFeedback("support")}>Обращения{feedbackUnreadReplies > 0 && <em className="account-menu-badge">{feedbackUnreadReplies}</em>}</button>
              <button type="button" role="menuitem" onClick={() => void signOutOfWorkspace()}>Выйти</button>
            </div>}
          </div>
        </div>
      </header>

      {feedbackOpen && feedbackTab === "news" && <WorkspaceNews items={announcements} onClose={() => setFeedbackOpen(false)}/>}
      {feedbackOpen && feedbackTab === "support" && <div className="archive-editor-overlay support-overlay" onMouseDown={handleOverlayBackdropDown} onClick={(event) => handleOverlayBackdropClick(event, () => { if (!feedbackBusy) setFeedbackOpen(false); })}>
        <section className="feedback-modal" role="dialog" aria-modal="true" aria-labelledby="feedback-modal-title">
          <div className="archive-editor-head">
            <div><span>КЛИО / Обратная связь</span><h2 id="feedback-modal-title">Обращения</h2></div>
            <div className="archive-editor-head-actions"><button type="button" className="icon-only-button" onClick={() => setFeedbackOpen(false)} aria-label="Закрыть обращения"><X size={19}/></button></div>
          </div>
          <div className="feedback-thread">
            <div className="feedback-thread-bubbles" ref={feedbackThreadRef}>
              {feedbackHistory.map((item) => (
                <div key={item.id} className={`feedback-bubble is-${item.sender}`}>
                  <p>{item.body}</p>
                  <time>{new Date(item.createdAt).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</time>
                </div>
              ))}
            </div>
            <label className="publications-editor-field">
              <span>Новое сообщение</span>
              <WorkspaceTextarea id="feedback-message" rows={8} value={feedbackMessage} onChange={(event) => setFeedbackMessage(event.target.value)} placeholder="Опишите вопрос или пожелание…"/>
            </label>
            {feedbackError && <p className="generation-error" role="alert">{feedbackError}</p>}
            <div className="publications-editor-actions">
              <button type="button" className="button primary" disabled={feedbackBusy} onClick={() => void submitFeedback()}>{feedbackBusy ? "Отправляю…" : "Отправить"}</button>
            </div>
          </div>
        </section>
      </div>}

      {workspaceDataError && activeBrandId && <section role="alert" style={{ margin: "12px 20px", padding: 16, border: "2px solid #c65819", borderRadius: 12, background: "#fff4e8", color: "#512900" }}>
        <p>{workspaceDataError}</p>
        <button type="button" className="button ghost" onClick={() => {
          const blob = new Blob([JSON.stringify({ brandId: activeBrandId, profile: effectiveBrand, workspace: workspaceSnapshot }, null, 2)], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = "klio-unsaved-brand.json";
          link.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        }}>Скачать копию правок</button>
      </section>}
      {workspaceReady && workspaceUserKey && <DialogueWorkspace
        key={`${workspaceUserKey}:${activeBrandId}`} userKey={workspaceUserKey}
        theme={theme}
        railCollapsed={dialogueRailCollapsed} onRailToggle={() => setDialogueRailCollapsed(value => !value)}
        visible={workspaceMode === "dialogue" && activeModule === "start"}
        brandId={activeBrandId} brandName={activeWorkspaceBrand?.name || ""} brands={workspaceBrands}
        hasLogo={Boolean(activeBrandLogoUrl)} brandLogoUrl={activeBrandLogoUrl}
        dialogueRemaining={workspaceAccount.dialogueActionsRemaining}
        researchRemaining={workspaceAccount.researchRemaining}
        generationsRemaining={workspaceAccount.generationsRemaining}
        onNavigate={openModule} onBrandChange={id => void switchWorkspaceBrand(id)}
        onSaved={generation => setWorkspaceHistory(list => [{ ...list.find(item => item.id === generation.id), ...generation } as GenerationArchiveItem, ...list.filter(item => item.id !== generation.id)])}
        onProfessional={generation => void (async () => { if (await changeWorkspaceMode("professional")) { openModule("history"); openArchiveItem(generation as GenerationArchiveItem); } })()}
        onGenerateTopic={sendDialogueTopicToGenerator}
        onProfile={value => { const record = normalizeWorkspaceBrand(value); if (record) { setWorkspaceBrands(list => [record, ...list.filter(item => item.id !== record.id)]); applyWorkspaceBrand(record); } void refreshDialogueUsage(); }}
        onUsage={() => void refreshDialogueUsage()}
        beforeProfile={() => activeBrandId ? saveActiveWorkspaceBrand(false) : Promise.resolve(true)}
        onSchedule={source => void openPublicationDraft(source)} importMaterial={dialogueImport}
      />}
      <div className={`workspace-layout ${workspaceMode === "dialogue" && activeModule !== "start" ? "is-dialogue-module-layout klio-glass" : workspaceMode === "professional" ? "is-professional-module-layout" : ""}`} style={workspaceMode === "dialogue" && activeModule === "start" ? { display: "none" } : undefined}>
        {workspaceMode === "dialogue" && activeModule !== "start" && <aside className="klio-chatkit-rail dialogue-module-rail" aria-label="Разделы КЛИО">
          <div className="klio-chatkit-rail-head"><span className="klio-glass-rail-caption">Ваше пространство</span><DialogueRailToggle collapsed={dialogueRailCollapsed} onToggle={() => { setBrandMenuOpen(false); setDialogueRailCollapsed(value => !value); }}/></div>
          <button type="button" className="klio-chatkit-new" aria-label="Диалоги" title="Диалоги" onClick={() => openModule("start")}>
            <span className="klio-glass-new-icon" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5m7-7-7 7 7 7"/></svg></span><span className="klio-compact-label">Диалоги</span>
          </button>
          <nav>
            <button type="button" aria-label="Мой бизнес" title="Мой бизнес" aria-current={activeModule === "brand" ? "page" : undefined} className={activeModule === "brand" ? "is-active" : ""} onClick={() => openModule("brand")}><i><Icon name="building"/></i><span><b>Мой бизнес</b></span></button>
            <button type="button" aria-label="Материалы" title="Материалы" aria-current={activeModule === "history" ? "page" : undefined} className={activeModule === "history" ? "is-active" : ""} onClick={() => openModule("history")}><i><Icon name="folder"/></i><span><b>Материалы</b></span></button>
            <button type="button" aria-label="Публикации" title="Публикации" aria-current={activeModule === "publications" ? "page" : undefined} className={activeModule === "publications" ? "is-active" : ""} onClick={() => openModule("publications")}><i><Icon name="calendar"/></i><span><b>Публикации</b></span></button>
          </nav>
          <div className="dialogue-module-rail-spacer" />
          <div className="klio-chatkit-brand">
            <div className="klio-chatkit-brand-select" ref={dialogueBrandPickerRef}>
              <button type="button" aria-label="Выбрать бизнес" aria-expanded={brandMenuOpen} disabled={brandSwitchBusy} onClick={() => workspaceBrands.length ? setBrandMenuOpen((value) => !value) : openModule("brand")}>
                <i>{activeBrandLogoUrl ? <Image className="workspace-brand-avatar-logo" src={activeBrandLogoUrl} alt="" width={30} height={30} unoptimized/> : (activeWorkspaceBrand?.name || brand.name || "Л").trim().charAt(0).toLocaleUpperCase("ru-RU")}</i>
                <span title={activeWorkspaceBrand?.name || "Личное пространство"}>{activeWorkspaceBrand?.name || "Личное пространство"}</span>
                <em className="icon-mark" aria-hidden="true"><ChevronDown size={12} aria-hidden="true"/></em>
              </button>
              {brandMenuOpen && <div className="klio-chatkit-brand-options">
                {workspaceBrands.length > 0 && <div role="listbox" aria-label="Выберите бизнес">
                  {workspaceBrands.map((item) => <button type="button" role="option" aria-selected={item.id === activeBrandId} key={item.id} onClick={() => void switchWorkspaceBrand(item.id)}>{item.name}</button>)}
                </div>}
                <button type="button" onClick={() => { setBrandMenuOpen(false); openModule("brand"); }}>{workspaceBrands.length ? "Управление бизнесами" : "Добавить бизнес"} →</button>
              </div>}
            </div>
          </div>
          <Link className="klio-chatkit-account" href="/account" aria-label="Тариф и аккаунт" title="Тариф и аккаунт"><UserRound size={18}/><span>Тариф и аккаунт</span></Link>
        </aside>}
        <aside className="workspace-sidebar">
          {workspaceMode === "professional" && <div className="professional-rail-head"><span>Рабочее пространство</span><DialogueRailToggle collapsed={professionalRailCollapsed} onToggle={() => setProfessionalRailCollapsed(value => !value)}/></div>}
          <div className={`workspace-project brand-project-switcher${brandMenuOpen ? " brand-menu-layer-open" : ""}`}>
            <div className={`brand-menu ${brandMenuOpen ? "is-open" : ""}`} ref={brandPickerRef}>
              <button className="brand-menu-trigger" type="button" onClick={() => workspaceBrands.length ? setBrandMenuOpen((value) => !value) : setBrandCreatorOpen(true)} disabled={brandSwitchBusy} aria-haspopup={workspaceBrands.length ? "listbox" : undefined} aria-expanded={workspaceBrands.length ? brandMenuOpen : undefined}>
                <i>{activeBrandLogoUrl ? <Image className="workspace-brand-avatar-logo" src={activeBrandLogoUrl} alt="" width={34} height={34} unoptimized/> : workspaceBrands.length ? (activeWorkspaceBrand?.name || brand.name || "К").trim().charAt(0).toLocaleUpperCase("ru-RU") : "+"}</i>
                <span><b>{workspaceBrands.length ? (activeWorkspaceBrand?.name || brand.name || "Выберите бренд") : "Добавить первый бренд"}</b><small>{workspaceBrands.length ? (activeWorkspaceBrand?.website || "Профиль компании") : "Создайте профиль компании"}</small></span>
                <em className={workspaceBrands.length ? "ui-chevron" : "brand-menu-arrow"} aria-hidden="true">{workspaceBrands.length ? "" : "→"}</em>
              </button>
              {brandMenuOpen && <button type="button" className="brand-menu-backdrop" aria-label="Закрыть меню брендов" onClick={() => setBrandMenuOpen(false)} />}
              {brandMenuOpen && <div className="brand-menu-list" role="listbox" aria-label="Выбор бренда">
                {workspaceBrands.map((item) => <button type="button" role="option" aria-selected={item.id === activeBrandId} className={item.id === activeBrandId ? "active" : ""} onClick={() => void switchWorkspaceBrand(item.id)} key={item.id}>
                  <i>{item.profile.logoKey ? <Image className="workspace-brand-avatar-logo" src={`/api/brand/logo?brandId=${encodeURIComponent(item.id)}`} alt="" width={34} height={34} unoptimized/> : item.name.trim().charAt(0).toLocaleUpperCase("ru-RU") || "К"}</i>
                  <span><b>{item.name}</b><small>{item.website || "Профиль без сайта"}</small></span>
                  <em className="icon-mark" aria-hidden="true">{item.id === activeBrandId && <Check size={14} aria-hidden="true"/>}</em>
                </button>)}
                <button type="button" className="brand-menu-add" onClick={() => { setBrandMenuOpen(false); setBrandCreatorOpen(true); }} disabled={workspaceBrands.length >= workspaceAccount.brandLimit || brandSwitchBusy}>
                  <i className="icon-mark" aria-hidden="true"><Plus size={14} aria-hidden="true"/></i><span><b>Добавить бренд</b><small>{workspaceBrands.length} из {workspaceAccount.brandLimit} доступно</small></span><em>→</em>
                </button>
                {activeWorkspaceBrand && <button type="button" className="brand-menu-delete" onClick={() => void deleteWorkspaceBrand()} disabled={brandSwitchBusy}>Удалить кабинет бренда</button>}
              </div>}
            </div>
            <small>{workspaceBrands.length} из {workspaceAccount.brandLimit} брендов · данные раздельны</small>
            {brandCreatorOpen && <BrandCreateDialog onClose={() => setBrandCreatorOpen(false)}><div className="brand-create-form"><WorkspaceInput id="new-workspace-brand" value={newBrandName} onChange={(event) => setNewBrandName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void createWorkspaceBrand(); }} placeholder="Название бренда" autoFocus autoComplete="off"/><button type="button" onClick={() => void createWorkspaceBrand()} disabled={brandSwitchBusy || !newBrandName.trim()}>{brandSwitchBusy ? "Создаю…" : "Создать"}</button></div></BrandCreateDialog>}
          </div>
          <nav aria-label="Рабочие модули" className="workspace-module-navigation" ref={workspaceNavigationRef}>
            <a href="#start" aria-label="Начните здесь" className={activeModule === "start" ? "active" : ""} onClick={(event) => { event.preventDefault(); openModule("start"); }}><i><Icon name="home"/></i><span><b><span className="nav-full">{workspaceMode === "dialogue" ? "Диалоги" : "Начните здесь"}</span><span className="nav-short">Главная</span></b></span></a>
            <a href="#brand-profile" aria-label="Профиль бренда" className={activeModule === "brand" ? "active" : ""} onClick={(event) => { event.preventDefault(); openModule("brand"); }}><i><Icon name="building"/></i><span><b><span className="nav-full">Профиль бренда</span><span className="nav-short">Бренд</span></b></span></a>
            <a href="#history" aria-label="Материалы" className={activeModule === "history" ? "active" : ""} onClick={(event) => { event.preventDefault(); openModule("history"); }}><i><Icon name="folder"/></i><span><b>Материалы</b></span></a>
            <a href="#content-plan" aria-label="Контент-план" className={activeModule === "content-plan" ? "active" : ""} onClick={(event) => { event.preventDefault(); openModule("content-plan"); }}><i><Icon name="list"/></i><span><b>Контент‑план</b></span></a>
            <a href="#generator" aria-label="Генератор текстов" className={activeModule === "generator" ? "active" : ""} onClick={(event) => { event.preventDefault(); openModule("generator"); }}><i><Icon name="spark"/></i><span><b><span className="nav-full">Генератор текстов</span><span className="nav-short">Тексты</span></b></span></a>
            <a href="#images" aria-label="Генератор изображений" className={activeModule === "images" ? "active" : ""} onClick={(event) => { event.preventDefault(); openModule("images"); }}><i><Icon name="image"/></i><span><b><span className="nav-full">Генератор изображений</span><span className="nav-short">Изображения</span></b></span></a>
            <a href="#adaptation" aria-label="Редакторы КЛИО" className={activeModule === "adaptation" ? "active" : ""} onClick={(event) => { event.preventDefault(); openModule("adaptation"); }}><i><Icon name="edit"/></i><span><b><span className="nav-full">Редакторы КЛИО</span><span className="nav-short">Редакторы</span></b></span></a>
            <a href="#publications" aria-label="Публикации" className={activeModule === "publications" ? "active" : ""} onClick={(event) => { event.preventDefault(); openModule("publications"); }}><i><Icon name="calendar"/></i><span><b>Публикации</b></span></a>
            <a href="#semantics" aria-label="Семантика" className={activeModule === "semantics" ? "active" : ""} onClick={(event) => { event.preventDefault(); openModule("semantics"); }}><i><Icon name="search"/></i><span><b>Семантика</b></span></a>
            <a href="#competitors" aria-label="Конкуренты" className={activeModule === "competitors" ? "active" : ""} onClick={(event) => { event.preventDefault(); openModule("competitors"); }}><i><Icon name="barChart"/></i><span><b>Конкуренты</b></span></a>
          </nav>
          <div className="workspace-stage workspace-quota-stage"><span>Ваш тариф</span><b>{workspaceAccount.planName}</b><div className="workspace-quota-list"><p><span>Материалы</span><em>{workspaceAccount.generationsRemaining} / {workspaceAccount.generationLimit}</em><i><u style={{ width: `${generationProgress}%` }}/></i></p><p><span>Исследования</span><em>{workspaceAccount.researchRemaining} / {workspaceAccount.researchLimit}</em><i><u style={{ width: `${researchProgress}%` }}/></i></p><p><span>AI‑редактура</span><em>{workspaceAccount.editorActionsRemaining} / {workspaceAccount.editorActionLimit}</em><i><u style={{ width: `${editorProgress}%` }}/></i></p></div></div>
          {workspaceMode === "professional" && <Link className="professional-rail-account" href="/account" aria-label="Тариф и аккаунт"><UserRound size={19}/><span>Тариф и аккаунт</span></Link>}
        </aside>

        <section className="workspace-content" ref={workspaceContentRef}>
          <div className="workspace-heading">
            {activeModule === "start" && <div><p>Рабочее пространство / выпуск 01</p><h1>Редакционная система<span className="klio-mark-dot">.</span></h1><span>Ваше рабочее пространство с инструментами КЛИО — от первого черновика до готовой публикации.</span></div>}
            <div className="workspace-heading-status">
              <WorkspaceBrandContext checked={useBrand}
                status={useBrand ? (generatorBrandReady ? `Включён · заполнен на ${brandScore}%` : "Включён · заполните карточку") : "Выключен в этой сессии"}
                onOpen={() => openModule("brand")}
                onChange={checked => { setUseBrand(checked); setSemanticNeedsRefresh(true); setContentPlanNeedsRefresh(true); }}/>
            </div>
          </div>

          {workspaceAccount.launchDiscountAvailable && (
            <section className="workspace-launch-banner">
              <div className="workspace-launch-banner-copy">
                <p className="workspace-launch-banner-kicker">КЛИО / Для первых клиентов</p>
                <h2>Дарим скидку {LAUNCH_DISCOUNT_PERCENT}%<span className="klio-mark-dot">.</span></h2>
                <p>Мы только запустились и будем развиваться вместе с вами — персональная скидка {LAUNCH_DISCOUNT_PERCENT}% на любой тариф при оплате на 1 месяц. Разовое предложение, действует до конца сентября.</p>
              </div>
              <Link className="workspace-launch-banner-cta" href="/account#billing">Выбрать тариф со скидкой →</Link>
            </section>
          )}

          {historyOpen && <section className="workspace-history" id="history">
            {archiveLoading && <p role="status">Загружаю материалы бренда…</p>}
            {archiveLoadError && <p role="alert">{archiveLoadError} <button type="button" onClick={() => void loadArchivePage(activeBrandId, archivePage?.brandId === activeBrandId ? archivePage : null)}>Повторить</button></p>}
            {archivePage?.brandId === activeBrandId && (archivePage.history || archivePage.materials) && <div><p>Показана часть архива. Счётчики и фильтры относятся к загруженным материалам.</p><button className="button ghost" type="button" disabled={archiveLoading} onClick={() => void loadArchivePage(activeBrandId, archivePage)}>Загрузить ещё материалы</button></div>}
            <div className="workspace-history-head workspace-module-banner"><div><span>{activeWorkspaceBrand?.name || "Личное пространство"}</span><h2>Материалы<span className="klio-mark-dot">.</span><HelpTip label="Материалы" text="Здесь хранятся материалы выбранного бренда. Нажмите на карточку, чтобы открыть полный текст и продолжить работу в диалоге или редакторе."/></h2></div><NoirStage module="history"/></div>
            {activeMaterialCount > 0 && <div className="workspace-history-toolbar">
              <div className="workspace-history-filters" role="group" aria-label="Фильтр материалов по типу">
                {materialsFilterOptions.filter(option => workspaceMode !== "dialogue" || option.count > 0 || ["all", "article", "dialogue_topic", "dialogue_note"].includes(option.id)).map((option) => <button type="button" className={materialsFilter === option.id ? "active" : ""} aria-pressed={materialsFilter === option.id} onClick={() => setMaterialsFilter(option.id)} key={option.id}><span>{option.label}</span><b>{option.count}</b></button>)}
              </div>
              <ModuleSelect variant="materials-period" label="Период" value={materialsDateRange} options={MATERIALS_DATE_RANGE_OPTIONS} onChange={(value) => setMaterialsDateRange(value as MaterialsDateRange)}/>
            </div>}
            {visibleMaterials.length ? <DialogueMaterialGallery enabled={true} className={`workspace-history-list ${materialsFilter === "content_plan" ? "is-content-plan-filter" : ""}`} items={visibleMaterials.map(({ kind, item }) => ({ id: `${kind}:${item.id}`, imageOnly: kind === "article" && item.topic === "Изображение", title: kind === "article" && item.topic === "Изображение" ? "Изображение" : item.title, label: kind === "article" ? materialFormatLabel(item) : item.type === "content_plan" ? "Контент-план" : item.type === "semantics" ? "Семантика" : "Исследование", date: archiveDate(item.createdAt), body: kind === "article" ? item.topic === "Изображение" ? "" : item.body : item.status, imageUrl: kind === "article" ? item.imageUrl : undefined, topics: kind !== "article" && item.type === "content_plan" ? (normalizeStoredContentPlanResult((item.payload as BrandWorkspaceSnapshot["contentPlan"])?.result)?.items || []).map((planItem) => planItem.title.trim()).filter(Boolean) : undefined }))}>{visibleMaterials.map(({ kind, item }) => {
              if (kind === "article") {
                const formatLabel = materialFormatLabel(item);
                const isImageOnly = item.topic === "Изображение";
                const isCarousel = item.topic === "Карусель";
                const hasImage = Boolean(item.imageUrl);
                const materialPreview = item.body.replace(/\s+/g, " ").trim();
                const materialExcerpt = materialPreview.length > 180 ? `${materialPreview.slice(0, 180).trimEnd()}…` : materialPreview;
                return <article className={`material-card material-article ${isImageOnly ? "is-image-only" : hasImage ? "is-text-with-image" : ""} ${isCarousel ? "is-carousel-material" : ""} ${item.origin === "editor" ? "is-editor" : ""} ${item.archivedAt ? "is-archived" : ""}`} key={item.id}><div><div className="material-card-badges"><span className="material-format-badge">{formatLabel}</span>{item.origin === "editor" && <span className="material-origin-badge">РЕД</span>}</div><small>{archiveDate(item.createdAt)}</small></div>{!isImageOnly && <><h3>{item.title}</h3>{materialExcerpt && <p>{item.body}</p>}</>}{item.imageUrl && <button type="button" className="image-generator-result-trigger" aria-label={isCarousel ? "Открыть карусель" : "Открыть изображение крупнее"} onClick={() => openMaterialImage(item)}><Image className="material-card-image" src={item.imageUrl} alt={item.title || "Изображение КЛИО"} width={720} height={720} unoptimized/></button>}<footer><div><button type="button" className="material-delete" onClick={() => void deleteArchiveItem(item)} aria-label="Удалить материал" title="Удалить материал"><Icon name="trash"/></button><button type="button" className="material-archive" onClick={() => void archiveArchiveItem(item, !item.archivedAt)}>{item.archivedAt ? "Из архива" : "В архив"}</button><button type="button" className="material-publish" onClick={() => openPublicationDraftForMaterial(item)}>Публикация</button>{item.imageUrl && <a className="material-export" href={item.imageUrl} download>Скачать {imageFormatLabel(item.imageUrl)}</a>}{item.topic !== "Изображение" && item.topic !== "Карусель" && <><button type="button" onClick={() => prepareImageGeneration({ generationId: item.id }, buildArticleImagePrompt(item.title, item.subtitle, item.body), item.title)}>Создать картинку</button><button type="button" onClick={() => prepareImageGeneration({ text: buildArticleCarouselSource(item.title, item.subtitle, item.body) }, buildArticleCarouselSource(item.title, item.subtitle, item.body), item.title, "carousel")}>Создать карусель</button></>}<button type="button" onClick={() => void openMaterialInDialogue(item.id)}>В диалог</button><button type="button" onClick={() => item.topic === "Карусель" ? openCarouselResult(item) : openArchiveItem(item)}>Редактор <Icon name="arrow"/></button></div></footer></article>;
              }
              const typeLabel = item.type === "content_plan" ? "Контент‑план" : item.type === "semantics" ? "Семантика" : "Анализ конкурентов";
              // Full items (not just title strings) so each topic can be sent
              // straight to the generator from this card - see
              // sendSavedPlanTopicToGenerator below. normalizeStoredContentPlanResult,
              // not a lighter ad-hoc cast: this runs per saved content-plan
              // card, and a malformed/legacy payload should just yield an
              // empty list here rather than crash the materials list.
              const planItems = item.type === "content_plan"
                ? normalizeStoredContentPlanResult((item.payload as BrandWorkspaceSnapshot["contentPlan"])?.result)?.items || []
                : [];
              const planTopics = planItems.map((planItem) => planItem.title.trim()).filter(Boolean);
              const planStatusCounts = planItems.reduce((counts, planItem) => {
                if (planItem.status === "Готово") counts.ready += 1;
                if (planItem.status === "В работе") counts.working += 1;
                return counts;
              }, { ready: 0, working: 0 });
              const planTotalLabel = `${planTopics.length} ${planTopics.length === 1 ? "тема" : planTopics.length >= 2 && planTopics.length <= 4 ? "темы" : "тем"}`;
              const planExpanded = expandedPlanMaterialId === item.id;
              const visiblePlanItems = planExpanded ? planItems : planItems.slice(0, 3);
              return <article className={`material-card material-${item.type} ${item.archivedAt ? "is-archived" : ""}`} key={item.id}><div><span>{typeLabel}</span><small>{archiveDate(item.createdAt)} · версия {item.versionNumber}</small></div>{item.type === "content_plan" && planTopics.length ? <><h3 className="material-plan-heading">Темы в плане</h3><ul className="material-plan-preview">{visiblePlanItems.map((planItem, index) => <li key={planItem.id || `${item.id}-${index}`} title={planItem.title}><span>{planItem.title}</span><button type="button" className="material-plan-send" onClick={() => sendSavedPlanTopicToGenerator(item, planItem)} title="Отправить эту тему в генератор" aria-label={`Отправить в генератор: ${planItem.title}`}><Icon name="arrow"/></button></li>)}{planTopics.length > 3 && <li className="material-plan-more"><button type="button" className={planExpanded ? "is-expanded" : ""} onClick={() => setExpandedPlanMaterialId(planExpanded ? null : item.id)} aria-expanded={planExpanded}><span>{planExpanded ? "Свернуть темы" : `Показать ещё ${planTopics.length - 3} ${planTopics.length - 3 === 1 ? "тему" : "тем"}`}</span><i className="ui-chevron" aria-hidden="true" /></button></li>}</ul></> : <h3>{item.title}</h3>}<p className={item.type === "content_plan" && planTopics.length ? "material-plan-status-summary" : ""}>{item.type === "content_plan" && planTopics.length ? `${planTotalLabel} · ${planStatusCounts.ready} готово · ${planStatusCounts.working} в работе` : item.status}</p><footer><div><button type="button" className="material-delete" onClick={() => void deleteSavedMaterial(item)} aria-label="Удалить материал" title="Удалить материал"><Icon name="trash"/></button><button type="button" className="material-archive" onClick={() => void archiveSavedMaterial(item, !item.archivedAt)}>{item.archivedAt ? "Из архива" : "В архив"}</button><button type="button" className="material-export" onClick={() => exportSavedMaterial(item)}>Скачать</button><button type="button" onClick={() => openSavedMaterial(item)}>Модуль <Icon name="arrow"/></button></div></footer></article>;
            })}</DialogueMaterialGallery> : <div className="workspace-history-empty"><i>Аа</i><div><h3>{activeMaterialCount > 0 ? "Нет материалов за выбранный период" : "У этого бренда пока нет материалов"}</h3><p>{activeMaterialCount > 0 ? "Попробуйте выбрать другой период или фильтр." : "Сгенерированные тексты появятся здесь автоматически. Семантику, анализ конкурентов и контент‑планы можно зафиксировать кнопкой «Сохранить в материалы»."}</p></div></div>}
          </section>}

          {lightboxUrl && <ImageLightbox src={lightboxUrl} alt="Изображение" onClose={() => setLightboxUrl(null)} />}
          {materialCarouselLightboxSlide && materialCarouselLightbox && <ImageLightbox
            src={materialCarouselLightboxSlide.imageUrl}
            alt={`${materialCarouselLightbox.title}, слайд ${materialCarouselLightbox.index + 1}`}
            onClose={() => setMaterialCarouselLightbox(null)}
            navigation={materialCarouselLightboxNavigation}
            actions={<a className="button ghost" href={materialCarouselLightboxSlide.imageUrl} download>Скачать {imageFormatLabel(materialCarouselLightboxSlide.imageUrl)}</a>}
          />}
          {carouselLightboxSlide && carouselLightboxIndex !== null && carouselLightboxNavigation && carouselResult && <ImageLightbox
            src={carouselLightboxSlide.imageUrl}
            alt={carouselLightboxSlide.headline}
            onClose={() => setCarouselLightboxIndex(null)}
            navigation={carouselLightboxNavigation}
            actions={<div className="carousel-lightbox-actions">
              <a className="button ghost" href={carouselLightboxSlide.imageUrl} download>Скачать {imageFormatLabel(carouselLightboxSlide.imageUrl)}</a>
              <div className="carousel-lightbox-regeneration">
                <button className="button ghost carousel-slide-regenerate" type="button" onClick={() => void regenerateCarouselSlide(carouselLightboxIndex)} disabled={carouselSlideBusy !== null || carouselBusy || workspaceAccount.generationsRemaining < 1}>{carouselSlideBusy === carouselLightboxIndex ? "Обновляю слайд…" : "Перегенерировать"}</button>
                <small>1 генерация</small>
              </div>
            </div>}
          />}
          {archiveEditorItem && <div className="archive-editor-overlay" onMouseDown={handleOverlayBackdropDown} onClick={(event) => handleOverlayBackdropClick(event, closeArchiveEditor)}>
            <section className="archive-editor-modal" role="dialog" aria-modal="true" aria-labelledby="archive-editor-title">
              <div className="archive-editor-head">
                <div><span>Материалы / редактор КЛИО</span><h2 id="archive-editor-title">{materialFormatLabel(archiveEditorItem)}</h2><p>Работайте с сохранённой статьёй отдельно: текущий черновик генератора не изменяется.</p></div>
                <div className="archive-editor-head-actions"><span className={archiveEditorDirty ? "is-dirty" : ""}>{archiveEditorDirty ? "Есть несохранённые правки" : "Версия сохранена"}</span><button type="button" className="icon-only-button" onClick={closeArchiveEditor} aria-label="Закрыть редактор"><X size={20} aria-hidden="true"/></button></div>
              </div>
              <div className="archive-editor-meta">
                <span><b>Исходная тема</b>{archiveEditorItem.topic}</span>
                <span><b>Бренд</b>{(archiveEditorItem.brandId ? workspaceBrands.find((item) => item.id === archiveEditorItem.brandId)?.name : "") || "Без привязки"}</span>
                <span><b>Создан</b>{archiveDate(archiveEditorItem.createdAt)}</span>
                <span><b>Лимит</b>AI‑доработка расходует 1 редакторское действие</span>
              </div>
              <div className="archive-editor-grid">
                <article className="archive-editor-document">
                  {/* The editor showed only title/body text fields, even
                      for a pure "Изображение" material where those fields
                      hold the generation prompt, not readable content
                      (site owner: "текст запроса генерации картинки
                      распределяет в заголовок и текст... есть текст
                      запроса, но нет картинки самой"). */}
                  {archiveEditorItem.imageUrl && <button type="button" className="image-generator-result-trigger" aria-label="Открыть изображение крупнее" onClick={() => setLightboxUrl(archiveEditorItem.imageUrl)}><Image className="archive-editor-image-preview" src={archiveEditorItem.imageUrl} alt={archiveEditorItem.title} width={800} height={800} unoptimized/></button>}
                  <label><span>Заголовок материала</span><AutoTextarea className="archive-editor-title" rows={1} value={archiveEditorItem.title} onChange={(event) => setArchiveEditorItem((current) => current ? { ...current, title: event.target.value } : current)}/></label>
                  <label><span>Текст материала</span><AutoTextarea className={`archive-editor-body${archiveEditorItem.topic === "Изображение" ? " archive-editor-body-compact" : ""}`} rows={16} value={archiveEditorItem.body} onChange={(event) => setArchiveEditorItem((current) => current ? { ...current, body: event.target.value } : current)}/></label>
                  <div className="archive-editor-actions">
                    <button className="button ghost" type="button" onClick={copyArchiveItem}><Icon name="copy"/> Копировать</button>
                    {archiveEditorItem.imageUrl && <a className="button ghost" href={archiveEditorItem.imageUrl} download>Скачать {imageFormatLabel(archiveEditorItem.imageUrl)}</a>}
                    <button className="button ghost" type="button" onClick={() => void openPublicationDraft({ title: archiveEditorItem.topic === "Изображение" ? "" : archiveEditorItem.title, body: archiveEditorItem.topic === "Изображение" ? "" : archiveEditorItem.body, generationId: archiveEditorItem.topic === "Изображение" ? null : archiveEditorItem.id, imageUrl: archiveEditorItem.imageUrl })}>В публикацию</button>
                    <button className="button ghost" type="button" onClick={() => prepareImageGeneration({ generationId: archiveEditorItem.id }, buildArticleImagePrompt(archiveEditorItem.title, archiveEditorItem.subtitle, archiveEditorItem.body), archiveEditorItem.title)}>Создать картинку</button>
                    <button className="button ghost" type="button" onClick={() => prepareImageGeneration({ text: buildArticleCarouselSource(archiveEditorItem.title, archiveEditorItem.subtitle, archiveEditorItem.body) }, buildArticleCarouselSource(archiveEditorItem.title, archiveEditorItem.subtitle, archiveEditorItem.body), archiveEditorItem.title, "carousel")}>Создать карусель</button>
                    <button className="button ghost" type="button" onClick={restoreArchiveOriginal} disabled={!archiveEditorDirty || archiveEditorSaving || archiveEditorBusy}>Вернуть</button>
                    <button className="button ghost" type="button" onClick={() => void saveArchiveItem("copy")} disabled={archiveEditorSaving || archiveEditorBusy}>{archiveEditorSaving ? "Сохраняю…" : "Сохранить копию"}</button>
                    <button className="button primary" type="button" onClick={() => void saveArchiveItem("update")} disabled={archiveEditorSaving || archiveEditorBusy || !archiveEditorDirty}>{archiveEditorSaving ? "Сохраняю…" : "Сохранить"}</button>
                  </div>
                  <div className="archive-editor-seo">
                    <label><span className="seo-field-label"><b>SEO‑заголовок</b></span><AutoTextarea rows={1} value={archiveEditorItem.metaTitle} onChange={(event) => setArchiveEditorItem((current) => current ? { ...current, metaTitle: event.target.value } : current)}/><button type="button" className="seo-field-copy" onClick={() => copyPlainText(archiveEditorItem.metaTitle, "SEO‑заголовок")}><Icon name="copy"/> Копировать</button></label>
                    <label><span className="seo-field-label"><b>Метаописание</b></span><AutoTextarea rows={2} value={archiveEditorItem.metaDescription} onChange={(event) => setArchiveEditorItem((current) => current ? { ...current, metaDescription: event.target.value } : current)}/><button type="button" className="seo-field-copy" onClick={() => copyPlainText(archiveEditorItem.metaDescription, "Метаописание")}><Icon name="copy"/> Копировать</button></label>
                  </div>
                  <label className="archive-editor-comment"><span>Редакторский комментарий</span><AutoTextarea rows={3} value={archiveEditorItem.editorialComment} onChange={(event) => setArchiveEditorItem((current) => current ? { ...current, editorialComment: event.target.value } : current)}/><small>Служебное поле не копируется вместе с публикацией.</small></label>
                  {archiveEditorChanges.length > 0 && <div className="archive-editor-change-log"><span>Что изменил режим КЛИО</span><div>{archiveEditorChanges.map((item) => <p key={item}><i className="icon-mark" aria-hidden="true"><Check size={14} aria-hidden="true"/></i>{item}</p>)}</div></div>}
                  {archiveEditorError && <p className="generation-error" role="alert">{archiveEditorError}</p>}
                </article>
                <aside className="archive-transform-panel">
                  <span>Редакторы КЛИО</span><h3>{activeArchivePlan.title}</h3><p>{activeArchivePlan.result}. {archiveTransformGoal === "deepen" ? "КЛИО изучит сайт бренда и добавит проверяемую фактуру из внешнего поиска. Если основной поиск не ответит, сервер автоматически обратится к резервному источнику." : ["rewrite", "seo", "landing", "review", "cold_email"].includes(archiveTransformGoal) ? "КЛИО использует исходник, профиль бренда, снимок сайта и один ограниченный внешний поиск фактов." : "Режим работает с исходником и профилем бренда без внешнего поиска, чтобы не менять факты и не увеличивать время простой правки."}</p>
                  <div className="archive-transform-tools">{adaptationGoals.map((item) => {
                    const active = archiveTransformGoal === item.id;
                    return <article className={active ? "active" : ""} key={item.id}>
                      <button type="button" className={active ? "active" : ""} onClick={() => setArchiveTransformGoal(item.id)} aria-pressed={active}><i className="icon-mark" aria-hidden="true">{active && <Check size={14} aria-hidden="true"/>}</i><span><b>{item.label}</b><small className="editor-mode-description">{item.detail}</small></span></button><HelpTip label={item.label} text={item.detail}/>
                      {active && <div className="archive-transform-inline"><span>Сценарий режима</span><b>{ADAPTATION_PLANS[item.id].result}</b><ol>{ADAPTATION_PLANS[item.id].steps.map((step) => <li key={step}>{step}</li>)}</ol></div>}
                    </article>;
                  })}</div>
                  <div className="archive-tone-picker"><span>Интонация новой версии</span><div>{styles.map((item) => <button type="button" className={archiveEditorTone === item ? "active" : ""} onClick={() => setArchiveEditorTone(item)} key={item}>{item}</button>)}</div></div>
                  <button className={`button primary large archive-ai-submit ${archiveEditorBusy ? "is-busy" : ""}`} type="button" onClick={() => void runArchiveEditor()} disabled={archiveEditorBusy || archiveEditorSaving || aiConnection !== "connected"}><Icon name="spark"/>{archiveEditorBusy ? "КЛИО редактирует…" : aiConnection !== "connected" ? "Сначала подключите ИИ" : workspaceAccount.editorActionsRemaining <= 0 ? "Лимит AI‑редактуры исчерпан" : `Запустить «${activeArchivePlan.title}»`}</button>
                  <small>Один запуск режима расходует одно редакторское действие. Ручные правки, копирование и сохранение бесплатны.</small>
                </aside>
              </div>
            </section>
          </div>}

          {activeModule === "start" && <section className="workspace-start" id="start" aria-label="Обзор кабинета">
            {workspaceMode === "professional" ? <NoirDesk
              material={activeBrandArticlesLive[0]}
              publication={pubItems.filter(item=>item.status==="scheduled"&&new Date(item.scheduledAt).getTime()>=Date.now()).sort((a,b)=>new Date(a.scheduledAt).getTime()-new Date(b.scheduledAt).getTime())[0]}
              count={activeMaterialCount} tools={WORKSPACE_MODULE_GUIDE}
              statistics={[
                {label:"дней с КЛИО",value:workspaceAccount.daysWithKlio},
                {label:"материалов создано",value:workspaceAccount.lifetimeGenerationsUsed},
                {label:"исследований проведено",value:workspaceAccount.lifetimeResearchUsed},
                {label:"правок в редакторах",value:workspaceAccount.lifetimeEditorActionsUsed},
                {label:"сохранено у бренда",value:activeMaterialCount},
              ]}
              numbers={{generations:workspaceAccount.lifetimeGenerationsUsed,research:workspaceAccount.lifetimeResearchUsed,edits:workspaceAccount.lifetimeEditorActionsUsed,saved:activeMaterialCount,brandScore}}
              onOpenMaterial={()=>{if(activeBrandArticlesLive[0])openArchiveItem(activeBrandArticlesLive[0]);}}
              onPublications={()=>openModule("publications")} onCreate={()=>openModule("generator")} onTool={id=>openModule(id as WorkspaceModule)}
            /> : <>
            <div className="workspace-start-stats-bar">
              <span>Ваша статистика</span>
              <div className="workspace-start-stats-bar-items">
                {/* Lifetime totals, not the current-period used-count —
                    those still drive the quota widgets in the sidebar and
                    on /account, which is where "лимиты по тарифу" belongs;
                    this bar is just "how much have you done with КЛИО". */}
                <div className="stat-days"><b>{workspaceAccount.daysWithKlio}</b><small>дней с КЛИО</small></div>
                <div className="stat-generator"><b>{workspaceAccount.lifetimeGenerationsUsed}</b><small>материалов создано</small></div>
                <div className="stat-semantics"><b>{workspaceAccount.lifetimeResearchUsed}</b><small>исследований проведено</small></div>
                <div className="stat-adaptation"><b>{workspaceAccount.lifetimeEditorActionsUsed}</b><small>правок в редакторах</small></div>
                <div className="stat-content-plan"><b>{activeMaterialCount}</b><small>материалов сохранено у бренда</small></div>
              </div>
              <p className="workspace-start-stats-bar-comment"><i>КЛИО:</i> {klioComment}</p>
            </div>

            <div className="workspace-start-hero">
              <div className="workspace-start-hero-copy">
                <span className="workspace-start-kicker">КЛИО · обзор кабинета</span>
                <h2>Привет! Я КЛИО — ваш редакционный ассистент.</h2>
                <p>Опишите тему и ключевые слова — я соберу цельный материал с SEO‑заголовком и метаописанием. Остальные инструменты ниже нужны, только если важна глубина: голос бренда, поисковый спрос, конкуренты или план на месяц вперёд.</p>
                <button className="button primary large" type="button" onClick={() => openModule("generator")}>Написать первый материал <Icon name="arrow"/></button>
              </div>
              <div className="workspace-start-hero-tip">
                {/* key={tipIndex} remounts this on every change (auto or
                    manual alike), which is what restarts the CSS fade
                    below - no extra animation state to manage. */}
                <div className="workspace-start-hero-tip-content" key={tipIndex}>
                  <span>{tipIsInspiration ? "Вдохновение от " : "Совет от "}<KlioMark/></span>
                  <p>{tipText}</p>
                </div>
                <button type="button" onClick={() => setTipIndex((current) => current + 1)}>Следующий совет <Icon name="arrow"/></button>
              </div>
            </div>

            {/* Not blind: gated on zero lifetime usage (the real signal for
                "just registered", since daysWithKlio can be low for a returning
                visitor too) plus a thin brand profile — a returning user with an
                already-filled profile never sees this. */}
            {workspaceAccount.lifetimeGenerationsUsed + workspaceAccount.lifetimeResearchUsed + workspaceAccount.lifetimeEditorActionsUsed === 0 && brandProfileFillRatio(effectiveBrand) < 50 &&
              renderAdviceTip("start-brand-profile-onboarding", <>Привет, я КЛИО — ваш ИИ-редактор. Чтобы я точнее подбирала темы и тексты под ваш бизнес, заполните профиль бренда — вручную или нажмите «Заполнить по сайту с КЛИО» в разделе «Профиль бренда». Либо просто опишите задачу максимально подробно прямо в генераторе — я учту это сразу.</>)}

            <section className="workspace-start-use-cases" aria-labelledby="workspace-use-cases-title">
              <div className="workspace-start-use-cases-heading">
                <span>КЛИО в работе</span>
                <h3 id="workspace-use-cases-title">Задачи и советы: КЛИО подскажет следующий шаг</h3>
                <p>Начните с того, что нужно сделать сегодня, или возьмите короткий совет для более точного результата.</p>
              </div>
              <div className="workspace-start-use-cases-list">
                <button type="button" className={`workspace-start-use-case ${activeUseCase.kind === "Совет" ? "is-tip" : ""}`} onClick={() => openModule(activeUseCase.id)} key={useCaseIndex}>
                  <span className="workspace-start-use-case-label">{activeUseCase.kind}</span>
                  <h4>{activeUseCase.task}</h4>
                  <div><span>{activeUseCase.kind === "Совет" ? "Как сделать" : "Решение КЛИО"}</span><p>{activeUseCase.solution}</p></div>
                  <b>{activeUseCase.cta} <Icon name="arrow"/></b>
                </button>
                <div className="workspace-start-use-cases-progress" aria-live="polite"><span>Кейс {useCaseIndex % WORKSPACE_USE_CASES.length + 1} из {WORKSPACE_USE_CASES.length}</span><i><b key={useCaseIndex}/></i></div>
              </div>
            </section>

            <div className="workspace-start-grid">
              {WORKSPACE_MODULE_GUIDE.map((item) => <button type="button" className={`workspace-start-card workspace-start-card-${item.id}`} key={item.id} onClick={() => openModule(item.id)}>
                {item.step !== "+" && <i>{item.step}</i>}
                <h3>{item.title}</h3>
                <p>{item.text}</p>
                <span>{item.cta} <Icon name="arrow"/></span>
              </button>)}
            </div>
            </>}
          </section>}

          {pubEditor && <div className="archive-editor-overlay" onMouseDown={handleOverlayBackdropDown} onClick={(event) => handleOverlayBackdropClick(event, () => { if (!pubEditor.busy) setPubEditor(null); })}>
            <section className="publications-editor-modal" role="dialog" aria-modal="true" aria-labelledby="publications-editor-title">
              <div className="archive-editor-head">
                <div><span>Публикации / {pubEditor.id ? "изменить" : "новая запись"}</span><h2 id="publications-editor-title">{pubEditor.id ? "Публикация" : "Новая публикация"}</h2><p>Текст можно править прямо здесь — правки касаются только этой публикации.</p></div>
                <div className="archive-editor-head-actions"><button type="button" className="icon-only-button" onClick={() => setPubEditor(null)} aria-label="Закрыть"><X size={20} aria-hidden="true"/></button></div>
              </div>
              {pubEditor.status === "published" && <p className="publications-published-note"><span className="icon-mark" aria-hidden="true"><Check size={14} aria-hidden="true"/></span> Telegram подтвердил публикацию{pubEditor.providerPostUrl ? <>. <a href={pubEditor.providerPostUrl} target="_blank" rel="noreferrer">Открыть сообщение ↗</a></> : "."}</p>}
              {pubEditor.status === "scheduled" && pubEditor.retryCount > 0 && <p className="publications-retry-note">Отправка временно не удалась. Публикация остаётся в очереди: следующая попытка будет автоматически выполнена в течение минуты.</p>}
              <label className="publications-editor-field"><span>Заголовок <small>необязательно</small></span><AutoTextarea rows={1} value={pubEditor.title} onChange={(event) => setPubEditor((current) => current && { ...current, title: event.target.value })}/></label>
              <label className="publications-editor-field"><span>Текст публикации</span><AutoTextarea rows={8} value={pubEditor.body} onChange={(event) => setPubEditor((current) => current && { ...current, body: event.target.value })} placeholder="Текст, который уйдёт в канал"/></label>
              <div className="publications-signature-control">
                <label className="publications-signature-toggle">
                  <SiteToggle checked={pubEditor.signatureEnabled} onChange={(event) => setPubEditor((current) => current && { ...current, signatureEnabled: event.target.checked })}/>
                  <span>Добавить фирменную подпись</span>
                </label>
                {pubEditor.signatureEnabled && <label className="publications-editor-field"><span>Подпись</span><AutoTextarea rows={2} value={pubEditor.signatureText} onChange={(event) => setPubEditor((current) => current && { ...current, signatureText: event.target.value })} placeholder="Напишите подпись для этой публикации"/></label>}
                <small>{effectiveBrand.signature.trim() ? "Подставлена из профиля бренда. Здесь её можно изменить только для этой публикации." : "Можно написать подпись только для этой публикации; профиль бренда не изменится."}</small>
              </div>
              {pubCarouselSlideUrls.length > 1 && <div className="publications-editor-field">
                <span>Карусель — {pubCarouselSlideUrls.length} картинок</span>
                <div className="pub-image-picker-list pub-carousel-preview">
                  {pubCarouselSlideUrls.map((url, index) => <div key={`${url}-${index}`}><Image unoptimized width={72} height={72} src={url} alt=""/></div>)}
                </div>
                <small className="pub-carousel-preview-note">Уйдёт каруселью — все {pubCarouselSlideUrls.length} картинок в одном посте (VK: альбом, Telegram: медиагруппа). Чтобы отправить только одну картинку, замените её ниже.</small>
              </div>}
              <div className="publications-editor-field">
                <span>Картинка</span>
                <div className="publications-image-row">
                  <label className={`publications-upload-button ${pubImageUploadBusy ? "is-busy" : ""}`}>
                    {pubImageUploadBusy ? "Загрузка…" : pubEditor.imageUrl ? "Заменить с телефона" : "Загрузить с телефона"}
                    <WorkspaceInput type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden disabled={pubImageUploadBusy} onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) void uploadPubImage(file);
                    }}/>
                  </label>
                  {pubMaterialImages.length > 0 && <PublicationImagePicker
                    label="Выбрать из материалов"
                    items={pubMaterialImages}
                    activeUrl={pubEditor.imageUrl}
                    onSelect={(item) => setPubEditor((current) => current && { ...current, imageUrl: item.imageUrl })}
                  />}
                  {pubEditor.imageUrl && <button type="button" className="publications-image-remove" onClick={() => setPubEditor((current) => current && { ...current, imageUrl: "" })} disabled={pubImageUploadBusy}>Открепить</button>}
                </div>
              </div>
              {pubImageUploadError && <p role="alert">{pubImageUploadError}</p>}
              {pubEditor.imageUrl && <Image key={pubEditor.imageUrl} unoptimized width={1200} height={800} style={{ height: "auto" }} className="publications-editor-preview" src={pubEditor.imageUrl} alt="Превью картинки" onLoad={() => setPubImageUploadError("")} onError={() => setPubImageUploadError("Картинка по указанному адресу недоступна. Проверьте ссылку или загрузите файл заново.")}/>}
              {pubEditor.imageUrl && pubEditor.channelIds.some((id) => pubChannels.find((channel) => channel.id === id)?.platform === "telegram") && `${pubEditor.title}\n\n${publicationBodyWithSignature(pubEditor.body, pubEditor.signatureEnabled, pubEditor.signatureText)}`.trim().length > 1024 && <div className="publications-telegram-length-choice">
                <strong>Текст длинный для публикации вместе с картинкой</strong>
                <p>Выберите, как отправить пост в Telegram. Текст не будет потерян.</p>
                <div>
                  <button type="button" className={pubEditor.telegramDeliveryChoice === "photo_continue" ? "is-active" : ""} onClick={() => setPubEditor((current) => current && { ...current, telegramDeliveryMode: "photo_continue", telegramDeliveryChoice: "photo_continue" })}>С картинкой и продолжением</button>
                  <button type="button" className={pubEditor.telegramDeliveryChoice === "adapt" ? "is-active" : ""} disabled={pubEditor.busy} onClick={() => void adaptPubForTelegram()}>{pubEditor.busy ? "Готовлю короткую версию…" : "Адаптировать текст для Telegram"}</button>
                  <button type="button" className={pubEditor.telegramDeliveryChoice === "text_only" ? "is-active" : ""} onClick={() => setPubEditor((current) => current && { ...current, telegramDeliveryMode: "text_only", telegramDeliveryChoice: "text_only" })}>Без картинки — одним текстом</button>
                </div>
                <small>{pubEditor.telegramDeliveryMode === "photo_continue" ? "Картинка будет с началом текста, а оставшаяся часть придёт следующим сообщением." : "Картинка не будет отправлена. Если текст слишком длинный для одного сообщения, он будет продолжен следующим."}</small>
              </div>}
              <div className="publications-editor-row">
                <label><span>Дата</span><WorkspaceInput type="date" value={pubEditor.date} onChange={(event) => setPubEditor((current) => current && { ...current, date: event.target.value })}/></label>
                <div className="publications-time-fields">
                  <ModuleSelect label="Час" value={pubEditor.time.slice(0, 2) || "12"} options={PUBLICATION_HOUR_OPTIONS} onChange={(hour) => setPubEditor((current) => current && { ...current, time: `${hour}:${current.time.slice(3, 5) || "00"}` })}/>
                  <ModuleSelect label="Минуты" value={pubEditor.time.slice(3, 5) || "00"} options={PUBLICATION_MINUTE_OPTIONS} onChange={(minute) => setPubEditor((current) => current && { ...current, time: `${current.time.slice(0, 2) || "12"}:${minute}` })}/>
                </div>
              </div>
              <div className="publications-editor-field">
                <span>{pubEditor.id ? "Канал" : "Каналы"}</span>
                <div className="publications-editor-channels">
                  {pubChannels.map((channel) => {
                    const active = pubEditor.channelIds.includes(channel.id);
                    return <button type="button" key={channel.id} className={active ? "active" : ""} onClick={() => setPubEditor((current) => {
                      if (!current) return current;
                      if (current.id) return { ...current, channelIds: [channel.id] };
                      return { ...current, channelIds: active ? current.channelIds.filter((id) => id !== channel.id) : [...current.channelIds, channel.id] };
                    })}><PublicationPlatformIcon platform={channel.platform}/><span>{channel.label}</span></button>;
                  })}
                </div>
              </div>
              {pubEditor.error && <p className="generation-error" role="alert">{pubEditor.error}</p>}
              <div className="publications-editor-actions">
                {pubEditor.id && <button type="button" className="button ghost" disabled={pubEditor.busy} onClick={() => { const id = pubEditor.id as string; setPubEditor(null); void deletePubItem(id); }}>Удалить</button>}
                {pubEditor.id && <button type="button" className="button ghost" disabled={pubEditor.busy} onClick={() => { const id = pubEditor.id as string; setPubEditor(null); void publishPubNow(id); }}>Опубликовать сейчас</button>}
                {!pubEditor.id && <button type="button" className="button ghost" disabled={pubEditor.busy} onClick={() => void submitPubEditor(true)}>Опубликовать сейчас</button>}
                <button type="button" className="button primary" disabled={pubEditor.busy} onClick={() => void submitPubEditor()}>{pubEditor.busy ? "Сохранение…" : pubEditor.id ? "Сохранить" : "Запланировать"}</button>
              </div>
            </section>
          </div>}

          {pubChannelModalOpen && <div className="archive-editor-overlay" onMouseDown={handleOverlayBackdropDown} onClick={(event) => handleOverlayBackdropClick(event, () => { if (!pubChannelBusy) setPubChannelModalOpen(false); })}>
            <section className="publications-channel-modal" role="dialog" aria-modal="true" aria-labelledby="publications-channel-title">
              <div className="archive-editor-head">
                <div><span>Публикации / новый канал</span><h2 id="publications-channel-title">Подключить канал</h2></div>
                <div className="archive-editor-head-actions"><button type="button" className="icon-only-button" onClick={() => setPubChannelModalOpen(false)} aria-label="Закрыть"><X size={20} aria-hidden="true"/></button></div>
              </div>
              <div className="publications-platform-switch" role="group" aria-label="Площадка">
                <button type="button" className={pubChannelPlatform === "telegram" ? "active" : ""} onClick={() => setPubChannelPlatform("telegram")}>Telegram</button>
                <button type="button" className={pubChannelPlatform === "vk" ? "active" : ""} onClick={() => setPubChannelPlatform("vk")}>VK</button>
              </div>
              {pubChannelPlatform === "telegram" ? <>
                {/* Two genuinely separate values from two different places —
                    the earlier one-line hint said "токен и id канала будут
                    там же", which is simply wrong: BotFather only ever gives
                    the token. The channel id needs its own step (and a
                    different one depending on whether the channel is public
                    or private), so this is a real numbered walkthrough, not
                    a single reassuring sentence. */}
                <ol className="publications-channel-steps">
                  <li>В Telegram откройте <b>@BotFather</b> → отправьте <code>/newbot</code> → получите токен вида <code>123456789:ABC…</code>.</li>
                  <li>В своём канале: «Управление каналом» → «Администраторы» → «Добавить администратора» → найдите бота по имени.</li>
                  <li>Id канала: если канал <b>публичный</b> — впишите ниже его <code>@username</code>. Если <b>приватный</b> — перешлите любое сообщение из канала боту <b>@userinfobot</b>, он пришлёт числовой id вида <code>-100…</code>.</li>
                </ol>
                <label className="publications-editor-field"><span>Токен бота</span><WorkspaceInput type="text" value={pubChannelTelegram.botToken} onChange={(event) => setPubChannelTelegram((current) => ({ ...current, botToken: event.target.value }))} placeholder="123456789:AA…"/></label>
                <label className="publications-editor-field"><span>Id канала</span><WorkspaceInput type="text" value={pubChannelTelegram.chatId} onChange={(event) => setPubChannelTelegram((current) => ({ ...current, chatId: event.target.value }))} placeholder="@your_channel или -100…"/></label>
              </> : <>
                <p className="publications-vk-note"><b>Для текста и изображений нужен один ключ сообщества.</b> Изображения загружаются как графические документы и прикрепляются к записи.</p>
                <ol className="publications-channel-steps">
                  <li>В сообществе откройте «Управление» → «Разделы» и включите раздел <b>«Документы»</b>.</li>
                  <li>В своём сообществе VK: «Управление» → «Дополнительно» → «Работа с API» → «Ключи доступа» → «Создать ключ».</li>
                  <li>Для ключа сообщества отметьте права <b>«Стена»</b> и <b>«Документы/файлы»</b>.</li>
                  <li>Id сообщества — можно вписать и красивое имя из адреса (<code>vk.com/kliopress</code> → <code>kliopress</code>), и числовой id из «Работа с API»: КЛИО сам определит нужное число.</li>
                </ol>
                <label className="publications-editor-field"><span>Сообщество VK</span><WorkspaceInput type="text" value={pubChannelVk.groupId} onChange={(event) => setPubChannelVk((current) => ({ ...current, groupId: event.target.value }))} placeholder="vk.com/kliopress, kliopress или 123456789"/></label>
                <label className="publications-editor-field"><span>Токен сообщества</span><WorkspaceInput type="text" value={pubChannelVk.accessToken} onChange={(event) => setPubChannelVk((current) => ({ ...current, accessToken: event.target.value }))} placeholder="vk1.a…"/></label>
              </>}
              {pubChannelError && <p className="generation-error" role="alert">{pubChannelError}</p>}
              <div className="publications-editor-actions">
                <button type="button" className="button primary" disabled={pubChannelBusy} onClick={() => void connectPubChannel()}>{pubChannelBusy ? "Проверяю…" : "Подключить"}</button>
              </div>
            </section>
          </div>}

          {activeModule === "brand" && <BrandProfileCanvas><section className="brand-profile brand-bento is-open" id="brand-profile" style={{ display: activeModule === "brand" ? undefined : "none" }}>
            <header className="brand-board-header">
              <div><span>ПАМЯТЬ БРЕНДА</span><h3>Профиль бренда<span>.</span></h3></div>
              <div className="brand-board-readiness"><span>Заполненность <b>{brandScore}%</b></span><div role="progressbar" aria-label="Заполненность профиля" aria-valuenow={brandScore} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${brandScore}%` }}/></div></div>
              <NoirStage module="brand"/>
            </header>
            <div className="brand-profile-body">
              <div className="brand-tab-shell">
              <div className="brand-field-group" id="brand-panel-foundation">
                <div className="brand-board-section"><span>01 / ОСНОВА БРЕНДА</span><span>Карандаш — редактировать ↙</span></div>
                <div className="brand-fields">
                  <ProfileField id="brand-website" label="Адрес сайта" help="КЛИО использует сайт при сборе семантики и генерации. Кнопка заполняет профиль по сайту; результат можно отредактировать. Недоступные сведения не додумываются. Заполнение расходует 1 исследование. По умолчанию заполняются только пустые поля; включите перезапись, чтобы заменить уже заполненные.">
                    <div className="brand-website-row">
                      <WorkspaceInput type="url" inputMode="url" placeholder="https://example.ru" id="brand-website" aria-describedby="brand-website-help" aria-invalid={Boolean(brandAnalyzeError)} value={brand.website} onChange={(event) => updateBrand("website", event.target.value)} autoComplete="off"/>
                      <button type="button" className={brandAnalyzeBusy ? "is-busy" : ""} onClick={() => void fillBrandTab("foundation")} disabled={brandAnalyzeBusy || voiceBusy || !brand.website.trim() || aiConnection !== "connected"} title="КЛИО прочитает сайт и предложит описание, позиционирование, аудиторию и факты — каждое поле можно будет скорректировать вручную">{brandAnalyzeBusy ? "Читаю сайт…" : !brand.website.trim() ? "Укажите сайт" : aiConnection !== "connected" ? "ИИ не подключён" : workspaceAccount.researchRemaining <= 0 ? "Лимит исчерпан" : "Заполнить по сайту с КЛИО"}</button>
                    </div>
                    <label className="profile-fill-replace"><SiteToggle checked={replaceFoundation} onChange={event => setReplaceFoundation(event.target.checked)} disabled={brandAnalyzeBusy || voiceBusy}/>Перезаписать поля, которые уже заполнены</label>
                    {brandAnalyzeError && <small className="is-error" role="alert">{brandAnalyzeError}</small>}
                  </ProfileField>
                  <BrandPhotoCard name={brand.name} brandId={activeBrandId || ""} photoKey={brand.photoKey || ""} onChange={(photoKey, photoFileName) => { setBrand(current => ({ ...current, photoKey, photoFileName })); setBrandSaved(false); }}/>
                  <ProfileField id="brand-name" value={brand.name} label="Компания" help="Полное название, которое можно использовать в публикации."><WorkspaceInput id="brand-name" aria-describedby="brand-name-help" value={brand.name} onChange={(event) => updateBrand("name", event.target.value)} autoComplete="off"/></ProfileField>
                  <ProfileField id="brand-description" value={brand.description} label="О компании" help="Короткая фактическая справка: сфера, география, услуги и масштаб." wide><AutoTextarea id="brand-description" aria-describedby="brand-description-help" rows={3} value={brand.description} onChange={(event) => updateBrand("description", event.target.value)}/></ProfileField>
                  <ProfileField id="brand-positioning" value={brand.positioning} label="Позиционирование" help="Какое место бренд хочет занимать в сознании аудитории — не рекламный слоган, а редакционный ориентир." wide><AutoTextarea id="brand-positioning" aria-describedby="brand-positioning-help" rows={3} value={brand.positioning} onChange={(event) => updateBrand("positioning", event.target.value)}/></ProfileField>
                  <ProfileField id="brand-audience" value={brand.audience} label="Основная аудитория" help="Кто читатель, с какой задачей и на каком уровне понимания темы."><AutoTextarea id="brand-audience" aria-describedby="brand-audience-help" rows={4} value={brand.audience} onChange={(event) => updateBrand("audience", event.target.value)}/></ProfileField>
                  <ProfileField id="brand-advantages" value={brand.advantages} label="Факты и преимущества" help="Только подтверждённые особенности, на которые можно опираться в тексте."><AutoTextarea id="brand-advantages" aria-describedby="brand-advantages-help" rows={4} value={brand.advantages} onChange={(event) => updateBrand("advantages", event.target.value)}/></ProfileField>
                  <ProfileField id="brand-products" value={brand.products} label="Продукты и программы" help="Конкретные предложения бренда; не включайте предположения."><AutoTextarea id="brand-products" aria-describedby="brand-products-help" rows={3} value={brand.products} onChange={(event) => updateBrand("products", event.target.value)}/></ProfileField>
                  <ProfileField id="brand-services" value={brand.services} label="Услуги" help="Что компания реально делает для аудитории."><AutoTextarea id="brand-services" aria-describedby="brand-services-help" rows={3} value={brand.services} onChange={(event) => updateBrand("services", event.target.value)}/></ProfileField>
                  <ProfileField id="brand-proof" value={brand.proof} label="Подтверждения и ссылки" help="Напишите, чем подтверждаются ваши преимущества: результаты проектов, отзывы, сертификаты или условия гарантии. Добавьте ссылку на источник, если она есть. Например: «Гарантия 2 года — ссылка на условия». Файлы сюда прикреплять не нужно."><AutoTextarea id="brand-proof" aria-describedby="brand-proof-help" rows={3} value={brand.proof} onChange={(event) => updateBrand("proof", event.target.value)}/></ProfileField>
                  <ProfileField id="brand-geography" value={brand.geography} label="География бренда" help="Рынок и территория работы. Не путайте с географией поискового спроса."><AutoTextarea id="brand-geography" aria-describedby="brand-geography-help" rows={3} value={brand.geography} onChange={(event) => updateBrand("geography", event.target.value)}/></ProfileField>
                  <ProfileField id="brand-book" label="Брендбук (PDF)" help="Если у бренда нет сайта — например, только группа или страница в соцсетях — загрузите PDF с брендбуком или описанием компании. КЛИО прочитает текст файла и предложит те же поля, что и по сайту. Если в файле найдётся текст, заполнение расходует 1 исследование.">
                    <div className="brand-website-row">
                      <span className="brand-book-status">{brand.brandBookFileName || "Файл не прикреплён"}</span>
                      <button type="button" className={brandAnalyzeBusy ? "is-busy" : ""} disabled={brandAnalyzeBusy || voiceBusy} onClick={() => brandBookInputRef.current?.click()}>{brandAnalyzeBusy ? "Читаю файл…" : brand.brandBookFileName ? "Заменить файл" : "Загрузить PDF"}</button>
                      <WorkspaceInput ref={brandBookInputRef} type="file" accept="application/pdf" hidden disabled={brandAnalyzeBusy || voiceBusy} onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) void uploadBrandBook(file);
                      }}/>
                      {brand.brandBookFileName && activeBrandId && <a className="brand-book-link" href={`/api/brand/book?brandId=${encodeURIComponent(activeBrandId)}`} target="_blank" rel="noreferrer">Скачать</a>}
                      {brand.brandBookFileName && <button type="button" className="brand-book-remove" onClick={removeBrandBook} disabled={brandAnalyzeBusy || voiceBusy}>Открепить</button>}
                    </div>
                  </ProfileField>
                  <ProfileField id="brand-logo" label="Логотип" help="Загрузите файл логотипа, чтобы использовать его при генерации изображений — КЛИО разместит именно ваш логотип на картинке вместо того, чтобы придумывать свой на каждой генерации. Поддерживаются PNG, JPEG, WEBP и GIF размером до 8 МБ.">
                    <div className="brand-website-row">
                      {brand.logoKey && activeBrandId && <Image className="brand-logo-preview" src={`/api/brand/logo?brandId=${encodeURIComponent(activeBrandId)}`} alt="Логотип бренда" width={48} height={48} unoptimized/>}
                      <span className="brand-book-status">{brand.logoFileName || "Файл не прикреплён"}</span>
                      <button type="button" className={brandLogoBusy ? "is-busy" : ""} disabled={brandLogoBusy} onClick={() => brandLogoInputRef.current?.click()}>{brandLogoBusy ? "Загружаю…" : brand.logoFileName ? "Заменить файл" : "Загрузить логотип"}</button>
                      <WorkspaceInput ref={brandLogoInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden disabled={brandLogoBusy} onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) void uploadBrandLogo(file);
                      }}/>
                      {brand.logoFileName && <button type="button" className="brand-book-remove" onClick={removeBrandLogo} disabled={brandLogoBusy}>Открепить</button>}
                    </div>
                    {brandLogoError && <small className="is-error" role="alert">{brandLogoError}</small>}
                  </ProfileField>
                </div>
              </div>

              <div className="brand-field-group" id="brand-panel-voice">
                <div className="brand-board-section"><span>02 / ГОЛОС И ПРАВИЛА</span></div>
                <div className="profile-voice-fill">
                  <button type="button" className="button primary" onClick={() => void fillBrandTab("voice")} disabled={brandAnalyzeBusy || voiceBusy || voiceMissing.length > 0 || aiConnection !== "connected"}>{voiceBusy ? "Подбираю голос…" : "Подобрать голос с КЛИО"}</button>
                  <HelpTip label="Подобрать голос с КЛИО" text={<>{voiceMissing.length ? `В основе бренда заполните ${voiceMissing.join(", ")}.` : aiConnection !== "connected" ? "КЛИО сейчас недоступна." : workspaceAccount.researchRemaining <= 0 ? "Лимит исследований исчерпан." : "КЛИО подберёт голос по основе бренда. Запрос расходует 1 исследование."} По умолчанию заполняются только пустые поля. Включите перезапись, чтобы заменить уже заполненные.</>}/>
                  <label className="profile-fill-replace"><SiteToggle checked={replaceVoice} onChange={event => setReplaceVoice(event.target.checked)} disabled={voiceBusy || brandAnalyzeBusy}/>Перезаписать поля, которые уже заполнены</label>
                  {voiceError && <p className="profile-fill-error" role="alert">{voiceError}</p>}
                  {/* Not blind: only once real usage exists (lifetimeGenerationsUsed
                      counts real materials, not drafts) — a brand-new account's
                      empty voice fields are just the starting state, not a gap. */}
                  {workspaceAccount.lifetimeGenerationsUsed >= 3 && !brand.voice.trim() && !brand.vocabulary.trim() && renderAdviceTip("brand-voice-thin", <>Вижу, вы уже создали несколько материалов, а голос бренда пока не описан — тексты выходят нейтральными. Заполните «Голос бренда» и «Словарь бренда» ниже или нажмите «Подобрать голос с КЛИО» — и я буду точнее держать вашу интонацию.</>)}
                </div>
                  <div className="brand-fields">
                    <ProfileField id="brand-voice" value={brand.voice} label="Голос бренда" help="Интонация, сложность языка, длина фраз и степень эмоциональности."><AutoTextarea id="brand-voice" aria-describedby="brand-voice-help" rows={4} value={brand.voice} onChange={(event) => updateBrand("voice", event.target.value)}/></ProfileField>
                    <ProfileField id="brand-vocabulary" value={brand.vocabulary} label="Словарь бренда" help="Предпочтительные термины и формулировки, которые помогают узнаваемости."><AutoTextarea id="brand-vocabulary" aria-describedby="brand-vocabulary-help" rows={4} value={brand.vocabulary} onChange={(event) => updateBrand("vocabulary", event.target.value)}/></ProfileField>
                    <ProfileField id="brand-cta" value={brand.cta} label="Желаемое действие читателя" help="Например: оставить заявку, записаться на консультацию или узнать условия. КЛИО использует этот призыв, только когда он уместен в материале."><AutoTextarea id="brand-cta" aria-describedby="brand-cta-help" rows={2} value={brand.cta} onChange={(event) => updateBrand("cta", event.target.value)}/></ProfileField>
                    <ProfileField id="brand-signature" value={brand.signature} label="Фирменная подпись" help="Финальная формулировка для постов; КЛИО добавляет её только там, где она уместна."><AutoTextarea id="brand-signature" aria-describedby="brand-signature-help" rows={2} value={brand.signature} onChange={(event) => updateBrand("signature", event.target.value)}/></ProfileField>
                    <ProfileField id="brand-restrictions" value={brand.restrictions} label="Ограничения" help="Что нельзя обещать, утверждать или придумывать без проверки."><AutoTextarea id="brand-restrictions" aria-describedby="brand-restrictions-help" rows={4} value={brand.restrictions} onChange={(event) => updateBrand("restrictions", event.target.value)}/></ProfileField>
                    <ProfileField id="brand-prohibited" value={brand.prohibited} label="Стоп-слова и клише" help="Разделяйте слова и выражения точкой с запятой — они попадут в автоматическую проверку."><AutoTextarea id="brand-prohibited" aria-describedby="brand-prohibited-help" rows={4} value={brand.prohibited} onChange={(event) => updateBrand("prohibited", event.target.value)}/></ProfileField>
                  </div>

              </div>
              </div>

              <div className="brand-profile-footer"><p role={workspaceDataError ? "alert" : "status"}><i className={brandSaved ? "saved" : workspaceDataError ? "error" : ""}/>{workspaceDataError ? `Не удалось сохранить: ${workspaceDataError}` : workspaceSaving ? "Сохраняю изменения…" : brandSaved ? "Все изменения профиля сохранены автоматически" : "Изменения сохраняются автоматически"}</p><div><button type="button" onClick={restoreBrand}>Восстановить базовый профиль</button><button className="button primary" type="button" onClick={() => void saveBrand()}>{workspaceDataError ? "Повторить сохранение" : "Сохранить сейчас"}</button></div></div>
            </div>
          </section></BrandProfileCanvas>}

          {activeModule === "semantics" && <section className="workspace-module semantics-module" id="semantics" style={{ display: activeModule === "semantics" ? undefined : "none" }}>
            <div className="workspace-module-heading tool-heading workspace-module-banner"><div><h2>Поисковые запросы<span className="klio-mark-dot">.</span><HelpTip label="Поисковые запросы" text="Укажите, чем интересуются ваши будущие клиенты. КЛИО найдёт реальные запросы и предложит: создать одну статью или получить план тем для сайта."/></h2></div><NoirStage module="semantics"/></div>
            <div className="semantic-shell">
              <div className="semantic-search-card">
                <div className="semantic-search-head">
                  <div><span>Шаг 1</span><h3>О чём могут искать ваши будущие клиенты?</h3><p>Напишите тему и выберите географию. КЛИО покажет реальные варианты запросов и сама разделит их на понятные группы.</p></div>
                  <span className={`semantic-mode semantic-mode-${aiConnection === "connected" ? "ai" : "idle"}`} title="Проверяется наличие настроек подключения. Доступность провайдера определяется при выполнении запроса."><i/>{aiConnection === "connected" ? "ИИ настроен" : aiConnection === "disconnected" ? "ИИ не настроен · генерация отключена" : "Проверяю настройки ИИ"}</span>
                </div>
                <div className="semantic-primary-query">
                  <label>
                    <span className="semantic-primary-label"><i>Начните здесь</i><b>Тема, услуга или вопрос клиента</b><HelpTip label="Тема, услуга или вопрос клиента" text="Например, услуга, проблема клиента или направление бизнеса. Этого достаточно — специальные SEO-знания не нужны."/></span>
                    <AutoTextarea rows={1} value={semanticQuery} onChange={(event) => updateSemanticQuery(event.target.value)} placeholder="Например: санаторий для лечения остеохондроза" autoComplete="off" />
                  </label>
                </div>

                <div className={`semantic-geo-picker ${semanticGeoOpen ? "is-open" : ""}`} ref={geoPickerRef}>
                  <button
                    className="semantic-geo-trigger"
                    type="button"
                    aria-expanded={semanticGeoOpen}
                    aria-controls="semantic-geo-tree"
                    onClick={() => setSemanticGeoOpen((current) => !current)}
                  >
                    <span><i>География спроса</i><b>{semanticGeoSummary}</b><small>Округа, регионы и города можно выбирать одновременно</small></span>
                    <em>{selectedGeoScopes.length ? `${selectedGeoScopes.length} выбрано` : "Без ограничений"}<i className="ui-chevron" aria-hidden="true" /></em>
                  </button>

                  {selectedGeoScopes.length > 0 && <div className="semantic-geo-chips" aria-label="Выбранная география">
                    {selectedGeoScopes.slice(0, 8).map((scope) => <button type="button" key={scope.key} onClick={() => removeSemanticGeoScope(scope)} title={`Убрать: ${scope.label}`}><span><b>{scope.label}</b><small>{scope.detail}</small></span><i className="icon-mark" aria-hidden="true"><X size={12} aria-hidden="true"/></i></button>)}
                    {selectedGeoScopes.length > 8 && <span>+{selectedGeoScopes.length - 8}</span>}
                  </div>}

                  {semanticGeoOpen && <div className="semantic-geo-menu" id="semantic-geo-tree">
                    <div className="semantic-geo-menu-head">
                      <label><span>Найти территорию</span><WorkspaceInput autoFocus value={semanticGeoSearch} onChange={(event) => setSemanticGeoSearch(event.target.value)} placeholder="Округ, регион или город" autoComplete="off"/></label>
                      <button type="button" onClick={clearSemanticGeo} disabled={!selectedGeoCityIds.size}>Сбросить выбор</button>
                    </div>
                    <div className="semantic-geo-tree" role="tree" aria-label="Округа, регионы и города России">
                      {visibleGeoTree.map((district) => {
                        const districtIds = idsForDistrict(district.name);
                        const districtState = geoSelectionState(selectedGeoCityIds, districtIds);
                        const districtExpanded = Boolean(semanticGeoSearch) || openGeoDistricts.includes(district.name);
                        return <section className="semantic-geo-district" key={district.name}>
                          <div className="semantic-geo-node district-node" role="treeitem" aria-expanded={districtExpanded} aria-selected={districtState.checked || districtState.mixed}>
                            <button type="button" className={`semantic-geo-checkbox ${districtState.checked ? "is-checked" : ""} ${districtState.mixed ? "is-mixed" : ""}`} role="checkbox" aria-checked={districtState.mixed ? "mixed" : districtState.checked} aria-label={`Выбрать ${district.name}`} onClick={() => updateSemanticGeo(districtIds)}><i className="icon-mark" aria-hidden="true">{districtState.mixed ? <Minus size={14} aria-hidden="true"/> : districtState.checked ? <Check size={14} aria-hidden="true"/> : null}</i></button>
                          <button type="button" className="semantic-geo-node-label" onClick={() => toggleGeoDistrictOpen(district.name)}><span><b>{district.name}</b><small>{district.regions.length} регионов</small></span><i className={`ui-chevron ${districtExpanded ? "is-expanded" : ""}`} aria-hidden="true" /></button>
                          </div>
                          {districtExpanded && <div className="semantic-geo-regions" role="group">
                            {district.regions.map((region) => {
                              const regionIds = idsForRegion(region.name);
                              const regionState = geoSelectionState(selectedGeoCityIds, regionIds);
                              const regionExpanded = Boolean(semanticGeoSearch) || openGeoRegions.includes(region.name);
                              return <div className="semantic-geo-region" key={region.name}>
                                <div className="semantic-geo-node region-node" role="treeitem" aria-expanded={regionExpanded} aria-selected={regionState.checked || regionState.mixed}>
                                  <button type="button" className={`semantic-geo-checkbox ${regionState.checked ? "is-checked" : ""} ${regionState.mixed ? "is-mixed" : ""}`} role="checkbox" aria-checked={regionState.mixed ? "mixed" : regionState.checked} aria-label={`Выбрать ${region.name}`} onClick={() => updateSemanticGeo(regionIds)}><i className="icon-mark" aria-hidden="true">{regionState.mixed ? <Minus size={14} aria-hidden="true"/> : regionState.checked ? <Check size={14} aria-hidden="true"/> : null}</i></button>
                                  <button type="button" className="semantic-geo-node-label" onClick={() => toggleGeoRegionOpen(region.name)}><span><b>{region.name}</b><small>{region.cities.length} {region.cities.length === 1 ? "город" : region.cities.length < 5 ? "города" : "городов"}</small></span><i className={`ui-chevron ${regionExpanded ? "is-expanded" : ""}`} aria-hidden="true" /></button>
                                </div>
                                {regionExpanded && <div className="semantic-geo-cities" role="group">
                                  {region.cities.map((city) => {
                                    const cityId = geoCityId(region.name, city);
                                    const checked = selectedGeoCityIds.has(cityId);
                                    return <button type="button" className={checked ? "is-checked" : ""} role="checkbox" aria-checked={checked} onClick={() => updateSemanticGeo([cityId])} key={cityId}><i className="icon-mark" aria-hidden="true">{checked && <Check size={12} aria-hidden="true"/>}</i><span>{city}</span></button>;
                                  })}
                                </div>}
                              </div>;
                            })}
                          </div>}
                        </section>;
                      })}
                      {!visibleGeoTree.length && <div className="semantic-geo-empty"><b>Ничего не найдено</b><span>Попробуйте другое название региона или города.</span></div>}
                    </div>
                    <div className="semantic-geo-menu-footer"><span><b>{selectedGeoCityIds.size}</b> городов входят в выбранный охват</span><button type="button" onClick={() => setSemanticGeoOpen(false)}>Готово</button></div>
                  </div>}
                  <div className="semantic-geo-summary"><span>Передаём в анализ</span><b>{semanticRegion}</b></div>
                </div>
                <div className={`semantic-analysis-action ${semanticNeedsRefresh ? "needs-refresh" : ""}`}>
                  <div><span>{semanticAnalysisReady ? "Анализ актуален" : semanticMode === "idle" ? "Шаг 2 · запуск анализа" : "Исходные данные изменены"}</span><b>{semanticQuery.trim() ? `Анализирую: «${semanticQuery.trim()}»` : "Введите основной запрос выше"}</b><small>{semanticAnalysisReady ? "Результат ниже относится только к текущей теме и выбранной географии." : `Будут использованы тема + география${useBrand ? " + профиль и открытая страница бренда" : " без профиля бренда"}.`}</small></div>
                  <button className={`button primary large ${semanticBusy ? "is-busy" : ""}`} type="button" onClick={analyzeSemantics} disabled={semanticBusy || !semanticQuery.trim() || aiConnection !== "connected"}><Icon name="spark"/>{semanticBusy ? "Анализирую…" : aiConnection !== "connected" ? "Сначала подключите ИИ" : workspaceAccount.researchRemaining <= 0 ? "Лимит исследований исчерпан" : semanticMode === "idle" ? "Собрать семантику" : "Обновить семантику"}</button>
                </div>
                {semanticError && <p className="generation-error" role="alert">{semanticError}</p>}
                {semanticAnalysisReady && <div className="semantic-data-note"><i>i</i><p>{semanticResult.dataNote}</p></div>}
                {semanticAnalysisReady && selectedSemanticKeywords.length === 0 && renderAdviceTip("semantics-select-keywords", <>Я нашла запросы, но пока ни один не выбран — отметьте нужные галочками ниже: так я буду знать, какие фразы обязательно учесть в статье.</>)}
              </div>

              {semanticAnalysisReady ? <>
              <div className="semantic-insight-grid">
                <article className="semantic-intent-card">
                  <span>Что ищет читатель</span>
                  <div><b>{semanticResult.intent.label}</b><small>{semanticResult.intent.stage}</small></div>
                  <p>{semanticResult.intent.summary}</p>
                </article>
                <article>
                  <span>Результат анализа · рекомендуемый материал</span>
                  <h4>{semanticResult.suggestedTopic}</h4>
                  <div className="semantic-plan-meta"><b>SEO‑статья</b><small>{semanticResult.recommendedLength.toLocaleString("ru-RU")} знаков с пробелами · подробный ответ</small></div>
                  <p className="semantic-result-source">Сформировано из запроса «{semanticResult.primaryQuery}». В генератор материал ещё не передан.</p>
                </article>
                <article className="semantic-selection-card">
                  <span>Выбрано для материала</span>
                  <div><b>{selectedSemanticKeywords.length}</b><small>КЛИО учтёт {selectedSemanticKeywords.length} похожих запросов в этой статье</small></div>
                  <p>{selectedClusters === 1 ? "Статья будет отвечать на один вопрос читателя" : "Выберите одну группу похожих запросов"} · основной запрос {selectedSemanticKeywords.some((item) => item.role === "Основной") ? "выбран" : "не выбран"}</p>
                </article>
              </div>

              <div className="semantic-workbench">
                <aside className="semantic-clusters">
                  <div><span className="field-label-help">Смысловые группы<HelpTip label="Смысловые группы" text="Переключайте, чтобы не смешивать разные задачи читателя."/></span></div>
                  <nav aria-label="Группы ключевых запросов">
                    {semanticClusters.map((cluster) => {
                      const count = cluster === "Все группы" ? semanticResult.keywords.length : semanticResult.keywords.filter((item) => item.cluster === cluster).length;
                      return <button type="button" className={activeSemanticCluster === cluster ? "active" : ""} onClick={() => setActiveSemanticCluster(cluster)} key={cluster}><span>{cluster}</span><b>{count}</b></button>;
                    })}
                  </nav>
                  <div className="semantic-cluster-tip"><i>✦</i><p><b>Рекомендация КЛИО</b>Сначала отделите запросы с названием вашей компании от тем для новой аудитории. Одна статья — одна смысловая группа: один основной запрос и 3–5 близких формулировок.</p></div>
                </aside>

                <div className="semantic-keywords-panel">
                  <div className="semantic-keywords-head">
                    <div><span>{activeSemanticCluster}</span><h3>{visibleSemanticKeywords.length} поисковых формулировок</h3></div>
                    <div><button type="button" onClick={selectRecommendedSemantics}>Выбрать рекомендуемые</button><button type="button" onClick={clearSemanticSelection}>Очистить</button></div>
                  </div>

                  <div className={`semantic-selected-strip ${selectedSemanticKeywords.length ? "has-items" : ""}`}>
                    <span>Выбрано для генератора</span>
                    <div>{selectedSemanticKeywords.length ? selectedSemanticKeywords.map((item) => <button type="button" onClick={() => toggleSemanticKeyword(item.id)} key={item.id}>{item.phrase}<i className="icon-mark" aria-hidden="true"><X size={12} aria-hidden="true"/></i></button>) : <small>Отметьте фразы в таблице — они появятся здесь.</small>}</div>
                  </div>

                  <div className="semantic-table" aria-label="Ключевые запросы">
                    <div className="semantic-table-head"><span>Выбор</span><span>Поисковая фраза</span><span>Задача читателя</span><span>Связь с темой</span><span>Частота</span></div>
                    {visibleSemanticKeywords.map((keyword) => {
                      const selected = selectedSemanticIds.includes(keyword.id);
                      const breadthClass = keyword.breadth === "Широкий" ? "high" : keyword.breadth === "Средний" ? "medium" : "niche";
                      return <div className={`semantic-keyword-row ${selected ? "is-selected" : ""}`} role="button" tabIndex={0} onClick={() => toggleSemanticKeyword(keyword.id)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); toggleSemanticKeyword(keyword.id); } }} aria-pressed={selected} key={keyword.id}>
                        <span><i className="icon-mark" aria-hidden="true">{selected && <Check size={14} aria-hidden="true"/>}</i></span>
                        <span><b>{keyword.phrase}</b>{keyword.note && <small>{keyword.note}</small>}<em>{keyword.role}{keyword.recommended ? " · рекомендует КЛИО" : ""}</em></span>
                        <span>{keyword.intent}</span>
                        <span>{keyword.relation}</span>
                        <span><i className={`semantic-demand ${breadthClass}`}/>{typeof keyword.frequency === "number" ? `${keyword.frequency.toLocaleString("ru-RU")} / 30 дн.` : "Нет данных"}<button type="button" className="semantic-keyword-copy" onClick={(event) => { event.stopPropagation(); copyPlainText(keyword.phrase, "Фраза"); }} aria-label={`Копировать фразу «${keyword.phrase}»`}><Icon name="copy"/></button></span>
                      </div>;
                    })}
                  </div>
                </div>
              </div>

              <div className="semantic-actionbar">
                <div className="semantic-actionbar-copy"><span className="field-label-help">Что сделать дальше<HelpTip label="Что сделать дальше" text="Одна статья отвечает на один вопрос читателя. Для раздела со статьями нажмите «Получить план статей» — КЛИО сама разложит все найденные темы по отдельным публикациям."/></span><b>{selectedSemanticKeywords.length ? `${selectedSemanticKeywords.length} близких запросов выбраны для одной статьи` : "Выберите одну группу близких запросов"}</b></div>
                <label className="semantic-brand-route"><WorkspaceInput type="checkbox" checked={useBrand} onChange={(event) => { setUseBrand(event.target.checked); setSemanticNeedsRefresh(true); setContentPlanNeedsRefresh(true); persistSemantics(semanticResult, selectedSemanticIds, semanticMode, semanticQuery, semanticRegion, semanticGeo, true); }}/><i/><span><b>Учесть профиль бренда</b><small>{useBrand ? "Модуль 01, включая открытые данные сайта, усилит факты и голос" : "Выключено — статья создаётся только по модулю 02"}</small></span></label>
                <div className="semantic-action-buttons">
                  <button className="button ghost" type="button" onClick={openSemanticContentPlan} disabled={semanticNeedsRefresh}>Получить план статей</button>
                  <button className="button ghost" type="button" onClick={sendSemanticsToGenerator} disabled={!selectedSemanticKeywords.length || semanticNeedsRefresh}>Настроить статью</button>
                  <button className={`button primary large ${semanticArticleBusy ? "is-busy" : ""}`} type="button" onClick={generateFromSemantics} disabled={!activeBrandId || !selectedSemanticKeywords.length || semanticNeedsRefresh || semanticArticleBusy || aiConnection !== "connected"}><Icon name="spark"/>{semanticArticleBusy ? "Создаю статью…" : !activeBrandId ? "Загружаю кабинет" : aiConnection !== "connected" ? "ИИ не подключён" : workspaceAccount.generationsRemaining <= 0 ? "Лимит материалов исчерпан" : semanticNeedsRefresh ? "Сначала обновите семантику" : "Сгенерировать материал"}</button>
                </div>
                <div className="module-material-bar"><span><b>{moduleMaterialSources.semantics ? "Продолжаете сохранённую версию" : "Зафиксировать исследование"}</b><small>Сохранение и экспорт не расходуют лимиты.</small></span><div><button type="button" onClick={() => void saveModuleMaterial("semantics")} disabled={materialSavingType === "semantics"}>{materialSavingType === "semantics" ? "Сохраняю…" : moduleMaterialSources.semantics ? "Сохранить новую версию" : "Сохранить в материалы"}</button>{moduleMaterialSources.semantics && <button type="button" onClick={() => void saveModuleMaterial("semantics", "copy")} disabled={materialSavingType === "semantics"}>Сохранить копию</button>}</div></div>
                <div className="semantic-optional-route"><span><i className="icon-mark" aria-hidden="true"><Plus size={14} aria-hidden="true"/></i><b className="field-label-help">Нужен более глубокий SEO‑разбор?<HelpTip label="Нужен более глубокий SEO‑разбор?" text="Только тогда откройте анализ конкурентов. Он сравнит сайты прямых конкурентов и передаст выбранные выводы в дополнительный акцент, не создавая новую семантику."/></b></span><button type="button" onClick={openCompetitorAnalysis}>Сравнить конкурентов</button></div>
              </div>
              </> : <div className="semantic-waiting-state">
                <div className="semantic-waiting-mark"><span>02</span><i>→</i></div>
                <div><span>{semanticMode === "idle" ? "Результата пока нет" : "Предыдущий результат скрыт"}</span><h3>{semanticMode === "idle" ? "Сначала соберите семантику по своей теме" : "Обновите анализ после изменения исходных данных"}</h3><p>{semanticMode === "idle" ? "После нажатия кнопки здесь появятся поисковый интент, рекомендуемый материал и смысловые группы. До этого КЛИО ничего не берёт из генератора." : "Старая рекомендация больше не показывается, потому что она относится к другому запросу, географии или профилю бренда."}</p></div>
                <ol><li><i>1</i><span>Введите тему</span></li><li><i>2</i><span>Проверьте географию</span></li><li><i>3</i><span>Запустите анализ</span></li></ol>
              </div>}
            </div>
          </section>}

          {activeModule === "competitors" && <section className="workspace-module competitor-module" id="competitors" style={{ display: activeModule === "competitors" ? undefined : "none" }}>
            <div className="workspace-module-heading tool-heading workspace-module-banner"><div><span>Самостоятельный инструмент · по желанию</span><h2>Анализ конкурентов<span className="klio-mark-dot">.</span><HelpTip label="Анализ конкурентов" text="Посмотрите, как сильные игроки отвечают на вопросы ваших будущих клиентов, и найдите полезные темы для своего сайта. КЛИО соберёт прямых конкурентов и подскажет, что стоит раскрыть в материале."/></h2></div><NoirStage module="competitors"/></div>

            <div className="competitor-optional-shell">
              <div className="competitor-optional-body">

            <div className="competitor-setup-card kb-bento">
              <div className="kb-tile kb-hero">
                <div className="kb-tile-head">
                  <span className="kb-label">Контур анализа</span>
                  <span className={`competitor-mode competitor-mode-${competitorMode}`}><i/>{competitorMode === "ai" ? "AI‑анализ" : competitorMode === "demo" ? "Структурный анализ" : "Демонстрация"}</span>
                </div>
                <h3 className="kb-title field-label-help">Задайте предмет сравнения<HelpTip label="Задайте предмет сравнения" text="КЛИО не оценивает позиции сайтов, посещаемость или то, кто «лучше как компания». Он показывает, какие вопросы по запросу раскрыты на конкретных страницах. Метка «лидер отрасли» означает заметный сайт в общей выдаче, а «конкурент в выбранной географии» — релевантность вашей аудитории."/></h3>
                <p className="kb-hint kb-lead">КЛИО покажет, какие вопросы клиентов уже раскрыты на страницах конкурентов, и где остаётся место для вашего материала.</p>
                <label className="kb-field"><span className="kb-label">Тема, запрос или категория <em>{competitorFocusSource === "semantics" ? "из семантики" : competitorFocusSource === "brand" ? "из профиля бренда" : "ручной ввод"}</em></span><WorkspaceInput value={competitorQuery} onChange={(event) => { const next = event.target.value; setCompetitorQuery(next); setCompetitorFocusSource("manual"); setCompetitorNeedsRefresh(true); persistCompetitorWorkspace({ query: next, focusSource: "manual", needsRefresh: true }); }} placeholder="Например: санаторий для восстановления" autoComplete="off"/></label>
              </div>

              <div className="kb-sources" role="group" aria-label="Откуда взять тему">
                <button type="button" className={`kb-tile kb-source ${competitorFocusSource === "brand" ? "is-active" : ""}`} aria-pressed={competitorFocusSource === "brand"} onClick={useBrandForCompetitors}>
                  <span className="kb-tile-head"><span className="kb-label">Из бренда</span><span className="kb-corner" aria-hidden="true"><ArrowUpRight size={15}/></span></span>
                  <b>01</b><small>{effectiveBrand.name}</small>
                </button>
                <button type="button" className={`kb-tile kb-source ${competitorFocusSource === "semantics" ? "is-active" : ""}`} aria-pressed={competitorFocusSource === "semantics"} onClick={useCurrentSemanticsForCompetitors}>
                  <span className="kb-tile-head"><span className="kb-label">Из семантики</span><span className="kb-corner" aria-hidden="true"><ArrowUpRight size={15}/></span></span>
                  <b>02</b><small>{semanticAnalysisReady ? semanticResult.primaryQuery : "сначала выполните анализ"}</small>
                </button>
              </div>

              <div className="kb-tile kb-scope competitor-market-scope">
                <KbRadar level={competitorMarketScope === "national" ? 0 : competitorMarketScope === "demand" ? 1 : 2}/>
                <div className="kb-scope-body">
                  <div className="kb-tile-head"><span className="kb-label">Где искать конкурентов</span></div>
                  <div className="kb-scope-list" role="radiogroup" aria-label="Где искать конкурентов">
                    {([["national", "Вся Россия и онлайн", "широкий круг"], ["demand", "По географии спроса", "где ищут клиенты"], ["brand", "По территории работы бренда", "где вы работаете"]] as const).map(([id, label, note], index) =>
                      <button type="button" role="radio" key={id} aria-checked={competitorMarketScope === id} className={competitorMarketScope === id ? "is-active" : ""} onClick={() => chooseCompetitorMarketScope(id)}><i style={{ "--ring": index } as CSSProperties} aria-hidden="true"/><span><b>{label}</b><small>{note}</small></span></button>)}
                  </div>
                  {competitorMarketScope !== "national" && <label className="kb-field competitor-market-region"><span className="kb-label">{competitorMarketScope === "demand" ? "Где ищут ваши клиенты" : "Где вы работаете"}</span><WorkspaceInput value={competitorMarketRegion} onChange={(event) => { const next = event.target.value; setCompetitorMarketRegion(next); setCompetitorNeedsRefresh(true); persistCompetitorWorkspace({ marketRegion: next, needsRefresh: true }); }} placeholder={competitorMarketScope === "demand" ? "Например: Карелия, Санкт‑Петербург" : "Например: Россия или Москва и область"} autoComplete="off"/></label>}
                  <small className="kb-hint">{competitorMarketScope === "national" ? "Подходит для онлайн-сервисов и брендов, которые работают по всей России." : "Можно указать регион самостоятельно. Данные из семантики и профиля только подставляются для удобства."}</small>
                </div>
              </div>

              <div className="kb-tile kb-count" aria-live="polite">
                <div className="kb-tile-head"><span className="kb-label">Сайтов в матрице</span><span className="kb-chip"><i className={validCompetitorEntries >= 2 ? "is-ok" : ""}/>{validCompetitorEntries >= 2 ? "готово" : "нужно 2+"}</span></div>
                <KbRange value={validCompetitorEntries} max={5} min={2} labels={["0", "мин. 2", "5"]}/>
                <b className="kb-big">{validCompetitorEntries}<small>/5 сайтов</small></b>
              </div>

              {competitorSerp.length > 0 && <><div className="competitor-serp-recommendation kb-tile kb-wide"><span>Что делать с этой выдачей</span><b>{competitorSerpRecommendation.title}</b><small>{competitorSerpRecommendation.text}</small></div><details className="competitor-serp-disclosure kb-wide"><summary>Посмотреть результаты поиска <span>Top‑10</span></summary><div className="competitor-serp-card">
                <div><span>Результаты по текущему запросу</span><small>Это снимок выдачи: здесь могут быть ваш сайт, площадки продаж, карты, отзывы и другие страницы. Это не список конкурентов для матрицы.</small></div>
                <ol>{competitorSerp.map((item) => <li key={`${item.rank}-${item.url}`}><b>{item.rank}</b><a href={item.url} target="_blank" rel="noreferrer">{item.title}</a><em className={`is-${item.kind}`}>{item.kind === "brand" ? "ваш сайт" : item.kind === "competitor" ? "прямой конкурент" : item.kind === "aggregator" ? "площадка продаж" : item.kind === "candidate" ? "не отобран для матрицы" : "другой результат выдачи"}</em></li>)}</ol>
              </div></details></>}

                <div className="competitor-source-list kb-tile kb-wide">
                <div className="competitor-source-head"><div><span className="field-label-help">Сайты прямых конкурентов<HelpTip label="Сайты прямых конкурентов" text="Добавьте сайты компаний с сопоставимой услугой или используйте автоматический подбор. Агрегаторы, СМИ и страницы с упоминаниями бренда не подходят."/></span></div><div className="competitor-source-actions"><button type="button" className="competitor-reset" onClick={resetCompetitorSearch} disabled={competitorDiscoveryBusy}>Очистить список</button><button type="button" className={`competitor-discover ${competitorDiscoveryBusy ? "is-busy" : ""}`} onClick={discoverCompetitors} disabled={competitorDiscoveryBusy || aiConnection !== "connected"}><Icon name="spark"/>{competitorDiscoveryBusy ? "Ищу в интернете…" : aiConnection === "connected" ? "Подобрать автоматически" : aiConnection === "checking" ? "Проверяю подключение…" : "Автопоиск не подключён"}</button></div></div>
                {aiConnection === "disconnected" && <p className="competitor-search-status"><i>i</i><span><b>Почему ссылки не подставляются автоматически</b><small>В текущей версии не подключён реальный AI‑доступ к веб‑поиску. Поэтому КЛИО не имитирует поиск и не придумывает адреса: пока используйте ручные ссылки.</small></span></p>}
                {competitorDiscoveryNote && <p className="competitor-discovery-note"><Icon name="check"/>{competitorDiscoveryNote}</p>}
                {competitors.map((competitor, index) => <div className="competitor-source-row" key={competitor.id}>
                  <i>{String(index + 1).padStart(2, "0")}</i>
                  <label><span>Название {competitor.origin === "ai" && <em>{competitor.segment === "industry_leader" ? "лидер отрасли" : competitor.segment === "regional_competitor" ? "конкурент в выбранной географии" : "конкурент за аудиторию"}</em>}</span><WorkspaceInput value={competitor.label} onChange={(event) => updateCompetitorEntry(competitor.id, "label", event.target.value)} placeholder={`Конкурент ${index + 1}`} autoComplete="off"/></label>
                  <label className="competitor-url-field"><span>Ссылка на страницу компании</span><WorkspaceInput type="url" value={competitor.url} onChange={(event) => updateCompetitorEntry(competitor.id, "url", event.target.value)} placeholder="https://site.ru/usluga" autoComplete="off"/>{competitor.origin === "ai" && /^https?:\/\//i.test(competitor.url) && <><a href={competitor.url} target="_blank" rel="noreferrer">Открыть найденную страницу <Icon name="arrow"/></a>{competitor.note && <small>{competitor.note}</small>}</>}</label>
                  <button type="button" className="competitor-remove icon-only-button" onClick={() => removeCompetitorEntry(competitor.id)} aria-label={`Удалить строку ${index + 1}`}><X size={16}/></button>
                </div>)}
                <button type="button" className="competitor-add" onClick={addCompetitorEntry} disabled={competitors.length >= 5}>+ Добавить конкурента <span>{competitors.length}/5</span></button>
              </div>

              <div className="competitor-setup-footer competitor-setup-footer-simple kb-tile kb-wide kb-run">
                <div className={`competitor-analysis-action ${competitorNeedsRefresh ? "needs-refresh" : ""}`}>
                  <KbGauge value={validCompetitorEntries} max={5} mark={2} caption={<>{validCompetitorEntries}<small>/5</small></>}/>
                  <div className={`competitor-requirement ${validCompetitorEntries >= 2 ? "is-ready" : "is-needed"}`}><i>{validCompetitorEntries >= 2 ? <Icon name="check"/> : "2+"}</i><span><b>{validCompetitorEntries >= 2 ? "Сайтов достаточно для анализа" : "Добавьте минимум два сайта прямых конкурентов"}</b><small>{validCompetitorEntries >= 2 ? `${validCompetitorEntries} ссылок будут проверены при построении матрицы.` : aiConnection === "connected" ? "Можно вставить ссылки вручную или подобрать их автоматически." : "Сейчас доступны ручные ссылки; автопоиск появится после подключения AI‑доступа."}</small></span></div>
                  <button className={`button primary large ${competitorBusy ? "is-busy" : ""}`} type="button" onClick={analyzeCompetitors} disabled={competitorBusy}><Icon name="spark"/>{competitorBusy ? "Читаю страницы…" : workspaceAccount.researchRemaining <= 0 ? "Лимит исследований исчерпан" : competitorMode === "example" ? "Построить матрицу" : "Обновить матрицу"}</button>
                </div>
              </div>
              {competitorError && <p className="competitor-error" role="alert"><i>!</i><span>{competitorError}</span></p>}
              <p className="competitor-source-note"><i>i</i>КЛИО анализирует только открытый текст указанных страниц. Недоступные источники не считаются пустыми и отмечаются отдельным значком.</p>
            </div>

            <div className="competitor-summary-grid">
              <article><span className="kb-mini" aria-hidden="true"><KbGauge value={loadedCompetitorSources} max={Math.max(1, competitorResult.competitors.length)}/></span><span>Источники</span><b>{loadedCompetitorSources}<small> / {competitorResult.competitors.length}</small></b><p>{competitorMode === "example" ? "демонстрационные страницы" : "страниц удалось прочитать"}</p></article>
              <article><span className="kb-mini" aria-hidden="true"><KbDots count={Math.min(25, competitorResult.topics.length)}/></span><span>Темы сравнения</span><b>{competitorResult.topics.length}</b><p>связаны с запросом и задачей читателя</p></article>
              <article className="competitor-summary-accent"><span className="kb-mini" aria-hidden="true"><KbOrbit count={competitorResult.gaps.length}/></span><span>Возможности</span><b>{competitorResult.gaps.length}</b><p>темы, которые можно раскрыть полезнее</p></article>
              <article><span className="kb-mini" aria-hidden="true"><KbGauge value={selectedCompetitorTopics.length} max={6}/></span><span>Для будущего материала</span><b>{selectedCompetitorTopics.length}<small> / 6</small></b><p>выбранных выводов из анализа</p></article>
            </div>

            <div className="competitor-matrix-card">
              <div className="competitor-matrix-head">
                <div><span>Сравнительная матрица</span><h3 className="field-label-help">Какие темы раскрывают страницы<HelpTip label="Какие темы раскрывают страницы" text="Ячейка показывает наличие смыслового блока. Это не оценка качества компании, не проверка посещаемости и не сравнение SEO-позиций."/></h3></div>
                <div className="competitor-legend"><span><i className="coverage-strong"><CoverageIcon coverage="strong"/></i>Раскрыто</span><span><i className="coverage-partial"><CoverageIcon coverage="partial"/></i>Частично</span><span><i className="coverage-missing"><CoverageIcon coverage="missing"/></i>Не найдено</span><span><i className="coverage-unknown"><CoverageIcon coverage="unknown"/></i>Не проверено</span></div>
              </div>
              <p className="competitor-table-hint">Таблица шире экрана — листайте вправо, чтобы сравнить с конкурентами <span>→</span></p>
              <div className="competitor-table-scroll">
                <table className="competitor-table">
                  <thead><tr><th>Тема и задача</th><th className="brand-column"><span>Ваш бренд</span><small>{useBrand ? effectiveBrand.name : "Профиль отключён"}</small></th>{competitorResult.competitors.map((source) => <th key={source.id}><span>{source.label}</span><small className={`source-${source.status}`}>{source.status === "loaded" ? "страница прочитана" : source.status === "example" ? "пример" : source.status === "blocked" ? "адрес отклонён" : "страница недоступна"}</small>{/^https?:\/\//i.test(source.url) ? <a href={source.url} target="_blank" rel="noreferrer">{compactUrl(source.url)} <Icon name="arrow"/></a> : <em>{compactUrl(source.url)}</em>}</th>)}</tr></thead>
                  <tbody>{competitorResult.topics.map((item) => {
                    const selected = selectedCompetitorTopicIds.includes(item.id);
                    const brandMeta = competitorCoverageMeta[item.brandCoverage];
                    return <tr className={selected ? "is-selected" : ""} key={item.id}>
                      <th><button type="button" onClick={() => toggleCompetitorTopic(item.id)} aria-pressed={selected}><i className="icon-mark" aria-hidden="true">{selected && <Check size={14} aria-hidden="true"/>}</i><span><b>{item.title}</b><small>{item.cluster} · приоритет {item.priority.toLocaleLowerCase("ru-RU")}</small><em>{item.rationale}</em></span></button></th>
                      <td className="brand-column"><span className={`coverage coverage-${item.brandCoverage}`} title={item.brandEvidence ? `${brandMeta.label}: ${item.brandEvidence}` : brandMeta.label} aria-label={brandMeta.label}><i><CoverageIcon coverage={item.brandCoverage}/></i></span></td>
                      {competitorResult.competitors.map((source) => { const coverage = item.coverage[source.id] ?? "unknown"; const meta = competitorCoverageMeta[coverage]; const evidence = item.coverageEvidence?.[source.id]; return <td key={source.id}><span className={`coverage coverage-${coverage}`} title={evidence ? `${meta.label}: ${evidence}` : meta.label} aria-label={meta.label}><i><CoverageIcon coverage={coverage}/></i></span></td>; })}
                    </tr>;
                  })}</tbody>
                </table>
              </div>
              <div className="competitor-matrix-footer"><p>{competitorResult.dataNote}</p></div>
            </div>

            <div className="competitor-insights-grid">
              <article>
                <span>Что стоит учесть</span><h3>Что читатель ожидает увидеть</h3>
                <div>{competitorResult.commonTopics.length ? competitorResult.commonTopics.map((item) => <p key={item}><i className="icon-mark" aria-hidden="true"><Check size={14} aria-hidden="true"/></i>{item}</p>) : <p><i>·</i>Недостаточно доступных страниц для общего вывода</p>}</div>
                <small>Это базовые темы для полноценного ответа на запрос.</small>
              </article>
              {competitorResult.gaps.length > 0 && <article className="competitor-opportunity-card">
                <span>Можно усилить</span><h3>Что стоит добавить, если это подтверждено</h3>
                <div>{competitorResult.gaps.map((item) => <p key={item}><i>↗</i>{item}</p>)}</div>
                <small>Добавляйте только информацию, которую можете подтвердить на своём сайте или у специалиста.</small>
              </article>}
              <article>
                <span>Вариант будущей статьи</span><h3>{competitorResult.suggestedTitle}</h3>
                <ol>{competitorResult.suggestedStructure.map((item, index) => <li key={item}><i>{String(index + 1).padStart(2, "0")}</i>{item}</li>)}</ol>
              </article>
            </div>

            <div className={`competitor-actionbar ${competitorNeedsRefresh ? "needs-refresh" : ""}`}>
              <div><span>Следующий шаг</span><b>{competitorArticleOpportunities.length ? (selectedCompetitorArticleTopics.length ? `Выбрано тем для статьи: ${selectedCompetitorArticleTopics.length}` : "КЛИО сам выберет подходящие темы") : "Новая статья по этой теме не нужна"}</b><small>{competitorArticleOpportunities.length ? (selectedCompetitorArticleTopics.length ? "КЛИО передаст тему и выбранные разделы в генератор. Там вы сможете дополнить бриф и создать статью." : "Если хотите изменить подборку, отметьте нужные темы в таблице. Иначе КЛИО выберет свои рекомендации автоматически.") : "Текущая страница бренда уже раскрывает найденные темы. Новая статья повторит её и может конкурировать с ней в поиске — выберите другой поисковый кластер."}</small></div>
              <div className="competitor-action-buttons"><button type="button" className="module-save-button" onClick={() => void saveModuleMaterial("competitors")} disabled={materialSavingType === "competitors" || competitorNeedsRefresh}>{materialSavingType === "competitors" ? "Сохраняю…" : moduleMaterialSources.competitors ? "Сохранить анализ" : "Сохранить анализ в материалы"}</button>{moduleMaterialSources.competitors && <button type="button" className="module-copy-button" onClick={() => void saveModuleMaterial("competitors", "copy")} disabled={materialSavingType === "competitors"}>Копия</button>}{competitorArticleOpportunities.length ? <button className={`button primary large ${competitorNeedsRefresh ? "is-blocked" : ""}`} type="button" onClick={sendCompetitorInsightsToGenerator} aria-disabled={competitorNeedsRefresh}>Открыть в генераторе <Icon name="arrow"/></button> : <button className="button primary large" type="button" onClick={() => openModule("semantics")}>Выбрать другой запрос <Icon name="arrow"/></button>}</div>
            </div>
              </div>
            </div>
          </section>}

          {activeModule === "images" && <section className="workspace-module image-generator-module" id="images" style={{ display: activeModule === "images" ? undefined : "none" }}>
            <div className="workspace-module-heading tool-heading workspace-module-banner"><div><span>Визуальные материалы</span><h2>Генератор изображений<span className="klio-mark-dot">.</span><HelpTip label="Генератор изображений" text="Опишите, что должно быть на картинке. КЛИО создаст её и сохранит в «Материалы»."/></h2></div><NoirStage module="images"/></div>
            <div className="image-generator-mode-switch" role="tablist" aria-label="Режим генератора изображений">
              <button type="button" role="tab" aria-selected={imageGeneratorMode === "create"} className={imageGeneratorMode === "create" ? "is-active" : ""} disabled={imageBusy || carouselBusy || imageReferenceBusy} onClick={startFreshImage}>
                <span className="image-generator-mode-index">01</span><span><strong>Изображение</strong><small>Создать с нуля или по образцу</small></span>
              </button>
              <button type="button" role="tab" aria-selected={imageGeneratorMode === "edit"} className={imageGeneratorMode === "edit" ? "is-active" : ""} disabled={imageBusy || carouselBusy || imageReferenceBusy} onClick={() => { setImageGeneratorMode("edit"); setImageEditMask(""); setImageError(""); setCarouselError(""); setCarouselLightboxIndex(null); }}>
                <span className="image-generator-mode-index">02</span><span><strong>Доработать</strong><small>Изменить готовую картинку</small></span>
              </button>
              <button type="button" role="tab" aria-selected={imageGeneratorMode === "carousel"} className={imageGeneratorMode === "carousel" ? "is-active" : ""} disabled={imageBusy || carouselBusy || imageReferenceBusy} onClick={() => { setImageGeneratorMode("carousel"); setImageError(""); setCarouselError(""); setCarouselLightboxIndex(null); }}>
                <span className="image-generator-mode-index">03</span><span><strong>Карусель</strong><small>Собрать серию слайдов</small></span>
              </button>
            </div>
            <div className="image-generator-layout">
              <div className="image-generator-form">
                <div className="image-brief-heading"><span>01 / Замысел</span><h3>{imageGeneratorMode === "edit" ? "Новый взгляд на готовое" : imageGeneratorMode === "carousel" ? "История в нескольких кадрах" : "Всё начинается с идеи"}</h3></div>
                <div className={`image-generator-reference ${imageGeneratorMode === "edit" && !imageEditSourceId && !imageReferenceUrl && !imageReferenceSourceId ? "is-source-step" : ""}`} style={{ display: imageGeneratorMode === "carousel" ? "none" : undefined }}>
                  <div className="image-generator-reference-heading"><strong className="field-label-help">{imageGeneratorMode === "edit" ? "Шаг 1. Выберите исходник" : <>Добавить референс <em>(необязательно)</em></>}<HelpTip label={imageGeneratorMode === "edit" ? "Исходник для доработки" : "Референс для изображения"} text={imageGeneratorMode === "edit" ? "Загрузите изображение или выберите сохранённое. После выбора появятся быстрые действия. Дополнительный файл можно использовать как стиль обработки или объект для добавления." : "Исходник можно использовать как основу новой картинки, а дополнительный файл — как стиль обработки или объект для добавления."}/></strong></div>
                  <div className="image-generator-reference-actions">
                    <label className={`button primary image-generator-reference-upload image-source-primary ${imageReferenceBusy ? "is-busy" : ""}`}>
                      {imageReferenceBusy ? "Загрузка…" : imageReferenceUrl ? "Заменить исходник" : "Загрузить исходник"}
                      <WorkspaceInput ref={imageReferenceInputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={imageReferenceBusy || imageBusy || carouselBusy} onChange={event => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) void uploadProfessionalImageReference(file);
                      }}/>
                    </label>
                    {imageReferenceMaterials.length > 0 && <PublicationImagePicker
                      label="Выбрать сохранённую картинку"
                      items={imageReferenceMaterials.filter(item => item.imageUrl).map(item => ({ id: item.id, title: item.title, imageUrl: item.imageUrl as string }))}
                      activeUrl={imageReferenceUrl}
                      onSelect={item => {
                        replaceImageReferencePreviewUrl("");
                        setImageReferenceUrl(item.imageUrl);
                        setImageReferenceSourceId(item.id);
                        setImageEditSourceId(null);
                        setImageEditMask("");
                        setImageReferenceError("");
                      }}
                    />}
                    {imageGeneratorMode !== "edit" && Boolean(imageReferenceUrl || imageReferenceSourceId) && <label className={`button ghost image-generator-reference-upload ${imageReferenceBusy ? "is-busy" : ""}`} title="Загрузите референс стиля или объект для добавления">
                      {imageReferenceBusy ? "Загрузка…" : imageReferenceUrl ? "Загрузить референс стиля / объект" : "Загрузить референс после исходника"}
                      <WorkspaceInput ref={imageAdditionalReferenceInputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden disabled={imageReferenceBusy || imageBusy || carouselBusy || imageAdditionalReferences.length >= 1 || !imageReferenceUrl} onChange={event => {
                        const files = Array.from(event.target.files || []);
                        event.target.value = "";
                        if (files.length) void uploadAdditionalImageReferences(files);
                      }}/>
                    </label>}
                    {(imageReferenceUrl || imageEditSourceId) && imageGeneratorMode === "edit" && <label className={`button ghost image-generator-reference-upload ${imageReferenceBusy ? "is-busy" : ""}`} title="Загрузите референс стиля или объект для добавления">
                      {imageReferenceBusy ? "Загрузка…" : "Загрузить референс стиля / объект"}
                      <WorkspaceInput ref={imageAdditionalReferenceInputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden disabled={imageReferenceBusy || imageBusy || carouselBusy || imageAdditionalReferences.length >= 1} onChange={event => {
                        const files = Array.from(event.target.files || []);
                        event.target.value = "";
                        if (files.length) void uploadAdditionalImageReferences(files);
                      }}/>
                    </label>}
                    {(imageReferenceUrl || imageEditSourceId) && <button type="button" className="button ghost" onClick={() => { replaceImageReferencePreviewUrl(""); setImageReferenceUrl(""); setImageReferenceSourceId(""); setImageEditSourceId(null); setImageEditMask(""); setImageReferenceError(""); }}>Убрать исходник</button>}
                  </div>
                  {imageReferenceDisplayUrl && <div className="image-generator-reference-selected">
                    <Image src={imageReferenceDisplayUrl} alt="Выбранное исходное изображение" width={96} height={72} unoptimized/>
                    <strong className="field-label-help image-generator-reference-role">{imageGeneratorMode === "edit" ? "Исходник для изменения" : "Образец новой картинки"}<HelpTip label="Используется автоматически" text={imageGeneratorMode === "edit" ? "КЛИО изменит выбранную картинку по вашему описанию и постарается сохранить остальные детали." : "КЛИО создаст новую картинку, используя выбранный файл как образец объекта, композиции и визуального характера."}/></strong>
                  </div>}
                  {imageGeneratorMode === "edit" && (imageReferenceUrl || imageEditSourceId) && imageReferenceDisplayUrl && <ImageMaskEditor key={imageReferenceUrl || imageEditSourceId || "image-edit"} src={imageReferenceDisplayUrl} onMaskChange={mask => { setImageEditMask(mask); if (mask) setUseLogoInImage(false); }}/>}
                  {imageAdditionalReferences.length > 0 && <div className="image-generator-additional-reference-list">
                    {imageAdditionalReferences.map(reference => <div className="image-generator-additional-reference" key={reference.url}><Image src={reference.url} alt={reference.title || "Дополнительный референс"} width={96} height={72} unoptimized/><span>{reference.title || "Дополнительный референс"}</span><ModuleSelect label="Назначение" value={reference.purpose} onChange={value => setImageAdditionalReferences(current => current.map(item => item.url === reference.url ? { ...item, purpose: value as "object" | "style" } : item))} options={[{ value: "style", label: "Стиль обработки" }, { value: "object", label: "Объект для добавления" }]}/><button type="button" className="button ghost" onClick={() => setImageAdditionalReferences(current => current.filter(item => item.url !== reference.url))}>Убрать</button></div>)}
                  </div>}
                  {imageReferenceError && <small ref={imageReferenceErrorRef} className="generation-error" role="alert" tabIndex={-1}>{imageReferenceError}</small>}
                </div>
                <div className="image-prompt-card">
                <label htmlFor="image-prompt">{imageGeneratorMode === "carousel" ? "Статья или тема для карусели" : imageGeneratorMode === "edit" ? `Что изменить в изображении (необязательно при ${imageAdditionalReferences.length ? "выбранном референсе" : "быстрых действиях"})` : canGenerateFromVisualReference ? "Что изобразить (необязательно при выбранном образце)" : "Что изобразить"}</label>
                <WorkspaceTextarea id="image-prompt" value={imagePrompt} onChange={event => { setImagePrompt(event.target.value); setImageSourceTitle(""); setPendingCarouselSource(null); if (imageTextMode === "title") setImageTextMode("auto"); }} placeholder={imageGeneratorMode === "carousel" ? "Вставьте статью или опишите тему, которую нужно раскрыть в серии слайдов" : imageGeneratorMode === "edit" && imageAdditionalReferences.length ? "Описание необязательно — КЛИО применит выбранный стиль или добавит объект автоматически" : imageGeneratorMode === "edit" ? "Например: добавь мягкий вечерний свет и убери кружку справа" : canGenerateFromVisualReference ? "Описание необязательно — КЛИО создаст новую картинку на основе выбранного образца" : "Например: чашка кофе на деревянном столе у окна, мягкий утренний свет, без надписей"} rows={6} maxLength={imageGeneratorMode === "carousel" ? MAX_CAROUSEL_SOURCE_CHARACTERS : 1800}/>
                </div>
                {imageGeneratorMode === "carousel" && <small className="image-generator-source-count">{imagePrompt.length.toLocaleString("ru-RU")} / {MAX_CAROUSEL_SOURCE_CHARACTERS.toLocaleString("ru-RU")} символов</small>}
                {imageGeneratorMode === "edit" && Boolean(imageEditSourceId || imageReferenceUrl || imageReferenceSourceId) && <div className="image-edit-quick-actions">
                  <div className="image-edit-quick-heading"><strong className="field-label-help">Шаг 2. Быстрые действия<HelpTip label="Быстрые действия с изображением" text="Выбранное действие сразу запускает одну обработку изображения и расходует одну генерацию."/></strong></div>
                  <div className="image-edit-quick-grid">
                    {IMAGE_EDIT_PRESETS.map(preset => <button key={preset.id} type="button" className="button ghost" onClick={() => applyImageEditPreset(preset)} disabled={imageBusy || carouselBusy || imageReferenceBusy || Boolean(preset.requiresAdditionalReference && imageAdditionalReferences.length === 0)} title={preset.requiresAdditionalReference && imageAdditionalReferences.length === 0 ? "Добавьте ещё одно изображение" : `Обработать изображение: ${preset.label}`}>{preset.label}</button>)}
                  </div>
                </div>}
                {imageGeneratorMode === "create" && <div className="image-format-presets">
                  <div className="image-edit-quick-heading"><strong className="field-label-help">Формат результата<HelpTip label="Формат результата" text="Выберите готовый размер холста или укажите свой размер от 300 до 3840 пикселей по каждой стороне."/></strong></div>
                  <div className="image-format-preset-grid">
                    {IMAGE_FORMAT_PRESETS.map(preset => <button key={preset.id} type="button" className={`button ghost ${imageCanvasSize === preset.size ? "is-selected" : ""}`} onClick={() => setImageCanvasSize(preset.size)} disabled={imageBusy || carouselBusy} title={`${preset.label}: ${preset.size}`} aria-pressed={imageCanvasSize === preset.size}><span className="image-format-shape" aria-hidden="true" style={{ aspectRatio: preset.size.replace("x", "/") }}/><span>{preset.label}<small>{preset.size.replace("x", " × ")}</small></span></button>)}
                  </div>
                  <label className="image-custom-size">Свой размер
                    <WorkspaceInput value={imageCanvasSize && !IMAGE_FORMAT_PRESETS.some(preset => preset.size === imageCanvasSize) ? imageCanvasSize : ""} onChange={event => setImageCanvasSize(event.target.value.replace(/[^0-9x]/gi, "").slice(0, 9))} placeholder="например, 1536x864" inputMode="numeric" disabled={imageBusy || carouselBusy}/>
                  </label>
                </div>}
                {imageGeneratorMode === "create" && imageAdditionalReferences.length > 0 && <div className="image-edit-quick-actions image-reference-combine-action">
                  <div className="image-edit-quick-heading"><strong className="field-label-help">Объединить изображения<HelpTip label="Объединить изображения" text="КЛИО возьмёт основной файл и дополнительный референс и соберёт их в одну сцену."/></strong></div>
                  <button type="button" className="button ghost" onClick={() => applyImageEditPreset(IMAGE_EDIT_PRESETS.find(preset => preset.id === "combine-references")!)} disabled={imageBusy || carouselBusy || imageReferenceBusy}>Объединить референсы</button>
                </div>}
                <div className="image-generator-settings">
                  <div className="image-generator-style-field">
                    <div className="image-generator-style-heading"><span className="field-label-help">Стиль изображения<HelpTip label="Стиль изображения" text={IMAGE_STYLE_OPTIONS.find(option => option.value === imageStyle)?.instruction || "КЛИО выберет визуальный подход по смыслу задачи."}/></span></div>
                    <div className="image-generator-style-picker" role="radiogroup" aria-label="Стиль изображения">
                      {IMAGE_STYLE_OPTIONS.map(option => <button key={option.value || "auto"} type="button" className={imageStyle === option.value ? "is-selected" : ""} data-visual-style={option.value || "auto"} role="radio" aria-checked={imageStyle === option.value} title={option.instruction} disabled={imageBusy || carouselBusy} onClick={() => setImageStyle(option.value)}><span className="image-style-swatch" aria-hidden="true"/><span>{option.label}</span>{imageStyle === option.value && <i className="icon-mark" aria-hidden="true"><Check size={14} aria-hidden="true"/></i>}</button>)}
                    </div>
                  </div>
                  {imageGeneratorMode !== "carousel" && <ModuleSelect
                    label="Формат файла"
                    value={imageOutputFormat}
                    onChange={(value) => setImageOutputFormat(value as "png" | "jpeg" | "webp")}
                    options={[
                      { value: "png", label: "PNG" },
                      { value: "jpeg", label: "JPEG" },
                      { value: "webp", label: "WEBP" },
                    ]}
                  />}
                </div>
                {useBrand && activeBrandId && (brand.logoKey ? (
                  <>
                    <label className={`image-generator-logo-toggle${imageEditMask || imageAdditionalReferences.length ? " is-disabled" : ""}`} title={imageEditMask ? "Сначала очистите выделение кистью" : imageAdditionalReferences.length ? "При дополнительном референсе логотип отключён: relay принимает два изображения за запрос" : undefined}>
                      <SiteToggle checked={useLogoInImage} disabled={Boolean(imageEditMask) || imageAdditionalReferences.length > 0} onChange={(event) => setUseLogoInImage(event.target.checked)}/>
                      <span>Использовать логотип бренда на картинке</span>
                    </label>
                    {imageEditMask && <small className="image-generator-logo-toggle-note">Чтобы добавить логотип, сначала очистите выделение кистью.</small>}
                    {imageAdditionalReferences.length > 0 && <small className="image-generator-logo-toggle-note">Логотип отключён при добавлении дополнительного референса, чтобы оставить место для двух пользовательских изображений.</small>}
                  </>
                ) : (
                  <button type="button" className="image-generator-logo-suggest" onClick={() => openModule("brand")}>Загрузить логотип бренда →</button>
                ))}
                <p>Профиль бренда {useBrand && activeBrandId ? "учитывается" : "не используется"}. Один запуск расходует одну генерацию.</p>
                <details className="image-generator-advanced" style={{ display: imageGeneratorMode === "carousel" ? "none" : undefined }} open={imageGeneratorMode === "edit"}>
                  <summary>Дополнительные параметры</summary>
                  <fieldset className="image-generator-extra-settings" disabled={imageBusy || carouselBusy}>
                  <legend>Параметры одного изображения</legend>
                  <div className="image-generator-settings">
                    <ModuleSelect label="Текст на изображении" help="На обычной картинке надписи не будет, если вы не попросили о ней в описании. Для обложки статьи КЛИО может использовать её заголовок." value={imageTextMode} onChange={setImageTextMode} options={IMAGE_TEXT_OPTIONS.filter(option => option.value !== "title" || Boolean(imageSourceTitle))} />
                    {useBrand && brand.logoKey && useLogoInImage && <ModuleSelect label="Размещение логотипа" help="Можно встроить знак в сцену, поставить его отдельно в выбранном углу или использовать оба способа сразу." value={logoPlacement} onChange={setLogoPlacement} options={LOGO_PLACEMENT_OPTIONS} />}
                    {useBrand && brand.logoKey && useLogoInImage && (logoPlacement === "corner" || logoPlacement === "both") && <ModuleSelect label="Угол для логотипа" value={logoPosition} onChange={setLogoPosition} options={LOGO_POSITION_OPTIONS} />}
                  </div>
                  {imageTextMode === "title" && <p>На изображении: {imageSourceTitle}</p>}
                  {imageTextMode === "custom" && <><label htmlFor="professional-image-text">Текст для изображения</label><WorkspaceTextarea id="professional-image-text" rows={2} maxLength={200} value={imageText} onChange={event => setImageText(event.target.value)} placeholder="Например: Закулисье нашей студии" /></>}
                  {useBrand && brand.logoKey && useLogoInImage && <small>{logoPlacement === "corner" ? "Логотип будет отдельным небольшим знаком в выбранном углу." : logoPlacement === "both" ? "Один логотип станет частью сцены, второй будет отдельным знаком в выбранном углу." : "Логотип станет частью сцены."} Модель может немного изменить мелкие детали знака.</small>}
                  </fieldset>
                </details>
                {imageError && <p ref={imageErrorRef} className="generation-error" role="alert" tabIndex={-1}>{imageError}</p>}
                <button className={`button primary large generation-action ${imageBusy ? "is-busy" : ""}`} style={{ display: imageGeneratorMode === "carousel" ? "none" : undefined }} type="button" onClick={() => void generateProfessionalImage()} disabled={imageBusy || carouselBusy || !workspaceReady || imageGeneratorMode === "edit" && !imageEditSourceId && !imageReferenceUrl && !imageReferenceSourceId || (!canGenerateWithoutImagePrompt && imagePrompt.trim().length < 8) || workspaceAccount.generationsRemaining <= 0}>{imageBusy ? <KlioActivity/> : <Icon name="image"/>}{imageBusy ? "Создаю изображение…" : workspaceAccount.generationsRemaining <= 0 ? "Лимит генераций исчерпан" : imageGeneratorMode === "edit" ? "Применить изменения" : "Создать изображение"}</button>
                <div className="image-generator-carousel" style={{ display: imageGeneratorMode === "carousel" ? undefined : "none" }}>
                  <div><span>Карусель</span><h3>Несколько слайдов из этого текста<span className="klio-mark-dot">.</span></h3><p>КЛИО выделит главные мысли и создаст для каждого слайда отдельную сцену с коротким текстом внутри изображения. Весь введённый текст учитывается; один слайд — одна генерация.</p></div>
                  <div className="image-generator-carousel-controls">
                    <ModuleSelect
                      label="Количество слайдов"
                      value={carouselSlideCount}
                      onChange={setCarouselSlideCount}
                      options={["3", "4", "5", "6", "7", "8"].map(value => ({ value, label: value }))}
                    />
                    <ModuleSelect
                      label="Обозначение слайдов"
                      value={carouselIndicatorMode}
                      onChange={value => setCarouselIndicatorMode(value as CarouselSlideIndicatorMode)}
                      options={[
                        { value: "numbers", label: `Номера на слайдах · 01 / ${String(carouselSlideCount).padStart(2, "0")}` },
                        { value: "dots", label: "Точки прогресса · ● ○ ○ ○ ○" },
                      ]}
                    />
                    <ModuleSelect
                      label="Формат слайда"
                      value={carouselAspectRatio}
                      onChange={value => setCarouselAspectRatio(value as "1:1" | "3:4" | "4:3" | "4:5" | "16:9" | "9:16")}
                      options={[
                        { value: "1:1", label: "Квадрат" },
                        { value: "4:3", label: "Альбомный" },
                        { value: "9:16", label: "Портретный" },
                      ]}
                    />
                    <ModuleSelect
                      label="Формат файла"
                      value={imageOutputFormat}
                      onChange={value => setImageOutputFormat(value as "png" | "jpeg" | "webp")}
                      options={[
                        { value: "png", label: "PNG" },
                        { value: "jpeg", label: "JPEG" },
                        { value: "webp", label: "WEBP" },
                      ]}
                    />
                  </div>
                  <div className="image-generator-template-field">
                    <div className="image-generator-template-heading"><span>Шаблон карусели</span><small>{CAROUSEL_TEMPLATE_OPTIONS.find(option => option.value === carouselTemplate)?.description}</small></div>
                    <div className="image-generator-template-picker" role="radiogroup" aria-label="Шаблон карусели">
                      {CAROUSEL_TEMPLATE_OPTIONS.map(option => <button key={option.value} type="button" className={carouselTemplate === option.value ? "is-selected" : ""} role="radio" aria-checked={carouselTemplate === option.value} title={option.instruction} disabled={imageBusy || carouselBusy} onClick={() => setCarouselTemplate(option.value)}><strong>{option.label}</strong><small>{option.description}</small>{carouselTemplate === option.value && <i className="icon-mark" aria-hidden="true"><Check size={14} aria-hidden="true"/></i>}</button>)}
                    </div>
                  </div>
                  {carouselError && <p className="generation-error" role="alert">{carouselError}</p>}
                  <button className={`button ghost large generation-action ${carouselBusy ? "is-busy" : ""}`} type="button" onClick={() => void generateCarousel(pendingCarouselSource ?? { text: imagePrompt })} disabled={imageBusy || carouselBusy || !workspaceReady || imagePrompt.trim().length < 20 || workspaceAccount.generationsRemaining < Number(carouselSlideCount)}>{carouselBusy ? <KlioActivity/> : <Icon name="image"/>}{carouselBusy ? "Создаю карусель…" : workspaceAccount.generationsRemaining < Number(carouselSlideCount) ? "Не хватает генераций" : `Создать карусель (${carouselSlideCount})`}</button>
                </div>
              </div>
              <ImageCreationFlow busy={imageBusy || carouselBusy}/>
              {imageBusy && imageStreamPreview && <div className="image-generator-stream-preview" aria-live="polite"><Image src={imageStreamPreview} alt="Промежуточный вариант изображения" width={1024} height={1024} unoptimized/><span>КЛИО уже рисует — это промежуточный кадр</span></div>}
              <div className="image-generator-preview" ref={imageGeneratorPreviewRef} aria-live="polite">
                {imageGeneratorMode === "carousel" && carouselResult ? <>
                  <EditorialVisualCarousel labels={carouselResult.slides.map(slide=>slide.headline)}>
                    {carouselResult.slides.map((slide, index) => <div className={`image-generator-carousel-slide ${carouselSlideBusy === index ? "is-regenerating" : ""}`} key={`${slide.imageUrl}-${index}`}>
                      <button type="button" className="image-generator-result-trigger" style={{ aspectRatio: typeof slide.aspectRatio === "string" && /^\d+:\d+$/.test(slide.aspectRatio) ? slide.aspectRatio.replace(":", " / ") : "auto" }} aria-label={`Открыть слайд ${index + 1}: ${slide.headline}`} onClick={() => setCarouselLightboxIndex(index)}><Image src={slide.imageUrl} alt={slide.headline} width={480} height={480} unoptimized/></button>
                      <b>{slide.headline}</b>
                      <div className="image-generator-carousel-slide-actions">
                        <a className="button ghost" href={slide.imageUrl} download aria-label={`Скачать слайд ${index + 1} в формате ${imageFormatLabel(slide.imageUrl)}`} title={`Скачать ${imageFormatLabel(slide.imageUrl)}`}><Icon name="download"/></a>
                        <button className="button ghost carousel-slide-regenerate" type="button" onClick={() => void regenerateCarouselSlide(index)} disabled={carouselSlideBusy !== null || carouselBusy || workspaceAccount.generationsRemaining < 1} aria-label={`Перегенерировать слайд ${index + 1}`} aria-busy={carouselSlideBusy === index} title="Перегенерировать слайд"><Icon name="refresh"/></button>
                        <small>1 генерация</small>
                      </div>
                    </div>)}
                  </EditorialVisualCarousel>
                  <p>Карусель из {carouselResult.slides.length} слайдов сохранена в «Материалы».</p>
                  <div><button className="button ghost" type="button" onClick={() => { setMaterialsFilter("all"); openModule("history"); }}>Открыть материалы</button><button className="button ghost" type="button" onClick={() => void openPublicationDraft(carouselPublicationDraft(carouselResult.slides, carouselResult.archive))}>В публикацию</button></div>
                </> : imageGeneratorMode !== "carousel" && imageResult?.imageUrl ? <>
                  {imageComparisonSourceUrl ? <div className="image-before-after">
                    <div className="image-before-after-stage" style={{ aspectRatio: imageAspectRatio.replace(":", " / ") }} role="slider" tabIndex={0} aria-label="Сравнение исходного и доработанного изображения" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(imageComparisonPosition)} onPointerDown={event => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); moveImageComparison(event); }} onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) moveImageComparison(event); }} onPointerUp={event => { moveImageComparison(event); if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }} onPointerCancel={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }} onKeyDown={event => { if (event.key === "ArrowLeft" || event.key === "ArrowDown") { event.preventDefault(); setImageComparisonPosition(value => Math.max(0, value - 5)); } else if (event.key === "ArrowRight" || event.key === "ArrowUp") { event.preventDefault(); setImageComparisonPosition(value => Math.min(100, value + 5)); } }}>
                      <Image src={imageComparisonSourceUrl} alt="Изображение до доработки" width={1024} height={1024} draggable={false} unoptimized/>
                      <div className="image-before-after-result" style={{ clipPath: `inset(0 ${100 - imageComparisonPosition}% 0 0)` }}>
                        <Image src={imageResult.imageUrl} alt="Изображение после доработки" width={1024} height={1024} draggable={false} unoptimized/>
                      </div>
                      <span className="image-before-after-label is-before">До</span>
                      <span className="image-before-after-label is-after">После</span>
                      <i className="image-before-after-divider" style={{ left: `${imageComparisonPosition}%` }} aria-hidden="true" />
                    </div>
                    <label className="image-before-after-control"><span>Сравнить до и после</span><WorkspaceInput type="range" min="0" max="100" value={imageComparisonPosition} onChange={event => setImageComparisonPosition(Number(event.target.value))} aria-label="Положение границы сравнения исходного и доработанного изображения"/></label>
                    <button type="button" className="image-before-after-open" onClick={() => setLightboxUrl(imageResult.imageUrl)}>Открыть результат крупнее</button>
                  </div> : <button type="button" className="image-generator-result-trigger" aria-label="Открыть изображение крупнее" onClick={() => setLightboxUrl(imageResult.imageUrl)}><Image src={imageResult.imageUrl} alt={imageResult.title} width={1024} height={1024} unoptimized/></button>}
                  <p>Изображение сохранено в «Материалы».</p>
                  <div className="image-generator-result-icons"><a className="button ghost" href={imageResult.imageUrl} download aria-label={`Скачать ${imageFormatLabel(imageResult.imageUrl)}`} title={`Скачать ${imageFormatLabel(imageResult.imageUrl)}`}><Icon name="download"/></a><button className="button ghost" type="button" onClick={startImageEdit} aria-label="Доработать изображение" title="Доработать изображение"><Icon name="edit"/></button><button className="button ghost" type="button" onClick={() => { setMaterialsFilter("image"); openModule("history"); }} aria-label="Открыть материалы" title="Открыть материалы"><Icon name="folder"/></button></div>
                  {imageSourceMaterial ? <><p className="image-generator-publication-note">Изображение создано для статьи «{imageSourceMaterial.title}». Выберите, что поставить в публикацию:</p><div className="image-generator-publication-actions"><button className="button primary" type="button" onClick={() => openImagePublicationDraft(true)}>Картинка + текст статьи</button><button className="button ghost" type="button" onClick={() => openImagePublicationDraft(false)}>Только картинка</button></div></> : <div className="image-generator-result-actions"><button className="button ghost" type="button" onClick={() => openImagePublicationDraft(false)}>В публикацию</button></div>}
                </> : <div className="image-generator-empty">
                  <div className="image-canvas-caption"><span>02 / Воплощение</span><span>{imageGeneratorMode === "carousel" ? "Серия кадров" : "Ваш холст"}</span></div>
                  <ImageCanvasPreview size={imageCanvasSize} visualStyle={imageStyle} formatLabel={IMAGE_FORMAT_PRESETS.find(preset => preset.size === imageCanvasSize)?.label || "Свой формат"} fileFormat={imageOutputFormat} mode={imageGeneratorMode}/>
                  {imageBusy || carouselBusy ? <KlioActivity/> : <strong>Из идеи — в изображение</strong>}<span>{imageBusy ? "КЛИО рисует. Обычно это занимает до минуты." : carouselBusy ? "КЛИО собирает карусель. Это может занять пару минут." : "Готовое изображение появится здесь"}</span></div>}
              </div>
            </div>
          </section>}

          {activeModule === "generator" && <section className="workspace-module generator-module" id="generator" style={{ display: activeModule === "generator" ? undefined : "none" }}>
            <div className="workspace-module-heading tool-heading workspace-module-banner"><div><span>Главный экран</span><h2>Генератор текстов<span className="klio-mark-dot">.</span><HelpTip label="Генератор текстов" text="Укажите формат, тему, ключевые слова и то, что важно раскрыть. Остальные инструменты подключаются только по необходимости."/></h2></div><NoirStage module="generator"/></div>
            <div className={`studio ${hasGeneratedResult ? "has-result" : ""}`}>
              <aside className="brief-panel">
                <div className="brief-step"><div className="brief-step-label"><span>Шаг 01</span><b>Бриф материала</b></div><button type="button" className="brief-reset" onClick={resetGeneratorBrief}>Начать заново</button></div>
                <div className={`generator-mode-switch ${generatorHandoff === "content-plan" ? "is-content-plan-handoff" : ""}`} role="radiogroup" aria-label="Как описать задачу">
                  {generatorHandoff !== "content-plan" && <button type="button" className={generatorMode === "quick" ? "active" : ""} onClick={() => setGeneratorMode("quick")} role="radio" aria-checked={generatorMode === "quick"}><i>✦</i><span><b>Одним запросом</b><small>КЛИО сама выберет настройки</small></span></button>}
                  <button type="button" className={generatorMode === "advanced" ? "active" : ""} onClick={() => setGeneratorMode("advanced")} role="radio" aria-checked={generatorMode === "advanced"}><i>≡</i><span><b>По полям</b><small>{generatorHandoff === "content-plan" ? "Тема и бриф уже переданы из контент-плана" : "Формат, ключи и стиль отдельно"}</small></span></button>
                </div>
                {generatorMode === "quick" && <div className="generator-quick">
                  <label className="field"><span className="field-label-help">Опишите задачу для КЛИО<HelpTip label="Опишите задачу для КЛИО" text="Опишите бренд, сайт или тему и что нужно написать — формат, тон и объём КЛИО определит сама. Если назван реальный бренд или сайт, КЛИО проверит факты в вебе, а не будет их выдумывать."/></span><AutoTextarea rows={6} value={quickPrompt} onChange={(event) => setQuickPrompt(event.target.value)} placeholder="Например: напиши SEO-статью про ORCA (сайт theorca.pro) — платформа для трейдеров с no-code сканерами и стратегиями. Аудитория — активные трейдеры."/><small>{generatorBrandReady ? <>Профиль бренда «{effectiveBrand.name}» включён — КЛИО учтёт его факты и голос, если задача с ним связана.</> : "Профиль бренда сейчас не используется — включите его выше и заполните основу, если хотите писать в голосе бренда без пересказа задачи."}</small></label>
                  <ModuleSelect label="Объём" value={quickLength} help="Если оставить «Автоматически», КЛИО сама оценит объём по формату и задаче — например, короткий пост для соцсетей или полноценную статью. Если результат обычно выходит не того размера, выберите объём вручную." options={QUICK_LENGTH_OPTIONS} onChange={setQuickLength}/>
                  {quickLength === "custom" && <label className="field custom-length">Свой объём<div><WorkspaceInput type="number" min="300" max="30000" step="100" value={quickCustomLengthInput} onChange={(event) => setQuickManualLength(event.target.value)} onBlur={commitQuickManualLength} inputMode="numeric"/><span>знаков</span></div><small>Укажите от 300 до 30 000 знаков с пробелами</small></label>}
                  {quickError && <p className="generation-error" role="alert">{quickError}</p>}
                  {/* Not blind: only after real generator use (not right after
                      signup) and only while semantics has never been run once —
                      the moment "на глаз" keyword guessing is the actual pattern,
                      not a one-off. */}
                  {workspaceAccount.lifetimeGenerationsUsed >= 3 && semanticMode === "idle" && renderAdviceTip("generator-try-semantics", <>Вижу, вы уже сделали несколько материалов на глаз, без реальных поисковых запросов. Загляните в «Семантика» — я найду формулировки, которые реально ищут по вашей теме, и материалы точнее попадут в спрос.</>)}
                  <button className={`button primary generate generation-action ${quickBusy ? "is-busy" : ""}`} type="button" onClick={() => void generateQuick()} disabled={!workspaceReady || quickBusy || aiConnection !== "connected"}>{quickBusy ? <KlioActivity/> : <Icon name="spark"/>}{quickBusy ? "КЛИО пишет…" : !workspaceReady ? "Загружаю кабинет" : aiConnection !== "connected" ? "Сначала подключите ИИ" : workspaceAccount.generationsRemaining <= 0 ? "Лимит материалов исчерпан" : "Сгенерировать материал"}</button>
                </div>}
                {generatorMode === "advanced" && <>
                <div className="field"><label>Формат</label><div className="format-tabs">{formats.map((item) => <button type="button" className={format === item.id ? "active" : ""} onClick={() => { changeFormat(item.id); if (editorialBrief) setEditorialBrief(null); }} key={item.id}>{item.label}</button>)}</div></div>
                <label className="field">Тема материала<AutoTextarea rows={2} value={topic} onChange={(event) => { setTopic(event.target.value); if (editorialBrief) setEditorialBrief(null); }} /></label>
                <label className="field"><span className="field-label-help">Ключевые слова<HelpTip label="Ключевые слова" text="Разделяйте запросы запятыми или получите их после анализа выдачи."/></span><AutoTextarea value={keywords} onChange={(event) => { setKeywords(event.target.value); if (editorialBrief) setEditorialBrief(null); }} /></label>
                <label className="field generator-accent-field"><span className="field-label-help">Дополнительный акцент<HelpTip label="Дополнительный акцент" text="Здесь можно поправить цель, ракурс, аудиторию, структуру, фактуру и предложенную зацепку из контент-плана. Можно ввести вручную или передать выводы из матрицы."/></span><AutoTextarea rows={3} value={accent} onChange={(event) => { setAccent(event.target.value); if (editorialBrief) setEditorialBrief(null); }} placeholder="Например: раскрыть питание, ограничения и порядок консультации"/>{Boolean((accent.match(/^\s*[•*\-–—]\s+/gm) ?? []).length) && <small>Распознано обязательных редакционных ориентиров: {(accent.match(/^\s*[•*\-–—]\s+/gm) ?? []).length}</small>}</label>
                <div className="field three generator-core-settings">
                  <ModuleSelect label="Авторская позиция" value={authorPosition} help="Позиция задаёт местоимения и дистанцию: тон меняет подачу, но не заменяет голос автора." options={[
                    { value: "brand", label: "От лица бренда" }, { value: "expert", label: "Эксперт" }, { value: "journalist", label: "Журналист" }, { value: "customer", label: "Клиент" }, { value: "neutral", label: "Нейтральная" },
                  ]} onChange={(value) => { setAuthorPosition(value); if (editorialBrief) setEditorialBrief(null); }}/>
                  <ModuleSelect label="Стиль" value={tone} help="Стиль меняет лексику и ритм, но не превращает выбранный формат в другой тип материала." options={styles.map((item) => ({ value: item, label: item }))} onChange={(value) => { setTone(value); if (editorialBrief) setEditorialBrief(null); }}/>
                  <ModuleSelect label="Объём" value={customLength ? "custom" : String(length)} options={[...lengthPresets[format].map((item) => ({ value: String(item.value), label: item.label })), { value: "custom", label: "Свой объём…" }]} onChange={changeLength}/>
                </div>
                {customLength && <label className="field custom-length">Свой объём<div><WorkspaceInput type="number" min="300" max="30000" step="100" value={manualLengthInput} onChange={(event) => setManualLength(event.target.value)} onBlur={commitManualLength} inputMode="numeric"/><span>знаков</span></div><small>Укажите от 300 до 30 000 знаков с пробелами</small></label>}
                <div className="generator-context-card">
                  <div className="generator-context-head"><span className="field-label-help">Дополнительные данные<HelpTip label="Дополнительные данные" text="Отметьте, какие сведения учитывать в материале: профиль бренда, поисковые запросы или выводы анализа конкурентов."/></span><small>Выберите, что добавить к генерации.</small></div>
                  <div className="generator-context-options">
                    <label className={`${generatorBrandReady ? "is-ready" : "is-pending"} ${generatorUseBrand ? "is-checked" : ""}`}>
                      <SiteToggle checked={generatorUseBrand} onChange={(event) => {
                        const checked = event.target.checked;
                        setGeneratorUseBrand(checked);
                        if (checked && !generatorBrandReady) showToast("Чтобы добавить данные бренда, включите и заполните профиль.");
                      }}/>
                      <span><b>Профиль бренда</b><small>{generatorBrandContextDescription}</small></span>
                    </label>
                    <label className={`${generatorSemanticsReady ? "is-ready" : "is-pending"} ${generatorUseSemantics ? "is-checked" : ""}`}>
                      <SiteToggle checked={generatorUseSemantics} onChange={(event) => {
                        const checked = event.target.checked;
                        setGeneratorUseSemantics(checked);
                        if (checked && !generatorSemanticsReady) showToast("Чтобы добавить запросы, подготовьте их и выберите нужные в разделе «Семантика».");
                      }}/>
                      <span><b>Поисковые запросы</b><small>{generatorSemanticsContextDescription}</small></span>
                    </label>
                    <label className={`${generatorCompetitorsReady ? "is-ready" : "is-pending"} ${generatorUseCompetitors ? "is-checked" : ""}`}>
                      <SiteToggle checked={generatorUseCompetitors} onChange={(event) => {
                        const checked = event.target.checked;
                        setGeneratorUseCompetitors(checked);
                        if (checked && !generatorCompetitorsReady) showToast("Чтобы добавить выводы, постройте матрицу и выберите темы в разделе «Анализ конкурентов».");
                      }}/>
                      <span><b>Анализ конкурентов</b><small>{generatorCompetitorsContextDescription}</small></span>
                    </label>
                  </div>
                </div>
                {generationError && <p className="generation-error" role="alert">{generationError}</p>}
                <button className={`button primary generate generation-action ${busy ? "is-busy" : ""}`} type="button" onClick={generate} disabled={!workspaceReady || busy || aiConnection !== "connected"}>{busy ? <KlioActivity/> : <Icon name="spark"/>}{busy ? busySteps[busyStep] : !workspaceReady ? "Загружаю кабинет" : aiConnection !== "connected" ? "Сначала подключите ИИ" : workspaceAccount.generationsRemaining <= 0 ? "Лимит материалов исчерпан" : "Сгенерировать материал"}</button>
                {busy && <>
                  {/* Once the last step lands, this stops being a real
                      progress readout (nothing after it is measured) and
                      switches to a looping sweep so it never sits frozen at
                      a fixed width — a wait that can run past a minute for
                      long articles was reading as hung, not slow. */}
                  <div className={`generation-progress ${busyStep === busySteps.length - 1 ? "is-indeterminate" : ""}`} aria-hidden="true"><i style={busyStep === busySteps.length - 1 ? undefined : { width: `${((busyStep + 1) / busySteps.length) * 100}%` }}/></div>
                  <small className="generation-wait-note">Время подготовки зависит от объёма материала, поиска источников и редакторской проверки.</small>
                </>}
                </>}
              </aside>
              <article className="result-panel" data-result-revision={resultRevealTick} ref={resultPanelRef} aria-hidden={!hasGeneratedResult}>
                <div className="result-head"><div><span className={`status status-${generationMode}`}><i/>{generationMode === "ai" ? "Создано КЛИО" : generationMode === "demo" ? "Сохранённая версия" : aiConnection === "connected" ? "Ожидает генерацию" : "ИИ не подключён"}</span><small>{generatorMode === "quick" && generationMode === "example" ? `${characters.toLocaleString("ru-RU")} знаков с пробелами` : `${characters.toLocaleString("ru-RU")} / ${length.toLocaleString("ru-RU")} знаков с пробелами · ${tone}`}</small></div></div>
                <AutoTextarea className="result-title" rows={1} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Здесь появится заголовок материала" aria-label="Заголовок результата"/>
                <label className="result-subtitle-field"><span>Зацепка статьи</span><AutoTextarea className="result-subtitle" rows={2} value={subtitle} onChange={(event) => setSubtitle(event.target.value)} placeholder="Здесь появится зацепка статьи" aria-label="Подзаголовок или зацепка статьи"/></label>
                <AutoTextarea className={`result-body ${body.trim() ? "" : "is-empty"}`} value={body} onChange={(event) => setBody(event.target.value)} placeholder="Результат появится после генерации. Начните с темы и ключевых слов — дополнительные инструменты можно открыть позже." aria-label="Текст результата"/>
                {/* Right after the generated text, not at the very bottom
                    past the editor note and SEO passport - site owner asked
                    for exactly this once already; the SEO passport fields
                    added afterward pushed these back down below them. */}
                <div className="result-footer"><span>Материал уже сохранён в «Материалы» — вернуться к нему и продолжить редактирование можно в любой момент</span><div className="result-footer-actions">{generatedArchiveId && <button type="button" className="button primary" onClick={() => void saveGeneratedResult()} disabled={!generatedResultDirty || generatedResultSaving}>{generatedResultSaving ? "\u0421\u043e\u0445\u0440\u0430\u043d\u044f\u0435\u043c\u2026" : "\u0421\u043e\u0445\u0440\u0430\u043d\u0438\u0442\u044c \u0438\u0437\u043c\u0435\u043d\u0435\u043d\u0438\u044f"}</button>}<button type="button" className="button ghost" onClick={clearGeneratedResult} disabled={!title && !body}><Icon name="erase"/> Очистить</button><button type="button" className="button ghost" onClick={copyResult} disabled={!title && !body}><Icon name="copy"/> Копировать</button><button type="button" className="button ghost" onClick={() => void openPublicationDraft({ title, body: [subtitle, body].filter(Boolean).join("\n\n"), generationId: generatedArchiveId })} disabled={!title && !body}>В публикацию</button><button type="button" className="button ghost" onClick={() => prepareImageGeneration(generatedArchiveId ? { generationId: generatedArchiveId } : { text: buildArticleImagePrompt(title, subtitle, body) }, buildArticleImagePrompt(title, subtitle, body), title)} disabled={!title && !body}>Создать картинку</button><button type="button" className="button ghost" onClick={() => prepareImageGeneration({ text: buildArticleCarouselSource(title, subtitle, body) }, buildArticleCarouselSource(title, subtitle, body), title, "carousel")} disabled={!title && !body}>Создать карусель</button><button type="button" className="button primary" onClick={sendResultToAdaptation} disabled={!title && !body}>Адаптировать под площадку <Icon name="arrow"/></button></div></div>
                <aside className="editor-note"><span>Комментарий к материалу</span><p>{editorNote || "Служебный комментарий появится после генерации и не попадёт в скопированный текст."}</p><small>Не входит в текст и не копируется</small></aside>
                <div className="seo-passport">
                  <div className="seo-passport-head"><span>SEO‑паспорт</span><small>Служебные поля для публикации</small></div>
                  <label><span className="seo-field-label"><b>SEO‑заголовок</b><small>{metaTitle.length} знаков</small></span><AutoTextarea rows={1} value={metaTitle} onChange={(event) => setMetaTitle(event.target.value)} aria-label="SEO‑заголовок"/><button type="button" className="seo-field-copy" onClick={() => copyPlainText(metaTitle, "SEO‑заголовок")}><Icon name="copy"/> Копировать</button></label>
                  <label><span className="seo-field-label"><b>Описание страницы для поиска</b><small>{metaDescription.length} знаков</small></span><AutoTextarea rows={2} value={metaDescription} onChange={(event) => setMetaDescription(event.target.value)} aria-label="Описание страницы для поиска"/><button type="button" className="seo-field-copy" onClick={() => copyPlainText(metaDescription, "Описание страницы для поиска")}><Icon name="copy"/> Копировать</button></label>
                </div>
              </article>
            </div>
          </section>}

          {activeModule === "content-plan" && <section className="workspace-module content-plan-module" id="content-plan" style={{ display: activeModule === "content-plan" ? undefined : "none" }}>
            <div className="workspace-module-heading tool-heading workspace-module-banner"><div><h2>План статей<span className="klio-mark-dot">.</span><HelpTip label="План статей" text="КЛИО подготовит очередь тем для сайта. Откройте любую тему, проверьте краткий план и одним нажатием отправьте её в генератор."/></h2></div><NoirStage module="content-plan"/></div>
            <div className="content-plan-shell">
              <article className="content-plan-setup kb-bento">
                <div className="kb-tile kb-hero">
                  <div className="kb-tile-head">
                    <span className="kb-label">Основа плана</span>
                    <span className={`status status-${contentPlanMode === "ai" ? "ai" : "example"}`}><i/>{contentPlanMode === "ai" ? "AI‑план" : aiConnection === "connected" ? "Ожидает тему" : "ИИ не подключён"}</span>
                  </div>
                  <h3 className="kb-title field-label-help">КЛИО разложит темы по отдельным статьям<HelpTip label="КЛИО разложит темы по отдельным статьям" text="Если вы пришли из раздела с запросами, КЛИО возьмёт все найденные направления. Каждая будущая статья будет отвечать на один понятный вопрос читателя — без смешения тем."/></h3>
                  <label className="kb-field"><span className="kb-label">Тема или фокус <small>необязательно</small></span><WorkspaceInput value={contentPlanQuery} onChange={(event) => { const next = event.target.value; setContentPlanQuery(next); setContentPlanNeedsRefresh(true); setContentPlanError(""); persistContentPlan({ query: next, needsRefresh: true }); }} placeholder="Оставьте пустым для общего плана по вашему бизнесу" autoComplete="off"/></label>
                  <div className="kb-basis content-plan-basis-actions">
                    <button type="button" className={brandPlanBasisSelected ? "is-active" : ""} aria-pressed={brandPlanBasisSelected} onClick={useBrandForPlan} disabled={!useBrand || !foundationReady}><Icon name="arrow"/> По профилю бренда{brandPlanBasisSelected && <b className="icon-mark" aria-hidden="true"><Check size={14} aria-hidden="true"/></b>}</button>
                    <button type="button" className={semanticPlanBasisSelected ? "is-active" : ""} aria-pressed={semanticPlanBasisSelected} onClick={applyCurrentSemanticsForPlan} disabled={!semanticAnalysisReady} title={semanticAnalysisReady ? undefined : "Сначала найдите запросы в модуле «Семантика»"}><Icon name="arrow"/> Из найденных тем{semanticPlanBasisSelected && <b className="icon-mark" aria-hidden="true"><Check size={14} aria-hidden="true"/></b>}</button>
                    <HelpTip label="Из найденных тем" text={semanticAnalysisReady
                      ? "Нажмите «Из найденных тем», чтобы использовать карту запросов. Без неё КЛИО расширит план вокруг отрасли, задач аудитории и уместных сезонных поводов."
                      : <>Кнопка «Из найденных тем» включится, когда в модуле <button type="button" className="inline-text-link" onClick={() => openModule("semantics")}>«Семантика»</button> будут найдены реальные запросы — оттуда их можно передать сюда. Без них КЛИО расширит план вокруг отрасли, задач аудитории и уместных сезонных поводов.</>}/>
                  </div>
                </div>

                <div className="kb-tile kb-dial" role="group" aria-label="Количество тем">
                  <div className="kb-tile-head"><span className="kb-label">Количество тем</span><span className="kb-unit">макс. 25</span></div>
                  <KbDial value={contentPlanCount} max={25} unit="тем"/>
                  <div className="kb-seg">{[10, 15, 25].map((value) => <button type="button" className={contentPlanCount === value ? "active" : ""} aria-pressed={contentPlanCount === value} onClick={() => { setContentPlanCount(value); setContentPlanNeedsRefresh(true); persistContentPlan({ count: value, needsRefresh: true }); }} key={value}>{value}</button>)}</div>
                </div>

                <div className="kb-tile kb-goal kb-goal-arc">
                  <KbArcPicker label="Для чего план" value={contentPlanGoal}
                    options={CONTENT_PLAN_GOALS.map((goal) => { const GoalIcon = CONTENT_PLAN_GOAL_ICONS[goal.id]; return { id: goal.id, label: goal.label, icon: <GoalIcon size={15}/> }; })}
                    center={(() => { const GoalIcon = CONTENT_PLAN_GOAL_ICONS[contentPlanGoal]; return <GoalIcon size={20}/>; })()}
                    onChange={(id) => { setContentPlanGoal(id); setContentPlanNeedsRefresh(true); persistContentPlan({ goal: id, needsRefresh: true }); }}/>
                  <div className="kb-goal-read">
                    <div className="kb-tile-head"><span className="kb-label">Для чего план</span><span className="kb-chip"><i/>{contentPlanCount} тем</span></div>
                    <b className="kb-goal-title">{CONTENT_PLAN_GOALS.find((goal) => goal.id === contentPlanGoal)?.label}</b>
                    <small className="kb-hint">{CONTENT_PLAN_GOALS.find((goal) => goal.id === contentPlanGoal)?.hint}</small>
                    <KbDots count={contentPlanCount}/>
                    <span className="kb-axis" aria-hidden="true"><small>тема 1</small><small>тема {contentPlanCount}</small></span>
                  </div>
                </div>

                <div className={`kb-tile kb-signal ${contentPlanNewsAware ? "is-on" : ""}`}>
                  <div className="kb-tile-head"><span className="kb-label">Новости отрасли</span><KbSignal on={contentPlanNewsAware}/></div>
                  <b className="kb-big">{contentPlanNewsAware ? "Вкл" : "Выкл"}<small>{contentPlanNewsAware ? "свежие поводы" : "общие темы"}</small></b>
                  <div className="kb-signal-foot">
                    <label className="content-plan-news-toggle kb-toggle"><SiteToggle checked={contentPlanNewsAware} onChange={(event) => { setContentPlanNewsAware(event.target.checked); setContentPlanNeedsRefresh(true); }}/><span>Учитывать новости</span></label>
                    <HelpTip label="Актуальные новости" text="КЛИО сместит акцент плана на свежие отраслевые изменения, тренды и вопросы аудитории вместо общих тем — часть заголовков будет привязана к тому, что происходит в отрасли прямо сейчас."/>
                  </div>
                </div>

                {(() => {
                  const precision = 1 + (contentPlanQuery.trim() ? 1 : 0) + (brandPlanBasisSelected || semanticPlanBasisSelected ? 1 : 0);
                  return <div className="kb-tile kb-run">
                    <KbGauge value={precision} max={3} caption={<>{precision}<small>/3</small></>}/>
                    <div className="kb-run-copy">
                      <div className="kb-tile-head"><span className="kb-label">Точность плана</span></div>
                      <b>{precision === 3 ? "Точный план" : precision === 2 ? "План с акцентом" : "Общий план"}</b>
                      <small className="kb-hint">{precision === 3 ? "Тема и основа заданы — КЛИО сфокусирует каждую статью." : !contentPlanQuery.trim() ? "Укажите тему или фокус — КЛИО сделает акцент именно на нём." : "Выберите основу: профиль бренда или найденные темы."}</small>
                    </div>
                    <button className={`button primary large generation-action ${contentPlanBusy ? "is-busy" : ""}`} type="button" onClick={buildContentPlan} disabled={contentPlanBusy || aiConnection !== "connected"}><Icon name="spark"/>{contentPlanBusy ? "Собираю систему…" : aiConnection !== "connected" ? "Сначала подключите ИИ" : workspaceAccount.researchRemaining <= 0 ? "Лимит исследований исчерпан" : contentPlanResult.items.length ? "Обновить контент‑план" : "Собрать контент‑план"}<span className="kb-go" aria-hidden="true"><ArrowUpRight size={16}/></span></button>
                    {contentPlanBusy && <small className="generation-wait-note">План собирается в фоне. Можно продолжать работу — результат появится здесь автоматически.</small>}
                    {contentPlanError && <p className="generation-error" role="alert">{contentPlanError}</p>}
                  </div>;
                })()}
              </article>

              {contentPlanResult.items.length ? <>
                <div className={`content-plan-summary ${contentPlanNeedsRefresh ? "needs-refresh" : ""}`}>
                  <article><span className="kb-mini" aria-hidden="true"><KbDots count={Math.min(25, contentPlanResult.items.length)}/></span><span>Темы</span><b>{contentPlanResult.items.length}</b><small>без дублей заголовков</small></article>
                  <article><span className="kb-mini" aria-hidden="true"><KbOrbit count={contentPlanResult.clusters.length}/></span><span>Смысловые группы</span><b>{contentPlanResult.clusters.length}</b><small>разные задачи читателя</small></article>
                  <article><span className="kb-mini" aria-hidden="true"><KbGauge value={contentPlanProgress.working} max={Math.max(1, contentPlanResult.items.length)}/></span><span>В работе</span><b>{contentPlanProgress.working}</b><small>переданы в генератор</small></article>
                  <article><span className="kb-mini" aria-hidden="true"><KbGauge value={contentPlanProgress.ready} max={Math.max(1, contentPlanResult.items.length)}/></span><span>Готово</span><b>{contentPlanProgress.ready}</b><small>отмечено редактором</small></article>
                </div>

                {contentPlanArchiveStatus && <div className={`content-plan-save-status status-${contentPlanArchiveStatus}`} role="status" aria-live="polite">
                  <span>{contentPlanArchiveStatus === "saving" ? "Сохраняю план в «Материалы»…" : contentPlanArchiveStatus === "saved" ? "План автоматически сохранён в «Материалы»." : contentPlanArchiveStatus === "modified" ? "В плане есть изменения. Сохраните новую версию в «Материалы»." : contentPlanArchiveStatus === "needs-brand" ? "План готов. Выберите бренд, чтобы сохранить его в «Материалы»." : "План готов, но сохранить его не удалось."}</span>
                  {contentPlanArchiveStatus === "failed" && <button type="button" onClick={() => void saveModuleMaterial("content_plan")} disabled={materialSavingType === "content_plan"}>{materialSavingType === "content_plan" ? "Сохраняю…" : "Повторить сохранение"}</button>}
                </div>}

                {/* Right above the (often long, 10-25 item) list so it's seen
                    immediately after the plan appears, not after scrolling
                    past every item — see renderAdviceTip. */}
                {brandProfileFillRatio(effectiveBrand) < 50 && renderAdviceTip("content-plan-brand-thin", <>Вижу, что профиль бренда заполнен пока не полностью — мне сложнее подбирать точные и разные темы. Заполните его подробнее (вручную или через «Заполнить по сайту с КЛИО» в разделе «Профиль бренда») — и я соберу план точнее.</>)}
                {/* Not blind: only once the person has actually started curating the
                    plan (moved at least one item into work or marked it done) — that's
                    the point where knowing "replace just the selected ones" is actually
                    relevant, not a guess shown to everyone regardless of behavior. */}
                {contentPlanProgress.working + contentPlanProgress.ready > 0 && renderAdviceTip("content-plan-regenerate-selected", <>Вижу, вы уже взяли часть тем в работу. Если какие-то не подошли — отметьте их «Выбрать» ниже и нажмите «Заменить выбранные»: я подберу другие варианты, а остальной план не трону.</>)}

                <div className="content-plan-deck-intro"><b>От идеи — к материалу.</b><span>Прокручивайте: темы раскрываются по очереди. Нажмите на название, чтобы открыть вручную.</span></div>
                <ContentPlanDeck>
                  {contentPlanResult.items.map((item) => {
                    const originalIndex = contentPlanResult.items.findIndex((candidate) => candidate.id === item.id);
                    const expanded = expandedPlanItem === item.id;
                    const statusClass = item.status === "Готово" ? "done" : item.status === "В работе" ? "work" : "plan";
                    return <article className={`content-plan-item status-${statusClass} ${expanded ? "is-expanded" : ""}`} key={item.id}>
                      <div className="content-plan-item-main">
                        <label className={`content-plan-select ${selectedPlanItemIds.includes(item.id) ? "is-selected" : ""}`}><WorkspaceInput type="checkbox" checked={selectedPlanItemIds.includes(item.id)} onChange={() => togglePlanItemSelection(item.id)}/><i className="icon-mark" aria-hidden="true">{selectedPlanItemIds.includes(item.id) && <Check size={14} aria-hidden="true"/>}</i><span>Выбрать</span></label>
                        <span className="content-plan-index">{String(originalIndex + 1).padStart(2, "0")}</span>
                        <div className="content-plan-item-copy">
                          <div><span>{item.cluster}</span><i>{item.format}</i><i>{item.pillar}</i><i>{item.intent}</i><i>{item.stage}</i><em className={`priority-${item.priority === "Высокий" ? "high" : item.priority === "Средний" ? "medium" : "extra"}`}>{item.priority}</em></div>
                          <h3><button type="button" data-topic-toggle aria-expanded={false} aria-controls={`topic-preview-${item.id}`}>{item.title}<span aria-hidden="true">↗</span></button></h3>
                          <p><span>Основной запрос</span><b>{item.primaryKeyword}</b></p>
                        </div>
                        <div className={`content-plan-status status-${statusClass}`}><ModuleSelect variant="topic-status" label="Статус" value={item.status} options={CONTENT_PLAN_STATUS_OPTIONS} onChange={(value) => updateContentPlanStatus(item.id, value as ContentPlanStatus)}/></div>
                        <div className="content-plan-item-actions"><button type="button" onClick={() => setExpandedPlanItem(expanded ? null : item.id)}>{expanded ? "Скрыть детали" : "Показать детали"}</button><button type="button" onClick={() => sendPlanItemToGenerator(item)}>В генератор <Icon name="arrow"/></button></div>
                      </div>
                      <div className="content-plan-focus" id={`topic-preview-${item.id}`}><div className="content-plan-focus-inner">
                        <div className="topic-direction"><span>Редакционный ракурс</span><p>{item.angle}</p><small>{item.objective}</small><div className="topic-keywords">{item.lsi.slice(0, 3).map(phrase => <i key={phrase}>{phrase}</i>)}</div></div>
                        <div className="topic-outline"><span>Внутри материала</span><ol>{item.structure.slice(0, 4).map((text, index) => <li key={index}><i>{String(index + 1).padStart(2, "0")}</i>{text}</li>)}</ol></div>
                      </div></div>
                      {expanded && <div className="content-plan-brief">
                        <div className="content-plan-strategy"><section><span>Редакционный ракурс</span><p>{item.angle}</p></section><section><span>Коммуникационная цель</span><p>{item.objective}</p></section><section><span>Следующий шаг</span><p>{item.cta || "Определяется редактором"}</p></section></div>
                        <div className="content-plan-seo"><label><span className="seo-field-label"><b>Зацепка статьи</b></span><p>{item.subtitle || "Будет создана при подготовке материала"}</p><button type="button" className="seo-field-copy" onClick={() => copyPlainText(item.subtitle, "Зацепка статьи")}><Icon name="copy"/> Копировать</button></label><label><span className="seo-field-label"><b>SEO‑заголовок</b><small>{item.metaTitle.length} знаков</small></span><p>{item.metaTitle}</p><button type="button" className="seo-field-copy" onClick={() => copyPlainText(item.metaTitle, "SEO‑заголовок")}><Icon name="copy"/> Копировать</button></label><label><span className="seo-field-label"><b>Описание страницы для поиска</b><small>{item.metaDescription.length} знаков</small></span><p>{item.metaDescription}</p><button type="button" className="seo-field-copy" onClick={() => copyPlainText(item.metaDescription, "Описание страницы для поиска")}><Icon name="copy"/> Копировать</button></label></div>
                        <div className="content-plan-brief-grid"><section><span>Дополнительные поисковые фразы</span><div>{item.lsi.map((phrase) => <i key={phrase}>{phrase}</i>)}</div></section><section><span>Для кого материал</span><p>{item.audience}</p></section><section><span>План материала</span><ol>{item.structure.map((part, index) => <li key={part}><i>{index + 1}</i>{part}</li>)}</ol></section><section><span>Что проверить перед публикацией</span><div>{item.evidenceNeeded.length ? item.evidenceNeeded.map((source) => <i key={source}>{source}</i>) : <p>Дополнительные факты не требуются.</p>}</div></section><section><span>Откуда взята тема</span><div>{item.sources.map((source) => <i key={source}>{source}</i>)}</div></section></div>
                      </div>}
                    </article>;
                  })}
                </ContentPlanDeck>

                <div className="content-plan-actions">
                  <div className="content-plan-toolbar-actions">
                    <button type="button" className="button ghost" onClick={() => void saveModuleMaterial("content_plan")} disabled={contentPlanBusy || materialSavingType !== null}>{materialSavingType === "content_plan" ? "Сохраняю…" : moduleMaterialSources.content_plan ? "Сохранить новую версию" : "Сохранить в материалы"}</button>
                    {moduleMaterialSources.content_plan && <button type="button" className="button ghost" onClick={() => void saveModuleMaterial("content_plan", "copy")} disabled={contentPlanBusy || materialSavingType !== null}>Копия</button>}
                    <button type="button" className="button ghost" onClick={exportContentPlan}><Icon name="arrow"/> Скачать план (CSV)</button>
                  </div>
                  <div className="content-plan-selection-bar">
                    <span>{selectedPlanItemIds.length > 0 ? <><b>Выбрано: {selectedPlanItemIds.length}</b><small>Остальные темы и их статусы не изменятся</small></> : <small>Отметьте темы «Выбрать», чтобы заменить их на другие</small>}</span>
                    <div>
                      <button type="button" className="button ghost" onClick={() => { setSelectedPlanItemIds([]); setPlanReplacements([]); setPlanReplacementOpen(false); }} disabled={!selectedPlanItemIds.length}>Снять выбор</button>
                      <button type="button" className="button primary" onClick={() => setPlanReplacementOpen(true)} disabled={!selectedPlanItemIds.length}>Заменить выбранные</button>
                    </div>
                  </div>
                </div>

                {planReplacementOpen && <section className="content-plan-replacement" aria-label="Замена выбранных тем">
                  <div className="content-plan-replacement-head"><div><span>Точечная замена</span><h3>Новые варианты только для выбранных тем</h3><p>Один запрос заменяет до пяти тем и расходует одно редакторское действие.</p></div><button type="button" className="icon-only-button" onClick={() => { setPlanReplacementOpen(false); setPlanReplacements([]); setPlanReplacementError(""); }} aria-label="Закрыть замену"><X size={18} aria-hidden="true"/></button></div>
                  <div className="content-plan-replacement-options"><span>Что изменить</span><div>{["Другой ракурс", "Исключить похожие темы", "Более продающая тема", "Другой формат"].map((option) => <button type="button" className={planReplacementPreference === option ? "active" : ""} onClick={() => setPlanReplacementPreference(option)} key={option}>{option}</button>)}</div></div>
                  <label className="content-plan-replacement-comment"><span>Дополнительное пожелание · необязательно</span><AutoTextarea rows={2} value={planReplacementComment} onChange={(event) => setPlanReplacementComment(event.target.value)} placeholder="Например: больше практических тем для аудитории 45+"/></label>
                  {planReplacementError && <p className="generation-error" role="alert">{planReplacementError}</p>}
                  <button className="button primary" type="button" onClick={() => void requestPlanReplacements()} disabled={planReplacementBusy}>{planReplacementBusy ? "Подбираю варианты…" : workspaceAccount.editorActionsRemaining <= 0 ? "Лимит AI‑редактуры исчерпан" : `Предложить замену для ${selectedPlanItemIds.length} ${selectedPlanItemIds.length === 1 ? "темы" : "тем"}`}</button>
                  {planReplacements.length > 0 && <div className="content-plan-replacement-groups">{planReplacements.map((group) => {
                    const source = contentPlanResult.items.find((item) => item.id === group.sourceId);
                    return <article key={group.sourceId}><div><span>Исходная тема</span><h4>{source?.title}</h4><button type="button" onClick={() => keepOriginalPlanItem(group.sourceId)}>Оставить исходную</button></div><div>{group.alternatives.map((alternative) => <button type="button" onClick={() => applyPlanReplacement(group.sourceId, alternative)} key={alternative.id}><span>{alternative.format} · {alternative.intent}</span><b>{alternative.title}</b><small>{alternative.angle}</small><em>Выбрать вариант <Icon name="arrow"/></em></button>)}</div></article>;
                  })}</div>}
                </section>}
              </> : <div className="content-plan-empty"><i>25</i><div><span>Контент‑стратегия</span><h3>Одна тема превращается в управляемую очередь</h3><p>AI‑стратег разведёт интенты, этапы воронки и форматы, подготовит SEO‑заголовок, метаописание, основной запрос, поддерживающую семантику, цель, фактуру и структуру. Любую строку можно передать в генератор одним действием.</p></div></div>}
            </div>
          </section>}

          {activeModule === "adaptation" && <section className="workspace-module adaptation-module klio-text-desk" id="adaptation" style={{ display: activeModule === "adaptation" ? undefined : "none" }}>
            <div className="workspace-module-heading tool-heading workspace-module-banner"><div><span>Самостоятельный инструмент · по желанию</span><h2>Редакторы КЛИО<span className="klio-mark-dot">.</span><HelpTip label="Редакторы КЛИО" text="15 режимов для готового текста: вычитка, ясность, углубление темы, пересборка, SEO, соцсети, реклама, адаптация под голос бренда и смена интонации."/></h2></div><NoirStage module="adaptation"/></div>
            <div className="adaptation-shell">
              <article className="adaptation-input-card">
                <div className="adaptation-card-head"><div><span>01 / Ваш текст</span><h3 className="field-label-help">Дайте словам новую форму<HelpTip label="Вставьте готовый текст" text="Поле увеличивается вместе с текстом, а для длинного материала включает внутреннюю прокрутку. Исходник не перезаписывается."/></h3></div><b>{adaptationSource.trim().length.toLocaleString("ru-RU")} знаков</b></div>
                <label className="adaptation-source-field"><AutoTextarea aria-label="Исходный текст для редактуры" className="adaptation-source-textarea" rows={10} value={adaptationSource} onChange={(event) => setAdaptationSource(event.target.value)} placeholder="Вставьте статью, пост, описание услуги или другой готовый материал…"/></label>

                <details className="text-desk-settings"><summary>Уточнения к тексту <span className="icon-mark" aria-hidden="true"><Plus size={14} aria-hidden="true"/></span></summary>
                <label className="adaptation-field"><span>Ключевые фразы <small>необязательно</small></span><AutoTextarea rows={2} value={adaptationKeywords} onChange={(event) => setAdaptationKeywords(event.target.value)} placeholder="Например: санаторий в Карелии, восстановление"/></label>
                <label className="adaptation-field"><span>Комментарий редактору <small>необязательно</small></span><AutoTextarea rows={2} value={adaptationInstructions} onChange={(event) => setAdaptationInstructions(event.target.value)} placeholder="Что важно сохранить, убрать или подчеркнуть"/></label>

                </details>

                <div className="adaptation-task"><span>Выберите режим КЛИО</span><div className="adaptation-goals">{adaptationGoals.map((item) => {
                  const active = adaptationGoal === item.id;
                  return <article className={active ? "active" : ""} key={item.id}>
                    <button type="button" className={active ? "active" : ""} onClick={() => { setAdaptationGoal(item.id); setAdaptationResult(null); setAdaptationMode("example"); }} aria-pressed={active}><i className="icon-mark" aria-hidden="true">{active && <Check size={12} aria-hidden="true"/>}</i><span><b>{item.label}</b><small className="editor-mode-description">{item.detail}</small></span></button><HelpTip label={item.label} text={item.detail}/>
                  </article>;
                })}</div></div>

                <div className="editor-tone-picker"><span>Интонация результата</span><div>{styles.map((item) => <button type="button" className={adaptationTone === item ? "active" : ""} onClick={() => { setAdaptationTone(item); setAdaptationResult(null); setAdaptationMode("example"); }} key={item}>{item}</button>)}</div></div>

                <label className="adaptation-brand-switch"><WorkspaceInput type="checkbox" checked={useBrand} onChange={(event) => setUseBrand(event.target.checked)}/><i/><span><b>Использовать профиль бренда</b><small>Можно отключить и работать только с исходным текстом</small></span></label>
                {!useBrand && adaptationSource.trim().length > 0 && brandProfileFillRatio(effectiveBrand) >= 50 && renderAdviceTip("adaptation-use-brand", <>Вижу, профиль бренда неплохо заполнен, но сейчас он выключен — включите его, и я буду держать ваш голос и факты при редактуре, а не просто менять форму текста.</>)}
                {adaptationError && <p className="generation-error" role="alert">{adaptationError}</p>}
                <button className={`button primary large adaptation-submit ${adaptationBusy ? "is-busy" : ""}`} type="button" onClick={adaptText} disabled={adaptationBusy || aiConnection !== "connected"}><Icon name="edit"/>{adaptationBusy ? "КЛИО редактирует…" : aiConnection !== "connected" ? "Сначала подключите ИИ" : workspaceAccount.editorActionsRemaining <= 0 ? "Лимит AI‑редактуры исчерпан" : `Запустить «${activeAdaptationPlan.title}»`}</button>
                <small className="adaptation-quota-note">Один запуск расходует одно редакторское действие. Ручное редактирование и копирование бесплатны.</small>
              </article>

              <article className={`adaptation-result-card ${adaptationResult ? "has-result" : "is-empty"}`}>
                <div className="adaptation-result-head"><div><span className={`status status-${adaptationMode}`}><i/>{adaptationMode === "ai" ? activeAdaptationPlan.title : adaptationMode === "demo" ? "Сохранённая версия" : aiConnection === "connected" ? "Ожидает исходник" : "ИИ не подключён"}</span><small>{adaptationResult ? `${adaptationResult.body.trim().length.toLocaleString("ru-RU")} знаков с пробелами · ${adaptationTone}` : "результат появится здесь"}</small></div></div>
                {adaptationResult ? <>
                  <KlioRevisionCompare before={adaptationSource} after={adaptationResult.body}/>
                  <AutoTextarea className="adaptation-result-title" rows={1} value={adaptationResult.title} onChange={(event) => setAdaptationResult((current) => current ? { ...current, title: event.target.value } : current)} aria-label="Заголовок адаптированного текста"/>
                  <AutoTextarea className="adaptation-result-body" value={adaptationResult.body} onChange={(event) => setAdaptationResult((current) => current ? { ...current, body: event.target.value } : current)} aria-label="Адаптированный текст"/>
                  <div className="adaptation-seo-fields"><label><span className="seo-field-label"><b>SEO‑заголовок</b></span><AutoTextarea rows={1} value={adaptationResult.metaTitle} onChange={(event) => setAdaptationResult((current) => current ? { ...current, metaTitle: event.target.value } : current)}/><button type="button" className="seo-field-copy" onClick={() => copyPlainText(adaptationResult.metaTitle, "SEO‑заголовок")}><Icon name="copy"/> Копировать</button></label><label><span className="seo-field-label"><b>Метаописание</b></span><AutoTextarea rows={2} value={adaptationResult.metaDescription} onChange={(event) => setAdaptationResult((current) => current ? { ...current, metaDescription: event.target.value } : current)}/><button type="button" className="seo-field-copy" onClick={() => copyPlainText(adaptationResult.metaDescription, "Метаописание")}><Icon name="copy"/> Копировать</button></label></div>
                  <aside className="adaptation-changes"><span>Что изменено</span><div>{adaptationResult.changes.map((item) => <p key={item}><i className="icon-mark" aria-hidden="true"><Check size={14} aria-hidden="true"/></i>{item}</p>)}</div></aside>
                  <div className="adaptation-result-footer"><span>Новая версия автоматически сохранена в «Материалы»</span><div><button type="button" className="button ghost" onClick={copyAdaptation}><Icon name="copy"/> Копировать</button><button type="button" className="button ghost" onClick={() => void openPublicationDraft({ title: adaptationResult.title, body: [adaptationResult.subtitle, adaptationResult.body].filter(Boolean).join("\n\n"), generationId: generatedArchiveId })}>В публикацию</button><button type="button" className="button ghost" onClick={() => prepareImageGeneration(generatedArchiveId ? { generationId: generatedArchiveId } : { text: buildArticleImagePrompt(adaptationResult.title, adaptationResult.subtitle, adaptationResult.body) }, buildArticleImagePrompt(adaptationResult.title, adaptationResult.subtitle, adaptationResult.body), adaptationResult.title)}>Создать картинку</button><button type="button" className="button ghost" onClick={() => prepareImageGeneration({ text: buildArticleCarouselSource(adaptationResult.title, adaptationResult.subtitle, adaptationResult.body) }, buildArticleCarouselSource(adaptationResult.title, adaptationResult.subtitle, adaptationResult.body), adaptationResult.title, "carousel")}>Создать карусель</button></div></div>
                </> : <KlioTextManuscript source={adaptationSource} plan={activeAdaptationPlan} busy={adaptationBusy}/> }
              </article>
            </div>
          </section>}

          {activeModule === "publications" && <section className="workspace-module publications-module" id="publications" style={{ display: activeModule === "publications" ? undefined : "none" }}>
            <div className="workspace-module-heading tool-heading workspace-module-banner">
              <div><h2>Публикации<span className="klio-mark-dot">.</span><HelpTip label="Публикации" text="Ставьте готовый материал в календарь на нужную дату, время и канал — публикация уходит в VK и Telegram прямо из КЛИО. Выберите день, чтобы открыть его план. Дни можно листать стрелками, свайпом или горизонтальным жестом тачпада. Telegram поддерживает текст и изображения; VK — текст и изображения как документ, а после подключения фото — как фотографию."/></h2></div>
            <NoirStage module="publications"/></div>

            {!activeBrandId ? <p className="publications-empty-note">Сначала выберите или создайте бренд слева — каналы и календарь публикаций привязаны к нему.</p> : <>
              {pubChannels.length === 0 && workspaceAccount.lifetimeGenerationsUsed > 0 && renderAdviceTip("publications-connect-channel", <>У вас уже есть готовые материалы, а канал ещё не подключён — нажмите «+ Подключить канал» ниже, и я смогу ставить публикации в календарь прямо в VK или Telegram.</>)}
              <div className="publications-channels-bar">
                <div className="publications-channels-list">
                  {pubChannels.map((channel) => <span className={`publications-channel-chip publications-channel-chip-${channel.platform}`} key={channel.id}>
                    {channel.avatarUrl ? <Image unoptimized width={28} height={28} src={channel.avatarUrl} alt=""/> : <i>{channel.platform === "vk" ? "VK" : "TG"}</i>}
                    <b>{channel.label}</b>
                    {channel.platform === "vk" && (channel.vkPhotoReady
                      ? <em className="publications-channel-chip-photo" title="Изображения публикуются как настоящие фото VK">фото <span className="icon-mark" aria-hidden="true"><Check size={12} aria-hidden="true"/></span></em>
                      : <a className="publications-channel-chip-photo-connect" href={`/api/auth/vk/publish/start?channelId=${encodeURIComponent(channel.id)}`} title="Войти через VK, чтобы изображения публиковались как настоящие фото, а не документы">+ фото</a>)}
                    <button type="button" className="icon-only-button" onClick={() => void removePubChannel(channel.id, channel.label)} aria-label={`Отключить канал «${channel.label}»`}><X size={12} aria-hidden="true"/></button>
                  </span>)}
                  <span className="publications-channel-limit">{pubChannels.length} из {pubChannelLimit} {pubChannelLimit === 1 ? "канала" : "каналов"} на тарифе «{workspaceAccount.planName}»</span>
                </div>
                <button type="button" className="button ghost" onClick={() => setPubChannelModalOpen(true)} disabled={pubChannels.length >= pubChannelLimit}>+ Подключить канал</button>
              </div>

              {<>
                {pubError && <p className="generation-error" role="alert">{pubError}</p>}
                <DialoguePublicationCalendar days={pubGridDays} cursor={pubCursor} items={pubItems} selectedKey={pubSelectedDayKey} view={pubView} loading={pubLoading}
                  onSelect={setPubSelectedDayKey} onView={setPubView}
                  onNavigateDay={day => {
                    // Explicit day navigation retains its selection while loading a new period.
                    pubSelectionCursorRef.current = day;
                    pubSelectionViewRef.current = pubView;
                    setPubCursor(day);
                    setPubSelectedDayKey(localDayKey(day));
                  }}
                  onPrevious={() => setPubCursor(current => pubView === "week" ? addDays(current, -7) : addMonths(current, -1))}
                  onNext={() => setPubCursor(current => pubView === "week" ? addDays(current, 7) : addMonths(current, 1))}
                  onToday={() => setPubCursor(new Date())} onEdit={openPubEditor} onMove={movePublicationToDay}
                  onPointerStart={handlePublicationPointerDown} onPointerMove={handlePublicationPointerMove} onPointerEnd={handlePublicationPointerUp} onPointerCancel={handlePublicationPointerCancel}
                  movingDay={pubDropDayKey} isClickSuppressed={() => pubSuppressClickRef.current}/>
              </>}
            </>}
          </section>}
        </section>
      </div>
      {toast && <div className="toast" role="status"><Icon name="check"/><span>{toast}</span></div>}
    </main></BufferedWorkspaceInput>;
  }

  return <main className={`site-shell landing-editorial ${intro ? "intro-active" : ""}`}>
    <noindex className="search-excluded">
    <div className={`cover-intro ${intro ? "is-open" : "is-gone"}`} aria-hidden={!intro}>
      <div className="cover-shine"/><div className="cover-orbit orbit-one"/><div className="cover-orbit orbit-two"/>
      <div className="issue-line"><span>Цифровая редакция</span><span>№ 01 · 2026</span></div>
      <div className="intro-center"><div className="intro-title"><span>К</span><span>Л</span><span>И</span><span>О</span><span className="intro-title-dot" aria-hidden="true">.</span></div><p>Смысл. Стиль. Результат.</p></div>
      <button type="button" onClick={() => setIntro(false)}>Открыть редакцию <Icon name="arrow"/></button>
      <div className="intro-progress"><i/></div>
    </div>
    </noindex>

    <noindex className="search-excluded">
    <header className="site-header">
      <a className="wordmark" href="#top" aria-label="КЛИО — на главную"><Brand/></a>
      <nav><a href="#legend">О КЛИО</a><a href="#audience">Для кого</a><a href="#modules">Как работает</a><a href="#cases">Примеры задач</a><a href="#plan">Контент‑план</a><a href="#pricing">Тарифы</a><a href="#faq">FAQ</a></nav>
      <div>
        <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label={theme === "dark" ? "Включить светлую тему" : "Включить тёмную тему"} title={theme === "dark" ? "Включить светлую тему" : "Включить тёмную тему"}><Icon name={theme === "dark" ? "sun" : "moon"}/></button>
        <a className="telegram-header-link" href="https://t.me/kliopress" target="_blank" rel="noreferrer" aria-label="Telegram КЛИО"><Icon name="telegram"/><span className="telegram-header-link-text">Telegram КЛИО</span></a><Link className="button ghost" href="/login">Войти</Link><Link className="button primary" href="/signup">Попробовать</Link>
      </div>
    </header>
    </noindex>

    <section className="hero" id="top">
      <div className="hero-mast"><span>Интеллектуальная платформа контента</span></div>
      <div className="hero-layout">
        <div className="hero-copy">
          <h1>Слова,<br/><em>которые видят<span className="klio-mark-dot">.</span></em></h1>
          <p className="hero-lead">КЛИО — цифровая редакция для брендов: помогает находить темы, готовить SEO‑статьи, посты и рекламу, учитывать голос бренда и планировать публикации.</p>
          <div className="hero-actions"><Link className="button primary large" href="/workspace">Открыть редакцию <Icon name="arrow"/></Link><a className="telegram-cta" href="https://t.me/kliopress" target="_blank" rel="noreferrer">Подписаться на Telegram КЛИО</a><a href="#modules" className="text-link">Листать выпуск ↓</a></div>
        </div>
        <div className="hero-visual editorial-hero-board">
          <div className="editorial-board-top"><span>КЛИО / ВАША РЕДАКЦИЯ</span><span>От идеи до публикации ↗</span></div>
          <div className="editorial-cover"><span>Голос вашего бренда</span><div className="editorial-asterisk" aria-hidden="true"><KlioKMark/></div><h2>Есть идея.<br/>Будет история<span>.</span></h2><small>Тексты с характером. Контент со смыслом.</small></div>
          <div className="editorial-board-notes"><div><span>01 / ОСНОВА</span><b>Ваш бренд.<br/>Ваш голос.</b><small>Узнаваемо в каждом тексте</small></div><div><span>02 / РЕЗУЛЬТАТ</span><b>Готово<br/>к публикации ↗</b><small>Текст, визуал и нужный формат</small></div></div>
        </div>
      </div>
      <div className="scroll-cue"><i/> Листайте, чтобы открыть выпуск</div>
    </section>

    <div className="marquee"><div className="marquee-track"><MarqueeGroup/><MarqueeGroup hidden/></div></div>

    <section className="legend section" id="legend">
      <div className="section-heading legend-heading">
        <div><p className="kicker">КЛИО / Легенда бренда</p><h2>Воспеваем бренды<br/><em>языком цифровой эпохи<span className="klio-mark-dot">.</span></em></h2></div>
        <p>Муза Клио сохраняла истории и прославляла достойное. Мы перенесли эту идею в digital: КЛИО создаёт контент, который раскрывает ценность бренда, усиливает его голос и помогает быть заметнее.</p>
      </div>
      <div className="legend-body">
        <p><strong>КЛИО — цифровая редакция для брендов.</strong> В древнегреческой мифологии Клио — муза, которая сохраняла значимые истории и воспевала достойные деяния. Мы переосмыслили эту идею для цифровой эпохи: КЛИО помогает брендам находить правильные слова, рассказывать о себе убедительно и становиться заметнее. Через статьи, социальные сети, SEO и рекламные тексты КЛИО превращает факты, преимущества и идеи бренда в контент, который формирует образ, привлекает аудиторию и работает на продвижение.</p>
      </div>
    </section>

    <section className="social-content section" id="social-content">
      <div className="section-heading social-content-heading">
        <div><p className="kicker">КЛИО / Контент для соцсетей</p><h2>Две кнопки.<br/><em>И пост готов<span className="klio-mark-dot">.</span></em></h2></div>
        <p>Нужно регулярно публиковаться? КЛИО придумает тему, напишет пост, сгенерирует картинку и поставит публикацию в очередь — без долгих брифов и лишней рутины.</p>
      </div>
      <div className="social-content-showcase">
        <div className="social-content-copy">
          <p className="social-content-lead">Минимум времени на контент — максимум свободы для бизнеса и других задач.</p>
          <ol className="social-content-steps">
            <li><b>01</b><div><strong>Задайте направление</strong><span>Одной фразой расскажите, о чём хотите рассказать аудитории.</span></div></li>
            <li><b>02</b><div><strong>КЛИО соберёт контент</strong><span>Тема, текст и визуал будут готовы в одном рабочем сценарии.</span></div></li>
            <li><b>03</b><div><strong>Нажмите «Опубликовать»</strong><span>Поставьте пост в календарь Telegram или VK на удобное время.</span></div></li>
          </ol>
          <div className="social-content-actions"><Link className="button primary" href="/workspace#generator">Создать пост <Icon name="arrow"/></Link><Link className="button social-content-secondary" href="/workspace#publications">Открыть календарь <Icon name="arrow"/></Link></div>
        </div>
        <div className="social-content-board" aria-label="Пример подготовки публикации для соцсетей">
          <div className="social-content-board-head"><span><i/>Соцсети / новый выпуск</span><b>готово к публикации</b></div>
          <div className="social-post-card">
            <div className="social-post-card-top"><span className="social-post-platform">TG</span><span>Сегодня · 10:00</span><i className="icon-mark" aria-hidden="true"><Check size={14} aria-hidden="true"/></i></div>
            <h3>Как оставаться на виду, когда у бизнеса много задач</h3>
            <p>КЛИО превращает одну идею в понятный пост, который можно сразу отправить аудитории.</p>
            <div className="social-post-image"><span>Визуал<br/>готов</span><i>✦</i></div>
            <div className="social-post-tags"><span>Текст</span><span>Картинка</span><span>Публикация</span></div>
          </div>
          <div className="social-content-board-foot"><span>1 задача</span><b>→</b><span>готовый пост</span><b>→</b><span>в календаре</span></div>
        </div>
      </div>
    </section>

    <section className="audience section" id="audience">
      <div className="section-heading audience-heading"><div><p className="kicker">КЛИО / Для кого</p><h2>Одна редакция.<br/><em>Разные задачи роста<span className="klio-mark-dot">.</span></em></h2></div><p>Площадка подстраивается под ваш рабочий процесс: от первого экспертного материала до поточного производства контента для нескольких клиентов.</p></div>
      <div className="audience-grid">{audiences.map((item) => <article key={item.number}><span className="audience-number">{item.number}</span><div><h3>{item.title}</h3><p>{item.text}</p></div><strong>{item.result}</strong></article>)}</div>
    </section>

    <section className="showcase section" id="product">
      <div className="section-heading showcase-heading"><div><p className="kicker">Глава 01 / Образец редакции</p><h2>Так выглядит текст,<br/><em>готовый к публикации<span className="klio-mark-dot">.</span></em></h2></div><p>Демонстрационный сценарий на примере санатория: слева — исходный бриф, справа — материал с редакционными инструментами и контролем результата.</p></div>
      <div className="showcase-studio">
        <aside className="showcase-brief" aria-label="Пример брифа материала">
          <div className="showcase-caption"><span>Демонстрация</span><small>Без запуска генерации</small></div>
          <div className="showcase-brand"><span>Профиль бренда</span><b>Санаторий «Марциальные воды»</b><small>marcwater.com · профиль активен</small></div>
          <div className="showcase-field"><span>Формат</span><div className="showcase-chips"><i className="active">Пост для соцсетей</i><i>SEO‑статья</i><i>Текст для сайта</i></div></div>
          <div className="showcase-field"><span>Тема материала</span><b>Дарсонвализация: польза процедуры и применение для кожи головы</b></div>
          <div className="showcase-meta"><div><span>Стиль</span><b>Экспертный</b></div><div><span>Объём</span><b>100 слов · свой</b></div></div>
          <Link className="button primary large" href="/workspace#generator">Создать свой материал <Icon name="arrow"/></Link>
        </aside>
        <article className="showcase-result" aria-label="Пример готового материала">
          <div className="showcase-result-head"><div><span><i/>Пример результата</span><small>95 / 100 слов · профиль бренда учтён</small></div><b>КЛИО / 01</b></div>
          <div className="showcase-paper">
            <span>Публикация для социальных сетей</span>
            <h3>Дарсонвализация: мягкий импульс для здоровья волос и кожи головы</h3>
            <p>Дарсонвализация — физиотерапевтическая процедура, в которой используют слабые импульсные токи высокой частоты. Воздействие проводят на разных участках тела: метод применяют в комплексных программах ухода за кожей, при мышечном напряжении и для поддержки местного кровообращения — строго по назначению специалиста.</p>
            <p>На фотографии врач работает с волосистой частью головы. Гребешковый электрод мягко перемещают по коже: пациент ощущает лёгкое покалывание и тепло. Процедуру могут включать в курс для улучшения питания кожи головы и ухода за волосами.</p>
            <p>Перед началом специалист оценивает показания и противопоказания и определяет продолжительность курса.</p>
            <p className="showcase-signature">С заботой о вас, санаторий «Марциальные воды» — первый российский курорт.</p>
          </div>
          <div className="showcase-tools" aria-label="Примеры редакционных действий"><button type="button" disabled>Сократить текст</button><button type="button" disabled>Сменить тон</button><button type="button" disabled>Адаптировать для VK</button><span>Инструменты доступны в кабинете</span></div>
        </article>
      </div>
      <p className="showcase-note">Это образец интерфейса и результата. Настройки здесь не изменяют текст — рабочая генерация находится в личном кабинете.</p>
    </section>

    <LandingImageShowcase/>

    <section className="modules section" id="modules">
      <div className="section-heading"><div><p className="kicker">Глава 02 / Полный цикл</p><h2>Не просто генерация.<br/><em>Система контента<span className="klio-mark-dot">.</span></em></h2></div><p>Каждый модуль связан с остальными: данные компании и поисковой выдачи переходят в статьи, контент‑план и материалы для разных площадок.</p></div>
      <div className="module-grid">{modules.map(([number, moduleTitle, text]) => { const active = ["01", "02", "03", "04", "05", "06"].includes(number); const displayText = number === "01" ? "Опишите компанию, добавьте сайт и примеры текстов. КЛИО определит аудиторию, сильные стороны, услуги и тон коммуникации — материалы будут звучать как ваш бренд." : text; return <article className={active ? "module-active" : ""} key={number}><span>{number}</span>{active && <b className="module-state">Уже доступно</b>}<div className="module-icon">{number === "01" ? "Aa" : number === "02" ? "↗" : number === "03" ? "▦" : number === "04" ? "✦" : number === "05" ? "25" : <Check size={16} aria-hidden="true"/>}</div><h3>{moduleTitle}</h3><p>{displayText}</p><button type="button" onClick={() => openLandingModule(number)}>Протестировать ↗</button></article>; })}</div>
    </section>

    <section className="use-cases section" id="cases">
      <div className="section-heading use-cases-heading"><div><p className="kicker">КЛИО / Примеры задач</p><h2>Выберите задачу.<br/><em>КЛИО подскажет путь<span className="klio-mark-dot">.</span></em></h2></div><p>Не обязательно разбираться в SEO и контент‑планах. Начните с результата, который нужен бизнесу — остальное КЛИО разложит по шагам.</p><div className="use-cases-controls"><button type="button" aria-label="Предыдущий пример" onClick={() => document.getElementById("use-cases-track")?.scrollBy({ left: -document.getElementById("use-cases-track")!.clientWidth, behavior: "smooth" })}>←</button><button type="button" aria-label="Следующий пример" onClick={() => document.getElementById("use-cases-track")?.scrollBy({ left: document.getElementById("use-cases-track")!.clientWidth, behavior: "smooth" })}>→</button></div></div>
      <div className="use-cases-track" id="use-cases-track" aria-label="Примеры использования КЛИО">
        {landingUseCases.map((item) => <article className="use-case-slide" key={item.number}>
          <div className="use-case-copy"><span>{item.number} / {item.label}</span><h3>{item.title}</h3><p>{item.text}</p><div><b>Что получится</b><p>{item.result}</p></div></div>
          <div className="use-case-preview" aria-label={`Пример: ${item.preview[0]}`}><header><i/><i/><i/><b><KlioMark/></b></header><section><small>{item.preview[0]}</small>{item.preview.slice(1).map((row, index) => <p key={row}><b>{String(index + 1).padStart(2, "0")}</b>{row}<i>↗</i></p>)}</section></div>
          <div className="use-case-steps"><span>Как это сделать</span><h4>Четыре простых шага</h4><ol>{item.steps.map(([title, description], index) => <li key={title}><b>{index + 1}</b><div><strong>{title}</strong><p>{description}</p></div></li>)}</ol><Link className="button primary" href={item.href}>{item.cta} <Icon name="arrow"/></Link></div>
        </article>)}
      </div>
      <p className="use-cases-hint">Листайте примеры влево или вправо <span>↔</span></p>
    </section>

    <section className="plan-section" id="plan"><div className="plan-inner"><div className="plan-copy"><p className="kicker">Глава 03 / Контент‑план</p><h2>25 тем, которые<br/>работают на спрос<span className="klio-mark-dot">.</span></h2><p>Если подключить семантику, КЛИО строит план на подтверждённом поисковом спросе; без неё — на теме и профиле бренда. Добавьте анализ конкурентов — и в план попадут ещё и смысловые пробелы в их контенте. На выходе — дорожная карта публикаций, а не список случайных идей.</p><ul><li><Icon name="check"/> SEO‑заголовок и метаописание</li><li><Icon name="check"/> Основной запрос и поддерживающая семантика</li><li><Icon name="check"/> Цель, аудитория, фактура и структура</li><li><Icon name="check"/> Статусы, передача в генератор и CSV</li></ul><button className="button light" type="button" onClick={() => openLandingModule("05")}>Собрать контент‑план <Icon name="arrow"/></button></div><div className="plan-table"><div className="table-head"><b>Контент‑план / Август</b><span>Интент и приоритет</span></div>{[["01","Санаторное лечение в Карелии","Высокий","В работе"],["02","Как выбрать программу восстановления","Высокий","Готово"],["03","Минеральная вода: польза и показания","Средний","Запланировано"],["04","Лечебные грязи в санатории","Средний","Запланировано"],["05","Что взять с собой в санаторий","Доп.","Запланировано"]].map((row) => <div className="table-row" key={row[0]}><span>{row[0]}</span><b>{row[1]}</b><small>{row[2]}</small><i className={row[3] === "Готово" ? "done" : ""}>{row[3]}</i></div>)}</div></div></section>

    <section className="publishing-landing section" id="publishing">
      <div className="publishing-landing-copy">
        <p className="kicker">Новый модуль / Публикации</p>
        <h2>Готовый контент<br/><em>выходит вовремя<span className="klio-mark-dot">.</span></em></h2>
        <p>Поставьте пост в календарь, выберите канал и время — КЛИО отправит его без ручного копирования. Вся история и статус публикации остаются в одном рабочем пространстве.</p>
        <ul><li><Icon name="check"/> Календарь публикаций по дням и неделям</li><li><Icon name="check"/> Отложенный постинг в Telegram и VK</li><li><Icon name="check"/> Статус каждой отправки прямо в календаре</li></ul>
        <p className="publishing-landing-note"><b>Пока в тестовом режиме:</b> Telegram публикует текст и изображения; VK — только текстовые посты. <a href="https://t.me/kliopress" target="_blank" rel="noreferrer">Новости и примеры — в Telegram-канале КЛИО</a>.</p>
        <div className="publishing-landing-actions"><Link className="button primary" href="/workspace#publications">Открыть календарь <Icon name="arrow"/></Link><a className="telegram-cta" href="https://t.me/kliopress" target="_blank" rel="noreferrer">Подписаться на канал КЛИО</a></div>
      </div>
      <div className="publishing-landing-preview" aria-label="Пример календаря публикаций">
        <header><span>Публикации</span><b>Сентябрь</b><i>Сегодня</i></header>
        <div className="publishing-preview-days"><span>Пн</span><span>Вт</span><span>Ср</span><span className="active">Чт</span><span>Пт</span><span>Сб</span><span>Вс</span></div>
        <div className="publishing-preview-grid">{Array.from({ length: 35 }, (_, index) => index + 1).map((day) => <div className={`${day === 4 ? "active" : ""} ${day > 30 ? "outside" : ""}`} key={day}><b>{day > 30 ? day - 30 : day}</b>{day === 4 && <><i className="tg">TG</i><small>10:00 · Новости бренда</small><i className="vk">VK</i><small>16:30 · Анонс</small></>}</div>)}</div>
        <footer><span><i className="tg">TG</i> Telegram</span><span><i className="vk">VK</i> VK</span></footer>
      </div>
    </section>

    <section className="pricing section" id="pricing">
      <div className="section-heading pricing-heading"><div><p className="kicker">Глава 04 / Тарифы</p><h2>Выберите объём<br/><em>редакционной работы<span className="klio-mark-dot">.</span></em></h2></div><div className="billing-toggle" role="group" aria-label="Период оплаты">{BILLING_PERIODS.map((period) => <button type="button" key={period.id} className={billing === period.id ? "active" : ""} onClick={() => setBilling(period.id)}>{BILLING_TOGGLE_LABELS[period.id]}{period.discount > 0 && <span>−{period.discount}%</span>}</button>)}</div></div>
      <p className="pricing-trial-note">Новый аккаунт начинается с бесплатного 72‑часового периода. Платный тариф можно выбрать и оплатить в личном кабинете.</p><div className="price-grid">{pricing.map((plan) => { const period = BILLING_PERIODS.find((item) => item.id === billing) ?? BILLING_PERIODS[0]; const total = periodAmount(plan.monthly, plan.yearly, billing); const perMonth = Math.round(total / period.months); return <article className={`price-card ${plan.popular ? "popular" : ""}`} key={plan.name}>{plan.popular && <span className="popular-label">Полный доступ</span>}<p className="price-index">КЛИО / {plan.name}</p><h3>{plan.name}</h3><p className="price-description">{plan.description}</p><div className="price"><strong>{perMonth.toLocaleString("ru-RU")} ₽</strong><span>/ месяц</span></div><small>{billing === "monthly" ? "оплата помесячно" : `${total.toLocaleString("ru-RU")} ₽ при оплате за ${period.label}`}</small><b className="plan-limit">{plan.limit}</b><ul>{plan.features.map((feature) => <li key={feature}><Icon name="check"/>{feature}</li>)}</ul><a className="trial-plan-button" href="/signup?return_to=%2Fworkspace">Начать бесплатный период</a></article>; })}</div>
      <div className="pricing-single-cta"><a className="trial-plan-button" href="/signup?return_to=%2Fworkspace">Начать бесплатный период</a><p>Сначала попробуйте КЛИО бесплатно, а тариф выберите позже в личном кабинете.</p></div><div className="payment-note"><span>МИР</span><span>СБП</span><span>₽</span><p>Оплата российскими картами и по СБП · документы для юридических лиц</p></div>
    </section>

    <section className="faq section" id="faq">
      <div className="section-heading faq-heading"><div><p className="kicker">Глава 05 / Вопросы и ответы</p><h2>Всё важное<br/><em>до первого выпуска<span className="klio-mark-dot">.</span></em></h2></div><p>Коротко о том, как КЛИО работает с материалами, брендами и лимитами.</p></div>
      <div className="faq-list">{faq.map((item, index) => <details key={item.question} open={index === 0}><summary><span>{String(index + 1).padStart(2, "0")}</span><b>{item.question}</b><i aria-hidden="true">+</i></summary><p>{item.answer}</p></details>)}</div>
    </section>

    <section className="closing section">
      <div className="closing-layout">
        <div className="closing-copy"><p className="kicker">КЛИО / Цифровая редакция</p><h2>Ваш следующий выпуск<br/><em>начинается здесь<span className="klio-mark-dot">.</span></em></h2><p>Создавайте материалы с пониманием бренда, спроса и аудитории — от идеи до публикации в одной редакции.</p><Link className="button primary large" href="/workspace">Создать первый материал <Icon name="arrow"/></Link></div>
        <div className="magazine-scene" aria-hidden="true"><div className="magazine-spread"><div className="magazine-page magazine-left"><span>КЛИО / 01</span><b>Слова,<br/>которые<br/><em>видят<span className="klio-mark-dot">.</span></em></b><i>Цифровая редакция для бизнеса</i></div><div className="magazine-fold"/><div className="magazine-page magazine-right"><span>Материал номера</span><div className="magazine-photo"><u/><small>Спрос → смысл → публикация</small></div><p>Контент, собранный на основе данных и голоса вашего бренда.</p><strong>КЛИО</strong></div></div></div>
      </div>
    </section>
    <footer><a className="wordmark" href="#top"><Brand/></a><p>КЛИО — цифровая редакция для брендов.</p><noindex className="search-excluded"><nav><a href="#legend">О КЛИО</a><a href="#modules">Возможности</a><a href="#cases">Примеры задач</a><a href="#plan">Контент‑план</a><a href="#pricing">Тарифы</a><a href="https://t.me/kliopress" target="_blank" rel="noreferrer">Telegram-канал</a></nav><nav className="legal-footer-links" aria-label="Правовая информация"><a href="/legal/offer">Оферта</a><a href="/legal/privacy">Политика обработки данных</a><a href="/legal/refunds">Правила возврата</a></nav></noindex><small>© 2026 <KlioMark/></small></footer>
    {toast && <div className="toast" role="status"><Icon name="check"/><span>{toast}</span></div>}
  </main>;
}
