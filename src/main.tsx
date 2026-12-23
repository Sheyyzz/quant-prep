import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { Toaster } from './components/ui/toast.tsx'
import { DataProvider } from './data/DataProvider.tsx'
import { UpdatedToast } from './components/UpdatedToast.tsx'
import { registerPWA } from './pwa.ts'

registerPWA()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Toaster>
        <UpdatedToast />
        <DataProvider>
          <App />
        </DataProvider>
      </Toaster>
    </BrowserRouter>
  </StrictMode>,
)
