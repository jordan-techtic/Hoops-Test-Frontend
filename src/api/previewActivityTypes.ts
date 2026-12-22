import { flattenFieldErrors } from './errors'
import { ApiError } from './errors'
import { isValidHexColor, normalizeHexColor } from '../utils/color'
import type {
  ActivityTypeCreateBody,
  ActivityTypePatchBody,
  ActivityTypeRow,
  ActivityTypesListResponse,
  CategoriesListResponse,
  CategoryCreateBody,
  CategoryPatchBody,
  CategoryRow,
} from './types'

const PAGE_SIZE = 6
/** Figma 5449:19126 draws these three sample rows on the first page. */
const CATEGORY_FIGMA_FIRST_PAGE_ROWS = 3

const featuredCategories: CategoryRow[] = [
  {
    id: 1,
    name: 'Promotion',
    description: 'Email, SMS, and other promotional sends',
    status: true,
    created_date: '2026-08-12T00:00:00Z',
  },
  {
    id: 2,
    name: 'Content',
    description: 'Blog posts, social posts, and other content',
    status: true,
    created_date: '2026-08-15T00:00:00Z',
  },
  {
    id: 3,
    name: 'Focuses',
    description: 'Product and seasonal campaign focuses',
    status: true,
    created_date: '2026-08-20T00:00:00Z',
  },
]

const extraCategories: CategoryRow[] = [
  {
    id: 4,
    name: 'Archived',
    description: 'Inactive category kept for existing records',
    status: false,
    created_date: '2026-08-01T00:00:00Z',
  },
  {
    id: 5,
    name: 'Retail',
    description: 'In-store and pop-up promotions',
    status: true,
    created_date: '2026-08-21T00:00:00Z',
  },
  {
    id: 6,
    name: 'Partnerships',
    description: 'Co-branded and partner campaigns',
    status: true,
    created_date: '2026-08-22T00:00:00Z',
  },
  {
    id: 7,
    name: 'Events',
    description: 'Tastings, fairs, and live events',
    status: true,
    created_date: '2026-08-23T00:00:00Z',
  },
  {
    id: 8,
    name: 'Loyalty',
    description: 'Rewards and subscriber programs',
    status: true,
    created_date: '2026-08-24T00:00:00Z',
  },
  {
    id: 9,
    name: 'Education',
    description: 'Product stories and how-to content',
    status: true,
    created_date: '2026-08-25T00:00:00Z',
  },
  {
    id: 10,
    name: 'Seasonal',
    description: 'Holiday and harvest collections',
    status: true,
    created_date: '2026-08-26T00:00:00Z',
  },
  {
    id: 11,
    name: 'Wholesale',
    description: 'Trade and distributor communications',
    status: true,
    created_date: '2026-08-27T00:00:00Z',
  },
  {
    id: 12,
    name: 'Community',
    description: 'Local and community outreach',
    status: true,
    created_date: '2026-08-28T00:00:00Z',
  },
]

const categoriesSeed: CategoryRow[] = [...featuredCategories, ...extraCategories]

const featuredActivityTypes: ActivityTypeRow[] = [
  {
    id: 1,
    name: 'Blog post',
    description: 'Publish URL or outline',
    icon: 'e-learning',
    color: '#A21D35',
    category_id: 1,
    category: { id: 1, name: 'Promotion' },
    status: true,
    created_date: '2026-09-10T00:00:00Z',
  },
  {
    id: 2,
    name: 'Email send',
    description: 'Email subject or audience notes',
    icon: 'envelope',
    color: '#0083BA',
    category_id: 1,
    category: { id: 1, name: 'Promotion' },
    status: true,
    created_date: '2026-09-12T00:00:00Z',
  },
  {
    id: 3,
    name: 'Product focus',
    description: 'Product or offer notes',
    icon: 'document',
    color: '#2A9D8F',
    category_id: 2,
    category: { id: 2, name: 'Content' },
    status: false,
    created_date: '2026-09-14T00:00:00Z',
  },
  {
    id: 4,
    name: 'Seasonal focus',
    description: 'Season or campaign notes',
    icon: 'comment',
    color: '#F4A261',
    category_id: 3,
    category: { id: 3, name: 'Focuses' },
    status: true,
    created_date: '2026-09-15T00:00:00Z',
  },
  {
    id: 5,
    name: 'SMS send',
    description: 'SMS copy or audience notes',
    icon: 'megaphone',
    color: '#E76F51',
    category_id: 3,
    category: { id: 3, name: 'Focuses' },
    status: true,
    created_date: '2026-09-18T00:00:00Z',
  },
  {
    id: 6,
    name: 'Social post',
    description: 'Channel or creative notes',
    icon: 'gamepad',
    color: '#E76F51',
    category_id: 2,
    category: { id: 2, name: 'Content' },
    status: false,
    created_date: '2026-09-20T00:00:00Z',
  },
]

