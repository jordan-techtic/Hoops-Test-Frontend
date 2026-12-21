import type { CalendarActivity } from '../api/types'
import {
  activityEndDate,
  parseIsoDateOnly,
  spanColumnsInWeek,
} from './weekCalendarDates'

export type PlacedWeekSpan = {
  activity: CalendarActivity
  startCol: number
  endCol: number
  lane: number
}

export function layoutWeekSpanLanes(
  activities: CalendarActivity[],
  weekMonday: Date,
): { spans: PlacedWeekSpan[]; laneCount: number } {
  const withColumns: PlacedWeekSpan[] = []

  for (const activity of activities) {
    const span = spanColumnsInWeek(activity.start_date, activity.end_date, weekMonday)
    if (!span) {
      continue
    }
    withColumns.push({
      activity,
      startCol: span.startCol,
      endCol: span.endCol,
      lane: 0,
    })
  }

  withColumns.sort((left, right) => {
    if (left.startCol !== right.startCol) {
      return left.startCol - right.startCol
    }
    const leftStart = parseIsoDateOnly(left.activity.start_date).getTime()
    const rightStart = parseIsoDateOnly(right.activity.start_date).getTime()
    if (leftStart !== rightStart) {
      return leftStart - rightStart
    }
    const leftEnd = activityEndDate(left.activity.start_date, left.activity.end_date).getTime()
    const rightEnd = activityEndDate(right.activity.start_date, right.activity.end_date).getTime()
    return leftEnd - rightEnd
  })

  const laneEnds: number[] = []

  for (const placed of withColumns) {
    let lane = laneEnds.findIndex((endCol) => endCol < placed.startCol)
    if (lane === -1) {
      lane = laneEnds.length
      laneEnds.push(placed.endCol)
    } else {
      laneEnds[lane] = placed.endCol
    }
    placed.lane = lane
  }

  return { spans: withColumns, laneCount: Math.max(laneEnds.length, 1) }
}