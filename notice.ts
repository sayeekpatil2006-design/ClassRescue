import { PERIODS } from './data'
import { facultyLabel, venueById } from './scheduler'
import type { Change } from './types'

const clock = (h: number) => `${((h + 11) % 12) + 1} ${h >= 12 ? 'PM' : 'AM'}`

export function noticeFor(c: Change): string {
  const p = PERIODS[c.before.period]
  const head = `Notice for ${c.before.cls}: Today's ${c.before.subject} ${c.before.labType ? 'session' : 'lecture'} from ${clock(p.start)} to ${clock(p.end)}`
  const reason = `Reason for change: ${c.cause}.`
  if (c.outcome === 'unresolved')
    return `${head} cannot be held as scheduled. No valid replacement is available at present. Please wait for further instructions from the timetable coordinator. ${reason.replace('change', 'disruption')}`

  const { before: b, after: a } = c
  const teacherChanged = a.facultyId !== b.facultyId
  const venueChanged = a.venueId !== b.venueId
  const room = venueById(a.venueId).name
  let body: string
  if (teacherChanged && venueChanged) body = `will be conducted by ${facultyLabel(a.facultyId)} in ${room}, instead of ${facultyLabel(b.facultyId)} in ${venueById(b.venueId).name}`
  else if (teacherChanged) body = `will be conducted by ${facultyLabel(a.facultyId)} in ${room} instead of ${facultyLabel(b.facultyId)}`
  else if (venueChanged) body = `will be conducted by ${facultyLabel(a.facultyId)} in ${room} instead of ${venueById(b.venueId).name}`
  else body = `is restored and will be conducted by ${facultyLabel(a.facultyId)} in ${room}`
  return `${head} ${body}. Please attend accordingly. ${reason}`
}
