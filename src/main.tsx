import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import App from './App'
import { StoreProvider } from './store'
import { fxIsMin } from './lib/device'
import './styles.css'
import './wide.css'

// effect level on <html data-fx>: full (mouse), lite (phone), min (a phone that measured slow). CSS picks the show from it.
const fine = window.matchMedia('(hover: hover) and (pointer: fine)')
const setFx = () => { document.documentElement.dataset.fx = fine.matches ? 'full' : fxIsMin() ? 'min' : 'lite' }
setFx()
fine.addEventListener('change', setFx)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* springs always run; loops check useReducedMotion themselves and go gentler */}
    <MotionConfig reducedMotion="never">
      <StoreProvider>
        <App />
      </StoreProvider>
    </MotionConfig>
  </StrictMode>,
)
