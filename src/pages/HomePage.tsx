import { useEffect, useState } from 'react'
import { fetchHealth, type HealthResult } from '../api/health'
import { ApiError } from '../api/client'

type LoadState =
  | { kind: 'loading' }
  | { kind: 'ready'; data: HealthResult }
  | { kind: 'error'; message: string }

export function HomePage() {
  const [state, setState] = useState<LoadState>({ kind: 'loading' })

  useEffect(() => {
    const controller = new AbortController()

    fetchHealth(controller.signal)
      .then((data) => setState({ kind: 'ready', data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return
        }
        const message =
          error instanceof ApiError
            ? error.message
            : error instanceof Error
              ? error.message
              : 'Unable to reach the API.'
        setState({ kind: 'error', message })
      })

    return () => controller.abort()
  }, [])

  return (
    <section className="page page--home">
      <h1 className="page__title">Welcome to Hoops</h1>
      <p className="page__lead">
        This shell connects to the Django API for authentication, profile, and team administration.
      </p>

      <div className="panel" aria-live="polite">
        <h2 className="panel__title">API health</h2>
        {state.kind === 'loading' && <p className="panel__muted">Checking backend connectivity…</p>}
        {state.kind === 'error' && (
          <p className="panel__error" role="alert">
            {state.message}
          </p>
        )}
        {state.kind === 'ready' && (
          <dl className="health-list">
            <div>
              <dt>Status</dt>
              <dd data-status={state.data.status}>{state.data.status}</dd>
            </div>
            <div>
              <dt>Database</dt>
              <dd data-status={state.data.database}>{state.data.database}</dd>
            </div>
            <div>
              <dt>HTTP</dt>
              <dd>{state.data.httpStatus}</dd>
            </div>
          </dl>
        )}
      </div>
    </section>
  )
}