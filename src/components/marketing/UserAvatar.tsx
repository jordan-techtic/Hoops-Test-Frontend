import { useEffect, useState } from 'react'
import { apiBinaryRequest } from '../../api/client'
import { PREVIEW_AVATAR_SRC } from '../../api/previewData'
import { isDesignPreview } from '../../config/env'

type UserAvatarProps = {
  avatarUrl?: string | null
  src?: string
  size: number
  alt: string
  className?: string
}

export function UserAvatar({ avatarUrl, src, size, alt, className }: UserAvatarProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (src) {
      setBlobUrl(null)
      setFailed(false)
      return
    }

    if (isDesignPreview()) {
      setBlobUrl(PREVIEW_AVATAR_SRC)
      setFailed(false)
      return
    }

    if (!avatarUrl) {
      setBlobUrl(null)
      setFailed(false)
      return
    }

    let active = true
    let objectUrl: string | null = null
    const controller = new AbortController()

    void apiBinaryRequest(avatarUrl, { auth: true, signal: controller.signal })
      .then((blob) => {
        if (!active) {
          return
        }
        objectUrl = URL.createObjectURL(blob)
        setBlobUrl(objectUrl)
        setFailed(false)
      })
      .catch(() => {
        if (active) {
          setFailed(true)
          setBlobUrl(null)
        }
      })

    return () => {
      active = false
      controller.abort()
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [avatarUrl, src])

  const resolvedSrc = src ?? blobUrl
  const style = { width: size, height: size }

  if (!resolvedSrc || failed) {
    return (
      <span
        className={className ? `mc-avatar mc-avatar--fallback ${className}` : 'mc-avatar mc-avatar--fallback'}
        style={style}
        aria-hidden={alt === ''}
      >
        <span className="mc-avatar__initials" aria-hidden>
          ?
        </span>
      </span>
    )
  }

  return (
    <img
      className={className ? `mc-avatar ${className}` : 'mc-avatar'}
      src={resolvedSrc}
      alt={alt}
      width={size}
      height={size}
      style={style}
    />
  )
}