import type {
  CalendarActivitiesResponse,
  CalendarActivity,
  CalendarActivityDetailResponse,
  CalendarAnnotationsResponse,
} from './types'
import { activityOverlapsRange } from '../utils/weekCalendarDates'

const rally: Omit<CalendarActivity, 'id'> = {
  title: 'Great Prosser Balloon Rally',
  start_date: '2026-09-03',
  end_date: '2026-09-09',
  campaign_code: 'C5-M9-Y26',
  activity_type: 'content',
}

const previewActivitiesSeed: CalendarActivity[] = [
  { id: 'a-rally-content', ...rally },
  {
    id: 'a-rally-promo-1',
    title: 'Great Prosser Balloon Rally',
    start_date: '2026-09-03',
    end_date: null,
    campaign_code: 'C3-M9-Y26',
    activity_type: 'promotion',
  },
  {
    id: 'a-rally-promo-2',
    title: 'Great Prosser Balloon Rally',
    start_date: '2026-09-04',
    end_date: null,
    campaign_code: 'C3-M9-Y26',
    activity_type: 'promotion',
  },
  {
    id: 'a-rally-promo-3',
    title: 'Great Prosser Balloon Rally',
    start_date: '2026-09-05',
    end_date: null,
    campaign_code: 'C3-M9-Y26',
    activity_type: 'promotion',
  },
  {
    id: 'a-rally-promo-4',
    title: 'Great Prosser Balloon Rally',
    start_date: '2026-09-06',
    end_date: null,
    campaign_code: 'C3-M9-Y26',
    activity_type: 'promotion',
  },
  {
    id: 'a-rally-promo-5',
    title: 'Great Prosser Balloon Rally',
    start_date: '2026-09-07',
    end_date: null,
    campaign_code: 'C3-M9-Y26',
    activity_type: 'promotion',
  },
  {
    id: 'a-rally-promo-6',
    title: 'Great Prosser Balloon Rally',
    start_date: '2026-09-08',
    end_date: null,
    campaign_code: 'C3-M9-Y26',
    activity_type: 'promotion',
  },
  {
    id: 'a-rally-promo-7',
    title: 'Great Prosser Balloon Rally',
    start_date: '2026-09-09',
    end_date: null,
    campaign_code: 'C3-M9-Y26',
    activity_type: 'promotion',
  },
  {
    id: 'a-rally-promo-mid',
    title: 'Great Prosser Balloon Rally',
    start_date: '2026-09-14',
    end_date: null,
    campaign_code: 'C4-M9-Y26',
    activity_type: 'promotion',
  },
  {
    id: 'a-rally-promo-late',
    title: 'Great Prosser Balloon Rally',
    start_date: '2026-09-21',
    end_date: null,
    campaign_code: 'C3-M9-Y26',
    activity_type: 'promotion',
  },
]

function padSeptemberActivities(): CalendarActivity[] {
  const extras: CalendarActivity[] = []
  for (let day = 1; day <= 30; day += 1) {
    for (let slot = 0; slot < 3; slot += 1) {
      const id = `sep-fill-${day}-${slot}`
      extras.push({
        id,
        title: `Campaign activity ${day}-${slot + 1}`,
        start_date: `2026-09-${String(day).padStart(2, '0')}`,
        end_date: null,
        campaign_code: `C${slot + 1}-M9-Y26`,
        activity_type: slot === 0 ? 'content' : slot === 1 ? 'promotion' : 'focus',
      })
    }
  }
  return extras
}

const allPreviewActivities: CalendarActivity[] = [
  ...previewActivitiesSeed,
  ...padSeptemberActivities(),
]

