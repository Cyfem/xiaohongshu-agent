import type { Browser, BrowserContext, Cookie, Page } from "playwright";

/** 小红书页面中出现的用户摘要信息。 */
export interface User {
  userId?: string;
  nickname?: string;
  nickName?: string;
  avatar?: string;
  [key: string]: unknown;
}

/** 笔记卡片或详情页中的互动统计信息。 */
export interface InteractInfo {
  liked?: boolean;
  likedCount?: string;
  sharedCount?: string;
  commentCount?: string;
  collectedCount?: string;
  collected?: boolean;
  [key: string]: unknown;
}

/** 一张图片在不同展示场景下的资源描述。 */
export interface ImageInfo {
  imageScene?: string;
  url?: string;
  [key: string]: unknown;
}

/** 信息流卡片使用的封面资源。 */
export interface Cover {
  width?: number;
  height?: number;
  url?: string;
  fileId?: string;
  urlPre?: string;
  urlDefault?: string;
  infoList?: ImageInfo[];
  [key: string]: unknown;
}

/** 笔记卡片携带的视频摘要信息。 */
export interface Video {
  capa?: {
    duration?: number;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

/** 信息流中一条笔记卡片的可见内容。 */
export interface NoteCard {
  type?: string;
  displayTitle?: string;
  user?: User;
  interactInfo?: InteractInfo;
  cover?: Cover;
  video?: Video;
  [key: string]: unknown;
}

/** 列表或搜索结果返回的一条信息流记录。 */
export interface Feed {
  xsecToken?: string;
  id?: string;
  modelType?: string;
  noteCard?: NoteCard;
  index?: number;
  [key: string]: unknown;
}

/** 详情页正文图片的资源信息。 */
export interface DetailImageInfo {
  width?: number;
  height?: number;
  urlDefault?: string;
  urlPre?: string;
  livePhoto?: boolean;
  [key: string]: unknown;
}

/** 笔记详情主体；未知页面字段会原样保留。 */
export interface FeedDetail {
  noteId?: string;
  xsecToken?: string;
  title?: string;
  desc?: string;
  type?: string;
  time?: number;
  ipLocation?: string;
  user?: User;
  interactInfo?: InteractInfo;
  imageList?: DetailImageInfo[];
  [key: string]: unknown;
}

/** 评论区中的主评论或子回复。 */
export interface Comment {
  id?: string;
  noteId?: string;
  content?: string;
  likeCount?: string;
  createTime?: number;
  ipLocation?: string;
  liked?: boolean;
  userInfo?: User;
  subCommentCount?: string;
  subComments?: Comment[];
  showTags?: string[];
  [key: string]: unknown;
}

/** 当前页面状态中已加载的评论集合及分页信息。 */
export interface CommentList {
  list?: Comment[];
  cursor?: string;
  hasMore?: boolean;
  [key: string]: unknown;
}

/** 笔记正文与当前已加载评论的聚合结果。 */
export interface FeedDetailData {
  note: FeedDetail;
  comments: CommentList;
}

/** 获取一篇笔记详情后的响应结构。 */
export interface FeedDetailResponse {
  feed_id: string;
  data: FeedDetailData;
}

/** 用户主页的基础资料。 */
export interface UserBasicInfo {
  gender?: number;
  ipLocation?: string;
  desc?: string;
  imageb?: string;
  nickname?: string;
  images?: string;
  redId?: string;
  [key: string]: unknown;
}

/** 用户主页展示的关注、粉丝、获赞等计数项。 */
export interface UserInteractions {
  type?: string;
  name?: string;
  count?: string;
  [key: string]: unknown;
}

/** 获取用户主页后的响应结构。 */
export interface UserProfileResponse {
  userBasicInfo: UserBasicInfo;
  interactions: UserInteractions[];
  feeds: Feed[];
}

/** 首页或搜索结果的列表响应。 */
export interface FeedsListResponse {
  feeds: Feed[];
  count: number;
}

/** 当前实例所维护登录状态的检测结果。 */
export interface LoginStatusResponse {
  is_logged_in: boolean;
  username?: string;
}

/**
 * 获取登录二维码的响应。
 * 已有登录态时无需扫码；未登录时必定返回可交给调用方展示的二维码图片。
 */
export type LoginQrcodeResponse =
  | {
      timeout: string;
      is_logged_in: true;
      img?: undefined;
    }
  | {
      timeout: string;
      is_logged_in: false;
      img: string;
    };

/** 清除当前实例内存 cookie 后的确认结果。 */
export interface DeleteCookiesResponse {
  cleared: true;
  cookie_count: number;
}

/**
 * 额外加载评论时的行为配置。
 * `maxCommentItems` 仅限制已开启的加载过程，不能自行开启评论加载。
 */
export interface CommentLoadConfig {
  /** 是否展开回复数量不超过阈值的回复组。 */
  clickMoreReplies: boolean;
  /** 允许自动展开的回复组最大回复数，0 表示不限制。 */
  maxRepliesThreshold: number;
  /** 主评论加载上限，0 表示一直加载至页面终点。 */
  maxCommentItems: number;
  /** 向下滚动加载评论时采用的等待节奏。 */
  scrollSpeed: "slow" | "normal" | "fast";
}

/** 生成一份不会无限制展开回复、但可滚动到终点的默认评论加载配置。 */
export const defaultCommentLoadConfig = (): CommentLoadConfig => ({
  clickMoreReplies: false,
  maxRepliesThreshold: 10,
  maxCommentItems: 0,
  scrollSpeed: "normal"
});

/** 搜索面板支持的中文筛选项。 */
export interface FilterOption {
  sort_by?: string;
  note_type?: string;
  publish_time?: string;
  search_scope?: string;
  location?: string;
}

/** 创建 Playwright 浏览器实例所需的启动设置。 */
export interface BrowserConfig {
  headless: boolean;
  binPath?: string;
  env?: NodeJS.ProcessEnv;
}

/** 核心类用来隔离真实浏览器与测试替身的单次浏览器会话接口。 */
export interface BrowserSession {
  browser: Browser;
  context: BrowserContext;
  newPage(): Promise<Page>;
  saveCookies(): Promise<Cookie[]>;
  close(): Promise<void>;
}

/** 根据启动配置和当前 cookie 创建一次独立浏览器会话。 */
export type BrowserSessionFactory = (
  config: BrowserConfig,
  cookies: readonly Cookie[]
) => Promise<BrowserSession>;

/** 初始化核心工具或 SDK 门面时可传入的依赖与登录状态。 */
export interface XiaohongshuToolsOptions {
  browser?: BrowserConfig;
  browserSessionFactory?: BrowserSessionFactory;
  initialCookies?: Cookie[];
}
