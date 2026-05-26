import { XiaohongshuTools } from "./tools.js";
import {
  defaultCommentLoadConfig,
  type CommentLoadConfig,
  type DeleteCookiesResponse,
  type FeedDetailResponse,
  type FeedsListResponse,
  type FilterOption,
  type LoginQrcodeResponse,
  type LoginStatusResponse,
  type UserProfileResponse,
  type XiaohongshuToolsOptions
} from "./types.js";
import { isRecord, type UnknownRecord } from "./utils/guards.js";

/** SDK 门面接受的初始化配置，与底层类保持一致。 */
export type XhsToolOptions = XiaohongshuToolsOptions;

/** 发起登录流程时可调整的参数。 */
export interface XhsLoginOptions {
  /** 二维码对应登录会话的最长等待时间，单位为毫秒。 */
  timeoutMs?: number;
}

/** 由调用方展示给用户扫码的二维码信息。 */
export interface XhsLoginQrCode {
  image: string;
  timeout: string;
}

/** 登录调用的联合结果，可通过 `isLoggedIn` 区分是否需要扫码。 */
export type XhsLoginResult = XhsLoggedInLoginResult | XhsQrCodeLoginResult;

/** 调用登录时实例已具有有效登录态的结果。 */
export interface XhsLoggedInLoginResult {
  isLoggedIn: true;
  username?: string;
  qrCode?: undefined;
  rawQrCode: LoginQrcodeResponse & { is_logged_in: true };
  status: LoginStatusResponse & { is_logged_in: true };
}

/** 需要调用方展示二维码并随后调用 `waitForLogin()` 的结果。 */
export interface XhsQrCodeLoginResult {
  isLoggedIn: false;
  username?: undefined;
  qrCode: XhsLoginQrCode;
  rawQrCode: LoginQrcodeResponse & { is_logged_in: false; img: string };
  status?: undefined;
}

/** 搜索筛选参数，同时兼容 SDK 驼峰写法和底层蛇形写法。 */
export interface XhsSearchFilters {
  sortBy?: string;
  sort_by?: string;
  noteType?: string;
  note_type?: string;
  publishTime?: string;
  publish_time?: string;
  searchScope?: string;
  search_scope?: string;
  location?: string;
}

/** 通过关键词检索笔记的对象式 SDK 请求。 */
export interface XhsSearchRequest extends XhsSearchFilters {
  keyword: string;
  filters?: XhsSearchFilters;
}

/** 获取笔记详情及可选评论加载行为的对象式 SDK 请求。 */
export interface XhsFeedDetailRequest {
  feedId?: string;
  feed_id?: string;
  xsecToken?: string;
  xsec_token?: string;
  loadMoreComments?: boolean;
  load_more_comments?: boolean;
  loadComments?: boolean;
  loadAllComments?: boolean;
  load_all_comments?: boolean;
  limit?: number;
  clickMoreReplies?: boolean;
  click_more_replies?: boolean;
  replyLimit?: number;
  reply_limit?: number;
  scrollSpeed?: CommentLoadConfig["scrollSpeed"];
  scroll_speed?: CommentLoadConfig["scrollSpeed"];
  commentConfig?: Partial<CommentLoadConfig>;
}

/** 获取指定用户主页所需的标识和安全令牌。 */
export interface XhsUserProfileRequest {
  userId?: string;
  user_id?: string;
  xsecToken?: string;
  xsec_token?: string;
}

/**
 * 面向包使用者的类式 SDK 门面。
 * 它将易用的对象式调用转换为底层页面自动化能力，并保留继承的兼容方法。
 */
