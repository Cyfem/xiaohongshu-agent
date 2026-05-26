/* eslint-disable @typescript-eslint/no-explicit-any -- Page state is an untyped Xiaohongshu runtime payload. */
import { chromium, type Cookie, type LaunchOptions, type Page } from "playwright";
import {
  defaultCommentLoadConfig,
  type BrowserConfig,
  type BrowserSession,
  type BrowserSessionFactory,
  type CommentLoadConfig,
  type DeleteCookiesResponse,
  type Feed,
  type FeedDetailData,
  type FeedDetailResponse,
  type FeedsListResponse,
  type FilterOption,
  type LoginQrcodeResponse,
  type LoginStatusResponse,
  type UserProfileResponse,
  type XiaohongshuToolsOptions
} from "./types.js";
import {
  cloneCookies,
  maskProxyCredentials,
  normalizeCookies,
  parseProxy
} from "./utils/browser.js";
import { formatError } from "./utils/errors.js";
import { isRecord } from "./utils/guards.js";
import { readPath } from "./utils/object.js";
import { formatTimeout } from "./utils/time.js";

const exploreUrl = "https://www.xiaohongshu.com/explore";
const homeUrl = "https://www.xiaohongshu.com";
const loginSelector = ".main-container .user .link-wrapper .channel";
const profileLinkSelector =
  "div.main-container li.user.side-bar-component a.link-wrapper span.channel";
const searchFeedsPath = ["search", "feeds"] as const;

/** 页面筛选面板中一个可点击选项的位置和显示文案。 */
interface InternalFilterOption {
  filtersIndex: number;
  tagsIndex: number;
  text: string;
}

/** 等待 Vue 初始状态中某个数据路径出现时使用的约束。 */
interface WaitForInitialStatePathOptions {
  requireNonEmpty?: boolean;
  timeoutMs?: number;
}

/** 写回 cookie 前用于判断浏览器会话是否已经过期的代际快照。 */
interface CaptureSessionCookiesOptions {
  cookieGeneration?: number;
  loginGeneration?: number;
}

/**
 * 与小红书网页交互的核心自动化类。
 * 该类负责浏览器会话、内存 cookie、页面数据读取和评论加载等底层业务能力。
 */
export class XiaohongshuTools {
  #cookies: Cookie[];
  #browserConfig: BrowserConfig;
  #browserSessionFactory: BrowserSessionFactory;
  // cookie 代际用于阻止 logout 之前发起的异步页面操作把旧登录态写回来。
  #cookieGeneration = 0;
  #loginWaitTask: Promise<boolean> | undefined;
  // 登录等待代际用于使旧二维码会话在新一次 login/logout 后失效。
  #loginWaitGeneration = 0;
  #pendingLoginSession: BrowserSession | undefined;

  /** 使用浏览器配置、初始 cookie 和可替换的会话工厂创建核心实例。 */
  constructor(options: XiaohongshuToolsOptions = {}) {
    this.#browserConfig = options.browser ?? { headless: true };
    this.#cookies = normalizeCookies(options.initialCookies ?? []);
    this.#browserSessionFactory =
      options.browserSessionFactory ??
      ((config, cookies) => this.#createDefaultBrowserSession(config, cookies));
  }

  /** 打开探索页并判断当前内存 cookie 是否对应已登录账户。 */
  async checkLoginStatus(): Promise<LoginStatusResponse> {
    return this.#withPage(async (page) => {
      await this.#openPage(page, exploreUrl);
      const isLoggedIn = await this.#isLoggedInOnPage(page);
      return {
        is_logged_in: isLoggedIn,
        username: isLoggedIn
          ? (this.#browserConfig.env?.XHS_USERNAME ?? "xiaohongshu-tools-package")
          : undefined
      };
    });
  }

