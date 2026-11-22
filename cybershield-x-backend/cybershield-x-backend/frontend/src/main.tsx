import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PreferencesProvider } from './app/PreferencesProvider'
import '@fontsource-variable/inter'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import './styles/theme.css'
import App, { AppErrorBoundary } from './app/App'
import { Runtime } from './app/Runtime'
import { Toasts } from './components/ui/Toasts'
import { ApiError } from './services/api/client'

const client = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10000,
      refetchOnWindowFocus: true,
      retry: (count, error) =>
        count < 2 && error instanceof ApiError && ['NETWORK_ERROR'].includes(error.code),
    },
    mutations: { retry: false },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <QueryClientProvider client={client}>
        <BrowserRouter>
          <PreferencesProvider>
            <Runtime />
            <App />
            <Toasts />
          </PreferencesProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </AppErrorBoundary>
  </StrictMode>,
)
