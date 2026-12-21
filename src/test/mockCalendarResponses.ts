import type {
  CalendarActivitiesResponse,
  CalendarActivityDetailResponse,
  CalendarAnnotationsResponse,
} from '../api/types'

export const mockCalendarActivitiesEmpty: CalendarActivitiesResponse = {
  count: 0,
  results: [],
}

export const mockCalendarAnnotationsEmpty: CalendarAnnotationsResponse = {
  observances: [],
  overlays: [],
}

/** Shape returned by GET /api/calendar/activities/{id}/ per API contract */
export const mockCalendarActivityDetail: CalendarActivityDetailResponse = {
  id: '00000000-0000-4000-8000-000000000001',
  title: 'Scheduled activity',
  start_date: '2026-09-09',
  end_date: '2026-09-09',
  campaign_code: 'C3-M9-Y26',
  activity_type: 'promotion',
  detail: {
    event: null,
    event_cover_url: null,
    description: null,
    ab_testing: null,
    disabled: null,
    active_subscribers: null,
    estimated_recipients: null,
    estimated_revenue: null,
    conversion_metric: null,
  },
}