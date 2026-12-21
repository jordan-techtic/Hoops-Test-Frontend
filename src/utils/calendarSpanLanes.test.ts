import { describe, expect, it } from 'vitest'
import type { CalendarActivity } from '../api/types'
import { layoutWeekSpanLanes } from './calendarSpanLanes'
import { parseIsoDateOnly, startOfWeekMonday } from './weekCalendarDates'

const weekMonday = startOfWeekMonday(parseIsoDateOnly('2026-09-07'))

function activity(id: string, start: string, end: string | null): CalendarActivity {
  return {
    id,
    title: id,
    start_date: start,
    end_date: end,
    campaign_code: 'C1',
    activity_type: 'content',
  }
}

describe('layoutWeekSpanLanes', () => {
  it('assigns separate lanes to overlapping multi-day spans', () => {
    const activities = [
      activity('a', '2026-09-07', '2026-09-09'),
      activity('b', '2026-09-08', '2026-09-10'),
    ]

    const { spans, laneCount } = layoutWeekSpanLanes(activities, weekMonday)

    expect(laneCount).toBe(2)
    const lanes = spans.map((span) => span.lane).sort()
    expect(lanes).toEqual([0, 1])
  })
})