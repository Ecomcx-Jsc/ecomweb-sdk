import type { ComponentType, ReactNode } from "react";

export interface ApiClient {
  get<T = any>(path: string): Promise<T>;
  post<T = any>(path: string, body?: unknown): Promise<T>;
  put<T = any>(path: string, body?: unknown): Promise<T>;
  del<T = any>(path: string): Promise<T>;
  upload<T = any>(path: string, file: File, field?: string): Promise<T>;
}

/** Một mục của ô chọn (`Select`). `label` là ReactNode thì thêm `text` để tìm kiếm / đọc màn hình; mục liền nhau cùng `group` gom dưới một tiêu đề. */
export interface SelectOption {
  value: string; label: ReactNode; text?: string; description?: ReactNode; icon?: ReactNode; disabled?: boolean; group?: string;
}

export interface MetaBoxProps {
  postType: string;
  post: { id?: number; title: string; slug: string; status: string; meta: Record<string, any>; [k: string]: any };
  /** Giá trị meta hiện tại (đã gồm thay đổi chưa lưu). */
  meta: Record<string, any>;
  /** Đặt meta — được lưu cùng bài viết khi bấm Lưu/Đăng. silent: không đánh dấu bài "Chưa lưu" (giá trị tự tính). */
  setMeta(key: string, value: any, opts?: { silent?: boolean }): void;
  /** Đổi đường dẫn (slug) của bài — như ô "Đường dẫn" ở thẻ Cài đặt; hộp SEO dùng để sửa slug ngay trong bản xem trước. CMS ≥ 1.40.1. */
  setSlug?(slug: string): void;
  /** Nội dung đang soạn ({ version, blocks }) — cập nhật khi gõ (trễ ~0,4 giây), dùng để phân tích nội dung. */
  content?: { version?: number; blocks: Array<{ type: string; data?: any }> };
  excerpt?: string;
  /** Đường dẫn công khai (xem trước) và địa chỉ website. */
  link?: string;
  siteUrl?: string;
  locale?: string;
  featuredMedia?: { id: number; url: string; alt?: string; width?: number; height?: number } | null;
  /** id chuyên mục/thẻ đang chọn theo taxonomy. */
  terms?: Record<string, number[]>;
}

/** One value of the open article that a plugin box offers to AI. */
export interface ArticleField {
  /** Meta key; dots reach inside an object ("_my_plugin.title"). */
  key: string;
  label: string;
  value?: unknown;
  /** Default: taken from the value. json = an object or a list of objects. */
  type?: "text" | "number" | "boolean" | "list" | "json";
  /** Allowed values; AI may answer with the label, the value is stored. */
  options?: Array<{ value: string; label?: string }>;
  min?: number;
  max?: number;
  maxLength?: number;
  /** Length the box likes best; outside it AI is asked to correct itself, the value is still allowed. */
  bestMin?: number;
  bestMax?: number;
  /** How to fill it well, for AI ("30 to 60 characters, keyword first"). */
  hint?: string;
  readOnly?: boolean;
  /** Never sent to AI, not even its value (password, private key). */
  secret?: boolean;
}
/** A plugin box describes its fields and what is still wrong with the article; core needs no knowledge of the plugin. */
export interface ArticleAi { fields?: ArticleField[]; checks?: string[] }

/** Một dòng trong danh sách bài (kèm meta đã khai báo trong metaKeys của cột). */
export interface PostListRow { id: number; type: string; title: string; slug: string; status: string; locale: string; link: string; meta?: Record<string, any> | null; [k: string]: any }

/** Cột thêm vào danh sách bài viết/trang. */
export interface PostListColumn {
  /** Quyền cần có để thấy phần này (một quyền, hoặc danh sách — có BẤT KỲ quyền nào là đủ). Thiếu quyền thì lõi tự ẩn; CMS cũ bỏ qua khoá này. */
  capability?: string | string[];
  id: string;
  title: string;
  /** Bỏ trống = mọi post type. */
  postTypes?: string[];
  /** Meta cần tải kèm mỗi dòng (vd ["_ecx_seo"]). */
  metaKeys?: string[];
  width?: number;
  align?: "left" | "right" | "center";
  component: ComponentType<{ row: PostListRow }>;
}

export interface TermMetaBoxProps {
  taxonomy: string;
  term: { id?: number; name: string; slug: string; description: string; meta: Record<string, any> };
  meta: Record<string, any>;
  setMeta(key: string, value: any): void;
}

/** Hộp thêm vào form sửa chuyên mục/thẻ. */
export interface TermMetaBox {
  /** Quyền cần có để thấy phần này (một quyền, hoặc danh sách — có BẤT KỲ quyền nào là đủ). Thiếu quyền thì lõi tự ẩn; CMS cũ bỏ qua khoá này. */
  capability?: string | string[];
  id: string;
  title: string;
  /** Bỏ trống = mọi taxonomy. */
  taxonomies?: string[];
  component: ComponentType<TermMetaBoxProps>;
}

/**
 * Đối tượng của plugin lưu trong bảng riêng (vd "ecomcx-ecommerce/order") — plugin chủ khai báo bằng ctx.Objects.Register ở backend
 * (hoặc bảng [PluginTable] có cột [ObjectMeta]); danh sách nằm trong bootstrap của admin (`objectTypes`).
 */
export interface ObjectMetaBoxProps {
  /** Tên đối tượng "{slug}/{name}". */
  object: string;
  /** Mã đối tượng; bỏ trống khi đang tạo mới. */
  id?: string | number;
  /** Dữ liệu đang sửa của đối tượng (chỉ để đọc, vd tổng tiền đơn hàng) — tuỳ plugin chủ. */
  record?: Record<string, any>;
  /** Meta hiện tại (đã gồm thay đổi chưa lưu). */
  meta: Record<string, any>;
  /** Đặt meta — plugin chủ lưu cùng đối tượng khi bấm Lưu. */
  setMeta(key: string, value: any): void;
}

/** Hộp thêm vào trang sửa đối tượng của plugin khác (CMS ≥ 1.18.0), vd trường tuỳ biến cho đơn hàng. */
export interface ObjectMetaBox {
  /** Quyền cần có để thấy phần này (một quyền, hoặc danh sách — có BẤT KỲ quyền nào là đủ). Thiếu quyền thì lõi tự ẩn; CMS cũ bỏ qua khoá này. */
  capability?: string | string[];
  id: string;
  title: string;
  /** Tên đối tượng "{slug}/{name}"; bỏ trống = mọi đối tượng của plugin. Đối tượng core (CMS ≥ 1.35.0) phải nêu tên:
   *  "core/media" (chi tiết media), "core/comment" (bình luận › Thông tin thêm), "core/widget" (widget trong Giao diện › Widget; meta là các khoá thêm trong `settings` của widget, kiểm bằng action "widgets.saving"), "core/menu_item" (mục trong trang Menu). */
  objects?: string[];
  context?: "main" | "side";
  priority?: number;
  /** Trả false để ẩn hộp với đối tượng này (vd không có nhóm trường nào áp dụng). */
  visible?(props: ObjectMetaBoxProps): boolean;
  component: ComponentType<ObjectMetaBoxProps>;
}

/** Chỗ vẽ hộp của plugin khác trong trang sửa đối tượng của mình (plugin chủ dùng). */
export interface ObjectMetaBoxesProps extends ObjectMetaBoxProps {
  context?: "main" | "side" | "all";
  excludeIds?: string[];
  className?: string;
}

export interface ViewRule {
  target: string;
  priority?: number;
  hide?: boolean;
  before?: string;
  after?: string;
  replace?: ComponentType<{ original: ReactNode; children: ReactNode; target: string }>;
}

export type BrandVisual = string | ComponentType<{ className: string; dark: boolean; collapsed: boolean }>;
export type BrandIcon = ComponentType<{ className: string; "aria-hidden"?: boolean }>;
export type AssistantState = "idle" | "thinking" | "writing" | "review" | "done" | "error" | "sleep";

export interface AssistantProps {
  state: AssistantState;
  dark: boolean;
  reducedMotion: boolean;
  className: string;
}

export interface AdminBrand {
  assistant?: ComponentType<AssistantProps>;
  priority?: number;
  logo?: BrandVisual;
  colors?: Partial<Record<"accent" | "brand" | "sidebar" | "solid", string>>;
  sidebarBackground?: BrandVisual;
  icons?: Record<string, BrandIcon>;
}

export interface AiFixProps {
  prompt: string;
  target: { type: string; id: string | number };
  capability?: string;
}

export interface MetaBox {
  /** Quyền cần có để thấy phần này (một quyền, hoặc danh sách — có BẤT KỲ quyền nào là đủ). Thiếu quyền thì lõi tự ẩn; CMS cũ bỏ qua khoá này. */
  capability?: string | string[];
  id: string;
  title: string;
  /** Bỏ trống = mọi post type. */
  postTypes?: string[];
  /** "main" (khu Hộp meta dưới khung soạn), "side" (thanh bên), "after_title" (CMS ≥ 1.35.0: dải ngay trên khung soạn —
   *  như edit_form_after_title; CMS cũ hơn bỏ qua hộp này). */
  context?: "main" | "side" | "after_title";
  priority?: number;
  /** Mốc trong cùng cột, dùng mã ngắn hoặc tên đầy đủ. before: "top" đặt hộp đầu cột. */
  before?: string;
  after?: string;
  /** CMS ≥ 1.48: không bọc khung + tiêu đề của CMS — component tự vẽ các hộp thu gọn của mình (vd mỗi nhóm trường một hộp). CMS cũ vẫn bọc khung. */
  frameless?: boolean;
  component: ComponentType<MetaBoxProps>;
  /** What the AI chat beside the article may read and set here; called each time the owner sends a message. CMS versions without it ignore this. */
  ai?: (props: MetaBoxProps) => ArticleAi | null | undefined | Promise<ArticleAi | null | undefined>;
}

/** Phần trình soạn plugin ẩn được (CMS ≥ 1.35.0) — như "Ẩn trên màn hình" của ACF / remove_post_type_support. */
export type EditorPanel = "permalink" | "the_content" | "excerpt" | "discussion" | "revisions" | "page_attributes" | "featured_image"
  | "categories" | "tags" | "custom_fields" | `tax:${string}`;

export interface EditorPanelContext {
  postType: string;
  post: { id?: number; status: string; template?: string | null; parentId?: number | null; terms: Record<string, number[]>; meta: Record<string, any> };
}

/** Plugin trả các phần cần ẩn cho bài đang soạn; gọi lại mỗi lần bài đổi (vd đổi template, chuyên mục). Giữ hàm nhanh, không gọi API. */
export interface EditorPanelFilter {
  id: string;
  /** Bỏ trống = mọi post type. */
  postTypes?: string[];
  hidden(ctx: EditorPanelContext): Array<EditorPanel | string>;
}

/**
 * Sidebar riêng của plugin trong trình soạn bài (ghim được lên thanh đầu trang).
 * Sidebar chỉ hiện một panel mỗi lúc: "Cài đặt" của core hoặc một sidebar plugin; nút trên thanh hành động để chuyển qua lại.
 * Panel luôn được giữ mount (chỉ ẩn khi không mở) nên plugin vẫn phân tích/lưu meta khi người dùng không xem.
 */
export interface EditorSidebar {
  /** Quyền cần có để thấy phần này (một quyền, hoặc danh sách — có BẤT KỲ quyền nào là đủ). Thiếu quyền thì lõi tự ẩn; CMS cũ bỏ qua khoá này. */
  capability?: string | string[];
  id: string;
  title: string;
  /** Bỏ trống = mọi post type. */
  postTypes?: string[];
  /** Icon cho nút mặc định trên thanh hành động (vd icon lucide). */
  icon?: ComponentType<{ className?: string }>;
  /** Nút tự vẽ trên thanh hành động (vd điểm SEO) — thay cho nút icon mặc định. */
  headerItem?: ComponentType<MetaBoxProps & { active: boolean; toggle(): void }>;
  priority?: number;
  component: ComponentType<MetaBoxProps>;
  /** What the AI chat beside the article may read and set here; called each time the owner sends a message. CMS versions without it ignore this. */
  ai?: (props: MetaBoxProps) => ArticleAi | null | undefined | Promise<ArticleAi | null | undefined>;
}

export interface AdminPage {
  /** Khớp với Path khai báo trong IAdminRegistry.AddMenu ở backend, vd "/redirects". */
  path: string;
  title?: string;
  /** Toàn màn hình: không thanh bên, không khung trang của admin (vd trình dựng trang kéo thả). Plugin tự vẽ nút quay lại. */
  fullscreen?: boolean;
  /** Độ rộng khung trang (CMS ≥ 1.40): mặc định 1152px; "wide" 1600px; "fluid" gần hết chiều ngang (trang nhiều cột, bảng rộng). */
  width?: "wide" | "fluid";
  component: ComponentType<{ path: string }>;
}