const ICON_CYCLE = ['e-learning', 'envelope', 'document', 'comment', 'megaphone', 'gamepad']
const COLOR_CYCLE = ['#A21D35', '#0083BA', '#2A9D8F', '#F4A261', '#E76F51', '#6F2DBD']
const CATEGORY_CYCLE = [
  { id: 1, name: 'Promotion' },
  { id: 2, name: 'Content' },
  { id: 3, name: 'Focuses' },
]

function extraActivityTypes(): ActivityTypeRow[] {
  return Array.from({ length: 28 }, (_, index) => {
    const id = index + 7
    const category = CATEGORY_CYCLE[index % CATEGORY_CYCLE.length]
    const day = 21 + (index % 8)
    return {
      id,
      name: `Campaign activity ${id}`,
      description: `Notes for activity ${id}`,
      icon: ICON_CYCLE[index % ICON_CYCLE.length],
      color: COLOR_CYCLE[index % COLOR_CYCLE.length],
      category_id: category.id,
      category: { id: category.id, name: category.name },
      status: id % 3 !== 0,
      created_date: `2026-09-${String(day).padStart(2, '0')}T00:00:00Z`,
    }
  })
}

const activityTypesSeed: ActivityTypeRow[] = [...featuredActivityTypes, ...extraActivityTypes()]

let mutableCategories: CategoryRow[] = categoriesSeed.map((row) => ({ ...row }))
let mutableActivityTypes: ActivityTypeRow[] = activityTypesSeed.map((row) => ({ ...row }))
let nextActivityTypeId = 35
let nextCategoryId = 13

export function resetPreviewActivityTypes(): void {
  mutableCategories = categoriesSeed.map((row) => ({ ...row }))
  mutableActivityTypes = activityTypesSeed.map((row) => ({ ...row }))
  nextActivityTypeId = 35
  nextCategoryId = 13
}

function throwFieldErrors(errors: Record<string, string[]>): never {
  throw new ApiError(400, flattenFieldErrors(errors), 'invalid', undefined, { fieldErrors: errors })
}

function parsePage(searchParams: URLSearchParams): number {
  const pageRaw = searchParams.get('page') ?? '1'
  if (!/^[1-9][0-9]*$/.test(pageRaw)) {
    throw new Error('Invalid page')
  }
  return Number(pageRaw)
}

export function getPreviewCategoriesList(searchParams: URLSearchParams): CategoriesListResponse {
  const search = searchParams.get('search') ?? ''
  const activeOnly = searchParams.get('active_only')

  if (search.includes('\0')) {
    throw new Error('Invalid search.')
  }
  if (activeOnly !== null && activeOnly !== 'true' && activeOnly !== 'false') {
    throw new Error('Invalid filter.')
  }

  const page = parsePage(searchParams)
  const needle = search.trim().toLowerCase()
  const filtered = mutableCategories.filter((category) => {
    if (needle && !category.name.toLowerCase().includes(needle)) {
      return false
    }
    if (activeOnly === 'true') {
      return category.status
    }
    if (activeOnly === 'false') {
      return !category.status
    }
    return true
  })
  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  if (page > totalPages && total > 0) {
    throw new Error('Page out of range.')
  }

  const isDefaultList = !needle && activeOnly === null
  let results: CategoryRow[]
  if (isDefaultList && page === 1) {
    results = filtered.slice(0, CATEGORY_FIGMA_FIRST_PAGE_ROWS)
  } else {
    const start = (page - 1) * PAGE_SIZE
    results = filtered.slice(start, start + PAGE_SIZE)
  }

  return {
    results: results.map((row) => ({ ...row })),
    page,
    page_size: PAGE_SIZE,
    total,
  }
}

