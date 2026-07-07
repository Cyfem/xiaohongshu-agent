import * as Slider from '@radix-ui/react-slider'
import clsx from 'clsx'
import { ChevronLeft, ChevronRight, KeyRound, Settings2, Sparkles } from 'lucide-react'
import { Field } from './components/Field'
import { updateConfig } from './helper'
import type { ConfigPanelProps } from '@/types/components'
import styles from './style.module.css'

/** 展示 Agent 连接配置和采集参数，并在任务运行期间尊重配置锁定状态。 */
export function ConfigPanel({ collapsed, config, saving, locked, onChange, onSave, onToggle }: ConfigPanelProps) {
  return (
    <aside
      className={clsx(
        styles.configPanel,
        collapsed ? styles.collapsed : styles.expanded,
      )}
    >
      <div className={styles.header}>
        {!collapsed && (
          <div className={styles.brand}>
            <div className={styles.brandMark}>
              <Sparkles className={styles.icon} />
            </div>
            <span className={styles.title}>配置中心</span>
          </div>
        )}
        <button className={styles.iconButton} onClick={onToggle} aria-label={collapsed ? '展开配置中心' : '收起配置中心'}>
          {collapsed ? (
            <ChevronRight className={styles.icon} />
          ) : (
            <ChevronLeft className={styles.icon} />
          )}
        </button>
      </div>

      {collapsed ? (
        <div className={styles.collapsedActions}>
          <button className={styles.iconButton} aria-label="方舟 Coding Plan 配置">
            <KeyRound className={styles.icon} />
          </button>
          <button className={styles.iconButton} aria-label="爬虫参数">
            <Settings2 className={styles.icon} />
          </button>
        </div>
      ) : (
        <div className={styles.content}>
          <section className={styles.section}>
            <div className={styles.sectionTitle}>
              <KeyRound className={styles.sectionIcon} />
              方舟 Coding Plan 配置
            </div>
            <Field label="API Key">
              <input
                className={styles.fieldControl}
                type="password"
                value={config.apiKey}
                placeholder="方舟 API Key"
                disabled={locked}
                onChange={(event) => onChange(updateConfig(config, { apiKey: event.target.value }))}
              />
            </Field>
            <Field label="Base URL">
              <input
                className={styles.fieldControl}
                value={config.baseUrl}
                placeholder="https://ark.cn-beijing.volces.com/api/coding/v3"
                disabled={locked}
                onChange={(event) => onChange(updateConfig(config, { baseUrl: event.target.value }))}
              />
            </Field>
            <Field label="模型">
              <input
                className={styles.fieldControl}
                value={config.model}
                placeholder="doubao-seed-2-0-pro-260215"
                disabled={locked}
                onChange={(event) => onChange(updateConfig(config, { model: event.target.value }))}
              />
              <p className={styles.hint}>默认：Doubao Seed Pro 2.0 · Coding Plan</p>
            </Field>
            <Field label={`Temperature ${config.temperature.toFixed(1)}`}>
              <Slider.Root
                className={styles.slider}
                value={[config.temperature]}
                min={0}
                max={1}
                step={0.1}
                disabled={locked}
                onValueChange={([temperature]) => onChange(updateConfig(config, { temperature }))}
              >
                <Slider.Track className={styles.sliderTrack}>
                  <Slider.Range className={styles.sliderRange} />
                </Slider.Track>
                <Slider.Thumb
                  className={styles.sliderThumb}
                  aria-label="Temperature"
                />
              </Slider.Root>
            </Field>
          </section>

          <section className={clsx(styles.section, styles.crawlerSection)}>
            <div className={styles.sectionTitle}>
              <Settings2 className={styles.sectionIcon} />
              爬虫参数
            </div>
            <Field label="最大笔记数">
              <input
                className={styles.fieldControl}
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
                className={clsx(styles.fieldControl, styles.textareaControl)}
                value={config.systemPrompt}
                disabled={locked}
                onChange={(event) => onChange(updateConfig(config, { systemPrompt: event.target.value }))}
              />
            </Field>
          </section>

          <button
            className={styles.saveButton}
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
