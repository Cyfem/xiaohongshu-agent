import * as Select from '@radix-ui/react-select'
import * as Slider from '@radix-ui/react-slider'
import { Check, ChevronDown, ChevronLeft, ChevronRight, KeyRound, Settings2, Sparkles } from 'lucide-react'
import type { AgentConfig } from '@/shared/types'

interface ConfigPanelProps {
  collapsed: boolean
  config: AgentConfig
  saving: boolean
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

export function ConfigPanel({ collapsed, config, saving, onChange, onSave, onToggle }: ConfigPanelProps) {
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
          <button className={iconButton} aria-label="DeepSeek 配置">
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
              DeepSeek 配置
            </div>
            <Field label="API Key">
              <input
                className="field"
                type="password"
                value={config.apiKey}
                placeholder="sk-..."
                onChange={(event) => onChange(updateConfig(config, { apiKey: event.target.value }))}
              />
            </Field>
            <Field label="Base URL">
              <input
                className="field"
                value={config.baseUrl}
                placeholder="https://api.deepseek.com/v1"
                onChange={(event) => onChange(updateConfig(config, { baseUrl: event.target.value }))}
              />
            </Field>
            <Field label="模型">
              <Select.Root
                value={config.model}
                onValueChange={(value) => onChange(updateConfig(config, { model: value as AgentConfig['model'] }))}
              >
                <Select.Trigger className="field flex items-center justify-between" aria-label="模型">
                  <Select.Value />
                  <Select.Icon>
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  </Select.Icon>
                </Select.Trigger>
                <Select.Portal>
                  <Select.Content className="z-50 overflow-hidden rounded-lg border border-border bg-card p-1 shadow-soft">
                    <Select.Viewport>
                      {(['deepseek-chat', 'deepseek-reasoner'] as const).map((model) => (
                        <Select.Item
                          key={model}
                          value={model}
                          className="relative flex cursor-pointer select-none items-center rounded-md px-8 py-2 text-sm outline-none data-[highlighted]:bg-brand-soft"
                        >
                          <Select.ItemIndicator className="absolute left-2">
                            <Check className="h-4 w-4 text-brand" />
                          </Select.ItemIndicator>
                          <Select.ItemText>{model}</Select.ItemText>
                        </Select.Item>
                      ))}
                    </Select.Viewport>
                  </Select.Content>
                </Select.Portal>
              </Select.Root>
            </Field>
            <Field label={`Temperature ${config.temperature.toFixed(1)}`}>
              <Slider.Root
                className="relative flex h-5 touch-none select-none items-center"
                value={[config.temperature]}
                min={0}
                max={1}
                step={0.1}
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
                onChange={(event) => onChange(updateConfig(config, { maxNotes: Number(event.target.value) }))}
              />
            </Field>
            <Field label="系统提示词">
              <textarea
                className="field min-h-28 resize-none text-xs leading-relaxed"
                value={config.systemPrompt}
                onChange={(event) => onChange(updateConfig(config, { systemPrompt: event.target.value }))}
              />
            </Field>
          </section>

          <button
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-bold text-brand-foreground transition hover:bg-brand/90 disabled:opacity-60"
            disabled={saving}
            onClick={onSave}
          >
            {saving ? '保存中' : '保存配置'}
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
