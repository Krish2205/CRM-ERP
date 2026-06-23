import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from '@/app/router/AppRouter.jsx'
import ToastProvider from '@/shared/ui/feedback/ToastProvider.jsx'
import ConfirmDialogProvider from '@/shared/ui/feedback/ConfirmDialogProvider.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HashRouter>
      <ConfirmDialogProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </ConfirmDialogProvider>
    </HashRouter>
  </React.StrictMode>,
)
