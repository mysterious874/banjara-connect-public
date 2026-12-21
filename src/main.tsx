import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './hooks/AuthProvider'
import { PwaUpdatePrompt } from './components/PwaUpdatePrompt'
import { PwaInstallProvider } from './components/PwaInstall'
import './styles/global.css'
import './styles/chat-fix.css'
import './styles/glow-polish.css'
import './styles/connect-structure.css'
import './styles/light-mode-polish.css'
import './styles/theme-accessibility.css'

// Apply the selected app theme to the document root. Theme styles are scoped
// to html.theme-light / html.theme-dark, so persist and synchronize the class
// whenever the Settings preference changes (including system appearance).
function applyAppTheme() {
  const stored = window.localStorage.getItem('banjara-theme')
  const saved = stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'light'
  const resolved = saved === 'system'
    ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : saved
  document.documentElement.dataset.theme = saved
  document.documentElement.classList.toggle('theme-light', resolved === 'light')
  document.documentElement.classList.toggle('theme-dark', resolved === 'dark')
  document.documentElement.style.colorScheme = resolved
}

applyAppTheme()
window.addEventListener('banjara-theme-change', applyAppTheme)
window.addEventListener('storage', (event) => {
  if (event.key === 'banjara-theme') applyAppTheme()
})
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)')
const handleSystemThemeChange = () => {
  if ((window.localStorage.getItem('banjara-theme') || 'light') === 'system') applyAppTheme()
}
systemTheme.addEventListener?.('change', handleSystemThemeChange)

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <PwaInstallProvider>
      <AuthProvider>
        <BrowserRouter>
          <App />
          <PwaUpdatePrompt />
        </BrowserRouter>
      </AuthProvider>
    </PwaInstallProvider>
  </React.StrictMode>,
)