/**
 * Đường dẫn hiện tại của trang plugin (useAdminRoute, CMS ≥ 1.20.0). registerPage nhận mẫu "/orders/:id" (một đoạn)
 * hoặc "/orders/*" (phần còn lại, params["*"]).
 */
export interface AdminRoute {
  /** Đường dẫn trong admin, vd "/orders/12". */
  path: string;
  params: Record<string, string>;
  /** Tham số sau "?" của URL. */
  query: Record<string, string>;
  /** Điều hướng trong admin (không tải lại trang). */
  navigate(to: string, opts?: { replace?: boolean }): void;
}

/** Props component của loại trường plugin (registerFieldType, CMS ≥ 1.20.0). */
export interface FieldTypeProps {
  field: { key: string; type: string; label: string; options?: string[]; help?: string; default?: unknown };
  value: any;
  onChange(value: any): void;
}

/**
 * Loại trường cho form tự sinh của admin (settings plugin — ISettingsRegistry / plugin.json "settings", widget):
 * khai báo trường với Type = tên này ở backend, vd new FieldDefinition("brand", "shop/color-range", "Màu").
 */
export interface FieldTypeDefinition {
  /** Tên dạng "slug/tên" để không trùng loại có sẵn của core. */
  type: string;
  component: ComponentType<FieldTypeProps>;
}

export interface DashboardWidget { id: string; title: string; component: ComponentType;
  /** Quyền cần có để thấy (một quyền hoặc danh sách — có BẤT KỲ quyền nào là đủ). */
  capability?: string | string[] }

/** Tuỳ chọn của thông báo nổi. `duration` mili giây (`0` = không tự tắt); `id` trùng thì cập nhật thông báo đang có. CMS mới (CMS cũ bỏ qua). */
export interface NotifyOptions { title?: string; description?: string; action?: { label: string; onClick(): void }; duration?: number; id?: string | number }
/** Bộ điều khiển của thông báo "đang chạy": chuyển cùng một thông báo sang thành công / lỗi khi xong. */
export interface LoadingToast { id: number | string; success(message: string, o?: NotifyOptions): void; error(message: string, o?: NotifyOptions): void; update(message: string, o?: NotifyOptions): void; dismiss(): void }
export interface Notify {
  success(message: string, o?: NotifyOptions | { label: string; onClick(): void }): void;
  error(message: string, o?: NotifyOptions | { label: string; onClick(): void }): void;
  info(message: string, o?: NotifyOptions | { label: string; onClick(): void }): void;
  /** CMS mới: cảnh báo, đang chạy (`loading`), theo dõi Promise (`promise`), đóng (`dismiss`). */
  warning?(message: string, o?: NotifyOptions | { label: string; onClick(): void }): void;
  loading?(message: string, o?: NotifyOptions): LoadingToast;
  promise?<T>(p: Promise<T>, msgs: { loading: string; success: string | ((v: T) => string); error: string | ((e: unknown) => string) }, o?: NotifyOptions): Promise<T>;
  dismiss?(id?: number | string): void;
}

export interface Column<T> {
  key: string; title: ReactNode; render?: (row: T) => ReactNode; width?: number | string; align?: "left" | "right" | "center"; className?: string;
  /** Bấm tiêu đề để sắp xếp: bảng gọi `onSort`, plugin tự sắp xếp / gửi lên máy chủ (CMS có UI kit v2). */
  sortable?: boolean;
  /** Ghim khi cuộn ngang: `"left"` chỉ cho cột đầu, `"right"` chỉ cho cột cuối. CMS mới. */
  pin?: "left" | "right";
  /** Ô tổng ở chân bảng: có ít nhất một cột có `footer` thì bảng hiện hàng chân. CMS mới. */
  footer?: ReactNode;
  /** Lọc theo cột: bảng vẽ nút phễu ở tiêu đề và gọi `onFilterChange(key, giá trị)`; việc lọc dữ liệu do trang / máy chủ làm. `title` phải là chữ. CMS mới. */
  filter?: ColumnFilter;
  /** Cắt chữ dài bằng "…" (`maxWidth` mặc định 240px). CMS mới. */
  truncate?: boolean; minWidth?: number; maxWidth?: number;
}
/** Kiểu lọc của một cột: chữ · chọn trong danh sách · khoảng số · khoảng ngày. */
export type ColumnFilter =
  | { type: "text"; placeholder?: string }
  | { type: "select"; options: SelectOption[]; multiple?: boolean }
  | { type: "number"; unit?: string }
  | { type: "date" };
/** Giá trị bộ lọc cột: chữ · danh sách giá trị · `{ min?, max? }` · `{ from?, to? }` (yyyy-mm-dd). */
export type FilterValue = string | string[] | { min?: number; max?: number } | { from?: string; to?: string };
export type FilterMap = Record<string, FilterValue>;
/** Điều kiện gửi lên máy chủ (gọn, ổn định — dùng thẳng làm khoá `useQuery`). */
export interface TableQuery { page: number; pageSize: number; sort: SortState; filters: FilterMap; search: string }
export interface TableStateOptions {
  pageSize?: number; sort?: SortState; filters?: FilterMap; search?: string;
  /** Đồng bộ trạng thái lên địa chỉ trang với tiền tố tham số này (`?orders.page=2&orders.sort=total:desc`). CMS cũ: bỏ qua. */
  url?: string;
  /** Chờ sau lần gõ cuối thì `query.search` mới đổi (mặc định 300ms). */
  debounceMs?: number;
}
export interface TableState {
  page: number; pageSize: number; sort: SortState; filters: FilterMap; search: string; query: TableQuery; activeFilterCount: number;
  setPage(p: number): void; setPageSize(n: number): void; setSort(s: SortState): void; setFilter(key: string, v: FilterValue | undefined): void; clearFilters(): void; setSearch(s: string): void; reset(): void;
  /** Rải vào `<Table {...t.tableProps} />`. */
  tableProps: { sort: SortState; onSort(s: SortState): void; filters: FilterMap; onFilterChange(key: string, v: FilterValue | undefined): void; onClearFilters(): void };
  /** Rải vào `<Pagination {...t.paginationProps(total)} />`. */
  paginationProps(total: number): { page: number; totalPages: number; onPage(p: number): void; total: number; pageSize: number; onPageSize(n: number): void };
}
export type SortState = { key: string; dir: "asc" | "desc" } | null;
export interface UiOption { value: string; label: string; description?: string; disabled?: boolean }
export interface TreeNode { id: string | number; label: ReactNode; text?: string; children?: TreeNode[]; disabled?: boolean }
export type Density = "comfortable" | "compact";
export interface TableSettings {
  hidden: string[]; density: Density;
  toggleColumn(key: string): void; setDensity(d: Density): void;
}
export interface AskOptions { title?: ReactNode; confirmLabel?: string; cancelLabel?: string; danger?: boolean }

/**
 * Slot admin của plugin (registerSlot). Hợp đồng chung cho form (CMS ≥ 1.29), plugin không cần biết nhau:
 * - "form.settings": plugin có form (ecx-contact-form…) đặt `<Slot name="form.settings" props={{ form, value, set }} />` trong trang sửa form;
 *   `form` = định danh ("ecx-contact-form:5"), `value` = túi cài đặt mở rộng (JsonObject), `set(next)` ghi lại cả túi. Plugin khác
 *   (captcha, chống spam, CRM) chèn ô vào đây và chỉ ghi khoá riêng theo slug: `set({ ...value, "ecx-captcha": { mode: "on" } })`.
 *   Website: slot "form.fields" (props { form, settings }); backend: hook "form.submitting" (FormSubmittingEvent).
 */
export interface FormSettingsSlotProps { form: string; value: Record<string, unknown>; set(next: Record<string, unknown>): void }

export type SlotKind = "card" | "modal" | "table" | "tabs" | "item" | "section" | "accordion" | "drawer" | "dropdown" | "context";

/** Dữ liệu của từng mục tại "{page}.item.before", ".actions" và ".after". */
export interface ItemSlotProps<T = unknown> {
  item: T;
}

export interface ItemSlots {
  enabled: boolean;
  (item: unknown): { before: ReactNode; actions: ReactNode; after: ReactNode };
}

interface EditorMedia {
  id: number;
  url: string;
  fileName: string;
  mimeType: string;
  size: number;
  width?: number | null;
  height?: number | null;
  alt: string;
  caption: string;
  title?: string;
  sizes: Record<string, { url: string; width: number; height: number; webpUrl?: string | null }>;
  webpUrl?: string | null;
  focalX?: number | null;
  focalY?: number | null;
  folderId?: number | null;
  uploadedBy?: number | null;
  edited?: boolean;
  createdAt: string;
  trashedAt?: string | null;
  private?: boolean;
  posterUrl?: string | null;
  duration?: number | null;
  processing?: "pending" | "processing" | "failed" | null;
  processingError?: string | null;
  videoAction?: "compressed" | "converted" | "remuxed" | "kept" | "unchanged" | null;
  originalSize?: number | null;
}

/** Thanh trạng thái dưới khung soạn. Khi tạo bài mới, post có thể chưa có. */
export interface PostStatusbarProps {
  type: string;
  post: (Pick<PostListRow, "id" | "type" | "title" | "slug" | "status" | "locale" | "link"> & {
    translationGroup: string;
    translations: Array<{ locale: string; id: number; title: string; status: string; link: string }>;
    content?: any;
    excerpt: string;
    authorId?: number | null;
    author?: { id: number; name: string; slug: string } | null;
    parentId?: number | null;
    menuOrder: number;
    template?: string | null;
    featuredMedia?: EditorMedia | null;
    commentStatus: string;
    commentCount: number;
    sticky?: boolean;
    password?: string | null;
    publishedAt?: string | null;
    createdAt: string;
    updatedAt: string;
    meta: Record<string, any>;
    terms: Record<string, Array<{
      id: number; taxonomy: string; name: string; slug: string; locale: string; translationGroup: string;
      description: string; parentId?: number | null; count: number; link: string; meta: Record<string, any>;
    }>>;
    extra: Record<string, any>;
  }) | undefined;
  draft: {
    locale: string;
    title: string;
    slug: string;
    excerpt: string;
    status: string;
    publishedAt: string | null;
    parentId: number | null;
    menuOrder: number;
    template: string;
    commentStatus: string;
    sticky: boolean;
    password: string;
    featuredMedia: EditorMedia | null;
    meta: Record<string, any>;
    terms: Record<string, number[]>;
  };
}

export interface AdminSlotItem {
  id?: string;
  /** Ví dụ "post.statusbar" (PostStatusbarProps) hoặc "plugins.item.after" (ItemSlotProps). */
  slot: string;
  component: ComponentType<any>;
  priority?: number;
  postTypes?: string[];
  /** Bắt buộc cùng id với slot "{page}.tabs:{id}" và "{page}.accordion:{id}". */
  title?: string;
}

/** Cài đặt › Trang đăng nhập (chuỗi rỗng = mặc định của core). */
export interface LoginBranding {
  layout: "split" | "centered";
  logo: string;
  background: string;
  brandColor: string;
  headline: string;
  message: string;
  siteTitle: string;
}

/**
 * Props của slot "login.page" (bundle admin.loginEntry) — thay cả trang đăng nhập trang quản trị.
 * Giữ form của core: đặt <CoreForm /> trong bố cục riêng, hoặc bọc bằng <Shell branding={branding}>.
 * Tự vẽ form: dùng auth.* (ô name="extra.*" gửi qua tham số extra). Lỗi khi vẽ → core tự hiện trang mặc định;
 * /admin/?core-login=1 luôn bỏ qua giao diện đăng nhập của plugin.
 * Các slot nhỏ hơn (props { branding }): "login.brand" (thay panel thương hiệu), "login.form.before", "login.form.after", "login.footer";
 * "login.form.fields" (props { form }) thêm ô vào form.
 */
export interface LoginPageProps {
  branding: LoginBranding;
  canRegister: boolean;
  CoreForm: ComponentType;
  Shell: ComponentType<{ branding: LoginBranding; children: ReactNode }>;
  auth: {
    /** Tài khoản bật 2 lớp → trả về challenge để gọi verifyTwoFactor. */
    login(login: string, password: string, remember: boolean, extra?: Record<string, string>): Promise<{ challenge?: string }>;
    verifyTwoFactor(challenge: string, code: string, remember: boolean): Promise<void>;
    forgotPassword(login: string, extra?: Record<string, string>): Promise<{ message: string }>;
    register(input: { userName: string; email: string; displayName?: string; password: string; extra?: Record<string, string> }): Promise<{ message: string }>;
  };
}

