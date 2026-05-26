import type { TaskEvent, WorkImage, XhsNote } from './types'

export const MOCK_NOTES: XhsNote[] = Array.from({ length: 8 }).map((_, index) => ({
  id: String(index),
  cover: `https://picsum.photos/seed/note${index}/400/${500 + (index % 3) * 60}`,
  title:
    [
      '秋冬通勤｜大地色系穿搭模板',
      '打工人必备的5件廓形外套',
      '新中式通勤 优雅又有质感',
      '氛围感拉满的秋日look',
      '极简风｜一周不重样',
      '羊毛大衣这样穿才高级',
      '微胖女生显瘦通勤穿搭',
      '通勤包包推荐 平价又好看',
    ][index] ?? '小红书热门笔记',
  author: ['小满', 'Lina', '鹿鹿', 'Echo', '棉花糖', 'Yuki', '三三', '可可'][index],
  avatar: `https://i.pravatar.cc/100?img=${index + 10}`,
  likes: 1200 + index * 137,
  comments: 80 + index * 11,
  saves: 300 + index * 42,
  content:
    '今年秋冬最值得入手的就是大地色系单品啦～燕麦色针织 + 卡其阔腿裤 + 焦糖色乐福鞋，整体氛围温柔又有质感，完全是通勤天花板！搭配技巧分享给大家：1. 同色系叠穿 2. 一件廓形单品提气场 3. 配饰金属色点缀。',
  images: [
    `https://picsum.photos/seed/n${index}a/600/800`,
    `https://picsum.photos/seed/n${index}b/600/800`,
    `https://picsum.photos/seed/n${index}c/600/800`,
  ],
  commentList: [
    { user: 'Anna', text: '好喜欢这套！求链接' },
    { user: '小鱼', text: '燕麦色真的百搭' },
    { user: 'momo', text: '身高体重参考一下？' },
  ],
}))

export const MOCK_IMAGES: WorkImage[] = Array.from({ length: 12 }).map((_, index) => ({
  url: `https://picsum.photos/seed/gal${index}/400/500`,
}))

const DEMO_NOTES_IN_CHAT: XhsNote[] = [
  {
    id: 'c1',
    cover: 'https://picsum.photos/seed/chatnote1/400/520',
    title: '燕麦色针织 + 卡其阔腿裤 高赞示范',
    author: '小满',
    avatar: 'https://i.pravatar.cc/100?img=11',
    likes: 2380,
    comments: 142,
    saves: 560,
    content: '大地色系通勤穿搭示范，氛围温柔有质感。',
    images: ['https://picsum.photos/seed/chatnote1a/600/800', 'https://picsum.photos/seed/chatnote1b/600/800'],
    commentList: [
      { user: 'Anna', text: '求同款链接' },
      { user: '小鱼', text: '燕麦色真的百搭' },
    ],
  },
  {
    id: 'c2',
    cover: 'https://picsum.photos/seed/chatnote2/400/560',
    title: '新中式通勤｜优雅又有质感',
    author: 'Lina',
    avatar: 'https://i.pravatar.cc/100?img=12',
    likes: 1890,
    comments: 96,
    saves: 412,
    content: '立领盘扣 + 阔腿裤，温柔又有故事感。',
    images: ['https://picsum.photos/seed/chatnote2a/600/800'],
    commentList: [{ user: 'momo', text: '氛围感拉满' }],
  },
]

