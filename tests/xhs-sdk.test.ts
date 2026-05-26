import type { Cookie } from 'playwright'
import { describe, expect, it } from 'vitest'
import { XiaohongshuTools, XhsTool, defaultCommentLoadConfig, type CommentLoadConfig, type FilterOption } from '../electron/xhs-sdk/index.js'

const loginCookie: Cookie = {
  name: 'web_session',
  value: 'persisted',
  domain: '.xiaohongshu.com',
  path: '/',
  expires: -1,
  httpOnly: true,
  secure: true,
  sameSite: 'Lax',
}

describe('vendored Xiaohongshu SDK host support', () => {
  it('exposes a defensive cookie snapshot and clears it on logout', async () => {
    const tools = new XiaohongshuTools({ initialCookies: [loginCookie] })
    const snapshot = tools.getCookieSnapshot()

    snapshot[0].value = 'mutated'
    expect(tools.getCookieSnapshot()[0].value).toBe('persisted')

    await tools.deleteCookies()
    expect(tools.getCookieSnapshot()).toEqual([])
  })

  it('maps class facade search filters to the low-level method', async () => {
    const tools = new SpyXhsTool()

    await tools.search({
      keyword: 'city walk',
      filters: {
        sortBy: '最新',
        noteType: '图文',
      },
    })

    expect(tools.searchCalls).toEqual([
      {
        keyword: 'city walk',
        filters: {
          sort_by: '最新',
          note_type: '图文',
          publish_time: undefined,
          search_scope: undefined,
          location: undefined,
        },
      },
    ])
  })

  it('reads detail without loading more comments by default', async () => {
    const tools = new SpyXhsTool()

    await tools.detail({ feedId: 'feed-1', xsecToken: 'token-1' })

    expect(tools.detailCalls).toEqual([
      {
        feedId: 'feed-1',
        xsecToken: 'token-1',
        loadMoreComments: false,
        config: defaultCommentLoadConfig(),
      },
    ])
  })
})

class SpyXhsTool extends XhsTool {
  searchCalls: Array<{ keyword: string; filters: FilterOption }> = []
  detailCalls: Array<{
    feedId: string
    xsecToken: string
    loadMoreComments: boolean
    config: CommentLoadConfig
  }> = []

  override async searchFeeds(keyword: string, filters: FilterOption = {}) {
    this.searchCalls.push({ keyword, filters })
    return { feeds: [], count: 0 }
  }

  override async getFeedDetail(
    feedId: string,
    xsecToken: string,
    loadMoreComments = false,
    config: CommentLoadConfig = defaultCommentLoadConfig(),
  ) {
    this.detailCalls.push({ feedId, xsecToken, loadMoreComments, config })
    return {
      feed_id: feedId,
      data: {
        note: { noteId: feedId },
        comments: { list: [] },
      },
    }
  }
}
