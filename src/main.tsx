import '@fontsource/manrope/latin-400.css'
import '@fontsource/manrope/latin-500.css'
import '@fontsource/manrope/latin-600.css'
import '@fontsource/manrope/latin-700.css'
import '@fontsource/manrope/latin-800.css'
import './shared/lib/settings'
import React from 'react'
import ReactDOM from 'react-dom/client'

import './prototype/index.css'
import AnimsBms from './prototype'
import { initPwa } from './shared/lib/pwa'

initPwa()

const rootEl = document.getElementById('root')
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <AnimsBms />
    </React.StrictMode>,
  )
}
