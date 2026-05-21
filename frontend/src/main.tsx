import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import App from './ui/App.tsx'
import './styles.css'
import './styles/typography.css'
import { SensorProvider } from './context/SensorContext'

const Router = Capacitor.isNativePlatform() ? HashRouter : BrowserRouter

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SensorProvider>
      <Router>
        <App />
      </Router>
    </SensorProvider>
  </React.StrictMode>,
)