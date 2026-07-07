import { ConfigPanel } from '@/components/ConfigPanel'
import { ImageLightbox } from '@/components/ImageLightbox'
import { NoteDetailDialog } from '@/components/NoteDetailDialog'
import { ResultsPanel } from '@/components/ResultsPanel'
import { WorkLog } from '@/components/WorkLog'
import { useAppController } from './hooks'
import styles from './style.module.css'

/** 组合三栏工作台和弹窗容器，业务状态编排交给 `useAppController`。 */
export default function App() {
  const {
    activeNote,
    closeActiveNote,
    closeLightbox,
    config,
    configCollapsed,
    handleSaveConfig,
    handleSend,
    lightbox,
    savingConfig,
    setActiveNote,
    setConfig,
    setLightbox,
    toggleConfigCollapsed,
    workspace,
  } = useAppController()

  return (
    <div className={styles.appShell}>
      <ConfigPanel
        collapsed={configCollapsed}
        config={config}
        saving={savingConfig}
        locked={workspace.configLocked}
        onChange={setConfig}
        onSave={handleSaveConfig}
        onToggle={toggleConfigCollapsed}
      />
      <main className={styles.appMain}>
        <WorkLog
          messages={workspace.messages}
          running={workspace.isRunning}
          onImageClick={setLightbox}
          onNoteClick={setActiveNote}
          onSend={handleSend}
        />
      </main>
      <ResultsPanel
        notes={workspace.notes}
        images={workspace.images}
        onNoteClick={setActiveNote}
        onImageClick={setLightbox}
      />

      <NoteDetailDialog note={activeNote} onClose={closeActiveNote} onImageClick={setLightbox} />
      <ImageLightbox url={lightbox} onClose={closeLightbox} />
    </div>
  )
}