export class XhsTool extends XiaohongshuTools {
  /**
   * 启动登录过程；需要扫码时立即返回二维码，不会阻塞等待用户确认。
   * 调用方展示二维码后，应显式调用继承的 `waitForLogin()`。
   */
  async login(options: XhsLoginOptions = {}): Promise<XhsLoginResult> {
    const parsed = normalizeLoginOptions(options);
    const rawQrCode = await this.getLoginQrcode(parsed.timeoutMs);
    if (rawQrCode.is_logged_in) {
      // 再读取一次统一状态响应，以保证现有登录态分支也返回 username。
      const status = await this.checkLoginStatus();
      return {
        isLoggedIn: true,
        rawQrCode: {
          ...rawQrCode,
          is_logged_in: true
        },
        status: {
          is_logged_in: true,
          username: status.username
        }
      };
    }

    return {
      isLoggedIn: false,
      qrCode: {
        image: rawQrCode.img,
        timeout: rawQrCode.timeout
      },
      rawQrCode: {
        ...rawQrCode,
        is_logged_in: false
      }
    };
  }

  /** 查询当前 SDK 实例保存的 cookie 是否仍可用于登录。 */
  status(): Promise<LoginStatusResponse> {
    return this.checkLoginStatus();
  }

  /** 清除当前实例中的登录 cookie，并取消仍在等待的扫码流程。 */
  logout(): Promise<DeleteCookiesResponse> {
    return this.deleteCookies();
  }

  /** 获取小红书首页当前返回的信息流列表。 */
  list(): Promise<FeedsListResponse> {
    return this.listFeeds();
  }

  /** 按关键词和可选筛选条件搜索笔记。 */
  async search(request: XhsSearchRequest): Promise<FeedsListResponse> {
    const parsed = normalizeSearchRequest(request);
    return this.searchFeeds(parsed.keyword, parsed.filters);
  }

  /** 获取笔记详情，并按显式配置选择是否继续加载评论。 */
  async detail(request: XhsFeedDetailRequest): Promise<FeedDetailResponse> {
    const parsed = normalizeDetailRequest(request);
    return this.getFeedDetail(
      parsed.feedId,
      parsed.xsecToken,
      parsed.shouldLoadComments,
      parsed.config
    );
  }

  /** 获取另一名用户的主页资料和主页笔记列表。 */
  async profile(request: XhsUserProfileRequest): Promise<UserProfileResponse> {
    const record = requireRecord(request, "profile request");
    const userId = readRequiredString(record, ["userId", "user_id"], "userId");
    const xsecToken = readRequiredString(record, ["xsecToken", "xsec_token"], "xsecToken");
    return this.userProfile(userId, xsecToken);
  }

  /** 获取当前登录账户的主页资料。 */
  me(): Promise<UserProfileResponse> {
    return this.getMyProfile();
  }
}

/** 创建一个使用类式 API 的 SDK 实例。 */
export function createXhsTool(options: XhsToolOptions = {}): XhsTool {
  return new XhsTool(options);
}

/** 校验后的登录选项，只包含底层方法实际使用的值。 */
interface ParsedLoginOptions {
  timeoutMs?: number;
}

/** 转换到底层筛选字段后的搜索请求。 */
interface ParsedSearchRequest {
  keyword: string;
  filters: FilterOption;
}

/** 明确评论加载决策和完整加载配置后的详情请求。 */
interface ParsedDetailRequest {
  feedId: string;
  xsecToken: string;
  shouldLoadComments: boolean;
  config: CommentLoadConfig;
}

/** 校验登录选项，拒绝无效的等待时长。 */
function normalizeLoginOptions(options: XhsLoginOptions): ParsedLoginOptions {
  const record = requireRecord(options, "login options");
  const timeoutMs = readOptionalPositiveInteger(record, "timeoutMs", "timeoutMs");
  return { timeoutMs };
}

