import { useEffect, useRef, useState, type InputHTMLAttributes } from 'react'
import { ApiError } from '../api/client'
import {
  changeMyPassword,
  fetchMyProfile,
  fetchPasswordLastUpdated,
  patchMyProfile,
} from '../api/profile'
import type { ProfileResponse } from '../api/types'
import { MarketingCalendarHeader } from '../components/marketing/MarketingCalendarHeader'
import { UserAvatar } from '../components/marketing/UserAvatar'
import { FieldError } from '../forms/FieldError'
import { useAppForm } from '../forms/useAppForm'
import {
  formatPasswordLastUpdated,
  formatProfileLastUpdated,
} from '../utils/relativeTime'
import {
  passwordFormSchema,
  profileFormSchema,
  profileValuesToPatch,
  type PasswordFormValues,
  type ProfileFormValues,
} from '../utils/profileValidation'
import '../styles/my-profile.css'

function profileToFormValues(profile: ProfileResponse): ProfileFormValues {
  return {
    first_name: profile.first_name,
    last_name: profile.last_name,
    email: profile.email,
    phone: profile.phone,
    role: profile.role,
    bio: profile.bio,
  }
}

function displayValue(value: string): string {
  const trimmed = value.trim()
  return trimmed === '' ? '—' : trimmed
}

function displayFullName(first: string, last: string): string {
  const name = `${first.trim()} ${last.trim()}`.trim()
  return name === '' ? '—' : name
}