  /**
   * 启动一次二维码登录流程。
   * 未登录时该方法只返回二维码并保留页面会话，实际扫码结果由 `waitForLogin()` 等待。
   */
  async getLoginQrcode(timeoutMs = 4 * 60 * 1000): Promise<LoginQrcodeResponse> {
    // 新二维码会替换此前仍在等待扫码的页面和任务。
    await this.#cancelPendingLoginWait();
    const loginGeneration = this.#loginWaitGeneration;
    const cookieGeneration = this.#cookieGeneration;
    const session = await this.#createBrowserSession();
    let keepSessionForLoginWait = false;

    try {
      const page = await session.newPage();
      await this.#openPage(page, exploreUrl);
      if (await this.#isLoggedInOnPage(page)) {
        // 在返回既有登录态前确保期间没有发生退出或新登录请求。
        this.#assertLoginRequestCurrent(loginGeneration, cookieGeneration);
        await this.#captureSessionCookies(session, { cookieGeneration });
        return {
          timeout: "0s",
          is_logged_in: true
        };
      }

      // 获取到图片后才登记等待任务，避免向调用方返回空二维码。
      const img = await page.locator(".login-container .qrcode-img").getAttribute("src", {
        timeout: 10_000
      });
      if (!img) {
        throw new Error("QR code image src is empty");
      }

      // 只有仍是最新登录请求时，页面才可继续负责等待用户扫码。
      this.#assertLoginRequestCurrent(loginGeneration, cookieGeneration);
      this.#pendingLoginSession = session;
      keepSessionForLoginWait = true;
      this.#loginWaitTask = this.#waitForLoginAndSaveCookies(
        session,
        page,
        timeoutMs,
        loginGeneration,
        cookieGeneration
      );
      void this.#loginWaitTask;

      return {
        timeout: formatTimeout(timeoutMs),
        is_logged_in: false,
        img
      };
    } finally {
      // 等待扫码的会话由后台任务负责关闭，其余路径在本调用内释放。
      if (!keepSessionForLoginWait) {
        await session.close();
      }
    }
  }

  /** 等待最近一次二维码页面检测到登录完成；无等待任务时退化为状态检测。 */
  async waitForLogin(): Promise<LoginStatusResponse> {
    const task = this.#loginWaitTask;
    if (!task) {
      return this.checkLoginStatus();
    }

    const isLoggedIn = await task;
    if (this.#loginWaitTask === task) {
      this.#loginWaitTask = undefined;
    }

    return {
      is_logged_in: isLoggedIn,
      username: isLoggedIn
        ? (this.#browserConfig.env?.XHS_USERNAME ?? "xiaohongshu-tools-package")
        : undefined
    };
  }

  /** 取消未完成的扫码会话并清除当前实例持有的全部 cookie。 */
  async deleteCookies(): Promise<DeleteCookiesResponse> {
    await this.#cancelPendingLoginWait();
    this.#cookieGeneration += 1;
    this.#cookies = [];
    return { cleared: true, cookie_count: 0 };
  }

  /** Return a defensive cookie snapshot so a desktop host can persist login state securely. */
  getCookieSnapshot(): Cookie[] {
    return cloneCookies(this.#cookies);
  }

  /** 从首页页面状态中读取当前展示的信息流。 */
  async listFeeds(): Promise<FeedsListResponse> {
    return this.#withPage(async (page) => {
      await this.#openPage(page, homeUrl);
      await this.#waitForInitialStatePath(page, ["feed", "feeds"], { requireNonEmpty: true });
      const feeds = await this.#readHomeFeeds(page);
      return {
        feeds,
        count: feeds.length
      };
    });
  }

  /** 搜索笔记，并在需要时通过网页筛选面板应用额外过滤条件。 */
  async searchFeeds(keyword: string, filters: FilterOption = {}): Promise<FeedsListResponse> {
    const internalFilters = this.#convertToInternalFilters(filters);

    return this.#withPage(async (page) => {
      await this.#openPage(page, this.#makeSearchUrl(keyword));
      await this.#waitForSearchFeedsReady(page);

      if (internalFilters.length > 0) {
        // 保存应用筛选前的结果指纹，后续据此确认页面已经响应筛选操作。
        const beforeFingerprint = await this.#readInitialStatePathFingerprint(
          page,
          searchFeedsPath
        );
        await page.locator("div.filter").hover({ timeout: 10_000 });
        await page.locator("div.filter-panel").waitFor({ timeout: 10_000 });
        for (const filter of internalFilters) {
          await this.#applySearchFilter(page, filter.filtersIndex, filter.text);
        }
        await this.#waitForSearchRefresh(page, beforeFingerprint);
      }

      await this.#waitForSearchFeedsReady(page);
      const feeds = await this.#readSearchFeeds(page);
      return {
        feeds,
        count: feeds.length
      };
    });
  }

  /**
   * 获取指定笔记的详情。
   * 默认只返回首屏已存在的评论；`loadMoreComments` 为真时再按配置滚动加载。
   */
  async getFeedDetail(
    feedId: string,
    xsecToken: string,
    loadMoreComments = false,
    config: CommentLoadConfig = defaultCommentLoadConfig()
  ): Promise<FeedDetailResponse> {
    return this.#withPage(async (page) => {
      await this.#openPage(page, this.#makeFeedDetailUrl(feedId, xsecToken));
      await this.#checkPageAccessible(page);
      await this.#waitForInitialStatePath(page, ["note", "noteDetailMap"], {
        requireNonEmpty: true
      });

      if (loadMoreComments) {
        // 加载动作只增加页面已有评论，返回阶段不会再按条数截断列表。
        await this.#loadComments(page, config);
      }

      return {
        feed_id: feedId,
        data: await this.#readFeedDetail(page, feedId)
      };
    });
  }

  /** 读取指定用户主页的基础信息、互动统计和已呈现笔记。 */
  async userProfile(userId: string, xsecToken: string): Promise<UserProfileResponse> {
    return this.#withPage(async (page) => {
      await this.#openPage(page, this.#makeUserProfileUrl(userId, xsecToken));
      await this.#waitForInitialStatePath(page, ["user", "userPageData"], {
        requireNonEmpty: true
      });
      await this.#waitForInitialStatePath(page, ["user", "notes"]);
      return this.#readUserProfile(page);
    });
  }

  /** 从侧边栏进入当前登录账号的个人主页并读取主页数据。 */
  async getMyProfile(): Promise<UserProfileResponse> {
    return this.#withPage(async (page) => {
      await this.#openPage(page, exploreUrl);
      await page.locator(profileLinkSelector).first().click({ timeout: 10_000 });
      await page.waitForLoadState("domcontentloaded", { timeout: 20_000 }).catch(() => undefined);
      await page.waitForTimeout(1_000);
      await this.#waitForInitialStatePath(page, ["user", "userPageData"], {
        requireNonEmpty: true
      });
      await this.#waitForInitialStatePath(page, ["user", "notes"]);
      return this.#readUserProfile(page);
    });
  }

  /** 在一次独立浏览器会话中执行页面操作，并在结束时回收 cookie 与浏览器资源。 */
  async #withPage<T>(fn: (page: Page) => Promise<T>): Promise<T> {
    const cookieGeneration = this.#cookieGeneration;
    const session = await this.#createBrowserSession();
    try {
      const page = await session.newPage();
      return await fn(page);
    } finally {
      // 即使页面创建或读取失败，也必须关闭已创建的 browser session。
      await this.#captureSessionCookies(session, { cookieGeneration });
      await session.close();
    }
  }

  /** 以当前内存 cookie 的副本创建浏览器会话。 */
  async #createBrowserSession(): Promise<BrowserSession> {
    return this.#browserSessionFactory(this.#browserConfig, cloneCookies(this.#cookies));
  }

  /** 作废并关闭正在等待扫码的旧登录会话。 */
  async #cancelPendingLoginWait(): Promise<void> {
    this.#loginWaitGeneration += 1;
    this.#loginWaitTask = undefined;

    const session = this.#pendingLoginSession;
    this.#pendingLoginSession = undefined;
    await session?.close().catch(() => undefined);
  }

  /** 拒绝已经被退出登录或后续二维码请求替代的异步登录结果。 */
  #assertLoginRequestCurrent(loginGeneration: number, cookieGeneration: number): void {
    if (
      loginGeneration !== this.#loginWaitGeneration ||
      cookieGeneration !== this.#cookieGeneration
    ) {
      throw new Error("Login QR request was superseded; call getLoginQrcode again");
    }
  }

  /** 使用 Playwright 启动真实浏览器上下文，并恢复实例保存的 cookie。 */
  async #createDefaultBrowserSession(
    config: BrowserConfig,
    cookies: readonly Cookie[]
  ): Promise<BrowserSession> {
    const env = config.env ?? process.env;
    const launchOptions: LaunchOptions = {
      headless: config.headless,
      executablePath: config.binPath || env.ROD_BROWSER_BIN || undefined
    };

    const proxy = parseProxy(env.XHS_PROXY);
    if (proxy) {
      launchOptions.proxy = proxy;
      console.info(`Using proxy: ${maskProxyCredentials(env.XHS_PROXY ?? "")}`);
    }

    const browser = await chromium.launch(launchOptions);
    const context = await browser.newContext({
      locale: "zh-CN"
    });
    const normalizedCookies = normalizeCookies(cookies);
    if (normalizedCookies.length > 0) {
      await context.addCookies(normalizedCookies);
    }

    return {
      browser,
      context,
      newPage: () => context.newPage(),
      saveCookies: () => context.cookies(),
      close: () => browser.close()
    };
  }

  /** 从会话抓取最新 cookie，且只允许仍然有效的异步操作更新实例状态。 */
  async #captureSessionCookies(
    session: BrowserSession,
    options: CaptureSessionCookiesOptions = {}
  ): Promise<void> {
    try {
      const cookies = normalizeCookies(await session.saveCookies());
      // 登录或退出操作发生后，旧会话的数据不再具备写入资格。
      if (
        options.loginGeneration !== undefined &&
        options.loginGeneration !== this.#loginWaitGeneration
      ) {
        return;
      }
      if (
        options.cookieGeneration !== undefined &&
        options.cookieGeneration !== this.#cookieGeneration
      ) {
        return;
      }
      this.#cookies = cookies;
    } catch (error) {
      console.warn(`Failed to capture in-memory cookies: ${formatError(error)}`);
    }
  }

  /** 保持二维码页面存活，直到识别出登录完成、超时或会话被取消。 */
  async #waitForLoginAndSaveCookies(
    session: BrowserSession,
    page: Page,
    timeoutMs: number,
    generation: number,
    cookieGeneration: number
  ): Promise<boolean> {
    try {
      await page.locator(loginSelector).first().waitFor({ state: "visible", timeout: timeoutMs });
      await this.#captureSessionCookies(session, {
        cookieGeneration,
        loginGeneration: generation
      });
      return (
        generation === this.#loginWaitGeneration && cookieGeneration === this.#cookieGeneration
      );
    } catch (error) {
      console.warn(`Waiting for QR login timed out or failed: ${formatError(error)}`);
      return false;
    } finally {
      // QR 页面只服务于本次等待，完成后始终释放其浏览器会话。
      if (this.#pendingLoginSession === session) {
        this.#pendingLoginSession = undefined;
      }
      await session.close().catch(() => undefined);
    }
  }

  /** 以统一的等待策略打开一个小红书页面。 */
  async #openPage(page: Page, url: string): Promise<void> {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await page.waitForLoadState("load", { timeout: 20_000 }).catch(() => undefined);
    await page.waitForTimeout(1_000);
  }

  /** 通过探索页侧边栏中的个人入口是否可见来判断登录状态。 */
  async #isLoggedInOnPage(page: Page): Promise<boolean> {
    try {
      await page.locator(loginSelector).first().waitFor({ state: "visible", timeout: 2_000 });
      return true;
    } catch {
      return false;
    }
  }

  /** 在搜索浮层中查找可见筛选标签，并模拟用户点击选中它。 */
  async #applySearchFilter(page: Page, filtersIndex: number, filterText: string): Promise<void> {
    const group = page.locator(`div.filter-panel div.filters:nth-child(${filtersIndex})`).first();
    const tags = await group.locator("div.tags").evaluateAll((nodes, expectedText) => {
      return nodes
        .map((node) => {
          const element = node as HTMLElement;
          const rect = element.getBoundingClientRect();
          return {
            text: element.textContent?.trim() ?? "",
            className: element.className,
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height
          };
        })
        .filter(
          (item) =>
            item.text === expectedText &&
            item.width > 0 &&
            item.height > 0 &&
            item.x >= 0 &&
            item.y >= 0
        );
    }, filterText);

    if (tags.some((tag) => tag.className.split(/\s+/).includes("active"))) {
      return;
    }

    const tag = tags[0];
    if (!tag) {
      throw new Error(`Search filter option is not visible: ${filterText}`);
    }

    await page.mouse.click(tag.x + tag.width / 2, tag.y + tag.height / 2);
    await page.waitForTimeout(300);
  }

  /** 从首页 Vue 初始状态读取并深拷贝信息流数组。 */
  async #readHomeFeeds(page: Page): Promise<Feed[]> {
    const feeds = await page.evaluate(() => {
      const state = (window as unknown as { __INITIAL_STATE__?: Record<string, any> })
        .__INITIAL_STATE__;
      const ref = state?.feed?.feeds;
      const data = ref?.value ?? ref?._value ?? ref;
      return data ? JSON.parse(JSON.stringify(data)) : null;
    });
    if (!Array.isArray(feeds)) {
      throw new Error("feed.feeds not found in __INITIAL_STATE__");
    }
    return feeds as Feed[];
  }

  /** 从搜索页 Vue 初始状态读取并深拷贝结果数组。 */
  async #readSearchFeeds(page: Page): Promise<Feed[]> {
    const feeds = await page.evaluate(() => {
      const state = (window as unknown as { __INITIAL_STATE__?: Record<string, any> })
        .__INITIAL_STATE__;
      const ref = state?.search?.feeds;
      const data = ref?.value ?? ref?._value ?? ref;
      return data ? JSON.parse(JSON.stringify(data)) : null;
    });
    if (!Array.isArray(feeds)) {
      throw new Error("search.feeds not found in __INITIAL_STATE__");
    }
    return feeds as Feed[];
  }

  /** 读取当前详情页状态，并抽取目标笔记对应的详情节点。 */
  async #readFeedDetail(page: Page, feedId: string): Promise<FeedDetailResponse["data"]> {
    const noteDetailMap = await page.evaluate(() => {
      const state = (window as unknown as { __INITIAL_STATE__?: Record<string, any> })
        .__INITIAL_STATE__;
      const data = state?.note?.noteDetailMap;
      return data ? JSON.parse(JSON.stringify(data)) : null;
    });
    return this.#extractFeedDetail({ note: { noteDetailMap } }, feedId);
  }

  /** 读取主页基础资料与分组笔记，并整理为 SDK 统一结构。 */
  async #readUserProfile(page: Page): Promise<UserProfileResponse> {
    const payload = await page.evaluate(() => {
      const state = (window as unknown as { __INITIAL_STATE__?: Record<string, any> })
        .__INITIAL_STATE__;
      const userPageDataRef = state?.user?.userPageData;
      const notesRef = state?.user?.notes;
      const userPageData = userPageDataRef?.value ?? userPageDataRef?._value ?? userPageDataRef;
      const notes = notesRef?.value ?? notesRef?._value ?? notesRef;
      return JSON.parse(JSON.stringify({ userPageData, notes }));
    });

    const notes = Array.isArray(payload.notes) ? payload.notes : [];
    return {
      userBasicInfo: payload.userPageData?.basicInfo ?? {},
      interactions: Array.isArray(payload.userPageData?.interactions)
        ? payload.userPageData.interactions
        : [],
      feeds: notes.flatMap((items: unknown) => (Array.isArray(items) ? items : []))
    };
  }

  /** 等待页面初始状态中的路径就绪，可选择要求集合中至少已有一项数据。 */
  async #waitForInitialStatePath(
    page: Page,
    path: readonly string[],
    options: WaitForInitialStatePathOptions = {}
  ): Promise<void> {
    await page.waitForFunction(
      ({ path: segments, requireNonEmpty }) => {
        // 小红书的响应式状态值可能直接存放，也可能包在 ref 容器中。
        const unwrap = (value: unknown): unknown => {
          if (value && typeof value === "object") {
            const record = value as Record<string, unknown>;
            if ("value" in record) {
              return record.value;
            }
            if ("_value" in record) {
              return record._value;
            }
          }
          return value;
        };
        const state = (window as unknown as { __INITIAL_STATE__?: unknown }).__INITIAL_STATE__;
        let cursor: unknown = state;
        for (const segment of segments as readonly string[]) {
          cursor = unwrap(cursor);
          if (!cursor || typeof cursor !== "object" || !(segment in cursor)) {
            return false;
          }
          cursor = (cursor as Record<string, unknown>)[segment];
        }
        cursor = unwrap(cursor);
        if (!requireNonEmpty) {
          return cursor !== undefined && cursor !== null;
        }
        if (Array.isArray(cursor)) {
          return cursor.length > 0;
        }
        if (cursor && typeof cursor === "object") {
          return Object.keys(cursor).length > 0;
        }
        return Boolean(cursor);
      },
      { path, requireNonEmpty: options.requireNonEmpty ?? false },
      { timeout: options.timeoutMs ?? 30_000 }
    );
  }

  /** 等待搜索列表节点建立，并尽量等待首批结果或网络请求稳定。 */
  async #waitForSearchFeedsReady(page: Page): Promise<void> {
    await this.#waitForInitialStatePath(page, searchFeedsPath);
    await Promise.race([
      this.#waitForInitialStatePath(page, searchFeedsPath, {
        requireNonEmpty: true,
        timeoutMs: 8_000
      }),
      page.waitForLoadState("networkidle", { timeout: 8_000 })
    ]).catch(() => undefined);
  }

  /** 等待筛选操作触发接口响应或列表状态变化，避免读取应用筛选前的数据。 */
  async #waitForSearchRefresh(page: Page, beforeFingerprint: string | undefined): Promise<void> {
    const responseSeen = page
      .waitForResponse(
        (response) => {
          const url = response.url();
          return (
            response.ok() &&
            (url.includes("/api/sns/web/v1/search/") ||
              url.includes("/api/sns/web/v1/search/notes"))
          );
        },
        { timeout: 8_000 }
      )
      .then(() => true)
      .catch(() => false);

    const stateChanged = page
      .waitForFunction(
        ({ path: segments, before }) => {
          const unwrap = (value: unknown): unknown => {
            if (value && typeof value === "object") {
              const record = value as Record<string, unknown>;
              if ("value" in record) {
                return record.value;
              }
              if ("_value" in record) {
                return record._value;
              }
            }
            return value;
          };

          const state = (window as unknown as { __INITIAL_STATE__?: unknown }).__INITIAL_STATE__;
          let cursor: unknown = state;
          for (const segment of segments as readonly string[]) {
            cursor = unwrap(cursor);
            if (!cursor || typeof cursor !== "object" || !(segment in cursor)) {
              return false;
            }
            cursor = (cursor as Record<string, unknown>)[segment];
          }
          cursor = unwrap(cursor);
          if (cursor === undefined || cursor === null) {
            return false;
          }
          const current = JSON.stringify(cursor);
          return typeof current === "string" && current !== before;
        },
        { path: searchFeedsPath, before: beforeFingerprint },
        { timeout: 8_000 }
      )
      .then(() => true)
      .catch(() => false);

    const refreshed = await Promise.race([responseSeen, stateChanged]);
    if (!refreshed) {
      await page.waitForTimeout(1_000);
    }
    await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => undefined);
    await this.#waitForInitialStatePath(page, searchFeedsPath);
  }

  /** 将指定页面状态节点序列化为筛选前后的变化指纹。 */
  async #readInitialStatePathFingerprint(
    page: Page,
    path: readonly string[]
  ): Promise<string | undefined> {
    const value = await page.evaluate((segments) => {
      const unwrap = (input: unknown): unknown => {
        if (input && typeof input === "object") {
          const record = input as Record<string, unknown>;
          if ("value" in record) {
            return record.value;
          }
          if ("_value" in record) {
            return record._value;
          }
        }
        return input;
      };

      const state = (window as unknown as { __INITIAL_STATE__?: unknown }).__INITIAL_STATE__;
      let cursor: unknown = state;
      for (const segment of segments as readonly string[]) {
        cursor = unwrap(cursor);
        if (!cursor || typeof cursor !== "object" || !(segment in cursor)) {
          return null;
        }
        cursor = (cursor as Record<string, unknown>)[segment];
      }
      cursor = unwrap(cursor);
      return cursor === undefined || cursor === null ? null : JSON.stringify(cursor);
    }, path);

    return typeof value === "string" ? value : undefined;
  }

  /** 检查详情页是否展示删除、私密或受限提示，提前返回可理解的错误。 */
  async #checkPageAccessible(page: Page): Promise<void> {
    const text = await page
      .locator(".access-wrapper, .error-wrapper, .not-found-wrapper, .blocked-wrapper")
      .first()
      .textContent({ timeout: 2_000 })
      .catch(() => null);

    const trimmed = text?.trim();
    if (!trimmed) {
      return;
    }

    const keywords = [
      "当前笔记暂时无法浏览",
      "该内容因违规已被删除",
      "该笔记已被删除",
      "内容不存在",
      "笔记不存在",
      "已失效",
      "私密笔记",
      "仅作者可见",
      "因用户设置，你无法查看",
      "因违规无法查看"
    ];

    const keyword = keywords.find((item) => trimmed.includes(item));
    throw new Error(`Feed is not accessible: ${keyword ?? trimmed}`);
  }

  /** 持续滚动评论区，直到达到配置上限、页面终点或连续无新增的内部终点。 */
  async #loadComments(page: Page, config: CommentLoadConfig): Promise<void> {
    if (await this.#isNoCommentsPage(page)) {
      return;
    }

    let stagnant = 0;
    let lastCount = 0;
    let attempt = 0;

    await this.#scrollToCommentsArea(page);

    for (;;) {
      // 降低展开回复按钮的点击频率，避免阻碍主评论列表继续向下加载。
      if (config.clickMoreReplies && attempt % 3 === 0) {
        await this.#clickShowMoreButtons(page, config.maxRepliesThreshold);
      }
      attempt += 1;

      const currentCount = await page
        .locator(".parent-comment")
        .count()
        .catch(() => 0);
      if (config.maxCommentItems > 0 && currentCount >= config.maxCommentItems) {
        return;
      }
      if (await this.#isEndReached(page)) {
        return;
      }

      // 连续滚动仍不增加主评论时，将页面视为无法继续加载而结束。
      stagnant = currentCount === lastCount ? stagnant + 1 : 0;
      lastCount = currentCount;
      if (stagnant >= 20) {
        return;
      }

      await this.#scrollOneStep(page, config.scrollSpeed, stagnant >= 5);
    }
  }

  /** 将视窗移到评论容器附近，为后续滚动触发懒加载做准备。 */
  async #scrollToCommentsArea(page: Page): Promise<void> {
    const comments = page.locator(".comments-container").first();
    if ((await comments.count()) > 0) {
      await comments.scrollIntoViewIfNeeded().catch(() => undefined);
    }
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(300);
  }

  /** 展开页面上数量较少的回复组，避免一次加载过大的子评论集合。 */
  async #clickShowMoreButtons(page: Page, maxRepliesThreshold: number): Promise<void> {
    const buttons = page.locator(".show-more");
    const count = await buttons.count().catch(() => 0);
    const replyCountRegex = /展开\s*(\d+)\s*条回复/;

    for (let index = 0; index < Math.min(count, 3); index += 1) {
      const button = buttons.nth(index);
      if (!(await button.isVisible().catch(() => false))) {
        continue;
      }

      const text = (await button.textContent().catch(() => "")) ?? "";
      const match = replyCountRegex.exec(text);
      const replyCount = match ? Number(match[1]) : 0;
      if (maxRepliesThreshold > 0 && replyCount > maxRepliesThreshold) {
        continue;
      }

      await button.hover().catch(() => undefined);
      await button.click({ timeout: 2_000 }).catch(() => undefined);
      await page.waitForTimeout(500);
    }
  }

  /** 判断页面明确声明当前笔记没有评论。 */
  async #isNoCommentsPage(page: Page): Promise<boolean> {
    const text = await page
      .locator(".no-comments-text")
      .first()
      .textContent({ timeout: 2_000 })
      .catch(() => "");
    return (text ?? "").includes("这是一片荒地");
  }

  /** 判断评论容器是否已经显示站点提供的终点标记。 */
  async #isEndReached(page: Page): Promise<boolean> {
    const text = await page
      .locator(".end-container")
      .first()
      .textContent({ timeout: 1_000 })
      .catch(() => "");
    const upper = (text ?? "").toUpperCase().replace(/\s/g, "");
    return upper.includes("THEEND");
  }

  /** 按所选节奏滚动一次；停滞较久时扩大步长以越过懒加载空档。 */
  async #scrollOneStep(
    page: Page,
    speed: CommentLoadConfig["scrollSpeed"],
    largeMode: boolean
  ): Promise<void> {
    const ratio = speed === "slow" ? 0.5 : speed === "fast" ? 0.9 : 0.7;
    const multiplier = largeMode ? 2 : 1;
    const viewport = page.viewportSize();
    const delta = Math.max(400, (viewport?.height ?? 800) * ratio * multiplier);
    await page.mouse.wheel(0, delta);
    await page.waitForTimeout(speed === "fast" ? 350 : speed === "slow" ? 1_200 : 650);
  }

  /** 创建带关键词和网页来源标识的搜索地址。 */
  #makeSearchUrl(keyword: string): string {
    const values = new URLSearchParams();
    values.set("keyword", keyword);
    values.set("source", "web_explore_feed");
    return `https://www.xiaohongshu.com/search_result?${values.toString()}`;
  }

  /** 创建可在 PC 详情页访问一篇笔记的安全链接。 */
  #makeFeedDetailUrl(feedId: string, xsecToken: string): string {
    const values = new URLSearchParams({
      xsec_token: xsecToken,
      xsec_source: "pc_feed"
    });
    return `https://www.xiaohongshu.com/explore/${feedId}?${values.toString()}`;
  }

  /** 创建可在 PC 端打开用户主页的安全链接。 */
  #makeUserProfileUrl(userId: string, xsecToken: string): string {
    const values = new URLSearchParams({
      xsec_token: xsecToken,
      xsec_source: "pc_note"
    });
    return `https://www.xiaohongshu.com/user/profile/${userId}?${values.toString()}`;
  }

  /** 从动态初始状态中严格定位一篇笔记的正文和评论节点。 */
  #extractFeedDetail(initialState: unknown, feedId: string): FeedDetailData {
    const noteDetailMap = readPath(initialState, ["note", "noteDetailMap"]);
    if (!isRecord(noteDetailMap)) {
      throw new Error("note.noteDetailMap not found in __INITIAL_STATE__");
    }

    const noteDetail = noteDetailMap[feedId];
    if (!isRecord(noteDetail)) {
      throw new Error(`feed ${feedId} not found in noteDetailMap`);
    }

    return {
      note: (noteDetail.note ?? {}) as FeedDetailData["note"],
      comments: (noteDetail.comments ?? {}) as FeedDetailData["comments"]
    };
  }

  /** 将对外筛选文案转换成网页筛选面板中的内部分组位置。 */
  #convertToInternalFilters(filter: FilterOption = {}): InternalFilterOption[] {
    const pairs: Array<[number, string | undefined, string]> = [
      [1, filter.sort_by, "sort_by"],
      [2, filter.note_type, "note_type"],
      [3, filter.publish_time, "publish_time"],
      [4, filter.search_scope, "search_scope"],
      [5, filter.location, "location"]
    ];

    return pairs.flatMap(([index, text, label]) => {
      if (!text) {
        return [];
      }
      const option = this.#findInternalFilterOption(index, text, label);
      return option.tagsIndex === 1 ? [] : [option];
    });
  }

  /** 校验筛选文案确实是站点当前支持的选项。 */
  #findInternalFilterOption(index: number, text: string, label: string): InternalFilterOption {
    const options = this.#filterOptionsMap().get(index);
    const option = options?.find((item) => item.text === text);
    if (!option) {
      throw new Error(`${label} is invalid: '${text}'`);
    }
    return option;
  }

  /** 列出搜索筛选面板的分组顺序与显示文案映射。 */
  #filterOptionsMap(): Map<number, InternalFilterOption[]> {
    return new Map<number, InternalFilterOption[]>([
      [
        1,
        [
          { filtersIndex: 1, tagsIndex: 1, text: "综合" },
          { filtersIndex: 1, tagsIndex: 2, text: "最新" },
          { filtersIndex: 1, tagsIndex: 3, text: "最多点赞" },
          { filtersIndex: 1, tagsIndex: 4, text: "最多评论" },
          { filtersIndex: 1, tagsIndex: 5, text: "最多收藏" }
        ]
      ],
      [
        2,
        [
          { filtersIndex: 2, tagsIndex: 1, text: "不限" },
          { filtersIndex: 2, tagsIndex: 2, text: "视频" },
          { filtersIndex: 2, tagsIndex: 3, text: "图文" }
        ]
      ],
      [
        3,
        [
          { filtersIndex: 3, tagsIndex: 1, text: "不限" },
          { filtersIndex: 3, tagsIndex: 2, text: "一天内" },
          { filtersIndex: 3, tagsIndex: 3, text: "一周内" },
          { filtersIndex: 3, tagsIndex: 4, text: "半年内" }
        ]
      ],
      [
        4,
        [
          { filtersIndex: 4, tagsIndex: 1, text: "不限" },
          { filtersIndex: 4, tagsIndex: 2, text: "已看过" },
          { filtersIndex: 4, tagsIndex: 3, text: "未看过" },
          { filtersIndex: 4, tagsIndex: 4, text: "已关注" }
        ]
      ],
      [
        5,
        [
          { filtersIndex: 5, tagsIndex: 1, text: "不限" },
          { filtersIndex: 5, tagsIndex: 2, text: "同城" },
          { filtersIndex: 5, tagsIndex: 3, text: "附近" }
        ]
      ]
    ]);
  }
}
