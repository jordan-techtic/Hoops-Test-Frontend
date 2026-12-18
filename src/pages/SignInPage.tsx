import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { ApiError } from '../api/client'
import { useAuthStore } from '../auth/authStore'
import { Button } from '../components/ui/Button'
import { FieldError } from '../forms/FieldError'
import { useAppForm } from '../forms/useAppForm'

const signInSchema = z.object({
  username: z.string().min(1, 'Username is required.'),
  password: z.string().min(1, 'Password is required.'),
})

type SignInValues = z.infer<typeof signInSchema>

type LocationState = {
  from?: string
}

export function SignInPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const status = useAuthStore((state) => state.status)
  const signIn = useAuthStore((state) => state.signIn)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useAppForm(signInSchema, {
    defaultValues: { username: '', password: '' },
  })

  if (status === 'authenticated') {
    const from = (location.state as LocationState | null)?.from ?? '/app'
    return <Navigate to={from} replace />
  }

  const onSubmit = async (values: SignInValues) => {
    setSubmitError(null)
    try {
      await signIn(values.username, values.password)
      const from = (location.state as LocationState | null)?.from ?? '/app'
      navigate(from, { replace: true })
    } catch (error: unknown) {
      const message =
        error instanceof ApiError ? error.message : 'Sign-in failed. Try again.'
      setSubmitError(message)
    }
  }

  return (
    <section className="page page--narrow">
      <h1 className="page__title">Sign in</h1>
      <form className="form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="form__field">
          <label htmlFor="username">Username</label>
          <input
            id="username"
            autoComplete="username"
            aria-invalid={errors.username ? true : undefined}
            aria-describedby={errors.username ? 'username-error' : undefined}
            {...register('username')}
          />
          <FieldError id="username-error" message={errors.username?.message} />
        </div>
        <div className="form__field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={errors.password ? 'password-error' : undefined}
            {...register('password')}
          />
          <FieldError id="password-error" message={errors.password?.message} />
        </div>
        {submitError ? (
          <p className="form__submit-error" role="alert">
            {submitError}
          </p>
        ) : null}
        <Button variant="primary" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </section>
  )
}