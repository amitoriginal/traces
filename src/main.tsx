import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { keepFocus } from './ui/focus'
import { showLook } from './ui/look'
import { Rescue } from './ui/Rescue'
import { watchForUpdates } from './ui/update'
import './styles.css'

// Lets the styles leave an iPhone's own switch alone.
document.documentElement.classList.toggle('native-switch', 'switch' in HTMLInputElement.prototype)

showLook()
watchForUpdates()
keepFocus()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Rescue>
      <App />
    </Rescue>
  </StrictMode>,
)
