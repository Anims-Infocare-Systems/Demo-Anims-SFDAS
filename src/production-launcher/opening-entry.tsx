import React from 'react'
import {createRoot} from 'react-dom/client'
import AnimsBms from '../prototype'
import '../prototype/index.css'

const root = document.getElementById('root')!
createRoot(root).render(<AnimsBms start={root.dataset.start ?? 'production-launcher'} />)
