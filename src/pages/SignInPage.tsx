import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { ApiError } from '../api/client'
import { useAuthStore } from '../auth/authStore'
import { FieldError } from '../forms/FieldError'
import { useAppForm } from '../forms/useAppForm'
import '../styles/sign-in.css'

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
    const from = (location.state as LocationState | null)?.from ?? '/my-profile'
    return <Navigate to={from} replace />
  }

  const onSubmit = async (values: SignInValues) => {
    setSubmitError(null)
    try {
      await signIn(values.username, values.password)
      const from = (location.state as LocationState | null)?.from ?? '/my-profile'
      navigate(from, { replace: true })
    } catch (error: unknown) {
      const message =
        error instanceof ApiError ? error.message : 'Sign-in failed. Try again.'
      setSubmitError(message)
    }
  }

  return (
    <main className="si">
      <div className="si__brand">
        <img
          className="si__logo"
          src="/assets/my-profile/chukar-logo.png"
          alt="Chukar Cherries"
          width={56}
          height={56}
        />
        <div>
          <p className="si__brand-title">Marketing Calendar</p>
          <p className="si__brand-tagline">Plan · Create · Track · Grow</p>
        </div>
      </div>
      <section className="si__card" aria-labelledby="sign-in-heading">
        <h1 className="si__title" id="sign-in-heading">
          Sign in
        </h1>
        <p className="si__subtitle">Use your Chukar account to continue.</p>
        <form className="si__form" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="si__field">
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
          <div className="si__field">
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
            <p className="si__error" role="alert">
              {submitError}
            </p>
          ) : null}
          <button className="si__submit" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </section>
    </main>
  )
}
