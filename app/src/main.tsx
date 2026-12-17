import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { TripProvider } from './components/TripProvider'
import { PermissaoIA } from './components/PermissaoIA/PermissaoIA'
import { initTheme } from './lib/theme'
import { initKeyboard } from './lib/keyboard'
import { listenForNativeAuth } from './lib/native-auth'

initTheme()
initKeyboard()
listenForNativeAuth()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <TripProvider>
        <App />
        <PermissaoIA />
      </TripProvider>
    </BrowserRouter>
  </StrictMode>,
)
