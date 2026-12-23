import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { Rescue } from './ui/Rescue'
import { watchForUpdates } from './ui/update'
import './styles.css'

// Lets the styles leave an iPhone's own switch alone.
document.documentElement.classList.toggle('native-switch', 'switch' in HTMLInputElement.prototype)

watchForUpdates()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Rescue>
      <App />
    </Rescue>
  </StrictMode>,
)