export interface PostRowAction {
  /** Quyền cần có để thấy phần này (một quyền, hoặc danh sách — có BẤT KỲ quyền nào là đủ). Thiếu quyền thì lõi tự ẩn; CMS cũ bỏ qua khoá này. */
  capability?: string | string[];
  id: string;
  title: string;
  postTypes?: string[];
  icon?: ComponentType<any>;
  component?: ComponentType<{ row: PostListRow; navigate?: (path: string) => void }>;
  onClick?: (row: PostListRow, navigate: (path: string) => void) => void;
  priority?: number;
}

/** Danh sách có thể thêm cột, nút trên dòng và thao tác hàng loạt. */
// Không dùng `string`: nó nuốt các tên riêng bên dưới, mã cũ mất kiểu của `ids`.
export type AdminPageKey =
  | `${string}.${string}` | `${string}:${string}`
  | "admin" | "ai" | "builder" | "customize" | "dashboard" | "onboarding" | "roles" | "site-tasks" | "studio" | "styles" | "ui-kit" | "widgets";

export type AdminListName =
  /** CMS > 1.63: khoá trang có bảng, vd "content.list:post" (bảng phụ: "{page}.table:{id}"). */
  | AdminPageKey
  /** Dòng người dùng từ API, có id, userName, displayName và roles. */
  | "users"
  /** Dòng bình luận từ API, có id, postId, authorName, content và status. */
  | "comments"
  /** Dòng tệp từ API, có id, fileName, url, mimeType và sizes. */
  | "media"
  /** Dòng phân loại từ API, có id, name, slug và taxonomy (tên loại phân loại). */
  | "terms"
  /** Dòng tiện ích đã cài, có slug, name, version và isActive. */
  | "plugins"
  /** Dòng giao diện đã cài, có slug, name, version, manifest và isActive. */
  | "themes"
  /** Dòng menu, có id, name, slug, locale, items và locations. */
  | "menus"
  /** Dòng bài gửi biểu mẫu, có id, formId, data, read và createdAt. */
  | "forms"
  /** Dòng nhật ký, có id, action, userId, objectType, objectId và createdAt. */
  | "audit"
  /** Dòng lần dựng, có id, trigger, status và createdAt. */
  | "builds"
  /** Dòng gói trên kho, có slug, kind, name, version và installedVersion. */
  | "store"
  /** Dòng dữ liệu gồm các trường của bảng, id, ngữ cảnh plugin và table, cùng dòng gốc trong record. */
  | "plugin-data"
  /** Dòng mẫu email, có name, label, owner, recipient, enabled và editedLocales (CMS sau 1.58; chỉ cho nút trên dòng). */
  | "email-templates";

/** Mẫu (pattern): đoạn nội dung dựng sẵn, chèn = chép khối vào bài. */
/**
 * Nguồn dữ liệu để gắn vào thuộc tính của khối (mục "Gắn dữ liệu" trong trình soạn). Tên trùng với nguồn plugin cung cấp
 * cho website qua definePlugin({ bindingSources }) của theme-sdk — trình soạn chỉ hiện lựa chọn + xem trước, website lấy giá trị thật.
 */
export interface EditorBindingSource {
  /** "slug/tên". */
  name: string;
  /** Nhận "%khoá%" (locales của plugin). */
  label: string;
  /** Trường chọn được (đặt vào args[argKey]); nhãn nhận "%khoá%". Không có → ô nhập tự do. */
  fields?: Array<{ value: string; label: string }>;
  /** Tên tham số (mặc định "field"). */
  argKey?: string;
  /** Chỉ cho các thuộc tính này (vd ["src"]). */
  attributes?: string[];
  /** Giá trị xem trước trong trình soạn. */
  preview?(args: Record<string, string | number | boolean>): string | undefined | Promise<string | undefined>;
}

export interface EditorPattern {
  /** "slug-plugin/tên". */
  name: string;
  /** Chuỗi thường hoặc "%khoá%" (locales/ của plugin). */
  title: string;
  description?: string;
  /** hero, features, cta, pricing, testimonials, faq, team, contact, text, gallery, header, footer… */
  category: string;
  keywords?: string;
  /** Cây khối { type: "doc", content }, mảng khối, hoặc { version, blocks } (@ecomcx/ecomweb-content). */
  content: unknown;
}

/** Kết quả của `useTabPanel`: truyền vào `Tabs panel` và hiện `content` thay nội dung gốc khi có. */
export interface TabPanel {
  tabs: unknown[];
  active?: unknown;
  content: ReactNode;
  panelId: string;
  select(id?: string): void;
}

/** Cột thêm vào một danh sách. Mỗi danh sách truyền một dòng theo AdminListName. */
export interface ListColumn {
  list: AdminListName;
  id: string;
  title: string;
  width?: number;
  align?: "left" | "right" | "center";
  component: ComponentType<{ row: any }>;
}

/** Nút trên từng dòng của một danh sách. */
export interface ListRowAction {
  list: AdminListName;
  id: string;
  title: string;
  icon?: ComponentType<any>;
  component?: ComponentType<{ row: any; navigate?: (path: string) => void }>;
  onClick?: (row: any, navigate: (path: string) => void) => void;
  priority?: number;
}

interface ListBulkActionOptions {
  id: string;
  title: string;
  icon?: ComponentType<any>;
  /** Hỏi lại trước khi chạy ({0} = số mục). */
  confirm?: string;
  priority?: number;
}

/** Thao tác hàng loạt nhận khóa thật của các dòng được chọn. */
export type ListBulkAction = ListBulkActionOptions & (
  | { list: AdminPageKey; run(ids: Array<string | number>): Promise<void | string> }
  | { list: "users" | "comments" | "media" | "menus" | "forms" | "audit" | "builds"; run(ids: number[]): Promise<void | string> }
  | { list: "plugins" | "themes"; run(ids: string[]): Promise<void | string> }
  | { list: "store"; run(ids: string[], context: { kind: "plugin" | "theme" }): Promise<void | string> }
  | { list: "terms"; run(ids: number[], context: { taxonomy: string }): Promise<void | string> }
  | { list: "plugin-data"; run(ids: Array<string | number>, context: { plugin: string; table: string }): Promise<void | string> }
);

/** Thao tác hàng loạt trên danh sách bài (hiện khi chọn nhiều dòng). */
export interface PostBulkAction {
  /** Quyền cần có để thấy phần này (một quyền, hoặc danh sách — có BẤT KỲ quyền nào là đủ). Thiếu quyền thì lõi tự ẩn; CMS cũ bỏ qua khoá này. */
  capability?: string | string[];
  id: string;
  title: string;
  postTypes?: string[];
  icon?: ComponentType<any>;
  /** Hỏi lại trước khi chạy (vd "Đặt hết hàng cho {0} sản phẩm?" — {0} = số mục). */
  confirm?: string;
  /** Gọi API của plugin; ném lỗi để báo thất bại. Xong thì danh sách tự tải lại. */
  run(ids: number[]): Promise<void | string>;
  priority?: number;
}

/** Bộ lọc thêm vào danh sách bài: chọn một giá trị → chỉ hiện bài có meta[metaKey] == giá trị đó. */
export interface PostListFilter {
  id: string;
  /** Nhãn của lựa chọn "tất cả", vd "Mọi tình trạng kho". */
  label: string;
  postTypes?: string[];
  metaKey: string;
  /** value là JSON ("true", "12", "\"instock\"") hoặc chuỗi thường. */
  options: Array<{ value: string; label: string }>;
}

export interface UserProfileBoxProps {
  user: { id: number; userName: string; email: string; displayName: string; roles: string[] };
  /** Meta của người dùng (trừ khoá bắt đầu bằng "_" — dữ liệu riêng của plugin). */
  meta: Record<string, any>;
  /** Lưu ngay các khoá (null = xoá). Trả về meta mới. */
  saveMeta(patch: Record<string, any>): Promise<Record<string, any>>;
  /** Đang xem hồ sơ của chính mình. */
  isSelf: boolean;
  /** Form "Thêm thành viên" (CMS ≥ 1.35.0): chưa có tài khoản — `user.id` = 0, `saveMeta` giữ tạm, CMS ghi sau khi tạo. */
  isNew?: boolean;
}

/** Hộp thêm vào trang sửa thành viên, "Hồ sơ của bạn" và (CMS ≥ 1.35.0) form thêm thành viên — dữ liệu lưu trong user meta. */
export interface UserProfileBox {
  /** Quyền cần có để thấy phần này (một quyền, hoặc danh sách — có BẤT KỲ quyền nào là đủ). Thiếu quyền thì lõi tự ẩn; CMS cũ bỏ qua khoá này. */
  capability?: string | string[];
  id: string;
  title: string;
  description?: string;
  /** Chỉ hiện với thành viên có một trong các vai trò này (bỏ trống = mọi người). */
  roles?: string[];
  component: ComponentType<UserProfileBoxProps>;
  priority?: number;
}

export interface MetaBoxesProps {
  postType: string;
  context?: "main" | "side" | "normal" | "all";
  post: { id?: number; title: string; slug: string; status: string; meta: Record<string, any>; [k: string]: any };
  meta: Record<string, any>;
  setMeta(key: string, value: any, opts?: { silent?: boolean }): void;
  setSlug?(slug: string): void;
  content?: any;
  excerpt?: string;
  link?: string;
  siteUrl?: string;
  locale?: string;
  featuredMedia?: any;
  terms?: Record<string, number[]>;
  excludeIds?: string[];
  className?: string;
}

export interface AdminHookRegistry {
  addAction(hook: string, namespace: string, callback: (...args: any[]) => void, priority?: number): void;
  doAction(hook: string, ...args: any[]): void;
  addFilter<T = any>(filter: string, namespace: string, callback: (value: T, ...args: any[]) => T, priority?: number): void;
  applyFilters<T = any>(filter: string, value: T, ...args: any[]): T;
  removeAction(hook: string, namespace: string): void;
  removeFilter(filter: string, namespace: string): void;
  hasAction(hook: string, namespace?: string): boolean;
  hasFilter(filter: string, namespace?: string): boolean;
}

type Placement = "top" | "bottom" | "left" | "right" | "top-start" | "top-end" | "bottom-start" | "bottom-end" | "left-start" | "left-end" | "right-start" | "right-end";

/**
 * Bộ component UI của admin — plugin dùng để giao diện đồng bộ với admin. Xem trực tiếp mọi component tại trang /ui-kit trong admin.
 * Mục đánh dấu "UI kit v2" chỉ có trên CMS mới (từ 22/10/2026); SDK tự thay bằng bản đơn giản khi CMS cũ chưa có.
 */
export interface GalleryItem { id: number; url: string; /** "video": hiện nút phát, xem trong Lightbox */ type?: "image" | "video"; alt?: string; posterUrl?: string | null }
export interface LightboxItem { url: string; type?: "image" | "video"; alt?: string; posterUrl?: string | null }
/** Thuộc tính tay nắm kéo — chỉ truyền nguyên cho `SortableHandle`, không đọc bên trong. */
export type SortableHandleProps = { attributes: unknown; listeners: unknown; setActivatorNodeRef(el: HTMLElement | null): void };
export interface SortableRenderState { handle: SortableHandleProps; dragging: boolean; index: number; /** true khi đang vẽ bản đang kéo (không đặt nút bên trong) */ overlay: boolean }
export interface SortableListProps<T> {
  items: T[]; getId(item: T): string | number; onChange(items: T[]): void; render(item: T, state: SortableRenderState): ReactNode;
  layout?: "list" | "grid"; className?: string; itemClassName?(item: T, index: number): string | undefined; disabled?: boolean; label?: string; children?: ReactNode;
}
export type BoardColumns = Record<string, string[]>;
export interface SortableBoardProps {
  /** Thứ tự id khối của từng cột, vd { main: ["info","images"], side: ["status"] } */
  columns: BoardColumns; onChange(next: BoardColumns): void; render(id: string, state: SortableRenderState): ReactNode;
  columnClassName?(col: string): string | undefined; className?: string; /** id khối không kéo được */ fixed?: string[];
}

/** Khai cho Trợ lý AI trong `ContentEditor`. */
export interface ContentEditorAi {
  /** Loại tài liệu plugin đăng ký ở máy chủ (`IAiDocument`), dạng `<slug>/<loại>`, và mã của tài liệu. Bỏ trống: ô nội dung chung. */
  type?: string;
  id?: string;
  locale?: string;
  /** Các ô chữ ngoài nội dung mà AI được đọc và điền (tên, tóm tắt…). Không đưa mật khẩu, mã bí mật vào đây. */
  fields?: Array<{ key: string; label: string; value: string; maxLength?: number; hint?: string }>;
  /** AI điền một ô trong `fields`: cập nhật form của bạn, người dùng vẫn bấm Lưu. */
  onField?(key: string, value: string): void;
}

export interface ContentEditorProps {
  id: string | number;
  value: unknown;
  onChange(content: unknown): void;
  height?: number;
  kind?: string;
  className?: string;
  label?: string;
  ai?: ContentEditorAi | false;
}

