import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import AppLayout from './components/AppLayout.jsx'
import ChatPage from './pages/ChatPage.jsx'
import LobbyPage from './pages/LobbyPage.jsx'
import PairingPage from './pages/PairingPage.jsx'
import SetupPage from './pages/SetupPage.jsx'
import AppStateProvider from './state/appState.jsx'

export default function App() {
  return (
    <AppStateProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<SetupPage />} />
            <Route path="/lobby" element={<LobbyPage />} />
            <Route path="/pairing/:peerKey" element={<PairingPage />} />
            <Route path="/chat/:peerKey" element={<ChatPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppStateProvider>
  )
}