export const INITIAL_TASK_EVENTS: TaskEvent[] = [
  {
    taskId: 'demo-1',
    role: 'user',
    text: '帮我分析一下「秋冬通勤穿搭」这个话题在小红书的热门趋势',
    timestamp: '10:24',
    status: 'done',
  },
  {
    taskId: 'demo-2',
    role: 'assistant',
    markdown: `好的，我将分以下几步完成：

1. 检索关键词 **秋冬通勤穿搭** 相关笔记
2. 抓取热度 Top 20 的笔记内容与评论
3. 提取关键词、配色与单品趋势
4. 输出 \`分析报告\``,
    timestamp: '10:24',
    status: 'done',
  },
  {
    taskId: 'demo-3',
    role: 'system',
    text: '正在抓取笔记列表… 已获取 12/20',
    timestamp: '10:25',
    status: 'running',
  },
  {
    taskId: 'demo-4',
    role: 'assistant',
    text: '已抓取到部分高赞封面图，初步观察以大地色系与廓形外套为主：',
    images: [
      { url: 'https://picsum.photos/seed/xhs1/400/520' },
      { url: 'https://picsum.photos/seed/xhs2/400/520' },
      { url: 'https://picsum.photos/seed/xhs3/400/520' },
      { url: 'https://picsum.photos/seed/xhs4/400/520' },
    ],
    timestamp: '10:26',
    status: 'done',
  },
  {
    taskId: 'demo-5',
    role: 'assistant',
    text: '以下是当前 Top 互动的两篇代表性笔记：',
    notes: DEMO_NOTES_IN_CHAT,
    timestamp: '10:27',
    status: 'done',
  },
  {
    taskId: 'demo-6',
    role: 'assistant',
    markdown: `### 初步趋势小结

| 维度 | 高频关键词 | 占比 |
| --- | --- | --- |
| 配色 | 燕麦 / 焦糖 / 卡其 | 62% |
| 单品 | 廓形大衣、阔腿裤、乐福鞋 | 48% |
| 风格 | 新中式、极简、法式 | 35% |

- 大地色系覆盖率最高
- **廓形外套** 是封面出镜率第一
- 评论区高频词：*显瘦*、*质感*、*平价*`,
    timestamp: '10:28',
    status: 'done',
  },
  {
    taskId: 'demo-7',
    role: 'assistant',
    html: `<div style="border-radius:12px;padding:16px;background:linear-gradient(135deg,#fff1f0,#ffe4e1);border:1px solid #ffd1cc">
  <div style="font-size:13px;color:#b42318;font-weight:600;margin-bottom:6px">灵感提示</div>
  <div style="font-size:13px;color:#333;line-height:1.6">可以基于以上趋势，生成一篇<strong>「打工人秋冬通勤穿搭模板」</strong>选题，配合大地色封面与廓形单品拆解，预计互动率较高。</div>
</div>`,
    timestamp: '10:29',
    status: 'done',
  },
]

function createLoginTimeline(): Omit<TaskEvent, 'taskId' | 'timestamp'>[] {
  return [
    {
      role: 'assistant',
      text: '开始采集前需要登录小红书账号，请使用小红书 App 扫描下方二维码。',
      xhsLoginQr: {
        value: 'https://www.xiaohongshu.com/?source=xhs-insight-buddy-demo-login',
        status: 'waiting',
        title: '扫码登录小红书',
        description: '打开小红书 App，使用扫一扫完成授权',
        expiresInSeconds: 120,
        isDemo: true,
      },
      status: 'running',
    },
    {
      role: 'system',
      text: '当前为界面演示二维码；接入真实登录服务后，这里会同步扫码与登录状态。',
      status: 'done',
    },
  ]
}

export function createTaskTimeline(query: string, maxNotes: number): Omit<TaskEvent, 'taskId' | 'timestamp'>[] {
  const normalizedQuery = query.trim() || '小红书热门话题'

  if (/登录|扫码|授权/.test(normalizedQuery)) {
    return createLoginTimeline()
  }

  const count = Math.min(Math.max(maxNotes, 1), MOCK_NOTES.length)
  const notes = MOCK_NOTES.slice(0, count)
  const images = MOCK_IMAGES.slice(0, Math.min(8, count * 2))

  return [
    {
      role: 'system',
      text: `正在检索「${normalizedQuery}」相关笔记，目标采集 ${maxNotes} 篇。`,
      status: 'running',
    },
    {
      role: 'system',
      text: `已获取 ${Math.min(count, 8)}/${maxNotes} 篇候选笔记，正在读取正文与评论。`,
      status: 'running',
    },
    {
      role: 'assistant',
      text: '已抓取到一组高互动封面，初步看起来“场景明确 + 风格关键词 + 可复制模板”最容易被收藏。',
      images,
      status: 'done',
    },
    {
      role: 'assistant',
      text: `以下是当前 Top ${Math.min(count, 6)} 的代表性笔记，已按点赞、评论和收藏综合排序。`,
      notes: notes.slice(0, 6),
      status: 'done',
    },
    {
      role: 'assistant',
      markdown: `### 「${normalizedQuery}」初步趋势报告

| 维度 | 高频信号 | 内容建议 |
| --- | --- | --- |
| 标题 | 场景词、结果词、数字清单 | 用“人群 + 场景 + 明确收益”开头 |
| 封面 | 统一色调、主体居中、对比前后 | 保留真实画面，减少纯文字封面 |
| 评论 | 求链接、求模板、问细节 | 把购买/步骤/参数提前写清楚 |
| 收藏 | 模板化、清单化、可复用 | 输出一页式清单或系列化选题 |

- 代表性爆点集中在 **可复制模板** 和 **低决策成本**。
- 评论区高频需求适合转化成下一篇笔记标题。
- 建议下一步生成 3 个不同切角的选题，并分别测试封面关键词。`,
      status: 'done',
    },
    {
      role: 'system',
      text: '模拟任务已完成。真实抓取、登录与 DeepSeek 调用将在后续版本接入。',
      status: 'done',
    },
  ]
}