export interface UiKit {
  /**
   * Nút. CMS mới: `variant` thêm `soft` · `link` · `success` · `warning`; `size` thêm `lg` và `icon` (nút vuông chỉ có biểu tượng — cần `aria-label`); `fullWidth`; `href` vẽ thẻ `<a>`.
   * `loading`, hoặc `onClick` trả về Promise (nút tự bận tới khi xong): khoá bấm, `aria-busy`, spinner hiện sau 150ms. CMS cũ chỉ có 4 kiểu đầu và cỡ sm/md.
   */
  Button: ComponentType<{ variant?: "primary" | "secondary" | "danger" | "ghost" | "soft" | "link" | "success" | "warning"; size?: "sm" | "md" | "lg" | "icon" | "inline"; loading?: boolean; icon?: ReactNode; fullWidth?: boolean; loadingText?: ReactNode; href?: string; target?: string; rel?: string; download?: string | boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>>;
  /** Ô nhập một dòng. CMS mới: `size` sm · md · lg, `status`, `prefix`/`suffix`, `clearable`, `revealable` (mật khẩu), `loading`, `showCount` (cần `maxLength`). */
  Input: ComponentType<Omit<React.InputHTMLAttributes<HTMLInputElement>, "size" | "prefix"> & { ref?: React.Ref<HTMLInputElement>; size?: "sm" | "md" | "lg"; status?: "error" | "warning"; prefix?: ReactNode; suffix?: ReactNode; clearable?: boolean; onClear?(): void; revealable?: boolean; loading?: boolean; showCount?: boolean; labels?: Partial<UiLabels> }>;
  /** Ô nhiều dòng. CMS mới: `status`, `autosize` (tự giãn, có thể giới hạn số dòng), `showCount`. */
  Textarea: ComponentType<React.TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: React.Ref<HTMLTextAreaElement>; status?: "error" | "warning"; autosize?: boolean | { minRows?: number; maxRows?: number }; showCount?: boolean }>;
  /**
   * Ô chọn chung. Chữ ký như `<select>` (`value`, `onChange(e)` với `e.target.value`) chạy ở mọi CMS; từ CMS 1.35.0 thêm: tìm kiếm tự bật từ 8 mục,
   * mục có mô tả / biểu tượng / nhóm, `allowClear`, `size`, `status`, `loading`, `onSearch`, `footer`, `onValueChange(value)`. CMS cũ bỏ qua các thuộc tính mới.
   */
  Select: ComponentType<Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "size"> & {
    options: SelectOption[]; onValueChange?(v: string): void; size?: "sm" | "md" | "lg"; status?: "error" | "warning"; loading?: boolean; allowClear?: boolean;
    showSearch?: boolean | "auto"; onSearch?(q: string): void; notFound?: ReactNode; footer?: ReactNode; filterOption?(q: string, o: SelectOption): boolean; labels?: Partial<UiLabels>;
    /** CMS mới: kiểu khung `outlined` · `borderless` · `filled`; `prefix` biểu tượng bên trái; `renderOption` / `renderValue` vẽ riêng mục và giá trị đang chọn. */
    variant?: "outlined" | "borderless" | "filled"; prefix?: ReactNode; renderOption?(o: SelectOption, state: { selected: boolean; active: boolean }): ReactNode; renderValue?(o: SelectOption): ReactNode;
    /** Dòng "Tạo 'chữ vừa gõ'": gọi khi chọn tạo mới, trả về giá trị của mục mới (có thể là Promise — tạo ở máy chủ rồi trả `id`). */
    onCreate?(text: string): string | void | Promise<string | void>; createLabel?(text: string): ReactNode;
    /** Danh sách rất dài: chỉ dựng phần đang nhìn thấy từ số dòng này (mặc định 200). `onLoadMore` + `hasMore`: tải thêm khi cuộn gần cuối. */
    virtualizeAfter?: number; onLoadMore?(): void; hasMore?: boolean;
  }>;
  /** `ariaLabel` khi không có nhãn hiện; `indeterminate` = chọn một phần. */
  Checkbox: ComponentType<{ checked: boolean; onChange(checked: boolean): void; label?: ReactNode; disabled?: boolean; description?: ReactNode; ariaLabel?: string; indeterminate?: boolean }>;
  /** Nhãn + chú thích/lỗi tự gắn vào ô nhập đầu tiên bên trong (trình đọc màn hình). */
  /** CMS mới: `required` (dấu * + aria-required), `optional` ("tuỳ chọn"), `layout="horizontal"` (nhãn bên trái khi khung ≥ 512px). */
  Field: ComponentType<{ label: ReactNode; help?: ReactNode; error?: ReactNode; children: ReactNode; className?: string; required?: boolean; optional?: boolean; layout?: "vertical" | "horizontal"; labels?: Partial<UiLabels> }>;
  Card: ComponentType<{ /** Mã cố định để tiện ích khác chèn quanh thẻ (CMS > 1.63). */ slotId?: string; title?: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; padded?: boolean }>;
  PageHeader: ComponentType<{ title: ReactNode; description?: ReactNode; actions?: ReactNode }>;
  /** Bảng. Sắp xếp: cột `sortable` + `sort`/`onSort`; ẩn cột + mật độ: lấy từ `useTableSettings`. */
  Table: ComponentType<{
    /** Mã cố định cho bảng phụ trong một trang (CMS > 1.63). */
    slotId?: string;
    columns: Column<any>[]; rows: any[]; rowKey?: (row: any) => string | number; empty?: ReactNode; loading?: boolean;
    selectable?: boolean; selected?: Set<string | number>; onSelect?(s: Set<string | number>): void; onRowClick?(row: any): void;
    sort?: SortState; onSort?(s: SortState): void; hiddenColumns?: string[]; density?: Density; ariaLabel?: string; labels?: Partial<UiLabels>;
    /** Bảng cao tối đa, cuộn dọc bên trong và tiêu đề dính. CMS mới. */
    maxHeight?: number | string; showHeader?: boolean;
    /** Dòng mở rộng: `expandable` thêm cột mũi tên; `renderExpanded(row)` là nội dung; điều khiển từ ngoài bằng `expanded` + `onExpand`. */
    expandable?: boolean; expanded?: Set<string | number>; onExpand?(s: Set<string | number>): void; renderExpanded?: (row: any) => ReactNode;
    /** Chèn dòng phân nhóm trước một dòng dữ liệu (trả `null` thì không chèn). */
    renderGroupHeader?: (row: any, index: number, prev: any | undefined) => ReactNode;
    /** Thuộc tính theo dòng (kéo thả, `data-*`) và lớp riêng. */
    rowProps?: (row: any) => React.HTMLAttributes<HTMLTableRowElement> & Record<`data-${string}`, string | undefined>; rowClassName?: (row: any) => string | undefined;
    /** Khung chứa hẹp hơn 512px: mỗi dòng thành một thẻ (nhãn cột – giá trị) thay vì cuộn ngang. */
    cards?: boolean;
    /** Dữ liệu từ máy chủ: bộ lọc cột đang áp dụng (hiện thành chip), thay đổi và xoá tất cả. Thường rải `useTableState().tableProps`. CMS mới. */
    filters?: FilterMap; onFilterChange?(key: string, value: FilterValue | undefined): void; onClearFilters?(): void;
    /** `loading` khi đã có dòng = đang tải lại (giữ dòng cũ, mờ đi + thanh tiến trình); chưa có dòng = khung xương. `error` + `onRetry`: báo lỗi và thử lại. */
    error?: ReactNode; onRetry?(): void;
    /** Chọn dòng nhiều trang: có `total` > số dòng hiện tại và đã chọn hết trang thì hiện "Chọn cả N mục" (`allMatching` / `onAllMatching`). `isRowSelectable` khoá chọn từng dòng. */
    total?: number; allMatching?: boolean; onAllMatching?(on: boolean): void; isRowSelectable?: (row: any) => boolean;
    /** Chỉ một số dòng mở rộng được. */
    rowExpandable?: (row: any) => boolean;
  }>;
  /** CMS mới: `variant` soft · solid · outline, `size` sm · md · lg, `onRemove` (chip có nút gỡ). */
  Badge: ComponentType<{ tone?: "gray" | "green" | "yellow" | "red" | "blue" | "purple"; children: ReactNode; dot?: boolean; variant?: "soft" | "solid" | "outline"; size?: "sm" | "md" | "lg"; onRemove?(): void; labels?: Partial<UiLabels> }>;
  /** Hộp thoại (= Dialog): giữ focus bên trong, Esc / bấm ra ngoài để đóng, trả focus khi đóng. */
  /** Cỡ: `size` sm 400 · md 520 · lg 720 · xl 960 · full (kín màn hình) hoặc `width`; `fullscreenOnMobile` kín màn hình trên điện thoại. CMS mới. */
  Modal: ComponentType<{ slotId?: string; open: boolean; title: ReactNode; onClose(): void; children: ReactNode; footer?: ReactNode; width?: number; size?: "sm" | "md" | "lg" | "xl" | "full"; fullscreenOnMobile?: boolean; description?: ReactNode; dismissOnBackdrop?: boolean }>;
  Spinner: ComponentType<{ className?: string }>;
  EmptyState: ComponentType<{ title: ReactNode; description?: ReactNode; action?: ReactNode; icon?: ReactNode }>;
  MediaPicker: ComponentType<{ value?: { id: number; url: string } | null; onChange(value: { id: number; url: string } | null): void; accept?: string }>;
  /** Có `children` thì hiện nhãn bên cạnh; không thì cần `label` (đọc cho trình đọc màn hình). */
  /** Có `children` thì hiện nhãn bên cạnh; không thì `label` chỉ là tên cho trình đọc màn hình. CMS mới: `size="sm"`, `loading`. */
  Switch: ComponentType<{ checked: boolean; onChange(v: boolean): void; disabled?: boolean; label?: string; children?: ReactNode; description?: ReactNode; size?: "sm" | "md"; loading?: boolean }>;
  IconButton: ComponentType<{ label: string; active?: boolean; size?: "sm" | "md" | "lg"; children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>>;
  /** Icon AI chuẩn của Ecomweb (SVG, cỡ mặc định size-4) — dùng cho mọi nút AI thay vì emoji (CMS ≥ 1.26.11). */
  AiIcon?: ComponentType<{ className?: string }>;
  AiFix?: ComponentType<AiFixProps>;
  /** Xem trước / áp dụng (một phần) / từ chối / hoàn tác một bộ thay đổi AI đề xuất (CMS có AI › Thay đổi). */
  ChangesetReview?: ComponentType<{ id: number; onDone?: () => void }>;
  /**
   * (CMS ≥ 1.31) Ô giữ chỗ trong `edit` của khối plugin — cùng kiểu với khối lõi; chỉ có trong khung soạn, website không vẽ gì khi ô trống.
   * Khối không có `edit` đã tự có ô giữ chỗ cho thuộc tính media / chữ / url (`placeholder` trong defineBlock để chọn ô, đánh dấu bắt buộc).
   */
  MediaPlaceholder?: ComponentType<{ kind: "image" | "gallery" | "video" | "audio" | "file"; onSelect(items: Array<{ id: number | string; url: string; mimeType: string; fileName: string; alt?: string }>): void; onUrl?(url: string): void; title?: ReactNode; accept?: string; extra?: ReactNode; compact?: boolean; className?: string }>;
  TextPlaceholder?: ComponentType<{ value: string; onChange(v: string): void; placeholder: string; multiline?: boolean; label?: string; required?: boolean; className?: string }>;
  LinkPlaceholder?: ComponentType<{ onSubmit(url: string): void; title?: ReactNode; hint?: ReactNode; embed?: boolean; validate?(url: string): boolean; buttonText?: string; label?: string; defaultValue?: string; className?: string }>;
  PickPlaceholder?: ComponentType<{ label: string; options: UiOption[]; value?: string | null; onChange(v: string): void; title?: ReactNode; createLabel?: string; onCreate?(): void; hint?: ReactNode; className?: string }>;
  /** Nút "+ Thêm khối" giữa khối chứa (mở trình chèn tại chỗ). */
  AddBlockButton?: ComponentType<{ label?: string; className?: string }>;
  Section: ComponentType<{ slotId?: string; title: ReactNode; children: ReactNode; defaultOpen?: boolean; actions?: ReactNode }>;
  ViewGroup?: ComponentType<{ kind?: SlotKind; children: ReactNode }>;
  useItemSlots?: () => ItemSlots;
  /** CMS mới: `variant` line · pills; mục có `icon`, `disabled`; phím ←/→/Home/End bỏ qua tab khoá. */
  Tabs: ComponentType<{ slotId?: string; panel?: TabPanel; value: string; onChange(v: string): void; items: Array<{ value: string; label: ReactNode; count?: number; icon?: ReactNode; disabled?: boolean }>; variant?: "line" | "pills" }>;
  /** Trạng thái thẻ do tiện ích thêm vào một nhóm thẻ (CMS > 1.63). */
  useTabPanel?: (slotId: string | undefined, value: string) => TabPanel;
  MetaBoxes: ComponentType<MetaBoxesProps>;
  /** Hộp của plugin khác cho đối tượng trong bảng riêng (CMS ≥ 1.18.0). */
  ObjectMetaBoxes?: ComponentType<ObjectMetaBoxesProps>;
  Slot: ComponentType<{ name: string; props?: any; fallback?: ReactNode; postType?: string; className?: string }>;
  Fill: ComponentType<{ name: string; priority?: number; children: ReactNode }>;

  // ----- UI kit v2 -----
  Dialog?: UiKit["Modal"];
  /** Ngăn trượt từ `side` (right · left · top · bottom); cỡ `size` sm · md · lg · xl · full hoặc `width`; `mobileSheet`: dưới 640px thành tấm trượt từ dưới lên. CMS mới (CMS cũ chỉ left / right + `width`). */
  Drawer?: ComponentType<{ slotId?: string; open: boolean; title: ReactNode; onClose(): void; children: ReactNode; footer?: ReactNode; width?: number; size?: "sm" | "md" | "lg" | "xl" | "full"; side?: "left" | "right" | "top" | "bottom"; mobileSheet?: boolean; description?: ReactNode }>;
  /** Bọc một nút: bấm thì hiện hộp nhỏ xác nhận ngay cạnh nút. `onConfirm` trả Promise thì nút Xác nhận bận tới khi xong rồi mới đóng. CMS cũ: dùng hộp thoại `confirm` thay thế. */
  Popconfirm?: ComponentType<{ title: ReactNode; description?: ReactNode; confirmLabel?: string; cancelLabel?: string; danger?: boolean; onConfirm(): void | Promise<unknown>; onCancel?(): void; children: React.ReactElement; placement?: "top" | "bottom" | "left" | "right"; labels?: Partial<UiLabels> }>;
  Popover?: ComponentType<{ trigger: (p: { open: boolean; toggle(): void }) => ReactNode; children: (close: () => void) => ReactNode; align?: "start" | "end"; className?: string; placement?: Placement }>;
  /** Menu thả xuống chuẩn bàn phím: `trigger` là một phần tử (Button/IconButton). */
  DropdownMenu?: ComponentType<{ slotId?: string; trigger: React.ReactElement; children: ReactNode; align?: "start" | "end"; className?: string; placement?: Placement }>;
  MenuItem?: ComponentType<{ icon?: ReactNode; children: ReactNode; onClick?(): void; danger?: boolean; shortcut?: ReactNode; disabled?: boolean; keepOpen?: boolean }>;
  MenuSeparator?: ComponentType<{}>;
  MenuLabel?: ComponentType<{ children: ReactNode }>;
  /** Mục bật / tắt trong menu (dấu tick). Mặc định đóng menu sau khi chọn; `keepOpen` để chọn nhiều mục liền nhau. CMS mới. */
  MenuCheckboxItem?: ComponentType<{ checked: boolean; onCheckedChange(v: boolean): void; children: ReactNode; icon?: ReactNode; disabled?: boolean; keepOpen?: boolean }>;
  /** Nhóm chọn một trong menu: các `MenuRadioItem` bên trong; `label` là tiêu đề nhóm. CMS mới. */
  MenuRadioGroup?: ComponentType<{ value: string; onValueChange(v: string): void; label?: ReactNode; children: ReactNode }>;
  MenuRadioItem?: ComponentType<{ value: string; children: ReactNode; icon?: ReactNode; disabled?: boolean; keepOpen?: boolean }>;
  /** Gom các mục dưới một tiêu đề (đọc là nhóm). CMS mới. */
  MenuGroup?: ComponentType<{ label: ReactNode; children: ReactNode }>;
  /** Menu con: mục có mũi tên mở menu thứ hai bên cạnh (→ / Enter mở, ← / Esc đóng, rê chuột cũng mở); lồng được nhiều cấp. CMS cũ: các mục con hiện liền ngay trong menu cha. */
  MenuSub?: ComponentType<{ label: ReactNode; icon?: ReactNode; children: ReactNode; disabled?: boolean }>;
  /** Menu chuột phải: bọc vùng cần menu; bấm phải, giữ ~0,5 giây trên cảm ứng, hoặc phím Menu / Shift+F10. CMS cũ: chỉ hiện nội dung bên trong, không có menu. */
  ContextMenu?: ComponentType<{ slotId?: string; menu: ReactNode; children: ReactNode; disabled?: boolean; className?: string }>;
  /** Chú thích khi rê chuột / focus bàn phím; con phải nhận focus được. */
  Tooltip?: ComponentType<{ content: ReactNode; children: React.ReactElement; placement?: Placement; delay?: number }>;
  Skeleton?: ComponentType<{ className?: string; circle?: boolean }>;
  /** Vài dòng chữ giả (dòng cuối ngắn hơn). CMS mới. */
  SkeletonText?: ComponentType<{ lines?: number; className?: string }>;
  /**
   * Thông báo nằm trong trang (khác `notify` là thông báo nổi). `warning` / `danger` đọc ngay (role="alert"). CMS mới: dùng `hasUi("Alert")`; SDK tự dựng bản đơn giản cho CMS cũ.
   */
  Alert?: ComponentType<{ tone?: "info" | "success" | "warning" | "danger"; title?: ReactNode; children?: ReactNode; icon?: ReactNode | false; action?: ReactNode; onClose?(): void; className?: string; labels?: Partial<UiLabels> }>;
  /** Thanh tiến trình. Bỏ `value` (hoặc `indeterminate`) = chưa biết bao lâu. CMS mới; CMS cũ: `<progress>` gốc. */
  Progress?: ComponentType<{ value?: number; max?: number; tone?: "accent" | "success" | "warning" | "danger"; size?: "sm" | "md" | "lg"; label?: ReactNode; showValue?: boolean; indeterminate?: boolean; ariaLabel?: string }>;
  /** Ô tìm kiếm: `Input` có kính lúp và nút xoá. */
  SearchInput?: ComponentType<Omit<React.InputHTMLAttributes<HTMLInputElement>, "size" | "prefix" | "type"> & { size?: "sm" | "md" | "lg"; status?: "error" | "warning"; loading?: boolean; onClear?(): void; labels?: Partial<UiLabels> }>;
  /**
   * Đổi chữ nội bộ của bộ UI trong một nhánh giao diện (như `ConfigProvider` của Ant Design). Lồng nhau thì nhánh trong đè nhánh ngoài từng khoá.
   * Thứ tự ưu tiên: prop `labels` của component → provider gần nhất → file ngôn ngữ của lõi. CMS cũ: chỉ hiện nội dung bên trong, không đổi chữ.
   */
  UiLabelsProvider?: ComponentType<{ labels: Partial<UiLabels>; children: ReactNode }>;
  /** Chọn màu: màu gợi ý, bộ chọn hệ điều hành, ô nhập mã #rgb / #rrggbb, `allowAlpha` thêm độ trong suốt ("#rrggbbaa"), ống hút. Giá trị luôn được chuẩn hoá. CMS cũ: `<input type="color">`. */
  ColorPicker?: ComponentType<{ value: string | null; onChange(v: string | null): void; presets?: string[]; allowAlpha?: boolean; clearable?: boolean; ariaLabel?: string; disabled?: boolean; status?: "error" | "warning"; labels?: Partial<UiLabels> }>;
  /** Sửa danh sách khoá – giá trị: khoá trùng báo lỗi, Enter ở ô giá trị cuối thêm dòng, dán nhiều dòng `KHOÁ=giá trị` thì tách dòng. `kvToRecord` / `kvFromRecord` đổi qua lại với object. CMS cũ: ô văn bản nhiều dòng. */
  KeyValueEditor?: ComponentType<{ value: KV[]; onChange(v: KV[]): void; keyPlaceholder?: string; valuePlaceholder?: string; max?: number; disabled?: boolean; ariaLabel?: string; validateKey?(key: string): string | undefined; labels?: Partial<UiLabels> }>;
  /** Tải tệp: vùng thả (hoặc bấm / Enter), kiểm tra loại – dung lượng – số lượng ở máy, danh sách tệp kèm tiến trình / lỗi / thử lại. Việc tải thật do trang làm. CMS cũ: `<input type="file">`. */
  FileUpload?: ComponentType<{ accept?: string; multiple?: boolean; maxSize?: number; maxFiles?: number; onFiles(files: File[]): void; onReject?(rejected: RejectedFile[]): void; files?: UploadItem[]; onRemove?(id: string): void; onRetry?(id: string): void; hint?: ReactNode; disabled?: boolean; ariaLabel?: string; labels?: Partial<UiLabels> }>;
  /** Nhập mã ngắn (OTP): mỗi ký tự một ô, tự nhảy ô, Backspace lùi, dán cả mã, `onComplete` khi đủ. CMS cũ: một ô nhập. */
  PinInput?: ComponentType<{ length?: number; value: string; onChange(v: string): void; onComplete?(v: string): void; type?: "number" | "text"; mask?: boolean; autoFocus?: boolean; disabled?: boolean; ariaLabel?: string; status?: "error" | "warning"; labels?: Partial<UiLabels> }>;
  /** Chữ sửa tại chỗ: bấm / Enter / F2 để sửa, Enter lưu, Esc huỷ, rời ô cũng lưu; `onCommit` trả Promise thì hiện đang lưu, lỗi thì giữ ô sửa. CMS cũ: ô nhập thường. */
  Editable?: ComponentType<{ value: string; onCommit(next: string): void | Promise<unknown>; placeholder?: string; validate?(v: string): string | undefined; multiline?: boolean; disabled?: boolean; ariaLabel?: string; className?: string; labels?: Partial<UiLabels> }>;
  /** Biểu đồ cột (`stacked` để chồng): màu theo token, tooltip khi rê / ← →, chú giải bấm để ẩn chuỗi, bảng dữ liệu ẩn cho trình đọc màn hình. `labels` là nhãn trục X; chữ nội bộ dùng `uiLabels`. CMS cũ: bảng số liệu. */
  BarChart?: ComponentType<{ labels: string[]; tickLabels?: string[]; series: ChartSeries[]; stacked?: boolean; height?: number; format?(n: number): string; ariaLabel: string; loading?: boolean; emptyText?: string; labels_?: Partial<UiLabels> }>;
  /** Biểu đồ đường (`area` tô vùng dưới đường). CMS cũ: bảng số liệu. */
  LineChart?: ComponentType<{ labels: string[]; tickLabels?: string[]; series: ChartSeries[]; area?: boolean; height?: number; format?(n: number): string; ariaLabel: string; loading?: boolean; emptyText?: string; labels_?: Partial<UiLabels> }>;
  /** Bánh khuyên: phần trăm từng mảnh, tổng ở giữa (`centerLabel`). CMS cũ: danh sách. */
  DonutChart?: ComponentType<{ data: Array<{ label: string; value: number; color?: ChartColor }>; size?: number; format?(n: number): string; centerLabel?: string; ariaLabel: string; loading?: boolean; emptyText?: string; labels?: Partial<UiLabels> }>;
  /** Đường nhỏ (không trục, không chú giải) đặt cạnh một con số. CMS cũ: dãy số. */
  Sparkline?: ComponentType<{ values: number[]; color?: ChartColor; width?: number | "fill"; height?: number; area?: boolean; ariaLabel: string }>;
  /** Bảng lệnh (Ctrl/⌘+K do trang tự gắn qua `useHotkeys`): gõ không dấu vẫn khớp, ↑ ↓ Enter Esc, nhóm, phím tắt, lệnh khoá. CMS cũ: danh sách nút. */
  CommandPalette?: ComponentType<{ open: boolean; onClose(): void; commands: Command[]; placeholder?: string; emptyText?: ReactNode; onQueryChange?(q: string): void; loading?: boolean; labels?: Partial<UiLabels> }>;
  /** Lịch tháng có sự kiện (nhiều ngày, "+N nữa", bàn phím); khung hẹp thu thành chấm màu. CMS cũ: danh sách sự kiện. */
  Calendar?: ComponentType<{ events?: CalendarEvent[]; month?: Date; onMonthChange?(first: Date): void; onDayClick?(date: string): void; onEventClick?(e: CalendarEvent): void; weekStart?: 0 | 1; maxPerDay?: number; ariaLabel?: string; labels?: Partial<UiLabels> }>;
  /** Vùng cuộn có bóng mờ ở mép còn nội dung, `onReachEnd` để tải thêm, cuộn được bằng bàn phím. */
  ScrollArea?: ComponentType<{ children: ReactNode; maxHeight?: number | string; orientation?: "vertical" | "horizontal" | "both"; shadows?: boolean; onReachEnd?(): void; className?: string; ariaLabel?: string; labels?: Partial<UiLabels> }>;
  /** Các khung chia được: kéo, phím ← → (Shift ×5), Home/End, bấm đúp đặt lại, nhớ kích thước qua `storageKey`; dưới 512px xếp chồng. CMS cũ: chia đều. */
  ResizablePanels?: ComponentType<{ children: ReactNode; direction?: "horizontal" | "vertical"; defaultSizes?: number[]; sizes?: number[]; onSizesChange?(s: number[]): void; minSize?: number; storageKey?: string; className?: string; labels?: Partial<UiLabels> }>;
  /** Ảnh đại diện: ảnh `src`, lỗi / không có thì chữ cái đầu của `name` trên nền màu cố định theo tên; `status` thêm chấm trạng thái. CMS mới. */
  Avatar?: ComponentType<{ src?: string | null; name?: string; size?: "xs" | "sm" | "md" | "lg" | "xl"; shape?: "circle" | "square"; status?: "online" | "offline" | "busy" | "away"; icon?: ReactNode; className?: string }>;
  /** Nhiều ảnh đại diện chồng nhau; quá `max` thì gộp "+N". CMS mới. */
  AvatarGroup?: ComponentType<{ items: Array<{ src?: string | null; name?: string }>; max?: number; size?: "xs" | "sm" | "md" | "lg" | "xl" }>;
  /** Đường dẫn trang; mục cuối là trang hiện tại; quá `maxItems` (mặc định 5) thì mục giữa gộp vào nút "…". CMS mới. */
  Breadcrumb?: ComponentType<{ items: BreadcrumbItem[]; maxItems?: number; labels?: Partial<UiLabels> }>;
  /** Các mục gập / mở: `type` single (mặc định) · multiple; `value` / `defaultValue` luôn là mảng; ↑ ↓ Home End giữa các tiêu đề. CMS cũ: `<details>`. */
  Accordion?: ComponentType<{ slotId?: string; items: AccordionItem[]; type?: "single" | "multiple"; value?: string[]; defaultValue?: string[]; onValueChange?(v: string[]): void; collapsible?: boolean; className?: string }>;
  /** Các bước của quy trình; `current` (từ 0); `onChange` biến bước đã qua thành nút quay lại; khung < 512px tự xếp dọc. CMS mới. */
  Steps?: ComponentType<{ items: StepItem[]; current: number; onChange?(i: number): void; orientation?: "horizontal" | "vertical" }>;
  /** Đường kẻ phân cách, có thể kèm chữ ở giữa; `orientation="vertical"` cho thanh công cụ. */
  Divider?: ComponentType<{ label?: ReactNode; orientation?: "horizontal" | "vertical"; className?: string }>;
  /** Nút sao chép `value` vào clipboard (tick ~1,5 giây, báo cho trình đọc màn hình). CMS mới. */
  CopyButton?: ComponentType<{ value: string; size?: "icon" | "sm" | "md"; variant?: "ghost" | "secondary"; label?: ReactNode; labels?: Partial<UiLabels>; className?: string }>;
  /** Khối mã (không tô màu cú pháp): nút sao chép, số dòng, `maxHeight`. CMS mới. */
  CodeBlock?: ComponentType<{ code: string; language?: string; copyable?: boolean; wrap?: boolean; lineNumbers?: boolean; maxHeight?: number; className?: string }>;
  /** Thanh trượt chọn một số: phím mũi tên theo `step`, PageUp / PageDown 10%, Home / End; bấm hoặc kéo. CMS mới; CMS cũ: `<input type="range">`. */
  Slider?: ComponentType<{ value: number; onChange(v: number): void; min?: number; max?: number; step?: number; disabled?: boolean; ariaLabel?: string; showValue?: boolean; format?(v: number): string; marks?: Array<{ value: number; label?: ReactNode }>; className?: string }>;
  /** Thanh trượt chọn khoảng `[từ, đến]` (hai núm không vượt qua nhau). CMS mới. */
  RangeSlider?: ComponentType<{ value: [number, number]; onChange(v: [number, number]): void; min?: number; max?: number; step?: number; disabled?: boolean; ariaLabel?: string; showValue?: boolean; format?(v: number): string; marks?: Array<{ value: number; label?: ReactNode }>; className?: string }>;
  /** Nhóm ô tích: `value` là danh sách giá trị đang chọn. */
  CheckboxGroup?: ComponentType<{ value: string[]; onChange(v: string[]): void; options: Array<{ value: string; label: ReactNode; description?: ReactNode; disabled?: boolean }>; direction?: "vertical" | "horizontal"; ariaLabel?: string; disabled?: boolean }>;
  /** Chọn một trong danh sách dài, gõ để lọc (không dấu). `onSearch` để tải gợi ý từ máy chủ. */
  Combobox?: ComponentType<{ value: string | null; onChange(v: string | null): void; options: UiOption[]; placeholder?: string; disabled?: boolean; ariaLabel?: string; onSearch?(q: string): void; clearable?: boolean; className?: string; emptyText?: ReactNode; labels?: Partial<UiLabels> }>;
  /**
   * Một ô duy nhất cho đường dẫn: gõ `https://…` hoặc `/duong-dan` thì lưu luôn; gõ chữ thì gợi ý trang / bài ngay dưới ô; chọn xong hiện thẻ gọn
   * "Tiêu đề · /duong-dan" + mở trang + xoá. Giá trị luôn là chuỗi. `picked` có khi người dùng chọn một gợi ý. CMS ≥ 1.54; bản cũ: SDK dùng ô Input thường.
   */
  LinkInput?: ComponentType<{ value: string; onChange(url: string, picked?: { url: string; title: string; type?: string }): void; search?(q: string): Promise<Array<{ url: string; title: string; type?: string }>>; siteUrl?: string; placeholder?: string; ariaLabel?: string; disabled?: boolean; className?: string }>;
  /** Chọn nhiều / nhập thẻ: có `options` là MultiSelect, `creatable` cho gõ giá trị mới (Enter hoặc dấu phẩy). */
  TagInput?: ComponentType<{ value: string[]; onChange(v: string[]): void; options?: UiOption[]; creatable?: boolean; placeholder?: string; ariaLabel?: string; disabled?: boolean; max?: number; onSearch?(q: string): void; labels?: Partial<UiLabels> }>;
  /** Ngày "YYYY-MM-DD"; `withTime`: "YYYY-MM-DDTHH:mm" giờ địa phương (đổi với ISO bằng `isoToLocal` / `localToIso`). */
  /** CMS mới: `loading` (spinner + chặn chọn khi đang tải ngày còn trống), `disabledDate` (khoá ngày theo điều kiện riêng), `onMonthChange` (gọi khi mở / đổi tháng để tải ngày bận), `status`. */
  DatePicker?: ComponentType<{ value: string | null; onChange(v: string | null): void; withTime?: boolean; placeholder?: string; ariaLabel?: string; disabled?: boolean; min?: string; max?: string; clearable?: boolean; weekStart?: 0 | 1 | 2 | 3 | 4 | 5 | 6; loading?: boolean; disabledDate?: (d: Date) => boolean; onMonthChange?(firstOfMonth: Date): void; status?: "error" | "warning"; labels?: Partial<UiLabels> }>;
  /** Chọn giờ (giá trị "HH:mm" 24 giờ; hiển thị theo ngôn ngữ). `step` bước phút (mặc định 5); `min` / `max` ("HH:mm") khoá giờ ngoài khoảng. CMS mới; CMS cũ: `<input type="time">`. */
  TimePicker?: ComponentType<{ value: string | null; onChange(v: string | null): void; step?: number; min?: string; max?: string; placeholder?: string; ariaLabel?: string; disabled?: boolean; clearable?: boolean; loading?: boolean; status?: "error" | "warning"; labels?: Partial<UiLabels> }>;
  /** Chọn khoảng ngày `{ from, to }` ("YYYY-MM-DD"): hai tháng cạnh nhau, mốc nhanh `presets`, `min` / `max` / `disabledDate`, `loading` + `onMonthChange` (đầu tháng bên trái). CMS cũ: hai ô `DatePicker`. */
  DateRangePicker?: ComponentType<{ value: { from: string | null; to: string | null } | null; onChange(v: { from: string | null; to: string | null } | null): void; placeholder?: string; ariaLabel?: string; disabled?: boolean; min?: string; max?: string; clearable?: boolean; weekStart?: 0 | 1 | 2 | 3 | 4 | 5 | 6; presets?: boolean | Array<{ label: string; range(): { from: string | null; to: string | null } }>; loading?: boolean; disabledDate?: (d: Date) => boolean; onMonthChange?(firstOfLeftMonth: Date): void; status?: "error" | "warning"; labels?: Partial<UiLabels> }>;
  RadioGroup?: ComponentType<{ value: string; onChange(v: string): void; options: Array<{ value: string; label: ReactNode; description?: ReactNode; disabled?: boolean }>; ariaLabel?: string; variant?: "list" | "cards" | "segmented"; disabled?: boolean }>;
  TreeView?: ComponentType<{ nodes: TreeNode[]; ariaLabel: string; checkable?: boolean; checked?: Array<string | number>; onCheck?(id: string | number, value: boolean): void; selected?: string | number | null; onSelect?(id: string | number): void; defaultExpanded?: "all" | "none" | Array<string | number>; className?: string }>;
  Pagination?: ComponentType<{ page: number; totalPages: number; onPage(p: number): void; total?: number; pageSize?: number; onPageSize?(n: number): void; pageSizes?: number[]; labels?: Partial<UiLabels> }>;
  TableSettingsMenu?: ComponentType<{ columns: Array<{ key: string; title: ReactNode }>; settings: TableSettings }>;
  // ----- Bộ component bán hàng / quản trị (CMS ≥ 1.39) -----
  /** Ô nhập tiền: `value` là số nguyên theo đơn vị nhỏ nhất của `currency` (null = trống). Phân cách hàng nghìn, không dạng mũ, báo lỗi tại ô (số quá lớn, âm, chữ lạ) và không gọi `onChange` khi sai. */
  MoneyInput?: ComponentType<{ value: number | null | undefined; onChange(v: number | null): void; currency: string; max?: number; allowNegative?: boolean; placeholder?: string; disabled?: boolean; invalid?: boolean; error?: string; ariaLabel?: string; id?: string; className?: string; onBlur?(): void }>;
  /** Ô nhập số lượng cho phép số lẻ (kg, mét): `step` là bước nhỏ nhất, `stepper` hiện nút −/+ cao 44px. */
  NumberInput?: ComponentType<{ value: number | null | undefined; onChange(v: number | null): void; step?: number; min?: number; max?: number; unit?: string; stepper?: boolean; placeholder?: string; disabled?: boolean; invalid?: boolean; error?: string; ariaLabel?: string; id?: string; className?: string }>;
  /** Bộ lọc dạng chip, chọn một hoặc nhiều. */
  FilterChips?: ComponentType<{ items: Array<{ value: string; label: ReactNode; count?: number }>; value: string[]; onChange(v: string[]): void; multiple?: boolean; label?: string }>;
  /** Thanh lưu của trang sửa: `position="top"` dính đầu trang; `"bottom"` nổi dưới, chỉ hiện khi có thay đổi. Tự cảnh báo khi rời trang chưa lưu. */
  StickyActionBar?: ComponentType<{ dirty: boolean; saving?: boolean; onSave(): void; onDiscard?(): void; title?: ReactNode; status?: ReactNode; children?: ReactNode; position?: "top" | "bottom"; saveLabel?: string; discardLabel?: string; changesLabel?: ReactNode }>;
  /** Cảnh báo khi đóng tab / bấm link nội bộ lúc `dirty` (hook). */
  useUnsavedGuard?: (dirty: boolean) => void;
  /** Danh sách quản trị đầy đủ: tab, tìm, bộ lọc, chọn nhiều + thao tác hàng loạt, bảng, phân trang, trạng thái rỗng. */
  ResourceList?: ComponentType<{
    slotId?: string;
    columns: any[]; rows: any[]; rowKey: (r: any) => string | number; loading?: boolean;
    tabs?: Array<{ value: string; label: ReactNode; count?: number }>; tab?: string; onTab?(v: string): void;
    search?: { value: string; onChange(v: string): void; placeholder?: string }; filters?: ReactNode; actions?: ReactNode;
    bulkActions?: Array<{ key: string; label: ReactNode; danger?: boolean; onRun(keys: Array<string | number>): void | Promise<void> }>;
    page?: { page: number; totalPages: number; total?: number; pageSize?: number; onPage(p: number): void; onPageSize?(n: number): void };
    empty?: ReactNode; onRowClick?(r: any): void; sort?: { key: string; dir: "asc" | "desc" } | null; onSort?(s: { key: string; dir: "asc" | "desc" } | null): void; ariaLabel?: string;
  }>;
  /** Nhiều ảnh, kéo thả (hoặc nút ←/→) để sắp xếp; ảnh đầu là ảnh đại diện. */
  /**
   * Thư viện ảnh / video: kéo sắp xếp (chuột, cảm ứng, bàn phím), thả tệp từ máy vào để tải lên, bấm xem phóng to, sửa mô tả ảnh (alt).
   * Mục đầu là ảnh đại diện. `accept` mặc định "image/"; truyền "image/,video/" để nhận video. CMS ≥ 1.40 (bản cũ chỉ có ảnh và kéo bằng chuột).
   */
  MediaGallery?: ComponentType<{ items: GalleryItem[]; onChange(items: GalleryItem[]): void; max?: number; accept?: string; disabled?: boolean; onAltChange?(id: number, alt: string): void }>;
  /** Danh sách kéo đổi thứ tự (dnd-kit của lõi — plugin không cần cài thêm). CMS ≥ 1.40. */
  SortableList?: <T>(props: SortableListProps<T>) => ReactNode;
  /** Bảng khối nhiều cột, kéo khối trong cột hoặc sang cột khác; cột trống vẫn thả được. CMS ≥ 1.40. */
  SortableBoard?: ComponentType<SortableBoardProps>;
  /** Tay nắm kéo ⋮⋮ có nhãn và dùng được bằng bàn phím; nhận `state.handle` từ render của SortableList / SortableBoard. */
  SortableHandle?: ComponentType<{ handle: SortableHandleProps; label?: string; className?: string }>;
  /** Vùng thả tệp từ máy (hoặc bấm để chọn); lọc theo `accept` ("image/*", ".csv"). CMS ≥ 1.40. */
  DropZone?: ComponentType<{ onFiles(files: File[]): void; accept?: string; multiple?: boolean; disabled?: boolean; className?: string; children?: ReactNode; label?: string }>;
  /**
   * Trình soạn nội dung dạng khối của CMS nhúng trong form (mô tả sản phẩm…): định dạng chữ, ảnh, bảng, nút, khối của theme / plugin.
   * `value` là nội dung dạng khối (`{ version, blocks }`, như `post.content`), chỉ đọc lúc mở — đổi `id` để nạp lại; `onChange` nhận nội dung mới.
   * CMS ≥ 1.40.
   *
   * Trợ lý AI có sẵn khi website bật AI, dùng được mọi khối mà không phải khai gì. `label` cho AI biết ô này là gì ("Mô tả sản phẩm").
   * `ai` để AI đọc và điền cả các ô chữ cạnh nội dung, hoặc dùng loại tài liệu riêng của plugin (`IAiDocument`); `ai={false}` tắt AI ở ô này. CMS ≥ 1.58.
   */
  ContentEditor?: ComponentType<ContentEditorProps>;
  /**
   * Trình soạn văn bản HTML dùng chung (ProseMirror): vào / ra là chuỗi HTML đã lọc. `toolbar` chọn nút: mức dựng sẵn
   * `"basic"` | `"standard"` | `"full"`, danh sách id nút (`"|"` ngăn nhóm), hoặc `{ preset, add, remove, more }`. Plugin thêm nút
   * bằng `registerRichTextButton` rồi đưa id vào `toolbar`. Giá trị đổi từ ngoài (đổi ngôn ngữ, nạp lại) được nạp vào mà không mất con trỏ
   * khi chính trình soạn vừa phát ra. CMS ≥ 1.41. Bản cũ hơn: dùng `hasUi("RichTextEditor")` để chọn ô nhập dự phòng.
   */
  RichTextEditor?: ComponentType<RichTextEditorProps>;
  /**
   * Bộ layout co giãn theo BỀ RỘNG KHUNG CHỨA (không theo màn hình) — dùng thay cho tự viết `display:grid` / media query. CMS ≥ 1.42.
   * Mốc khung chứa: `sm` ≥ 512px · `md` ≥ 672px · `lg` ≥ 896px; dưới 512px mọi lưới là 1 cột. CMS cũ: dùng `hasUi("Page")`; SDK tự rơi về bản đơn giản (flex / lưới tự chia).
   */
  Page?: ComponentType<{ width?: "full" | "container" | "narrow"; title?: ReactNode; description?: ReactNode; actions?: ReactNode; aside?: ReactNode; asideWidth?: number; children: ReactNode; className?: string }>;
  Stack?: ComponentType<{ gap?: LayoutGap; className?: string; children: ReactNode }>;
  Row?: ComponentType<{ gap?: LayoutGap; align?: "start" | "center" | "end" | "stretch" | "baseline"; justify?: "start" | "center" | "end" | "between"; wrap?: boolean; className?: string; children: ReactNode }>;
  /** `min={220}`: tự chia cột, mỗi ô tối thiểu 220px. `cols={{ base: 1, md: 2, lg: 3 }}` (hoặc số đơn = từ mốc `sm`): chia theo mốc khung chứa. */
  Grid?: ComponentType<{ cols?: LayoutCols; min?: number; gap?: LayoutGap; className?: string; children: ReactNode }>;
  Col?: ComponentType<{ span?: LayoutCols | "full"; className?: string; children: ReactNode }>;
  /** Nội dung chính + cột phụ dính khi cuộn (đứng yên, chỉ tự cuộn khi cao hơn khung nhìn). Khung chứa < 768px: xếp 1 cột. */
  SplitView?: ComponentType<{ main: ReactNode; aside: ReactNode; asideWidth?: number; side?: "left" | "right"; sticky?: boolean; stickyTop?: number; asideFirst?: boolean; className?: string }>;
  /** Thanh công cụ trên danh sách / bảng: `start` (tìm kiếm, lọc) trái, `end` (hành động) phải; xuống dòng khi hẹp. */
  Toolbar?: ComponentType<{ start?: ReactNode; end?: ReactNode; className?: string }>;
  /** Danh sách nhãn – giá trị. */
  DefinitionList?: ComponentType<{ items: Array<{ label: ReactNode; value: ReactNode }>; cols?: LayoutCols; className?: string }>;
  /** Ô số liệu (nhãn nhỏ, giá trị lớn). Đặt trong `<Grid min={180}>`. */
  Stat?: ComponentType<{ label: ReactNode; value: ReactNode; hint?: ReactNode; tone?: "default" | "success" | "danger" | "warning" }>;
  /** Hộp xem ảnh / phát video phóng to: ← → chuyển, Esc đóng. CMS ≥ 1.40. */
  Lightbox?: ComponentType<{ items: LightboxItem[]; index: number; onClose(): void; onIndex(i: number): void }>;
  /** Chọn nhiều trong cây (danh mục), có ô tìm. */
  TreeSelect?: ComponentType<{ nodes: Array<{ id: number | string; label: string; children?: any[] }>; value: Array<number | string>; onChange(v: Array<number | string>): void; searchable?: boolean; placeholder?: string; maxHeight?: number }>;
  /** Nhật ký hoạt động của một đối tượng ở cuối trang: loại lõi ("post", "media", "user") hoặc loại plugin đã đăng ký (`objectType` "{slug}/{tên}", cần quyền sửa của loại đó). Plugin ghi dòng bằng IAuditLog (C#). */
  ActivityLog?: ComponentType<{ objectType: string; objectId: string | number; pageSize?: number; title?: ReactNode; onUndo?(row: any): Promise<void> | void; className?: string }>;
  useTableSettings?: (key: string, defaults?: Partial<Pick<TableSettings, "hidden" | "density">>) => TableSettings;
  /** Trạng thái bảng đọc dữ liệu từ máy chủ (trang, sắp xếp, bộ lọc cột, tìm kiếm; tuỳ chọn đồng bộ URL). CMS mới. */
  useTableState?: (opts?: TableStateOptions) => TableState;
  isoToLocal?: (iso?: string | null) => string | null;
  localToIso?: (value: string | null) => string | null;
  confirmDialog?: (message: ReactNode, opts?: AskOptions) => Promise<boolean>;
  promptDialog?: (message: ReactNode, opts?: AskOptions & { defaultValue?: string; placeholder?: string }) => Promise<string | null>;
  alertDialog?: (message: ReactNode, opts?: AskOptions) => Promise<void>;
}

/** Nút thanh công cụ của `RichTextEditor` do plugin thêm (`registerRichTextButton`). `view` / `state` là EditorView / EditorState của ProseMirror. */
export interface RichTextButton {
  id: string;
  title: string;
  /** Biểu tượng React, hoặc một ký tự / chữ ngắn. */
  icon: ReactNode;
  run(ctx: { view: any; state: any }): void;
  isActive?(ctx: { view: any; state: any }): boolean;
  isEnabled?(ctx: { view: any; state: any }): boolean;
}

export type RichTextToolbar = "basic" | "standard" | "full" | string[] | { preset?: "basic" | "standard" | "full"; add?: string[]; remove?: string[]; more?: string[] };

/**
 * Chữ nội bộ của bộ UI (nút xoá, "trang sau", "hôm nay"…). Mặc định theo ngôn ngữ admin (lõi tự dịch); đổi cho một component bằng prop `labels`,
 * cho cả một nhánh bằng `UiLabelsProvider`. Chuỗi có `{tên}` (vd `items: "{total} mục"`) được thay giá trị. CMS mới.
 */
export type ChartColor = "accent" | "info" | "success" | "warning" | "purple" | "danger";
export interface ChartSeries { key?: string; label: string; values: number[]; color?: ChartColor }
export interface Command { id: string; label: string; description?: string; icon?: ReactNode; group?: string; shortcut?: string; keywords?: string; disabled?: boolean; onSelect(): void }
export interface CalendarEvent { id: string; /** YYYY-MM-DD */ date: string; /** YYYY-MM-DD, kéo dài nhiều ngày */ end?: string; title: string; tone?: "accent" | "info" | "success" | "warning" | "purple" | "danger" }
export interface UiLabels {
  addTag: string; cancel: string; clear: string; close: string; columns: string; confirm: string; confirmTitle: string; density: string; densityComfortable: string; densityCompact: string;
  pickColor: string; customColor: string; hexColor: string; opacity: string; eyedropper: string; addRow: string; removeRow: string; duplicateKey: string; keyLabel: string; valueLabel: string; dropFiles: string; fileTooLarge: string; fileNotAllowed: string; tooManyFiles: string; uploading: string; uploaded: string; uploadFailed: string; removeFile: string; pinDigit: string; edit: string; saveFailed: string; breadcrumb: string; copied: string; copy: string; moreItems: string; hour: string; minute: string; pickRange: string; pickTime: string; yesterday: string; last7Days: string; last30Days: string; thisMonth: string; lastMonth: string; rangeHint: string; dismiss: string; expandRow: string; collapseRow: string; allMatchingSelected: string; applyFilter: string; clearFilters: string; clearSelection: string; collapseAll: string; expandAll: string; filter: string; filterFrom: string; filterMax: string; filterMin: string; filterTo: string; loadError: string; resetFilter: string; retry: string; selectAllMatching: string; selectedOnPage: string; hidePassword: string; items: string; loading: string; month: string; moreTags: string; next: string; nextMonth: string; noData: string; noMatches: string;
  notifications: string; now: string; ok: string; optional: string; pageN: string; pagination: string; perPage: string; pickDate: string; previous: string; previousMonth: string;
  commandPlaceholder: string; noCommands: string; chartData: string; noChartData: string; total: string; goToToday: string; moreEvents: string; resizePanel: string; scrollRegion: string;
  remove: string; removeTag: string; search: string; selectAll: string; selectRow: string; showPassword: string; tableSettings: string; time: string; today: string; view: string; year: string;
}

export interface KV { key: string; value: string }
export interface UploadItem { id: string; name: string; size: number; status: "uploading" | "done" | "error"; progress?: number; error?: string }
export interface RejectedFile { file: File; reason: "size" | "type" | "count" }
export interface BreadcrumbItem { label: ReactNode; href?: string; onClick?(): void }
export interface AccordionItem { value: string; title: ReactNode; content: ReactNode; disabled?: boolean; icon?: ReactNode }
export interface StepItem { title: ReactNode; description?: ReactNode; status?: "done" | "current" | "upcoming" | "error"; icon?: ReactNode }

/** Khoảng cách của bộ layout: 0 · 1 · 2 · 3 · 4 · 6 · 8 (đơn vị 4px). */
export type LayoutGap = 0 | 1 | 2 | 3 | 4 | 6 | 8;
/** Số cột 1–6, theo mốc khung chứa. Số đơn = từ mốc `sm` trở lên (dưới đó là 1 cột). */
export type LayoutCols = 1 | 2 | 3 | 4 | 5 | 6 | { base?: 1 | 2 | 3 | 4 | 5 | 6; sm?: 1 | 2 | 3 | 4 | 5 | 6; md?: 1 | 2 | 3 | 4 | 5 | 6; lg?: 1 | 2 | 3 | 4 | 5 | 6 };

export interface RichTextEditorProps {
  /** HTML. Trống = "". */
  value: string;
  onChange(html: string): void;
  toolbar?: RichTextToolbar;
  placeholder?: string;
  minHeight?: number;
  maxHeight?: number;
  readOnly?: boolean;
  ariaLabel?: string;
  className?: string;
  /** Hiện số từ / ký tự dưới vùng soạn (mặc định có). */
  showCount?: boolean;
}

export interface CmsAdmin {
  version: string;
  React: typeof import("react");
  jsxRuntime: typeof import("react/jsx-runtime");
  api: ApiClient;
  notify: Notify;
  ui: UiKit;
  hooks: AdminHookRegistry;
  registerPage(page: AdminPage): void;
  registerViewRule?(rule: ViewRule): () => void;
  registerBrand?(brand: AdminBrand): () => void;
  /** Thêm nút vào thanh công cụ của `RichTextEditor` (CMS ≥ 1.41). Trả hàm gỡ. */
  registerRichTextButton?(button: RichTextButton): () => void;
  registerMetaBox(box: MetaBox): void;
  /** Sidebar riêng trong trình soạn bài. */
  registerEditorSidebar?(sidebar: EditorSidebar): void;
  registerDashboardWidget(widget: DashboardWidget): void;
  registerPostListColumn(column: PostListColumn): void;
  registerTermMetaBox(box: TermMetaBox): void;
  registerObjectMetaBox?(box: ObjectMetaBox): void;
  getObjectMetaBoxes?(object?: string): ObjectMetaBox[];
  registerSlot(slot: AdminSlotItem): void;
  getSlots(slot: string, postType?: string): Array<AdminSlotItem>;
  registerPostRowAction(action: PostRowAction): void;
  registerPostBulkAction?(action: PostBulkAction): void;
  registerPostListFilter?(filter: PostListFilter): void;
  registerUserProfileBox?(box: UserProfileBox): void;
  /** CMS ≥ 1.35.0 */
  registerEditorPanelFilter?(filter: EditorPanelFilter): void;
  registerListColumn?(column: ListColumn): void;
  registerListRowAction?(action: ListRowAction): void;
  registerListBulkAction?(action: ListBulkAction): void;
  getPostRowActions(postType?: string): Array<PostRowAction>;
  getMetaBoxes?(postType?: string): MetaBox[];
  usePluginUi?(): any;
  /** CMS ≥ 1.20.0 */
  useAdminRoute?(): AdminRoute;
  /** CMS ≥ 1.20.0 */
  navigate?(to: string, opts?: { replace?: boolean }): void;
  /** CMS ≥ 1.20.0 */
  registerFieldType?(def: FieldTypeDefinition): void;
  /** Hook React lấy dữ liệu đơn giản: const { data, loading, error, reload } = useApi("/admin/...") */
  /** Slug plugin đang nạp bundle (CMS ≥ 1.26.2) — dùng để định danh plugin khi gọi AI. */
  currentOwner?(): string;
  useApi<T = any>(path: string | null): { data: T | undefined; loading: boolean; error: Error | null; reload(): void };
  currentUser(): { id: number; displayName: string; capabilities: string[] } | null;
  can(capability: string): boolean;
  /** Hàm công bố cho plugin khác dùng trong admin (xem exposeApi/getPluginApi). */
  plugins?: {
    expose(slug: string, api: Record<string, unknown>): void;
    get<T = Record<string, unknown>>(slug: string): T | undefined;
    wait<T = Record<string, unknown>>(slug: string, timeoutMs?: number): Promise<T | undefined>;
  };
  /** Dịch giao diện: ngôn ngữ admin hiện tại ("vi" | "en"), hàm dịch theo khoá (ICU) và bổ sung bản dịch của plugin. */
  i18n: {
    locale: string;
    /** "slug:khoá" của plugin, hoặc khoá của lõi. Thiếu bản dịch: ngôn ngữ đang chọn → en → vi → hiện khoá. */
    t?(key: string, values?: Record<string, unknown>): string;
    registerMessages?(namespace: string, locale: string, dict: Record<string, string>): void;
    /** @deprecated Chuỗi gốc làm khoá — dùng t(). */
    __(text: string, ...args: unknown[]): string;
    /** @deprecated Dùng registerMessages / locales/*.json. */
    registerTranslations(locale: string, dict: Record<string, string>): void;
  };
  /** Trình soạn nội dung (@ecomcx/ecomweb-editor): thêm khối, panel, mẫu, hiệu ứng. */
  editor: {
    /** Khối khai báo bằng defineBlock (CMS ≥ 1.8.0 / admin có @ecomcx/ecomweb-editor ≥ 1.1). */
    registerBlock?(def: import("@ecomcx/ecomweb-content").BlockDefinition, options?: RegisterBlockOptions): void;
    /** Panel trong tab "Khối" của trình soạn (CMS ≥ 1.10.0). */
    registerBlockPanel?(panel: BlockPanel): void;
    /** Mẫu — đoạn nội dung dựng sẵn trong tab "Mẫu" của trình chèn (CMS ≥ 1.12.0). */
    registerPattern?(pattern: EditorPattern): void;
    /**
     * Bộ icon riêng trong ô chọn icon của trình soạn (CMS ≥ 1.60): `set` = slug của plugin, `icons` = tên → mã SVG (`<svg viewBox="…">…</svg>`).
     * Bài lưu thẳng hình của icon nên gỡ plugin thì icon đã chọn vẫn còn.
     */
    registerIcons?(set: string, icons: Record<string, string>): void;
    /** Hiệu ứng chuyển động thêm vào danh sách chọn ở tab Kiểu dáng › Chuyển động của mọi khối (CMS có mục Chuyển động trong trình soạn, kèm `@ecomcx/ecomweb-content` ≥ 1.16). */
    registerAnimation?(effect: MotionEffect): void;
    unregisterAnimation?(id: string): void;
    /** (CMS ≥ 1.29) Mục trong menu ⋮ của thanh công cụ khối. */
    registerBlockAction?(action: BlockAction): void;
    /** (CMS ≥ 1.29) Gọi khi khối có mặt / đổi thuộc tính trong khung soạn; trả hàm dọn. */
    onBlockReady?(type: string, fn: (el: HTMLElement, attrs: Record<string, unknown>) => void | (() => void)): () => void;
    /** (CMS ≥ 1.29) Script / stylesheet nạp vào khung soạn khi nội dung có khối / class khớp. */
    registerBlockAssets?(assets: Array<{ kind: "script" | "style"; src: string; when: { blocks?: string[]; className?: string } }>): void;
    /** Nguồn gắn dữ liệu cho khối (CMS có trình soạn v2 — @ecomcx/ecomweb-editor ≥ 1.19). */
    registerBindingSource?(source: EditorBindingSource): void;
  };
}

/** Tuỳ chọn khi đăng ký khối: biểu tượng (component lucide), phần xem trước tuỳ chỉnh trong trình soạn. */
export interface RegisterBlockOptions {
  icon?: any;
  edit?: import("react").ComponentType<{ attrs: Record<string, any>; setAttrs(attrs: Record<string, unknown>): void; selected: boolean; children?: import("react").ReactNode }>;
  /**
   * (CMS ≥ 1.29) Nhóm của tab Kiểu dáng khối hiện: "typography" "color" "background" "spacing" "border" "effects" "hover" "motion" "visibility".
   * Không khai → khối chứa có đủ, khối khác có mọi nhóm trừ ảnh nền. [] = không có tab Kiểu dáng.
   */
  styleGroups?: Array<"typography" | "color" | "background" | "spacing" | "border" | "effects" | "hover" | "motion" | "visibility">;
}

/** Hiệu ứng khi cuộn tới do plugin thêm: lưu vào `style.motion.in`; website dùng `@keyframes ecx-in-<id>` (plugin tự nạp CSS cho website). */
export interface MotionEffect {
  /** Mã `[a-z][a-z0-9-]{0,39}`, nên có tiền tố plugin ("acme-bounce"); không trùng hiệu ứng lõi (fade, slide-up, zoom-in…). */
  id: string;
  /** Nhãn trong danh sách — truyền chuỗi đã dịch (dùng `__()` / `t()` của plugin). */
  label: string;
  /** Nhóm trong danh sách chọn; bỏ trống = "Plugin". */
  group?: string;
  /** CSS chứa `@keyframes ecx-in-<id>` để xem thử trong trình soạn. */
  css?: string;
  /** Thứ tự (nhỏ đứng trước, mặc định 10). */
  order?: number;
}

/** Props của panel plugin trong tab "Khối". */
export interface BlockPanelProps {
  /** Loại khối đang chọn (vd "image", "button", "shop/product"). */
  type: string;
  attrs: Record<string, any>;
  /** Đổi thuộc tính của khối (thuộc tính sẵn có hoặc đã khai báo ở `attributes`). */
  setAttrs(attrs: Record<string, unknown>): void;
}

/**
 * Panel thêm vào tab "Khối" của trình soạn khi chọn một khối — cho khối của chính plugin
 * hoặc khối lõi / khối plugin khác.
 */
export interface BlockPanel {
  /** Mã duy nhất dạng "slug-plugin/tên" — tiền tố slug dùng để dịch nhãn "%khoá%". */
  id: string;
  /** Tiêu đề mục ("%khoá%" dịch theo locales của plugin). */
  title: string;
  /** Loại khối áp dụng; bỏ trống hoặc "*" = mọi khối. */
  blocks?: string[] | "*";
  /** (CMS ≥ 1.29) Tab đặt panel: "block" (mặc định) hoặc "style" (Kiểu dáng); (CMS ≥ 1.32) "advanced" (Nâng cao). Panel hiện gập sẵn (1.32). */
  tab?: "block" | "style" | "advanced";
  /** Thứ tự (nhỏ đứng trước, mặc định 10). */
  order?: number;
  /**
   * Thuộc tính thêm vào khối, vd { lazy: { default: true } } — cần khai báo để trình soạn lưu được.
   * (CMS ≥ 1.29) Có `type` + `css` = ô điều khiển khai CSS (defineBlockControls của @ecomcx/ecomweb-content): trình soạn tự vẽ ô
   * và sinh CSS theo class băm của khối, website sinh y hệt khi plugin khai cùng object ở definePlugin({ blockControls }).
   * (CMS ≥ 1.30) Thêm kiểu chỉ có ô boolean / string / url / textarea / datetime; `label` và `options: [{ value, label }]` nhận "%khoá%".
   */
  attributes?: Record<string, { default?: unknown; label?: string } | (import("@ecomcx/ecomweb-content").ControlSpec & { label?: string })>;
  /** Giao diện riêng; (CMS ≥ 1.29) bỏ trống = trình soạn tự vẽ ô cho các thuộc tính có `type`. */
  component?: import("react").ComponentType<BlockPanelProps>;
}

/** Mục trong menu ⋮ của thanh công cụ khối (CMS ≥ 1.29). */
export interface BlockAction {
  id: string;
  /** Nhãn ("%khoá%" dịch theo locales của plugin). */
  label: string;
  icon?: import("react").ComponentType<{ className?: string }>;
  /** Loại khối áp dụng (mọi khối đang chọn phải thuộc danh sách); bỏ trống / "*" = mọi khối. */
  blocks?: string[] | "*";
  run(ctx: { blocks: Array<{ id: string; type: string; attrs: Record<string, any> }>; setAttrs(attrs: Record<string, unknown>): void }): void | Promise<void>;
}

/** Chỗ dùng AI (skill gắn theo slot). Plugin dùng thêm slot riêng dạng "<slug>.<tên>". */
export type AiSlot = "post.write" | "post.edit" | "post.chat" | "post.meta" | "media.alt" | "seo.meta" | "acf.fill" | "product.description" | "site.build" | "site.audit" | "mcp" | (string & {});

/** Một thay đổi đề xuất: máy chủ tự đọc giá trị hiện tại ("before"), người dùng duyệt rồi mới áp dụng. */
export type ChangeInput =
  | { kind: "post.update"; target: string | number; label?: string; after: { title?: string; content?: unknown; excerpt?: string; slug?: string; meta?: Record<string, unknown> } }
  | { kind: "media.update"; target: string | number; label?: string; after: { alt?: string; title?: string; caption?: string } }
  | { kind: "term.update"; target: string | number; label?: string; after: { name?: string; description?: string; meta?: Record<string, unknown> } }
  | { kind: "option.set"; target: string; label?: string; after: unknown };

export interface ChangesetItem { id: string; kind: string; target: string; label: string; before: unknown; after: unknown; status: "pending" | "applied" | "rejected" | "undone" | "failed"; error?: string | null }
export interface Changeset {
  id: number; title: string; source: string; status: "pending" | "applied" | "partial" | "rejected" | "undone";
  createdBy: number | null; createdByName: string | null; createdAt: string; appliedAt: string | null; items: ChangesetItem[];
}
