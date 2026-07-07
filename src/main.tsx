import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

/** 渲染进程入口，只负责挂载 React 应用和全局样式。 */
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
