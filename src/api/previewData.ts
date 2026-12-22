import type {
  AuthStatusResponse,
  HealthResponse,
  ManageUserRow,
  ManageUsersListResponse,
  PasswordChangeResponse,
  PasswordLastUpdatedResponse,
  ProfileResponse,
  TokenPairResponse,
  TokenRefreshResponse,
  UserInvitationResponse,
} from './types'

export const previewHealth: HealthResponse = {
  status: 'healthy',
  database: 'ok',
}

export const previewAuthStatus: AuthStatusResponse = {
  authenticated: true,
  user_id: 42,
  username: 'amy.morse@calendarflow.io',
}

export const previewTokens: TokenPairResponse = {
  access: 'preview-access-token',
  refresh: 'preview-refresh-token',
}

export const previewRefresh: TokenRefreshResponse = {
  access: 'preview-access-token-refreshed',
}

function fourMonthsAgoIso(): string {
  const date = new Date()
  date.setMonth(date.getMonth() - 4)
  return date.toISOString()
}

const previewProfileSeed: ProfileResponse = {
  first_name: 'Amy',
  last_name: 'Morse',
  email: 'amy.morse@calendarflow.io',
  phone: '+01 54545 45454',
  role: 'Marketing Team Member',
  bio: '',
  avatar_url: null,
  organization_access: [{ name: 'Enterprise Partner' }],
  updated_at: fourMonthsAgoIso(),
}

let mutablePreviewProfile: ProfileResponse = { ...previewProfileSeed }

export function getPreviewProfile(): ProfileResponse {
  return { ...mutablePreviewProfile, organization_access: [...mutablePreviewProfile.organization_access] }
}

export function resetPreviewProfile(): void {
  mutablePreviewProfile = { ...previewProfileSeed, organization_access: [...previewProfileSeed.organization_access] }
}

export function applyPreviewProfilePatch(patch: Partial<ProfileResponse>): ProfileResponse {
  mutablePreviewProfile = {
    ...mutablePreviewProfile,
    ...patch,
    role: mutablePreviewProfile.role,
    organization_access: patch.organization_access ?? mutablePreviewProfile.organization_access,
    updated_at: new Date().toISOString(),
  }
  return getPreviewProfile()
}

export const previewPasswordLastUpdated: PasswordLastUpdatedResponse = {
  last_changed_at: fourMonthsAgoIso(),
}

let previewPasswordChangedAt = previewPasswordLastUpdated.last_changed_at

export function getPreviewPasswordLastUpdated(): PasswordLastUpdatedResponse {
  return { last_changed_at: previewPasswordChangedAt }
}

export function resetPreviewPasswordMetadata(): void {
  previewPasswordChangedAt = previewPasswordLastUpdated.last_changed_at
}

export function previewPasswordChangeSuccess(): PasswordChangeResponse {
  previewPasswordChangedAt = new Date().toISOString()
  return {
    detail: 'Password changed.',
    access: 'preview-access-token',
    refresh: 'preview-refresh-token',
  }
}

export const PREVIEW_AVATAR_SRC = '/assets/my-profile/avatar-amy.png'

function minutesAgoIso(minutes: number): string {
  return new Date(Date.now() - minutes * 60 * 1000).toISOString()
}

function hoursAgoIso(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
}

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
}

function weeksAgoIso(weeks: number): string {
  return daysAgoIso(weeks * 7)
}

const manageUsersSeed: ManageUserRow[] = [
  {
    id: 1,
    first_name: 'John',
    last_name: 'Doe',
    email: 'john.doe@company.com',
    role: 'Super Admin',
    status: 'active',
    last_active_at: minutesAgoIso(2),
  },
  {
    id: 2,
    first_name: 'Jane',
    last_name: 'Smith',
    email: 'jane.smith@company.com',
    role: 'Admin',
    status: 'active',
    last_active_at: hoursAgoIso(1),
  },
  {
    id: 3,
    first_name: 'Alex',
    last_name: 'Johnson',
    email: 'alex.j@company.com',
    role: 'Admin',
    status: 'active',
    last_active_at: daysAgoIso(1),
  },
  {
    id: 4,
    first_name: 'Emily',
    last_name: 'Watson',
    email: 'emily.w@company.com',
    role: 'Admin',
    status: 'inactive',
    last_active_at: daysAgoIso(3),
  },
  {
    id: 5,
    first_name: 'Michael',
    last_name: 'Chang',
    email: 'michael.c@company.com',
    role: 'Admin',
    status: 'inactive',
    last_active_at: daysAgoIso(5),
  },
  {
    id: 6,
    first_name: 'Robert',
    last_name: 'Taylor',
    email: 'robert.t@company.com',
    role: 'Admin',
    status: 'active',
    last_active_at: weeksAgoIso(1),
  },
  {
    id: 7,
    first_name: 'Sarah',
    last_name: 'Lee',
    email: 'sarah.lee@company.com',
    role: 'Admin',
    status: 'active',
    last_active_at: daysAgoIso(2),
  },
  {
    id: 8,
    first_name: 'Chris',
    last_name: 'Nguyen',
    email: 'chris.n@company.com',
    role: 'Campaign Lead',
    status: 'active',
    last_active_at: daysAgoIso(4),
  },
  {
    id: 9,
    first_name: 'Priya',
    last_name: 'Patel',
    email: 'priya.p@company.com',
    role: 'Campaign Lead',
    status: 'inactive',
    last_active_at: daysAgoIso(6),
  },
  {
    id: 10,
    first_name: 'David',
    last_name: 'Kim',
    email: 'david.k@company.com',
    role: 'Admin',
    status: 'active',
    last_active_at: hoursAgoIso(5),
  },
  {
    id: 11,
    first_name: 'Laura',
    last_name: 'Garcia',
    email: 'laura.g@company.com',
    role: 'Super Admin',
    status: 'active',
    last_active_at: hoursAgoIso(2),
  },
  {
    id: 12,
    first_name: 'Kevin',
    last_name: 'Brown',
    email: 'kevin.b@company.com',
    role: 'Admin',
    status: 'active',
    last_active_at: daysAgoIso(8),
  },
  {
    id: 13,
    first_name: 'Nina',
    last_name: 'Rossi',
    email: 'nina.r@company.com',
    role: 'Campaign Lead',
    status: 'active',
    last_active_at: daysAgoIso(9),
  },
  {
    id: 14,
    first_name: 'Tom',
    last_name: 'Wilson',
    email: 'tom.w@company.com',
    role: 'Admin',
    status: 'inactive',
    last_active_at: weeksAgoIso(2),
  },
  {
    id: 15,
    first_name: 'Olivia',
    last_name: 'Chen',
    email: 'olivia.c@company.com',
    role: 'Admin',
    status: 'active',
    last_active_at: daysAgoIso(10),
  },
  {
    id: 16,
    first_name: 'James',
    last_name: 'Miller',
    email: 'james.m@company.com',
    role: 'Campaign Lead',
    status: 'active',
    last_active_at: daysAgoIso(11),
  },
  {
    id: 17,
    first_name: 'Sophia',
    last_name: 'Anderson',
    email: 'sophia.a@company.com',
    role: 'Admin',
    status: 'active',
    last_active_at: daysAgoIso(12),
  },
  {
    id: 18,
    first_name: 'Ethan',
    last_name: 'Davis',
    email: 'ethan.d@company.com',
    role: 'Admin',
    status: 'inactive',
    last_active_at: weeksAgoIso(3),
  },
]