export function getPreviewActivityTypesList(searchParams: URLSearchParams): ActivityTypesListResponse {
  const search = searchParams.get('search') ?? ''
  if (search.includes('\0')) {
    throw new Error('Invalid search.')
  }
  const page = parsePage(searchParams)
  const needle = search.trim().toLowerCase()
  const filtered = mutableActivityTypes.filter((activity) =>
    needle ? activity.name.toLowerCase().includes(needle) : true,
  )
  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  if (page > totalPages && total > 0) {
    throw new Error('Page out of range.')
  }
  const start = (page - 1) * PAGE_SIZE
  return {
    results: filtered.slice(start, start + PAGE_SIZE).map((row) => ({ ...row })),
    page,
    page_size: PAGE_SIZE,
    total,
  }
}

function resolveCategory(categoryId: number): CategoryRow | undefined {
  return mutableCategories.find((row) => row.id === categoryId)
}

function validateActivityFields(
  body: {
    name?: string
    description?: string
    icon?: string
    color?: string
    category_id?: number
    status?: boolean
  },
  required: boolean,
): Record<string, string[]> {
  const errors: Record<string, string[]> = {}
  if (required || body.name !== undefined) {
    const name = body.name?.trim() ?? ''
    if (!name) {
      errors.name = ['This field may not be blank.']
    } else if (name.length > 255) {
      errors.name = ['Ensure this field has no more than 255 characters.']
    }
  }
  if (body.description !== undefined && body.description.length > 2000) {
    errors.description = ['Ensure this field has no more than 2000 characters.']
  }
  if (required || body.icon !== undefined) {
    const icon = body.icon?.trim() ?? ''
    if (!icon) {
      errors.icon = ['This field may not be blank.']
    }
  }
  if (required || body.color !== undefined) {
    const color = body.color?.trim() ?? ''
    if (!isValidHexColor(color)) {
      errors.color = ['Enter a valid six-digit hexadecimal color code.']
    }
  }
  if (required || body.category_id !== undefined) {
    if (typeof body.category_id !== 'number' || !Number.isInteger(body.category_id)) {
      errors.category_id = ['A valid integer is required.']
    } else if (!resolveCategory(body.category_id)) {
      errors.category_id = ['Category not found.']
    }
  }
  if (body.status !== undefined && typeof body.status !== 'boolean') {
    errors.status = ['Invalid status.']
  }
  return errors
}

export function previewCreateActivityType(body: ActivityTypeCreateBody): ActivityTypeRow {
  const errors = validateActivityFields(body, true)
  if (Object.keys(errors).length > 0) {
    throwFieldErrors(errors)
  }
  const category = resolveCategory(body.category_id)
  if (!category) {
    throwFieldErrors({ category_id: ['Category not found.'] })
  }
  const created: ActivityTypeRow = {
    id: nextActivityTypeId,
    name: body.name.trim(),
    description: body.description?.trim() ?? '',
    icon: body.icon.trim(),
    color: normalizeHexColor(body.color),
    category_id: category.id,
    category: { id: category.id, name: category.name },
    status: true,
    created_date: new Date().toISOString(),
  }
  nextActivityTypeId += 1
  mutableActivityTypes = [created, ...mutableActivityTypes]
  return { ...created }
}

export function previewPatchActivityType(
  activityTypeId: number,
  body: ActivityTypePatchBody,
): ActivityTypeRow {
  const activity = mutableActivityTypes.find((row) => row.id === activityTypeId)
  if (!activity) {
    throw new ApiError(404, 'Activity type not found.', 'not_found')
  }
  const errors = validateActivityFields(body, false)
  if (Object.keys(errors).length > 0) {
    throwFieldErrors(errors)
  }
  if (body.name !== undefined) {
    activity.name = body.name.trim()
  }
  if (body.description !== undefined) {
    activity.description = body.description.trim()
  }
  if (body.icon !== undefined) {
    activity.icon = body.icon.trim()
  }
  if (body.color !== undefined) {
    activity.color = normalizeHexColor(body.color)
  }
  if (body.category_id !== undefined) {
    const category = resolveCategory(body.category_id)
    if (!category) {
      throwFieldErrors({ category_id: ['Category not found.'] })
    }
    activity.category_id = category.id
    activity.category = { id: category.id, name: category.name }
  }
  if (body.status !== undefined) {
    activity.status = body.status
  }
  return { ...activity }
}

