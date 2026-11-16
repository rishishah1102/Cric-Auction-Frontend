import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { clearSession, getSession, onSessionChange, setSession } from '../../lib/session'
import { useToast } from '../../components/ui/toast-context'
import { AuthContext, ME_KEY } from './auth-context'

export default function AuthProvider({ children }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { show } = useToast()
  const [session, setLocal] = useState(getSession)
  // True after the user signs out on purpose, so guards don't add ?next=.
  const [signedOut, setSignedOut] = useState(false)

  useEffect(() => onSessionChange((s) => {
    setLocal(s)
    if (!s) qc.removeQueries({ queryKey: ME_KEY })
  }), [qc])

  const me = useQuery({
    queryKey: ME_KEY,
    queryFn: ({ signal }) => api('/me', { signal }),
    enabled: Boolean(session),
    staleTime: 60_000,
  })

  // api.js fires this when a refresh fails: the session is already cleared.
  useEffect(() => {
    const onSignedOut = (e) => {
      const path = e.detail?.path || ''
      qc.clear()
      const next = path && !path.startsWith('/signin') && path !== '/' ? `?next=${encodeURIComponent(path)}` : ''
      navigate(`/signin${next}`, { replace: true })
      show({ tone: 'warn', title: 'Please sign in again.' })
    }
    window.addEventListener('cric:signed-out', onSignedOut)
    return () => window.removeEventListener('cric:signed-out', onSignedOut)
  }, [navigate, qc, show])

  const signIn = useCallback((result) => {
    setSignedOut(false)
    setSession({ accessToken: result.accessToken, refreshToken: result.refreshToken, expiresAt: result.expiresAt })
    qc.setQueryData(ME_KEY, result.user)
  }, [qc])

  const signOut = useCallback(async () => {
    const s = getSession()
    if (s?.refreshToken) {
      // Best effort: the server revokes the refresh session; failures don't block sign-out.
      await api('/auth/logout', { method: 'POST', body: { refreshToken: s.refreshToken }, auth: false }).catch(() => {})
    }
    setSignedOut(true)
    clearSession()
    qc.clear()
    navigate('/signin', { replace: true })
  }, [navigate, qc])

  const value = useMemo(() => ({
    session,
    signedOut,
    user: me.data || null,
    me,
    signIn,
    signOut,
  }), [session, signedOut, me, signIn, signOut])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
