import { describe, expect, it } from 'vitest'
import { mergeCandidateSummary, type CandidateNote } from '../electron/xhs-agent.js'

function candidate(overrides: Partial<CandidateNote> = {}): CandidateNote {
  return {
    id: 'feed-1',
    xsecToken: 'token-1',
    userId: 'user-1',
    cover: 'cover-1',
    title: 'old title',
    author: 'old author',
    avatar: 'avatar-1',
    likes: 1,
    comments: 2,
    saves: 3,
    content: '',
    images: [],
    commentList: [],
    detailLoaded: false,
    ...overrides,
  }
}

describe('XiaohongshuAgent candidate state', () => {
  it('preserves loaded detail when a later summary result hits the same feed', () => {
    const existing = candidate({
      xsecToken: 'old-token',
      title: 'loaded title',
      content: 'loaded content',
      images: ['detail-image-1'],
      commentList: [{ user: 'u', text: '首屏评论' }],
      detailLoaded: true,
    })
    const incoming = candidate({
      xsecToken: 'new-token',
      userId: 'user-2',
      cover: 'new-cover',
      title: 'new summary title',
      author: 'new author',
      avatar: 'new-avatar',
      likes: 10,
      comments: 20,
      saves: 30,
    })

    expect(mergeCandidateSummary(existing, incoming)).toEqual({
      ...incoming,
      content: 'loaded content',
      images: ['detail-image-1'],
      commentList: [{ user: 'u', text: '首屏评论' }],
      detailLoaded: true,
    })
  })

  it('uses incoming empty detail fields when the existing candidate has not loaded detail', () => {
    const existing = candidate({ title: 'old unloaded title' })
    const incoming = candidate({ title: 'new summary title' })

    expect(mergeCandidateSummary(existing, incoming)).toEqual(incoming)
  })
})