export function previewPatchActivityTypeStatus(
  activityTypeId: number,
  status: boolean,
): { id: number; status: boolean } {
  const activity = mutableActivityTypes.find((row) => row.id === activityTypeId)
  if (!activity) {
    throw new ApiError(404, 'Activity type not found.', 'not_found')
  }
  activity.status = status
  return { id: activity.id, status: activity.status }
}

export function previewDeleteActivityType(activityTypeId: number): void {
  const index = mutableActivityTypes.findIndex((row) => row.id === activityTypeId)
  if (index === -1) {
    throw new ApiError(404, 'Activity type not found.', 'not_found')
  }
  const activity = mutableActivityTypes[index]
  if (activity.name === 'Blog post') {
    throw new ApiError(
      409,
      'This activity type is in use and cannot be deleted.',
      'conflict',
    )
  }
  mutableActivityTypes.splice(index, 1)
}

export function previewCreateCategory(body: CategoryCreateBody): CategoryRow {
  const errors: Record<string, string[]> = {}
  const name = body.name?.trim() ?? ''
  const description = body.description?.trim() ?? ''
  if (!name) {
    errors.name = ['This field may not be blank.']
  } else if (name.length > 255) {
    errors.name = ['Ensure this field has no more than 255 characters.']
  }
  if (description.length > 2000) {
    errors.description = ['Ensure this field has no more than 2000 characters.']
  }
  if (Object.keys(errors).length > 0) {
    throwFieldErrors(errors)
  }
  const created: CategoryRow = {
    id: nextCategoryId,
    name,
    description,
    status: true,
    created_date: new Date().toISOString(),
  }
  nextCategoryId += 1
  mutableCategories = [created, ...mutableCategories]
  return { ...created }
}

export function previewPatchCategory(categoryId: number, body: CategoryPatchBody): CategoryRow {
  const category = mutableCategories.find((row) => row.id === categoryId)
  if (!category) {
    throw new ApiError(404, 'Category not found.', 'not_found')
  }
  const errors: Record<string, string[]> = {}
  const nextName = body.name !== undefined ? body.name.trim() : category.name
  const nextDescription =
    body.description !== undefined ? body.description.trim() : category.description
  const nextStatus = body.status !== undefined ? body.status : category.status
  if (body.name !== undefined && !nextName) {
    errors.name = ['This field may not be blank.']
  } else if (nextName.length > 255) {
    errors.name = ['Ensure this field has no more than 255 characters.']
  }
  if (nextDescription.length > 2000) {
    errors.description = ['Ensure this field has no more than 2000 characters.']
  }
  if (body.status !== undefined && typeof body.status !== 'boolean') {
    errors.status = ['Invalid status.']
  }
  if (Object.keys(errors).length > 0) {
    throwFieldErrors(errors)
  }
  category.name = nextName
  category.description = nextDescription
  category.status = nextStatus
  return { ...category }
}

export function previewPatchCategoryStatus(
  categoryId: number,
  status: boolean,
): { id: number; status: boolean } {
  const category = mutableCategories.find((row) => row.id === categoryId)
  if (!category) {
    throw new ApiError(404, 'Category not found.', 'not_found')
  }
  category.status = status
  return { id: category.id, status: category.status }
}

export function previewDeleteCategory(categoryId: number): void {
  const index = mutableCategories.findIndex((row) => row.id === categoryId)
  if (index === -1) {
    throw new ApiError(404, 'Category not found.', 'not_found')
  }
  const inUse = mutableActivityTypes.some((row) => row.category_id === categoryId)
  if (inUse) {
    throw new ApiError(409, 'This category is in use and cannot be deleted.', 'conflict')
  }
  mutableCategories.splice(index, 1)
}
