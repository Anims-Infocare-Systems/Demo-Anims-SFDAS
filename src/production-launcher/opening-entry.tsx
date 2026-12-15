import React from 'react'
import {createRoot} from 'react-dom/client'
import AnimsBms from '../prototype'
import '../prototype/index.css'

createRoot(document.getElementById('root')!).render(<AnimsBms start="production-launcher"/>)
