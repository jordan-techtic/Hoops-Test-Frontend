import { apiRequest } from './client'
import type {
  CategoriesListQuery,
  CategoriesListResponse,
  CategoryCreateBody,
  CategoryPatchBody,
  CategoryRow,
  CategoryStatusPatchBody,
  CategoryStatusPatchResponse,
} from './types'

export function buildCategoriesListPath(query: CategoriesListQuery = {}): string {
  const params = new URLSearchParams()
  const search = query.search?.trim()
  if (search) {
    params.set('search', search)
  }
  if (query.active_only !== undefined) {
    params.set('active_only', query.active_only ? 'true' : 'false')
  }
  if (query.page && query.page > 1) {
    params.set('page', String(query.page))
  }
  const queryString = params.toString()
  return queryString ? `/management/categories/?${queryString}` : '/management/categories/'
}

export async function fetchCategoriesList(
  query: CategoriesListQuery = {},
  signal?: AbortSignal,
): Promise<CategoriesListResponse> {
  return apiRequest<CategoriesListResponse>(buildCategoriesListPath(query), {
    method: 'GET',
    signal,
  })
}

export async function fetchAllActiveCategories(signal?: AbortSignal): Promise<CategoryRow[]> {
  const collected: CategoryRow[] = []
  let page = 1
  let total = Number.POSITIVE_INFINITY

  while (collected.length < total) {
    const data = await fetchCategoriesList({ active_only: true, page }, signal)
    total = data.total
    collected.push(...data.results)
    if (data.results.length === 0 || data.results.length < data.page_size) {
      break
    }
    page += 1
  }

  return collected
}

export async function createCategory(
  body: CategoryCreateBody,
  signal?: AbortSignal,
): Promise<CategoryRow> {
  return apiRequest<CategoryRow>('/management/categories/', {
    method: 'POST',
    body,
    signal,
  })
}

export async function patchCategory(
  categoryId: number,
  body: CategoryPatchBody,
  signal?: AbortSignal,
): Promise<CategoryRow> {
  return apiRequest<CategoryRow>(`/management/categories/${categoryId}/`, {
    method: 'PATCH',
    body,
    signal,
  })
}

export async function patchCategoryStatus(
  categoryId: number,
  body: CategoryStatusPatchBody,
  signal?: AbortSignal,
): Promise<CategoryStatusPatchResponse> {
  return apiRequest<CategoryStatusPatchResponse>(`/management/categories/${categoryId}/status/`, {
    method: 'PATCH',
    body,
    signal,
  })
}

export async function deleteCategory(categoryId: number, signal?: AbortSignal): Promise<void> {
  await apiRequest<void>(`/management/categories/${categoryId}/`, {
    method: 'DELETE',
    signal,
  })
}