export function MyProfilePage() {
  const [loadState, setLoadState] = useState<'loading' | 'error' | 'ready'>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [profile, setProfile] = useState<ProfileResponse | null>(null)
  const [passwordLastUpdated, setPasswordLastUpdated] = useState<string | null>(null)
  const [profileSaveMessage, setProfileSaveMessage] = useState<string | null>(null)
  const [profileSaveError, setProfileSaveError] = useState<string | null>(null)
  const [passwordSaveMessage, setPasswordSaveMessage] = useState<string | null>(null)
  const [passwordSaveError, setPasswordSaveError] = useState<string | null>(null)
  const loadGeneration = useRef(0)

  const {
    register: registerProfile,
    handleSubmit: handleProfileSubmit,
    reset: resetProfileForm,
    setError: setProfileFieldError,
    formState: profileFormState,
  } = useAppForm(profileFormSchema, {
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
    formState: passwordFormState,
  } = useAppForm(passwordFormSchema, {
    defaultValues: {
      current_password: '',
      new_password: '',
      confirm_password: '',
    },
    mode: 'onSubmit',
  })

  useEffect(() => {
    const generation = ++loadGeneration.current
    const controller = new AbortController()
    setLoadState('loading')
    setLoadError(null)
    setProfile(null)

    void (async () => {
      try {
        const [loadedProfile, passwordMeta] = await Promise.all([
          fetchMyProfile(controller.signal),
          fetchPasswordLastUpdated(controller.signal),
        ])
        if (generation !== loadGeneration.current) {
          return
        }
        setProfile(loadedProfile)
        resetProfileForm(profileToFormValues(loadedProfile))
        setPasswordLastUpdated(passwordMeta.last_changed_at)
        setLoadState('ready')
      } catch (error: unknown) {
        if (controller.signal.aborted || generation !== loadGeneration.current) {
          return
        }
        const message =
          error instanceof ApiError ? error.message : 'Unable to load your profile.'
        setLoadError(message)
        setLoadState('error')
      }
    })()

    return () => controller.abort()
  }, [])

  const onSaveProfile = async (values: ProfileFormValues) => {
    setProfileSaveMessage(null)
    setProfileSaveError(null)
    const patch = profileValuesToPatch(values)
    const generation = loadGeneration.current

    try {
      const updated = await patchMyProfile(patch)
      if (generation !== loadGeneration.current) {
        return
      }
      setProfile(updated)
      resetProfileForm(profileToFormValues(updated))
      setProfileSaveMessage('Profile saved.')
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        if (error.status === 400 && error.code === 'invalid') {
          if (error.message.toLowerCase().includes('email')) {
            setProfileFieldError('email', { message: 'Enter a valid email address.' })
          }
        }
        setProfileSaveError(error.message)
        return
      }
      setProfileSaveError('Unable to save your profile.')
    }
  }

  const onChangePassword = async (values: PasswordFormValues) => {
    setPasswordSaveMessage(null)
    setPasswordSaveError(null)

    try {
      await changeMyPassword(values)
      resetPasswordForm()
      const meta = await fetchPasswordLastUpdated()
      setPasswordLastUpdated(meta.last_changed_at)
      setPasswordSaveMessage('Password changed.')
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        setPasswordSaveError(error.message)
        return
      }
      setPasswordSaveError('Unable to change your password.')
    }
  }

  const profileUpdatedLabel = profile ? formatProfileLastUpdated(profile.updated_at) : null
  const passwordUpdatedLabel = formatPasswordLastUpdated(passwordLastUpdated)

  return (
    <div className="my-profile-page">
      <a className="skip-link my-profile-page__skip" href="#my-profile-main">
        Skip to content
      </a>
      <MarketingCalendarHeader avatarUrl={profile?.avatar_url} />
      <div className="my-profile-page__title-row">
        <div>
          <h1 className="my-profile-page__title">My Profile</h1>
          <p className="my-profile-page__subtitle">
            Review system access, modifications, and exports.
          </p>
          {profileUpdatedLabel ? (
            <p className="my-profile-page__meta">{profileUpdatedLabel}</p>
          ) : null}
        </div>
      </div>

      <main id="my-profile-main" className="my-profile-page__content">
        {loadState === 'loading' ? (
          <p className="my-profile-page__status" aria-live="polite">
            Loading profile…
          </p>
        ) : null}

        {loadState === 'error' ? (
          <div className="my-profile-page__error-panel" role="alert">
            <p>{loadError}</p>
          </div>
        ) : null}

        {loadState === 'ready' && profile ? (
          <div className="my-profile-page__grid">
            <aside className="my-profile-card my-profile-card--summary" aria-label="Profile summary">
              <div className="my-profile-card__avatar-block">
                <UserAvatar avatarUrl={profile.avatar_url} size={100} alt="" />
                <div className="my-profile-card__identity">
                  <p className="my-profile-card__name">
                    {displayFullName(profile.first_name, profile.last_name)}
                  </p>
                  <p className="my-profile-card__role">{displayValue(profile.role)}</p>
                </div>
              </div>
              <hr className="my-profile-card__divider" />
              <dl className="my-profile-card__details">
                <div>
                  <dt>Email Address</dt>
                  <dd>{displayValue(profile.email)}</dd>
                </div>
                <div>
                  <dt>Phone number</dt>
                  <dd>{displayValue(profile.phone)}</dd>
                </div>
                <div>
                  <dt>Organization Access</dt>
                  <dd>
                    {profile.organization_access.length > 0 ? (
                      <ul className="my-profile-card__org-list">
                        {profile.organization_access.map((org) => (
                          <li key={org.name}>
                            <span className="my-profile-card__org-dot" aria-hidden />
                            {org.name}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      '—'
                    )}
                  </dd>
                </div>
              </dl>
            </aside>

            <div className="my-profile-page__settings">
              <section className="my-profile-card" aria-labelledby="edit-profile-heading">
                <div className="my-profile-card__section-header">
                  <img src="/assets/my-profile/icon-user.svg" alt="" width={24} height={24} />
                  <h2 id="edit-profile-heading">Edit Profile</h2>
                </div>
                <hr className="my-profile-card__divider" />
                <form
                  className="my-profile-form"
                  noValidate
                  onSubmit={handleProfileSubmit(onSaveProfile)}
                >
                  <div className="my-profile-form__row">
                    <ProfileField
                      id="first_name"
                      label="First name"
                      error={profileFormState.errors.first_name?.message}
                      inputProps={registerProfile('first_name')}
                    />
                    <ProfileField
                      id="last_name"
                      label="Last name"
                      error={profileFormState.errors.last_name?.message}
                      inputProps={registerProfile('last_name')}
                    />
                  </div>
                  <div className="my-profile-form__row">
                    <ProfileField
                      id="email"
                      label="Email Address"
                      error={profileFormState.errors.email?.message}
                      inputProps={registerProfile('email')}
                      type="email"
                      autoComplete="email"
                    />
                    <ProfileField
                      id="phone"
                      label="Phone number"
                      error={profileFormState.errors.phone?.message}
                      inputProps={registerProfile('phone')}
                      type="tel"
                      autoComplete="tel"
                    />
                  </div>
                  <ProfileField
                    id="role"
                    label="Role"
                    error={profileFormState.errors.role?.message}
                    inputProps={registerProfile('role')}
                  />
                  <div className="my-profile-form__field">
                    <label htmlFor="bio">Bio</label>
                    <textarea
                      id="bio"
                      rows={5}
                      placeholder="Tell us about yourself..."
                      aria-invalid={profileFormState.errors.bio ? true : undefined}
                      {...registerProfile('bio')}
                    />
                    <FieldError message={profileFormState.errors.bio?.message} />
                  </div>
                  {profileSaveError ? (
                    <p className="my-profile-form__alert" role="alert">
                      {profileSaveError}
                    </p>
                  ) : null}
                  {profileSaveMessage ? (
                    <p className="my-profile-form__success" role="status">
                      {profileSaveMessage}
                    </p>
                  ) : null}
                  <hr className="my-profile-card__divider my-profile-card__divider--faint" />
                  <div className="my-profile-form__actions">
                    <button
                      type="submit"
                      className="my-profile-btn my-profile-btn--primary"
                      disabled={profileFormState.isSubmitting}
                    >
                      {profileFormState.isSubmitting ? 'Saving…' : 'Save'}
                    </button>
                  </div>
                </form>
              </section>

              <section className="my-profile-card" aria-labelledby="change-password-heading">
                <div className="my-profile-card__section-header my-profile-card__section-header--split">
                  <div className="my-profile-card__section-header">
                    <img src="/assets/my-profile/icon-key.svg" alt="" width={24} height={24} />
                    <h2 id="change-password-heading">Change Password</h2>
                  </div>
                  {passwordUpdatedLabel ? (
                    <p className="my-profile-card__password-meta">{passwordUpdatedLabel}</p>
                  ) : null}
                </div>
                <hr className="my-profile-card__divider" />
                <form
                  className="my-profile-form"
                  noValidate
                  onSubmit={handlePasswordSubmit(onChangePassword)}
                >
                  <div className="my-profile-form__row">
                    <ProfileField
                      id="current_password"
                      label="Current Password"
                      error={passwordFormState.errors.current_password?.message}
                      inputProps={registerPassword('current_password')}
                      type="password"
                      autoComplete="current-password"
                    />
                    <ProfileField
                      id="new_password"
                      label="New Password"
                      error={passwordFormState.errors.new_password?.message}
                      inputProps={registerPassword('new_password')}
                      type="password"
                      autoComplete="new-password"
                      placeholder="New Password"
                    />
                  </div>
                  <ProfileField
                    id="confirm_password"
                    label="Confirm Password"
                    error={passwordFormState.errors.confirm_password?.message}
                    inputProps={registerPassword('confirm_password')}
                    type="password"
                    autoComplete="new-password"
                    placeholder="Confirm Password"
                  />
                  {passwordSaveError ? (
                    <p className="my-profile-form__alert" role="alert">
                      {passwordSaveError}
                    </p>
                  ) : null}
                  {passwordSaveMessage ? (
                    <p className="my-profile-form__success" role="status">
                      {passwordSaveMessage}
                    </p>
                  ) : null}
                  <hr className="my-profile-card__divider my-profile-card__divider--faint" />
                  <div className="my-profile-form__actions">
                    <button
                      type="submit"
                      className="my-profile-btn my-profile-btn--outline"
                      disabled={passwordFormState.isSubmitting}
                    >
                      {passwordFormState.isSubmitting ? 'Updating…' : 'Change Password'}
                    </button>
                  </div>
                </form>
              </section>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  )
}

type ProfileFieldProps = {
  id: string
  label: string
  error?: string
  inputProps: InputHTMLAttributes<HTMLInputElement>
  type?: string
  autoComplete?: string
  placeholder?: string
}

function ProfileField({
  id,
  label,
  error,
  inputProps,
  type = 'text',
  autoComplete,
  placeholder,
}: ProfileFieldProps) {
  const errorId = error ? `${id}-error` : undefined
  return (
    <div className="my-profile-form__field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={errorId}
        {...inputProps}
      />
      <FieldError id={errorId} message={error} />
    </div>
  )
}