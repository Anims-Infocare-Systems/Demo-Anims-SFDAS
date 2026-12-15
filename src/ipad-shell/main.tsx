import React from 'react'
import ReactDOM from 'react-dom/client'

import '../prototype/index.css'
import IpadShell from './App'

const rootEl = document.getElementById('root')
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <IpadShell />
    </React.StrictMode>,
  )
}


