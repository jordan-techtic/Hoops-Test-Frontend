import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import { FormField, TextInput } from '../components/forms/FormField.jsx'
import { ApiError } from '../api/errors.js'

/**
 * @typedef {{ username: string, password: string }} LoginFormValues
 */

export function LoginPage() {
  const { isAuthenticated, login, error: authError, isLoading } = useAuth()
  const location = useLocation()
  const from = location.state?.from ?? '/app'
  const [submitError, setSubmitError] = useState(/** @type {string | null} */ (null))

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: { username: '', password: '' },
  })

  const usernameField = register('username', { required: 'Username is required.' })
  const passwordField = register('password', { required: 'Password is required.' })

  if (isAuthenticated) {
    return <Navigate to={from} replace />
  }

  const onSubmit = async (values) => {
    setSubmitError(null)
    try {
      await login(values)
    } catch (err) {
      if (!(err instanceof ApiError)) {
        setSubmitError('Unable to sign in. Please try again.')
      }
    }
  }

  const displayError = submitError || authError

  return (
    <section className="page page--narrow">
      <header className="page__header">
        <h1>Sign in</h1>
        <p className="page__lead">Use your Django account credentials.</p>
      </header>
      <form className="form-card" onSubmit={handleSubmit(onSubmit)} noValidate>
        <FormField
          label="Username"
          htmlFor="username"
          required
          error={errors.username?.message}
        >
          <TextInput
            id="username"
            type="text"
            autoComplete="username"
            disabled={isSubmitting || isLoading}
            aria-invalid={Boolean(errors.username)}
            {...usernameField}
          />
        </FormField>
        <FormField
          label="Password"
          htmlFor="password"
          required
          error={errors.password?.message}
        >
          <TextInput
            id="password"
            type="password"
            autoComplete="current-password"
            disabled={isSubmitting || isLoading}
            aria-invalid={Boolean(errors.password)}
            {...passwordField}
          />
        </FormField>
        {displayError ? (
          <p className="form-banner form-banner--error" role="alert">
            {displayError}
          </p>
        ) : null}
        <div className="form-actions">
          <button
            type="submit"
            className="btn btn--primary"
            disabled={isSubmitting || isLoading}
          >
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </button>
        </div>
        <p className="form-footer">
          <Link to="/">Back to home</Link>
        </p>
      </form>
    </section>
  )
}