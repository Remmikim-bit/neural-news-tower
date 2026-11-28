import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import App from './App'
import { StoreProvider } from './store'
import './styles.css'

// effect level on <html data-fx>: CSS picks the full or the lite show from it, and follows a mouse being plugged in
const fine = window.matchMedia('(hover: hover) and (pointer: fine)')
const setFx = () => { document.documentElement.dataset.fx = fine.matches ? 'full' : 'lite' }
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
