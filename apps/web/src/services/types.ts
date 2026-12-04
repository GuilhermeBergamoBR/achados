/**
 * Portas (interfaces) dos serviços. As telas só conhecem estas interfaces.
 * Implementações: services/mock (inc. 2–5, dados ilustrativos do screens.md) e services/supabase (inc. 7).
 */
import type {
  CategoryNode,
  CategorySchema,
  CriteriaSuggestion,
  Device,
  Digest,
  FeedbackValue,
  FeedFilters,
  HealthOverview,
  LessLikeThisReason,
  Monitor,
  MonitorDraft,
  NotificationHistoryItem,
  OfferDetail,
  OfferSummary,
  Page,
  PersonalNotificationSettings,
  Session,
  SiteTest,
  Store,
} from "@/domain/types";

/** Sem conexão (o app mostra o cache, se houver). */
export class OfflineError extends Error {
  constructor() {
    super("Você está offline.");
    this.name = "OfflineError";
  }
}
export class NotFoundError extends Error {
  constructor(what: string) {
    super(`${what} não encontrado.`);
    this.name = "NotFoundError";
  }
}
/** Falha de servidor/rede com código técnico sanitizado (nunca expõe chaves ou endpoints). */
export class ServiceError extends Error {
  constructor(
    message: string,
    public code = "INTERNAL",
  ) {
    super(message);
    this.name = "ServiceError";
  }
}
/** Recurso que ainda não existe no backend (ex.: interpretação por IA). A UI esconde a ação. */
export class NotAvailableError extends Error {
  constructor(what: string) {
    super(`${what} ainda não está disponível.`);
    this.name = "NotAvailableError";
  }
}

/** Sem sessão: o AuthGate leva para /entrar preservando o destino. */
export class AuthRequiredError extends Error {
  constructor() {
    super("Sua sessão expirou.");
    this.name = "AuthRequiredError";
  }
}
/** Logado, mas ainda sem perfil numa casa (primeiro acesso ou convite pendente). */
export class NoHouseholdError extends Error {
  constructor() {
    super("Você ainda não faz parte de uma casa.");
    this.name = "NoHouseholdError";
  }
}

export interface SessionService {
  current(): Promise<Session>;
}

export interface OffersService {
  feed(filters: FeedFilters, cursor?: string | null): Promise<Page<OfferSummary>>;
  get(id: string): Promise<OfferDetail>;
  /** like/dislike por membro; null limpa ("tocar de novo") */
  setFeedback(id: string, value: FeedbackValue | null): Promise<void>;
  lessLikeThis(id: string, reason: LessLikeThisReason): Promise<void>;
  markOpened(id: string): Promise<void>;
}

export interface MonitorsService {
  list(): Promise<Monitor[]>;
  get(id: string): Promise<Monitor>;
  create(draft: MonitorDraft): Promise<Monitor>;
  update(id: string, draft: MonitorDraft): Promise<Monitor>;
  setPaused(id: string, paused: boolean): Promise<Monitor>;
  /** pausar só para mim (preferência pessoal; não afeta o outro membro) */
  muteForMe(id: string, muted: boolean): Promise<void>;
  archive(id: string): Promise<void>;
  /** texto livre → sugestões de critérios (Claude). Lança NotAvailableError se não houver. */
  interpret(text: string, schema: CategorySchema): Promise<CriteriaSuggestion[]>;
}

export interface StoresService {
  list(): Promise<Store[]>;
  get(id: string): Promise<Store>;
  startSiteTest(url: string): Promise<SiteTest>;
  getSiteTest(id: string): Promise<SiteTest>;
  saveSite(testId: string): Promise<Store>;
  remove(id: string): Promise<void>;
}

export interface CategoriesService {
  tree(): Promise<CategoryNode[]>;
  create(input: { name: string; icon: string; parentId: string | null; schema: CategorySchema }): Promise<CategoryNode>;
  /** parentId muda o pai (só subcategorias; o destino precisa ser uma raiz) */
  update(id: string, input: { name?: string; icon?: string; parentId?: string | null; schema?: CategorySchema }): Promise<CategoryNode>;
  /** alternativa acessível ao arrastar: sobe/desce entre os irmãos */
  reorder(id: string, direction: "up" | "down"): Promise<void>;
  /** exige mover os monitoramentos antes (moveMonitorsTo) quando houver dependentes */
  remove(id: string, moveMonitorsTo?: string): Promise<void>;
}

export interface NotificationsService {
  getSettings(): Promise<PersonalNotificationSettings>;
  saveSettings(s: PersonalNotificationSettings): Promise<PersonalNotificationSettings>;
  history(filter: "all" | "individual" | "urgent" | "digest"): Promise<NotificationHistoryItem[]>;
  markRead(id: string): Promise<void>;
  markAllRead(): Promise<void>;
  digest(id: string): Promise<Digest>;
}

export interface HouseholdService {
  renameHousehold(name: string): Promise<void>;
  invite(email: string): Promise<void>;
  resendInvite(): Promise<void>;
  cancelInvite(): Promise<void>;
  /** link do convite pendente, para enviar por outro canal (null = sem convite) */
  inviteLink(): Promise<string | null>;
  devices(): Promise<Device[]>;
  /** só o que é permitido saber dos aparelhos da outra pessoa (nunca endpoints) */
  partnerDevices(): Promise<{ connected: number }>;
  /** liga este aparelho (no inc. 7: cria a inscrição Web Push e registra no backend) */
  connectCurrentDevice(): Promise<Device>;
  renameDevice(id: string, name: string): Promise<void>;
  removeDevice(id: string): Promise<void>;
  sendTest(deviceId: string): Promise<void>;
}

export interface HealthService {
  overview(): Promise<HealthOverview>;
  /** pede uma nova verificação da fonte (respeita limites e o agendador) */
  recheck(storeId: string): Promise<void>;
}

export interface Services {
  session: SessionService;
  offers: OffersService;
  monitors: MonitorsService;
  stores: StoresService;
  categories: CategoriesService;
  notifications: NotificationsService;
  household: HouseholdService;
  health: HealthService;
}