let mutableManageUsers: ManageUserRow[] = manageUsersSeed.map((user) => ({ ...user }))
const previewPendingInvitations = new Set<string>()

export const PREVIEW_MANAGE_USER_AVATARS: Record<number, string> = {
  1: '/assets/manage-users/avatar-john-doe.png',
  2: '/assets/manage-users/avatar-jane-smith.png',
  3: '/assets/manage-users/avatar-alex-johnson.png',
  4: '/assets/manage-users/avatar-emily-watson.png',
  5: '/assets/manage-users/avatar-michael-chang.png',
  6: '/assets/manage-users/avatar-robert-taylor.png',
}

export function resetPreviewManageUsers(): void {
  mutableManageUsers = manageUsersSeed.map((user) => ({ ...user }))
  previewPendingInvitations.clear()
}

function matchesSearch(user: ManageUserRow, search: string): boolean {
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (terms.length === 0) {
    return true
  }
  const haystack =
    `${user.first_name} ${user.last_name} ${user.email}`.toLowerCase()
  return terms.every((term) => haystack.includes(term))
}

export function getPreviewManageUsersList(searchParams: URLSearchParams): ManageUsersListResponse {
  const pageSize = 6
  const role = searchParams.get('role') ?? ''
  const status = searchParams.get('status') ?? ''
  const search = searchParams.get('search') ?? ''
  const pageRaw = searchParams.get('page') ?? '1'

  if (status && status !== 'active' && status !== 'inactive') {
    throw new Error('Invalid status filter.')
  }

  if (!/^[1-9][0-9]*$/.test(pageRaw)) {
    throw new Error('Invalid page')
  }
  const page = Number(pageRaw)

  const filtered = mutableManageUsers.filter((user) => {
    if (role && user.role !== role) {
      return false
    }
    if (status && user.status !== status) {
      return false
    }
    if (!matchesSearch(user, search)) {
      return false
    }
    return true
  })

  const roles = [...new Set(mutableManageUsers.map((u) => u.role).filter(Boolean))].sort()
  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  if (page > totalPages && total > 0) {
    throw new Error('Page out of range.')
  }
  const start = (page - 1) * pageSize
  const results = filtered.slice(start, start + pageSize).map((user) => ({ ...user }))

  return {
    results,
    total,
    page,
    page_size: pageSize,
    filter_options: {
      roles,
      statuses: ['active', 'inactive'],
    },
  }
}

export function previewManageUserStatusPatch(
  userId: number,
  status: 'active' | 'inactive',
): { id: number; status: 'active' | 'inactive' } {
  const user = mutableManageUsers.find((row) => row.id === userId)
  if (!user) {
    throw new Error('User not found.')
  }
  if (user.email === getPreviewProfile().email && status === 'inactive') {
    throw new Error('You cannot disable your own account.')
  }
  const managers = mutableManageUsers.filter(
    (row) => row.status === 'active' && (row.role === 'Super Admin' || row.role === 'Admin'),
  )
  if (
    status === 'inactive' &&
    (user.role === 'Super Admin' || user.role === 'Admin') &&
    managers.length <= 1 &&
    user.status === 'active'
  ) {
    throw new Error('Cannot disable the last user-management account.')
  }
  user.status = status
  return { id: user.id, status }
}

export function previewSubmitInvitation(email: string): UserInvitationResponse {
  const trimmed = email.trim()
  const lowered = trimmed.toLowerCase()
  if (
    mutableManageUsers.some((user) => user.email.toLowerCase() === lowered)
  ) {
    throw new Error('A user with that email already exists.')
  }
  if (previewPendingInvitations.has(lowered)) {
    throw new Error('An invitation for that email is already pending.')
  }
  previewPendingInvitations.add(lowered)
  return {
    id: 9000 + previewPendingInvitations.size,
    email: trimmed,
    access: 'team_member',
    status: 'submitted',
  }
}