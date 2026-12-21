import type { CalendarActivity, CalendarActivitiesResponse, CalendarAnnotationsResponse } from './types'
import { activityOverlapsRange } from '../utils/calendarWeek'

const previewActivitiesSeed: CalendarActivity[] = [
  {
    id: 'preview-promo-balloon',
    title: 'Great Prosser Balloon Rally',
    start_date: '2026-09-03',
    end_date: '2026-09-09',
    campaign_code: 'C5-M9-Y26',
    activity_type: 'promotion',
  },
  {
    id: 'preview-content-1',
    title: 'Harvest newsletter teaser',
    start_date: '2026-09-03',
    end_date: null,
    campaign_code: 'C3-M9-Y26',
    activity_type: 'content',
  },
  {
    id: 'preview-content-2',
    title: 'Labor Day sale email',
    start_date: '2026-09-04',
    end_date: null,
    campaign_code: 'C4-M9-Y26',
    activity_type: 'content',
  },
  {
    id: 'preview-content-3',
    title: 'Weekend tasting invite',
    start_date: '2026-09-05',
    end_date: null,
    campaign_code: 'C5-M9-Y26',
    activity_type: 'content',
  },
  {
    id: 'preview-content-4',
    title: 'Social cherry spotlight',
    start_date: '2026-09-06',
    end_date: null,
    campaign_code: 'C3-M9-Y26',
    activity_type: 'content',
  },
  {
    id: 'preview-content-5',
    title: 'Gift basket feature',
    start_date: '2026-09-07',
    end_date: null,
    campaign_code: 'C5-M9-Y26',
    activity_type: 'content',
  },
]

function fillerActivities(targetTotal: number): CalendarActivity[] {
  const fillers: CalendarActivity[] = []
  let index = previewActivitiesSeed.length
  while (previewActivitiesSeed.length + fillers.length < targetTotal) {
    const day = (index % 7) + 1
    fillers.push({
      id: `preview-filler-${index}`,
      title: `Scheduled activity ${index + 1}`,
      start_date: `2026-09-0${day}`,
      end_date: null,
      campaign_code: `C${(index % 5) + 1}-M9-Y26`,
      activity_type: index % 3 === 0 ? 'promotion' : 'content',
    })
    index += 1
  }
  return fillers
}

const allPreviewActivities: CalendarActivity[] = [
  ...previewActivitiesSeed,
  ...fillerActivities(105),
]

export const previewCalendarAnnotations: CalendarAnnotationsResponse = {
  observances: [
    { id: 'obs-labor-day', name: 'Labor Day', date: '2026-09-07' },
    { id: 'obs-patriot-day', name: 'Patriot Day', date: '2026-09-11' },
    { id: 'obs-grandparents', name: 'Grandparents Day', date: '2026-09-13' },
  ],
  overlays: [
    {
      id: 'overlay-world-cup-sep',
      label: 'World Cup',
      color: '#76AB55',
      start_date: '2026-09-01',
      end_date: '2026-09-30',
    },
    {
      id: 'overlay-cherry-harvest',
      label: 'Cherry ha...',
      color: '#DA002F',
      start_date: '2026-09-01',
      end_date: '2026-09-13',
    },
    {
      id: 'overlay-world-cup-late',
      label: 'World Cup',
      color: '#F1B743',
      start_date: '2026-09-14',
      end_date: '2026-09-30',
    },
  ],
}

export function getPreviewCalendarActivities(
  start: string,
  end: string,
  activityType?: 'content',
): CalendarActivitiesResponse {
  const filtered = allPreviewActivities.filter((activity) => {
    if (activityType && activity.activity_type !== activityType) {
      return false
    }
    return activityOverlapsRange(activity.start_date, activity.end_date, start, end)
  })
  return {
    count: filtered.length,
    results: filtered,
  }
}

export function getPreviewCalendarAnnotations(
  startDate: string,
  endDate: string,
): CalendarAnnotationsResponse {
  const observances = previewCalendarAnnotations.observances.filter(
    (item) => item.date >= startDate && item.date <= endDate,
  )
  const overlays = previewCalendarAnnotations.overlays.filter(
    (item) => item.start_date <= endDate && item.end_date >= startDate,
  )
  return { observances, overlays }
}