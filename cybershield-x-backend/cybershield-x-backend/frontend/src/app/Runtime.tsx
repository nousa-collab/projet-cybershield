import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { demoEngine } from '../mocks/engine'
import { useSession } from '../stores/session'
import { useUI } from '../stores/ui'
import { usePreferences } from '../stores/preferences'
import { contractVerified } from '../services/api/client'
import { NotificationConnection } from '../services/websocket/connection'

export function Runtime() {
  const client = useQueryClient(),
    mode = useSession((s) => s.mode),
    user = useSession((s) => s.user)
  const expiresAt = useSession((s) => s.expiresAt)
  useEffect(() => {
    const checkExpiration = () => {
      if (expiresAt && expiresAt <= Date.now()) {
        useSession.getState().logout()
        client.clear()
        useUI.getState().toast('Your session expired. Please sign in again.', 'error')
      }
    }
    const timer = setInterval(checkExpiration, 15000)
    document.addEventListener('visibilitychange', checkExpiration)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', checkExpiration)
    }
  }, [expiresAt, client])
  useEffect(() => {
    useUI.getState().clearNotifications()
    if (mode === 'demo') {
      useUI.getState().setConnection('demo')
      const known = new Set(demoEngine.state.incidents.map((i) => i.id))
      let generation = demoEngine.generation
      return demoEngine.subscribe(() => {
        if (generation !== demoEngine.generation) {
          generation = demoEngine.generation
          known.clear()
          demoEngine.state.incidents.forEach((i) => known.add(i.id))
          useUI.getState().clearNotifications()
        }
        void client.invalidateQueries({ queryKey: ['demo'] })
        demoEngine.state.incidents.forEach((incident) => {
          if (!known.has(incident.id)) {
            known.add(incident.id)
            useUI.getState().notify({
              id: incident.id,
              incidentId: incident.id,
              title: `${incident.ruleId} · ${incident.severity} suspicion detected`,
              timestamp: incident.createdAt,
            })
            if (usePreferences.getState().incidentToasts)
              useUI
                .getState()
                .toast(
                  `Demo incident detected: ${incident.ruleId} · score ${incident.score}`,
                  'info',
                )
          }
        })
      })
    }
    if (!user || !contractVerified || import.meta.env.VITE_WS_CONTRACT_VERIFIED !== 'true') {
      useUI.getState().setConnection('disconnected')
      return
    }
    const url =
      import.meta.env.VITE_WS_URL ||
      `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws`
    const connection = new NotificationConnection({
      url,
      onState: useUI.getState().setConnection,
      onRefresh: () => {
        void client.invalidateQueries({ queryKey: ['live'] })
      },
      onNotification: (n) => {
        if (n.type === 'incident.created')
          useUI.getState().notify({
            id: n.id,
            incidentId: n.entityId,
            title: 'New incident — open to inspect authoritative details',
            timestamp: n.timestamp,
          })
      },
    })
    connection.connect()
    return () => connection.stop()
  }, [mode, user, client])
  useEffect(() => {
    const onVisibility = () => {
      document.documentElement.dataset.hidden = String(document.hidden)
    }
    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])
  return null
}
