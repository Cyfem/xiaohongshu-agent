import * as Slider from '@radix-ui/react-slider'
import { ChevronLeft, ChevronRight, KeyRound, Settings2, Sparkles } from 'lucide-react'
import type { AgentConfig } from '@/shared/types'

interface ConfigPanelProps {
  collapsed: boolean
  config: AgentConfig
  saving: boolean
  locked: boolean
  onChange: (config: AgentConfig) => void
  onSave: () => void
  onToggle: () => void
}

const iconButton =
  'inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-brand-soft hover:text-brand'

function updateConfig(config: AgentConfig, patch: Partial<AgentConfig>) {
  return {
    ...config,
    ...patch,
  }
}

export function ConfigPanel({ collapsed, config, saving, locked, onChange, onSave, onToggle }: ConfigPanelProps) {
  return (
    <aside
      className={`relative flex h-full shrink-0 flex-col border-r border-border bg-sidebar transition-all duration-300 ${
        collapsed ? 'w-14' : 'w-80'
      }`}
    >
      <div className="flex h-14 items-center justify-between border-b border-border px-3">
        {!collapsed && (
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-foreground">
              <Sparkles className="h-4 w-4" />
            </div>
            <span className="truncate text-sm font-bold">配置中心</span>
          </div>
        )}
        <button className={iconButton} onClick={onToggle} aria-label={collapsed ? '展开配置中心' : '收起配置中心'}>
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      {collapsed ? (
        <div className="flex flex-col items-center gap-3 py-4">
          <button className={iconButton} aria-label="方舟 Coding Plan 配置">
            <KeyRound className="h-4 w-4" />
          </button>
          <button className={iconButton} aria-label="爬虫参数">
            <Settings2 className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="flex-1 space-y-6 overflow-y-auto p-4">
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <KeyRound className="h-3.5 w-3.5" />
              方舟 Coding Plan 配置
            </div>
            <Field label="API Key">
              <input
                className="field"
                type="password"
                value={config.apiKey}
                placeholder="方舟 API Key"
                disabled={locked}
                onChange={(event) => onChange(updateConfig(config, { apiKey: event.target.value }))}
              />
            </Field>
            <Field label="Base URL">
              <input
                className="field"
                value={config.baseUrl}
                placeholder="https://ark.cn-beijing.volces.com/api/coding/v3"
                disabled={locked}
                onChange={(event) => onChange(updateConfig(config, { baseUrl: event.target.value }))}
              />
            </Field>
            <Field label="模型">
              <input
                className="field"
                value={config.model}
                placeholder="doubao-seed-2-0-pro-260215"
                disabled={locked}
                onChange={(event) => onChange(updateConfig(config, { model: event.target.value }))}
              />
              <p className="text-[11px] text-muted-foreground">默认：Doubao Seed Pro 2.0 · Coding Plan</p>
            </Field>
            <Field label={`Temperature ${config.temperature.toFixed(1)}`}>
              <Slider.Root
                className="relative flex h-5 touch-none select-none items-center"
                value={[config.temperature]}
                min={0}
                max={1}
                step={0.1}
                disabled={locked}
                onValueChange={([temperature]) => onChange(updateConfig(config, { temperature }))}
              >
                <Slider.Track className="relative h-2 grow overflow-hidden rounded-full bg-muted">
                  <Slider.Range className="absolute h-full bg-foreground" />
                </Slider.Track>
                <Slider.Thumb
                  className="block h-5 w-5 rounded-full border border-border bg-card shadow-sm outline-none focus:ring-4 focus:ring-brand-soft"
                  aria-label="Temperature"
                />
              </Slider.Root>
            </Field>
          </section>

          <section className="mt-6 space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <Settings2 className="h-3.5 w-3.5" />
              爬虫参数
            </div>
            <Field label="最大笔记数">
              <input
                className="field"
                type="number"
                min={1}
                max={100}
                value={config.maxNotes}
                disabled={locked}
                onChange={(event) => onChange(updateConfig(config, { maxNotes: Number(event.target.value) }))}
              />
            </Field>
            <Field label="系统提示词">
              <textarea
                className="field min-h-28 resize-none text-xs leading-relaxed"
                value={config.systemPrompt}
                disabled={locked}
                onChange={(event) => onChange(updateConfig(config, { systemPrompt: event.target.value }))}
              />
            </Field>
          </section>

          <button
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-bold text-brand-foreground transition hover:bg-brand/90 disabled:opacity-60"
            disabled={saving || locked}
            onClick={onSave}
          >
            {locked ? '任务期间配置已锁定' : saving ? '保存中' : '保存配置'}
          </button>
        </div>
      )}
    </aside>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-2">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}
