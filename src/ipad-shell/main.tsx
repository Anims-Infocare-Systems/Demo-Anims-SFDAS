import '../shared/lib/settings'
import React from 'react'
import ReactDOM from 'react-dom/client'

import '../prototype/index.css'
import AnimsBms from '../prototype'

const rootEl = document.getElementById('root')
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <AnimsBms />
    </React.StrictMode>,
  )
}