/** 合并请求顶层与 `filters` 中的筛选字段，并转换到底层字段命名。 */
function normalizeSearchRequest(request: XhsSearchRequest): ParsedSearchRequest {
  const record = requireRecord(request, "search request");
  const filters = readNestedRecord(record, "filters");
  return {
    keyword: readRequiredString(record, ["keyword"], "keyword"),
    filters: {
      sort_by: readOptionalString(
        [record.sortBy, record.sort_by, filters?.sortBy, filters?.sort_by],
        "sortBy"
      ),
      note_type: readOptionalString(
        [record.noteType, record.note_type, filters?.noteType, filters?.note_type],
        "noteType"
      ),
      publish_time: readOptionalString(
        [record.publishTime, record.publish_time, filters?.publishTime, filters?.publish_time],
        "publishTime"
      ),
      search_scope: readOptionalString(
        [record.searchScope, record.search_scope, filters?.searchScope, filters?.search_scope],
        "searchScope"
      ),
      location: readOptionalString([record.location, filters?.location], "location")
    }
  };
}

/** 将详情请求归一化为底层获取详情方法可直接执行的参数。 */
function normalizeDetailRequest(request: XhsFeedDetailRequest): ParsedDetailRequest {
  const record = requireRecord(request, "detail request");
  const commentConfig = normalizeCommentConfig(readNestedRecord(record, "commentConfig"));
  const limit = readOptionalPositiveInteger(record, "limit", "limit");
  const loadComments = readOptionalBoolean(record, "loadComments", "loadComments") ?? false;
  const loadMoreComments =
    readOptionalBoolean(record, "loadMoreComments", "loadMoreComments") ??
    readOptionalBoolean(record, "load_more_comments", "load_more_comments") ??
    readOptionalBoolean(record, "loadAllComments", "loadAllComments") ??
    readOptionalBoolean(record, "load_all_comments", "load_all_comments") ??
    false;

  // 评论配置只约束已经开启的加载；不能因为出现上限配置就主动滚动页面。
  const shouldLoadComments = loadMoreComments || loadComments || limit !== undefined;
  const maxCommentItems = resolveMaxCommentItems({
    loadMoreComments,
    loadComments,
    limit,
    commentConfig,
    shouldLoadComments
  });

  return {
    feedId: readRequiredString(record, ["feedId", "feed_id"], "feedId"),
    xsecToken: readRequiredString(record, ["xsecToken", "xsec_token"], "xsecToken"),
    shouldLoadComments,
    config: {
      ...defaultCommentLoadConfig(),
      ...commentConfig,
      clickMoreReplies: shouldLoadComments
        ? (readOptionalBoolean(record, "clickMoreReplies", "clickMoreReplies") ??
          readOptionalBoolean(record, "click_more_replies", "click_more_replies") ??
          commentConfig.clickMoreReplies ??
          false)
        : false,
      maxRepliesThreshold: shouldLoadComments
        ? (readOptionalPositiveInteger(record, "replyLimit", "replyLimit") ??
          readOptionalPositiveInteger(record, "reply_limit", "reply_limit") ??
          commentConfig.maxRepliesThreshold ??
          10)
        : 10,
      maxCommentItems,
      scrollSpeed:
        readOptionalScrollSpeed(record, "scrollSpeed", "scrollSpeed") ??
        readOptionalScrollSpeed(record, "scroll_speed", "scroll_speed") ??
        commentConfig.scrollSpeed ??
        "normal"
    }
  };
}

/** 校验嵌套评论配置中的字段类型和值域。 */
function normalizeCommentConfig(record: UnknownRecord | undefined): Partial<CommentLoadConfig> {
  if (!record) {
    return {};
  }

  return {
    clickMoreReplies: readOptionalBoolean(
      record,
      "clickMoreReplies",
      "commentConfig.clickMoreReplies"
    ),
    maxRepliesThreshold: readOptionalNonNegativeInteger(
      record,
      "maxRepliesThreshold",
      "commentConfig.maxRepliesThreshold"
    ),
    maxCommentItems: readOptionalNonNegativeInteger(
      record,
      "maxCommentItems",
      "commentConfig.maxCommentItems"
    ),
    scrollSpeed: readOptionalScrollSpeed(record, "scrollSpeed", "commentConfig.scrollSpeed")
  };
}

