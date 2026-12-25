import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import App from '@/app/router/AppRouter.jsx'
import ToastProvider from '@/shared/ui/feedback/ToastProvider.jsx'
import ConfirmDialogProvider from '@/shared/ui/feedback/ConfirmDialogProvider.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <MotionConfig reducedMotion="user">
      <HashRouter>
        <ConfirmDialogProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </ConfirmDialogProvider>
      </HashRouter>
    </MotionConfig>
  </React.StrictMode>,
)
