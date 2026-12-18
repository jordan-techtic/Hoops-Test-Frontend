import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FieldErrors, UseFormRegister } from 'react-hook-form'
import { z } from 'zod'
import { ApiError } from '../api/client'
import {
  changeMyPassword,
  fetchAuthenticatedImage,
  getMyProfile,
  getPasswordLastUpdated,
  patchMyProfile,
  profileDisplayName,
} from '../api/profile'
import type { UserProfile } from '../api/types'
import { useAuthStore } from '../auth/authStore'
import { ProfileWorkspaceHeader } from '../components/profile/ProfileWorkspaceHeader'
import { Button } from '../components/ui/Button'
import { FieldError } from '../forms/FieldError'
import { useAppForm } from '../forms/useAppForm'
import { formatRelativeTime } from '../utils/relativeTime'
import '../styles/my-profile.css'

const profileEditSchema = z.object({
  first_name: z.string().max(150),
  last_name: z.string().max(150),
  email: z.string().min(1, 'Email address is required.').email('Enter a valid email address.'),
  phone: z.string().max(50),
  role: z.string().max(100),
  bio: z.string(),
})

type ProfileEditValues = z.infer<typeof profileEditSchema>

const passwordSchema = z
  .object({
    current_password: z.string().min(1, 'Current password is required.'),
    new_password: z.string().min(1, 'New password is required.'),
    confirm_password: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((values) => values.new_password === values.confirm_password, {
    message: 'New password and confirmation must match.',
    path: ['confirm_password'],
  })

type PasswordFormValues = z.infer<typeof passwordSchema>

type LoadStatus = 'idle' | 'loading' | 'error' | 'ready'

function displayValue(value: string): string {
  return value.trim() === '' ? 'Not available' : value
}

function valuesFromProfile(profile: UserProfile): ProfileEditValues {
  return {
    first_name: profile.first_name,
    last_name: profile.last_name,
    email: profile.email,
    phone: profile.phone,
    role: profile.role,
    bio: profile.bio,
  }
}

function initialsFromProfile(profile: UserProfile | null, username: string | undefined): string {
  if (profile) {
    const fromName = `${profile.first_name.charAt(0)}${profile.last_name.charAt(0)}`.trim()
    if (fromName) {
      return fromName.toUpperCase()
    }
  }
  if (username) {
    return username.slice(0, 2).toUpperCase()
  }
  return '?'
}

export function MyProfilePage() {
  const authUserId = useAuthStore((state) => state.user?.user_id)
  const username = useAuthStore((state) => state.user?.username)

  const [loadStatus, setLoadStatus] = useState<LoadStatus>('idle')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [passwordLastChangedAt, setPasswordLastChangedAt] = useState<string | null>(null)
  const [avatarObjectUrl, setAvatarObjectUrl] = useState<string | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [passwordSubmitError, setPasswordSubmitError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors: profileErrors, isSubmitting: profileSubmitting },
  } = useAppForm(profileEditSchema, {
    defaultValues: {
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      role: '',
      bio: '',
    },
    mode: 'onSubmit',
  })

  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    reset: resetPasswordForm,
    formState: { errors: passwordErrors, isSubmitting: passwordSubmitting },
  } = useAppForm(passwordSchema, {
    defaultValues: {
      current_password: '',
      new_password: '',
      confirm_password: '',
    },
    mode: 'onSubmit',
  })

  const loadProfile = useCallback(async (signal: AbortSignal) => {
    setLoadStatus('loading')
    setLoadError(null)
    setProfile(null)
    setPasswordLastChangedAt(null)
    setIsEditing(false)
    setSaveError(null)

    try {
      const [profileData, passwordMeta] = await Promise.all([
        getMyProfile(signal),
        getPasswordLastUpdated(signal),
      ])
      if (signal.aborted) {
        return
      }
      setProfile(profileData)
      setPasswordLastChangedAt(passwordMeta.last_changed_at)
      reset(valuesFromProfile(profileData))
      setLoadStatus('ready')
    } catch (error: unknown) {
      if (signal.aborted) {
        return
      }
      const message =
        error instanceof ApiError
          ? error.message
          : 'Profile could not be loaded. Try again.'
      setLoadError(message)
      setLoadStatus('error')
    }
  }, [reset])

  useEffect(() => {
    if (!authUserId) {
      return
    }
    const controller = new AbortController()
    void loadProfile(controller.signal)
    return () => {
      controller.abort()
    }
  }, [authUserId, loadProfile])

  useEffect(() => {
    if (!profile?.avatar_url || loadStatus !== 'ready') {
      setAvatarObjectUrl((previous) => {
        if (previous) {
          URL.revokeObjectURL(previous)
        }
        return null
      })
      return
    }

    const controller = new AbortController()
    let objectUrl: string | null = null

    void (async () => {
      try {
        const blob = await fetchAuthenticatedImage(profile.avatar_url as string, controller.signal)
        if (controller.signal.aborted) {
          return
        }
        objectUrl = URL.createObjectURL(blob)
        setAvatarObjectUrl((previous) => {
          if (previous) {
            URL.revokeObjectURL(previous)
          }
          return objectUrl
        })
      } catch {
        if (!controller.signal.aborted) {
          setAvatarObjectUrl((previous) => {
            if (previous) {
              URL.revokeObjectURL(previous)
            }
            return null
          })
        }
      }
    })()

    return () => {
      controller.abort()
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [profile?.avatar_url, loadStatus])

  const summaryOrganizations = useMemo(() => {
    if (!profile?.organization_access?.length) {
      return 'Not available'
    }
    return profile.organization_access.map((entry) => entry.name).join(', ')
  }, [profile])

  const onBeginEdit = () => {
    if (!profile) {
      return
    }
    setSaveError(null)
    reset(valuesFromProfile(profile))
    setIsEditing(true)
  }

  const onCancelEdit = () => {
    if (!profile) {
      return
    }
    setSaveError(null)
    reset(valuesFromProfile(profile))
    setIsEditing(false)
  }

  const onSaveProfile = async (values: ProfileEditValues) => {
    setSaveError(null)
    try {
      const updated = await patchMyProfile(values)
      setProfile(updated)
      reset(valuesFromProfile(updated))
      setIsEditing(false)
    } catch (error: unknown) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Profile could not be saved. Try again.'
      setSaveError(message)
    }
  }

  const onChangePassword = async (values: PasswordFormValues) => {
    setPasswordSubmitError(null)
    try {
      await changeMyPassword(values)
      resetPasswordForm()
      const meta = await getPasswordLastUpdated()
      setPasswordLastChangedAt(meta.last_changed_at)
    } catch (error: unknown) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Password could not be changed. Try again.'
      setPasswordSubmitError(message)
    }
  }

  const avatarInitials = initialsFromProfile(profile, username)

  return (
    <div className="profile-workspace">
      <ProfileWorkspaceHeader avatarSrc={avatarObjectUrl} avatarInitials={avatarInitials} />
      <main className="profile-workspace__main my-profile">
        <header className="my-profile__intro">
          <div>
            <h1 className="my-profile__title">My profile</h1>
            {loadStatus === 'ready' && profile ? (
              <p className="my-profile__meta">
                Profile last updated{' '}
                <span>{formatRelativeTime(profile.updated_at)}</span>
              </p>
            ) : null}
          </div>
          {loadStatus === 'ready' && profile && !isEditing ? (
            <Button type="button" variant="secondary" onClick={onBeginEdit}>
              Edit profile
            </Button>
          ) : null}
        </header>

        {loadStatus === 'loading' || loadStatus === 'idle' ? (
          <p className="my-profile__status" role="status" aria-live="polite">
            Loading profile…
          </p>
        ) : null}

        {loadStatus === 'error' ? (
          <div className="profile-panel profile-panel--error" role="alert">
            <h2 className="profile-panel__title">Unable to load profile</h2>
            <p className="profile-panel__error">{loadError}</p>
            <Button
              type="button"
              variant="primary"
              onClick={() => {
                const controller = new AbortController()
                void loadProfile(controller.signal)
              }}
            >
              Try again
            </Button>
          </div>
        ) : null}

        {loadStatus === 'ready' && profile ? (
          <div className="my-profile__layout">
            <aside className="profile-panel my-profile__summary" aria-label="Profile summary">
              <div className="my-profile__avatar" aria-hidden>
                {avatarObjectUrl ? (
                  <img src={avatarObjectUrl} alt="" />
                ) : (
                  <span className="my-profile__avatar-fallback">{avatarInitials}</span>
                )}
              </div>
              <h2 className="my-profile__name">{profileDisplayName(profile)}</h2>
              <p className="my-profile__role">{displayValue(profile.role)}</p>
              <dl className="my-profile__details">
                <div>
                  <dt>Email address</dt>
                  <dd>{displayValue(profile.email)}</dd>
                </div>
                <div>
                  <dt>Phone number</dt>
                  <dd>{displayValue(profile.phone)}</dd>
                </div>
                <div>
                  <dt>Organization access</dt>
                  <dd>{summaryOrganizations}</dd>
                </div>
              </dl>
            </aside>

            <div className="my-profile__sections">
              <section className="profile-panel" aria-labelledby="edit-profile-heading">
                <h2 id="edit-profile-heading" className="profile-panel__title">
                  Edit profile
                </h2>
                <form className="form my-profile__form" onSubmit={handleSubmit(onSaveProfile)} noValidate>
                  <ProfileFields
                    register={register}
                    profileErrors={profileErrors}
                    isEditing={isEditing}
                  />
                  {saveError ? (
                    <p className="form__submit-error" role="alert">
                      {saveError}
                    </p>
                  ) : null}
                  {isEditing ? (
                    <div className="my-profile__form-actions">
                      <Button type="button" variant="ghost" onClick={onCancelEdit}>
                        Cancel
                      </Button>
                      <Button type="submit" variant="primary" disabled={profileSubmitting}>
                        {profileSubmitting ? 'Saving…' : 'Save profile'}
                      </Button>
                    </div>
                  ) : null}
                </form>
              </section>

              <section className="profile-panel" aria-labelledby="password-heading">
                <h2 id="password-heading" className="profile-panel__title">
                  Change password
                </h2>
                <p className="profile-panel__muted">
                  Password last changed{' '}
                  <span>{formatRelativeTime(passwordLastChangedAt)}</span>
                </p>
                <form
                  className="form my-profile__password-form"
                  onSubmit={handlePasswordSubmit(onChangePassword)}
                  noValidate
                >
                  <div className="form__field">
                    <label htmlFor="current_password">Current password</label>
                    <input
                      id="current_password"
                      type="password"
                      autoComplete="current-password"
                      aria-invalid={passwordErrors.current_password ? true : undefined}
                      aria-describedby={
                        passwordErrors.current_password ? 'current-password-error' : undefined
                      }
                      {...registerPassword('current_password')}
                    />
                    <FieldError
                      id="current-password-error"
                      message={passwordErrors.current_password?.message}
                    />
                  </div>
                  <div className="form__field">
                    <label htmlFor="new_password">New password</label>
                    <input
                      id="new_password"
                      type="password"
                      autoComplete="new-password"
                      aria-invalid={passwordErrors.new_password ? true : undefined}
                      aria-describedby={passwordErrors.new_password ? 'new-password-error' : undefined}
                      {...registerPassword('new_password')}
                    />
                    <FieldError
                      id="new-password-error"
                      message={passwordErrors.new_password?.message}
                    />
                  </div>
                  <div className="form__field">
                    <label htmlFor="confirm_password">Confirm new password</label>
                    <input
                      id="confirm_password"
                      type="password"
                      autoComplete="new-password"
                      aria-invalid={passwordErrors.confirm_password ? true : undefined}
                      aria-describedby={
                        passwordErrors.confirm_password ? 'confirm-password-error' : undefined
                      }
                      {...registerPassword('confirm_password')}
                    />
                    <FieldError
                      id="confirm-password-error"
                      message={passwordErrors.confirm_password?.message}
                    />
                  </div>
                  {passwordSubmitError ? (
                    <p className="form__submit-error" role="alert">
                      {passwordSubmitError}
                    </p>
                  ) : null}
                  <Button type="submit" variant="primary" disabled={passwordSubmitting}>
                    {passwordSubmitting ? 'Updating…' : 'Change password'}
                  </Button>
                </form>
              </section>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  )
}

type ProfileFieldsProps = {
  register: UseFormRegister<ProfileEditValues>
  profileErrors: FieldErrors<ProfileEditValues>
  isEditing: boolean
}

function ProfileFields({ register, profileErrors, isEditing }: ProfileFieldsProps) {
  const readOnly = !isEditing
  return (
    <>
      <div className="my-profile__field-row">
        <ProfileTextField
          id="first_name"
          label="First name"
          readOnly={readOnly}
          error={profileErrors.first_name?.message}
          inputProps={register('first_name')}
        />
        <ProfileTextField
          id="last_name"
          label="Last name"
          readOnly={readOnly}
          error={profileErrors.last_name?.message}
          inputProps={register('last_name')}
        />
      </div>
      <div className="form__field">
        <label htmlFor="email">Email address</label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          readOnly={readOnly}
          className={readOnly ? 'my-profile__input--readonly' : undefined}
          aria-invalid={profileErrors.email ? true : undefined}
          aria-describedby={profileErrors.email ? 'email-error' : undefined}
          {...register('email')}
        />
        <FieldError id="email-error" message={profileErrors.email?.message} />
      </div>
      <div className="my-profile__field-row">
        <ProfileTextField
          id="phone"
          label="Phone number"
          readOnly={readOnly}
          error={profileErrors.phone?.message}
          inputProps={register('phone')}
        />
        <ProfileTextField
          id="role"
          label="Role"
          readOnly={readOnly}
          error={profileErrors.role?.message}
          inputProps={register('role')}
        />
      </div>
      <div className="form__field">
        <label htmlFor="bio">Bio</label>
        <textarea
          id="bio"
          rows={4}
          readOnly={readOnly}
          className={readOnly ? 'my-profile__textarea--readonly' : undefined}
          aria-invalid={profileErrors.bio ? true : undefined}
          {...register('bio')}
        />
        <FieldError id="bio-error" message={profileErrors.bio?.message} />
      </div>
    </>
  )
}

type ProfileTextFieldProps = {
  id: string
  label: string
  readOnly: boolean
  error?: string
  inputProps: ReturnType<UseFormRegister<ProfileEditValues>>
}

function ProfileTextField({ id, label, readOnly, error, inputProps }: ProfileTextFieldProps) {
  return (
    <div className="form__field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        readOnly={readOnly}
        className={readOnly ? 'my-profile__input--readonly' : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...inputProps}
      />
      <FieldError id={`${id}-error`} message={error} />
    </div>
  )
}