/** 根据调用方式决定评论加载上限，并保留“加载至终点”的 `0` 语义。 */
function resolveMaxCommentItems({
  loadMoreComments,
  loadComments,
  limit,
  commentConfig,
  shouldLoadComments
}: {
  loadMoreComments: boolean;
  loadComments: boolean;
  limit: number | undefined;
  commentConfig: Partial<CommentLoadConfig>;
  shouldLoadComments: boolean;
}): number {
  if (!shouldLoadComments) {
    return 0;
  }
  return limit ?? commentConfig.maxCommentItems ?? (loadMoreComments ? 0 : loadComments ? 20 : 0);
}

/** 要求 SDK 方法参数为普通对象，给动态调用方返回清晰错误。 */
function requireRecord(value: unknown, fieldName: string): UnknownRecord {
  if (!isRecord(value) || Array.isArray(value)) {
    throw new Error(`${fieldName} must be an object`);
  }
  return value;
}

/** 可选地读取一个嵌套参数对象，并在传入错误结构时尽早失败。 */
function readNestedRecord(record: UnknownRecord, key: string): UnknownRecord | undefined {
  const value = record[key];
  if (value === undefined) {
    return undefined;
  }
  if (!isRecord(value) || Array.isArray(value)) {
    throw new Error(`${key} must be an object`);
  }
  return value;
}

/** 从兼容键名中读取必填的非空字符串。 */
function readRequiredString(
  record: UnknownRecord,
  keys: readonly string[],
  fieldName: string
): string {
  const value = readFirstDefined(record, keys);
  const text = readOptionalString([value], fieldName);
  if (!text) {
    throw new Error(`${fieldName} is required`);
  }
  return text;
}

/** 读取第一个已提供的字符串值，并统一移除首尾空白。 */
function readOptionalString(values: readonly unknown[], fieldName: string): string | undefined {
  const value = values.find((item) => item !== undefined);
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string") {
    throw new Error(`${fieldName} must be a string`);
  }
  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error(`${fieldName} cannot be empty`);
  }
  return trimmed;
}

/** 按优先级选出第一个由调用方实际传入的字段值。 */
function readFirstDefined(record: UnknownRecord, keys: readonly string[]): unknown {
  for (const key of keys) {
    if (record[key] !== undefined) {
      return record[key];
    }
  }
  return undefined;
}

/** 读取可选布尔参数，并拒绝字符串形式的伪布尔值。 */
function readOptionalBoolean(
  record: UnknownRecord,
  key: string,
  fieldName: string
): boolean | undefined {
  const value = record[key];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "boolean") {
    throw new Error(`${fieldName} must be a boolean`);
  }
  return value;
}

/** 读取必须大于零的可选整数，例如加载条数或超时。 */
function readOptionalPositiveInteger(
  record: UnknownRecord,
  key: string,
  fieldName: string
): number | undefined {
  const value = record[key];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    throw new Error(`${fieldName} must be a positive integer`);
  }
  return value;
}

/** 读取允许为零的可选整数，例如无限制阈值。 */
function readOptionalNonNegativeInteger(
  record: UnknownRecord,
  key: string,
  fieldName: string
): number | undefined {
  const value = record[key];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw new Error(`${fieldName} must be a non-negative integer`);
  }
  return value;
}

/** 读取评论滚动速度枚举。 */
function readOptionalScrollSpeed(
  record: UnknownRecord,
  key: string,
  fieldName: string
): CommentLoadConfig["scrollSpeed"] | undefined {
  const value = record[key];
  if (value === undefined) {
    return undefined;
  }
  if (value !== "slow" && value !== "normal" && value !== "fast") {
    throw new Error(`${fieldName} must be one of: slow, normal, fast`);
  }
  return value;
}
