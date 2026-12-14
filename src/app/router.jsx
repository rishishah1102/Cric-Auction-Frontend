import { Suspense, lazy, useEffect } from 'react'
import { Navigate, Outlet, RouterProvider, createBrowserRouter, useNavigate } from 'react-router'
import Providers from './providers'
import { setNavigator } from './nav'
import RouteError from './errors/RouteError'
import NotFound from './errors/NotFound'
import Offline from './errors/Offline'
import RouteFallback from './shells/RouteFallback'
import Sky from '../components/atmosphere/Sky'
import AuthProvider from '../features/auth/AuthProvider'
import { RequireOnboarded, RequireSession } from '../features/auth/guards'
import { ApiError } from '../lib/api'

const Splash = lazy(() => import('../features/auth/Splash'))
const SignIn = lazy(() => import('../features/auth/SignIn'))
const VerifyOtp = lazy(() => import('../features/auth/VerifyOtp'))
const PublicRegister = lazy(() => import('../features/registration/PublicRegister'))
const EditCard = lazy(() => import('../features/profile/EditCard'))
const PlayerCard = lazy(() => import('../features/profile/PlayerCard'))
const AppShell = lazy(() => import('./shells/AppShell'))
const Home = lazy(() => import('../features/lobby/Home'))
const JoinByCode = lazy(() => import('../features/lobby/JoinByCode'))
const CreateAuction = lazy(() => import('../features/lobby/CreateAuction'))
const WorkspaceLayout = lazy(() => import('../features/workspace/WorkspaceLayout'))
const WorkspaceChrome = lazy(() => import('../features/workspace/WorkspaceChrome'))
const LiveRoom = lazy(() => import('../features/live/LiveRoom'))
const FantasyOnly = lazy(() => import('../features/season/FantasyOnly'))
const Fixtures = lazy(() => import('../features/season/Fixtures'))
const XiPicker = lazy(() => import('../features/season/XiPicker'))
const PointsTable = lazy(() => import('../features/season/PointsTable'))
const TeamPoints = lazy(() => import('../features/season/TeamPoints'))
const Hub = lazy(() => import('../features/workspace/Hub'))
const AdminOnly = lazy(() => import('../features/workspace/AdminOnly'))
const Members = lazy(() => import('../features/workspace/Members'))
const Settings = lazy(() => import('../features/workspace/Settings'))
const Registration = lazy(() => import('../features/registration/Registration'))
const PlayerList = lazy(() => import('../features/players/PlayerList'))
const TeamList = lazy(() => import('../features/teams/TeamList'))
const TeamDetail = lazy(() => import('../features/teams/TeamDetail'))

// Dev-only UI kit; the DEV conditional drops it (and its chunk) from production builds.
const Kit = import.meta.env.DEV ? lazy(() => import('../dev/Kit')) : null
function KitBoom() {
  throw new ApiError({ code: 'NETWORK', message: 'x', requestId: 'req_8f3a21' })
}
const devRoutes = import.meta.env.DEV
  ? [{
      path: '_kit',
      children: [
        { index: true, element: <Kit /> },
        { path: 'boom', element: <KitBoom />, errorElement: <RouteError /> },
      ],
    }]
  : []

function Root() {
  const navigate = useNavigate()
  useEffect(() => setNavigator((path, opts) => navigate(path, opts)), [navigate])
  return (
    <AuthProvider>
      <Offline />
      <Suspense fallback={<><Sky night={false} /><RouteFallback /></>}>
        <Outlet />
      </Suspense>
    </AuthProvider>
  )
}

const routes = [
  {
    element: <Root />,
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <Splash /> },
      { path: '/signin', element: <SignIn /> },
      { path: '/signin/verify', element: <VerifyOtp /> },
      { path: '/r/:token', element: <PublicRegister /> },
      {
        element: <RequireSession />,
        children: [
          { path: '/onboarding', element: <EditCard /> },
          {
            element: <RequireOnboarded />,
            children: [
              {
                element: <AppShell />,
                errorElement: <RouteError />,
                children: [
                  { path: '/home', element: <Home /> },
                  { path: '/me', element: <PlayerCard /> },
                  { path: '/join', element: <JoinByCode /> },
                  { path: '/auctions/new', element: <CreateAuction /> },
                  {
                    path: '/a/:auctionId',
                    element: <WorkspaceLayout />,
                    errorElement: <RouteError />,
                    children: [
                      {
                        element: <WorkspaceChrome />,
                        children: [
                          { index: true, element: <Hub /> },
                          { path: 'players', element: <PlayerList /> },
                          { path: 'teams', element: <TeamList /> },
                          { path: 'teams/:teamId', element: <TeamDetail /> },
                          { path: 'setup', element: <Settings /> },
                          { path: 'settings', element: <Navigate to="../setup" relative="path" replace /> },
                          {
                            element: <AdminOnly />,
                            children: [
                              { path: 'members', element: <Members /> },
                              { path: 'registration', element: <Registration /> },
                            ],
                          },
                          {
                            element: <FantasyOnly />,
                            children: [
                              { element: <AdminOnly />, children: [{ path: 'season', element: <Fixtures /> }] },
                              { path: 'xi', element: <XiPicker /> },
                              { path: 'points', element: <PointsTable /> },
                              { path: 'points/team/:teamId', element: <TeamPoints /> },
                            ],
                          },
                        ],
                      },
                      { path: 'live', handle: { chrome: 'none' }, element: <LiveRoom /> },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      ...devRoutes,
      { path: '*', element: <NotFound /> },
    ],
  },
]

// One router per page. Created lazily (first App render) so it reads the URL
// the splash may have just pushed; a module singleton survives StrictMode's
// double render without leaking a second history listener.
let router = null
const getRouter = () => (router ??= createBrowserRouter(routes))

export default function App() {
  return (
    <Providers>
      <RouterProvider router={getRouter()} />
    </Providers>
  )
}
