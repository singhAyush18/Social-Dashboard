import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { Compass } from 'lucide-react'
import '@fontsource-variable/manrope'
import './styles.css'
import { Layout, Protected } from './components/Layout'
import { PostDetail } from './components/Posts'
import { Empty, Loading } from './components/ui'
import { Auth } from './pages/Auth'
import { Explore, Feed } from './pages/Community'
import { Messages } from './pages/Messages'
import { Notifications } from './pages/Notifications'
import { Profile } from './pages/Profile'
import { SessionProvider, useSession } from './state/session'
import { LiveProvider } from './state/live'

const Analytics = lazy(() => import('./pages/Analytics'))

function OwnProfile() {
  const { user } = useSession()
  return <Navigate to={`/profile/${user.username}`} replace />
}

function SelectedPost() {
  const { id } = useParams()
  return <PostDetail id={id} key={id} />
}

function App() {
  return <BrowserRouter><SessionProvider><LiveProvider>
    <Routes>
      <Route path="/login" element={<Auth key="login" />} />
      <Route path="/register" element={<Auth key="register" registering />} />
      <Route element={<Protected />}>
        <Route element={<Layout />}>
          <Route index element={<Feed />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/profile" element={<OwnProfile />} />
          <Route path="/profile/:username" element={<Profile />} />
          <Route path="/posts/:id" element={<SelectedPost />} />
          <Route path="/messages/:id?" element={<Messages />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/analytics" element={<Suspense fallback={<Loading>Opening analytics…</Loading>}><Analytics /></Suspense>} />
          <Route path="*" element={<Empty icon={Compass} title="Page not found" action="Back to feed" to="/" />} />
        </Route>
      </Route>
    </Routes>
  </LiveProvider></SessionProvider></BrowserRouter>
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