export const previewCalendarAnnotations: CalendarAnnotationsResponse = {
  observances: [
    { id: 'obs-labor', name: 'Labor Day', date: '2026-09-07' },
    { id: 'obs-patriot', name: 'Patriot Day', date: '2026-09-11' },
    { id: 'obs-grandparents', name: 'Grandparents Day', date: '2026-09-13' },
    { id: 'obs-constitution', name: 'Constitution Day', date: '2026-09-17' },
    { id: 'obs-christmas', name: 'Christmas', date: '2026-09-20' },
  ],
  overlays: [
    {
      id: 'ov-world-cup',
      label: 'World Cup',
      color: '#76AB55',
      start_date: '2026-09-01',
      end_date: '2026-09-30',
    },
    {
      id: 'ov-cherry',
      label: 'Cherry ha...',
      color: '#DA002F',
      start_date: '2026-09-01',
      end_date: '2026-09-13',
    },
    {
      id: 'ov-fall',
      label: 'Fall Promo',
      color: '#F1B743',
      start_date: '2026-09-14',
      end_date: '2026-09-30',
    },
  ],
}

export function getPreviewCalendarActivities(
  start: string,
  end: string,
  activityType?: string,
): CalendarActivitiesResponse {
  if (activityType && activityType !== 'content') {
    throw new Error('Unsupported activity_type.')
  }

  let results = allPreviewActivities.filter((activity) =>
    activityOverlapsRange(activity.start_date, activity.end_date, start, end),
  )

  if (activityType === 'content') {
    results = results.filter((activity) => activity.activity_type === 'content')
  }

  results = results.sort((a, b) => {
    if (a.start_date !== b.start_date) {
      return a.start_date.localeCompare(b.start_date)
    }
    return a.id.localeCompare(b.id)
  })

  const septemberPreview =
    start <= '2026-09-30' && end >= '2026-09-01' && start.startsWith('2026-09')

  return {
    count: septemberPreview ? 105 : results.length,
    results,
  }
}

export function getPreviewCalendarAnnotations(
  startDate: string,
  endDate: string,
): CalendarAnnotationsResponse {
  const observances = previewCalendarAnnotations.observances.filter((obs) =>
    activityOverlapsRange(obs.date, obs.date, startDate, endDate),
  )
  const overlays = previewCalendarAnnotations.overlays.filter((overlay) =>
    activityOverlapsRange(overlay.start_date, overlay.end_date, startDate, endDate),
  )
  return { observances, overlays }
}

export const PREVIEW_ANNUAL_OVERLAY_ACTIVITY_ID = 'a-rally-promo-5'

const previewAnnualDetail: CalendarActivityDetailResponse = {
  id: PREVIEW_ANNUAL_OVERLAY_ACTIVITY_ID,
  title: 'Pre-Order for Thanksgiving + Chocolate + Sms Winner',
  start_date: '2026-09-09',
  end_date: '2026-09-09',
  campaign_code: 'C3-M9-Y26',
  activity_type: 'promotion',
  detail: {
    event: 'Event',
    event_cover_url: '/assets/annual-calendar/event-cover.png',
    description:
      'Join us for the annual hot air balloon rally in Prosser! We will be conducting live photography coverage, scheduling local content, and organizing a client meet-up at the sunset launch event.',
    subject_line: 'Want FREE shipping for the holidays? 🎁',
    preview_text: 'Including chocolate! Pre-order today.',
    integration: 'klaviyo',
    klaviyo_campaign_id: 'KLV-2026-0915',
    list_segment: 'Active Subscribers',
    template: 'September Sale Template',
    send_type: 'Sending',
    ab_testing: 'Disabled',
    disabled: 'Disabled',
    active_subscribers: null,
    estimated_recipients: 24500,
    estimated_revenue: { amount: '6338.18', currency: 'USD' },
    conversion_metric: { value: '63.17', unit: 'percent' },
  },
}

export function getPreviewCalendarActivityDetail(
  activityId: string,
): CalendarActivityDetailResponse {
  const activity = allPreviewActivities.find((row) => row.id === activityId)
  if (!activity) {
    throw new Error('Activity not found.')
  }

  if (activityId === PREVIEW_ANNUAL_OVERLAY_ACTIVITY_ID) {
    return { ...previewAnnualDetail }
  }

  return {
    id: activity.id,
    title: activity.title,
    start_date: activity.start_date,
    end_date: activity.end_date,
    campaign_code: activity.campaign_code,
    activity_type: activity.activity_type,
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
}