import { FACULTY, VENUES, PERIODS } from './data'
import type { ParseResult, Resource } from './types'

const DOWN = /\b(leave|absent|unavailable|not (be )?available|isn'?t available|won'?t be available|down|not (be )?working|occupied|booked|closed|maintenance|sick|unwell|ill|not coming|won'?t (come|be)|not (be )?(coming|attending|usable|free)|cannot|can'?t|broken|repair|out of (order|service)|busy|shut|blocked|faulty|off duty|emergency)\b/
const DAY_START = PERIODS[0].start, DAY_END = PERIODS[PERIODS.length - 1].end

const clarify = (question: string, options: { label: string; text: string }[] = []): ParseResult => ({ kind: 'clarify', question, options })

/** "1" means 1 PM in a college day; 7 to 12 are morning hours. */
function toHour(h: string, min?: string, ap?: string): number {
  let n = h === 'noon' ? 12 : Number(h)
  if (ap === 'pm' && n < 12) n += 12
  else if (!ap && n >= 1 && n <= 6) n += 12
  return n + (min ? Number(min) / 60 : 0)
}

const T = String.raw`(noon|\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?(?:\s*o'?clock)?`

export function parseDisruption(raw: string): ParseResult {
  const original = raw.trim().replace(/[.!]+$/, '')
  if (!original) return clarify('Describe what is disrupted, for example “Patil sir is on leave after 11”.')
  let text = original.toLowerCase().replace(/’/g, "'").replace(/\ba\.m\.?/g, 'am').replace(/\bp\.m\.?/g, 'pm').replace(/\s+/g, ' ')

  if (/\b(tomorrow|yesterday|next week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/.test(text))
    return clarify("I can only reschedule today's timetable. Describe a disruption for today.")
  if (/\bnot (on leave|absent|sick|down|occupied|unavailable|closed)\b|\b(is|are|now|will be) (now )?(available|back|working|fixed)\b|\bback (from|to|now)\b/.test(text))
    return clarify('This reads as a resource becoming available, not a disruption. To reverse a change, use Undo.')
  if (/\b(except|unless|maybe|might|may be|probably|possibly)\b/.test(text))
    return clarify('This sounds uncertain or has an exception. State only what is confirmed, with the exact hours.')

  // ── resources ──
  const resources: Resource[] = []
  const add = (r: Resource) => { if (!resources.some(x => x.type === r.type && x.id === r.id)) resources.push(r) }

  for (const f of FACULTY) {
    const re = new RegExp(`\\b${f.name.toLowerCase()}(?:'s)?\\b`)
    if (re.test(text)) { add({ type: 'faculty', id: f.id }); text = text.replace(new RegExp(re, 'g'), ' § ') }
  }
  const stranger = text.match(/\b([a-z]+)\s+(sir|ma'?am|madam|mam)\b/) ?? text.match(/\b(?:prof\.?|professor|dr\.?|mr\.?|mrs\.?|ms\.?)\s+([a-z]+)/)
  if (stranger && !['the', 'our', 'a', 'and'].includes(stranger[1]))
    return clarify(`“${stranger[1][0].toUpperCase() + stranger[1].slice(1)}” is not in today's faculty list (${FACULTY.map(f => f.name).join(', ')}). Check the name.`)

  text = text.replace(/\b(?:all|both)(?: the)? labs\b|\blabs (?:1 ?(?:and|&|,) ?2|2 ?(?:and|&|,) ?1)\b/g, () => {
    add({ type: 'venue', id: 'lab1' }); add({ type: 'venue', id: 'lab2' }); return ' § '
  })
  let unknownVenue = ''
  text = text.replace(/\blab(?:oratory)?\s*(?:no\.? ?|number |-|#)?(\d+)\b/g, (_, n) => {
    if (n === '1' || n === '2') add({ type: 'venue', id: 'lab' + n }); else unknownVenue = `Lab ${n}`
    return ' § '
  })
  text = text.replace(/\b(?:(?:class)?room(?: no\.?| number)? ?|rooms? )?(\d{3})\b/g, (_, n) => {
    if (VENUES.some(v => v.id === n)) add({ type: 'venue', id: n }); else unknownVenue = `Room ${n}`
    return ' § '
  })
  if (unknownVenue) return clarify(`${unknownVenue} is not on campus records. Rooms are 301, 302, 303, Lab 1 and Lab 2.`)

  const swap = (re: RegExp, value: string) => original.replace(re, value)
  if (/\blab(oratory)?s?\b/.test(text) && !resources.some(r => r.id.startsWith('lab')))
    return clarify('Which lab is affected?', ['Lab 1', 'Lab 2'].map(l => ({ label: l, text: swap(/\b(the )?lab(oratory)?s?\b/i, l) })))
  if (/\b(class)?rooms?\b/.test(text) && !resources.some(r => r.type === 'venue'))
    return clarify('Which room is affected?', ['301', '302', '303'].map(n => ({ label: `Room ${n}`, text: swap(/\b(the |a )?(class)?rooms?\b/i, `Room ${n}`) })))

  if (!resources.length) {
    if (DOWN.test(text) || /\b(sir|ma'?am|madam|teacher|faculty|professor)\b/.test(text))
      return clarify('Who or what is affected?', FACULTY.map(f => ({
        label: f.name, text: `${f.name} sir ${original.replace(/^(the |our |a )?(\w+ )?(sir|ma'?am|madam|teacher|faculty|professor)\s*/i, '')}`,
      })))
    return clarify('I could not find a faculty member, room or lab in that message. Try “Room 302 is unavailable from 12 to 1”.')
  }
  if (!DOWN.test(text)) return clarify('What has happened to them? Say for example “on leave”, “unavailable”, “down” or “occupied”.')
  if (new Set(resources.map(r => r.type)).size > 1)
    return clarify('This mentions both a person and a room. Submit them one at a time so each gets the right hours.')

  // ── time ──
  const windows: [number, number][] = []
  const take = (pattern: string, fn: (m: string[]) => [number, number]) => {
    text = text.replace(new RegExp(pattern, 'g'), (...m) => { windows.push(fn(m as string[])); return ' ¤ ' })
  }
  take(String.raw`(?:\b(?:from|between)\s+)?\b${T}\s*(?:to|-|–|—|till|until|and)\s*${T}`, m => {
    const a = toHour(m[1], m[2], m[3] || (m[6] === 'am' ? 'am' : undefined))
    return [a, toHour(m[4], m[5], m[6])]
  })
  take(String.raw`\b(?:after|from|since|post)\s+${T}(?:\s*onwards?)?`, m => [toHour(m[1], m[2], m[3]), DAY_END])
  take(String.raw`\b${T}\s*onwards?`, m => [toHour(m[1], m[2], m[3]), DAY_END])
  take(String.raw`\b(?:before|till|until|upto|up to)\s+${T}`, m => [DAY_START, toHour(m[1], m[2], m[3])])
  take(String.raw`\bat\s+${T}`, m => { const a = toHour(m[1], m[2], m[3]); return [a, a + 1] })

  const retry = [
    { label: 'Whole day', text: `${original} for the whole day` },
    { label: 'After 11', text: `${original} after 11` },
    { label: 'After 12', text: `${original} after 12` },
  ]
  if (windows.length > 1) return clarify('I found more than one time range. Submit one range at a time.')
  if (/\d/.test(text)) return clarify('I could not read the time. Use a form such as “after 11” or “from 12 to 1”.')
  const wholeDay = /\b(whole|full|entire|all) day\b/.test(text)
  if (!windows.length && !wholeDay && /\b(morning|afternoon|evening|lunch|later|soon|first|last|next|some time|sometime|half day|an hour|hours?|after|before|from|until|till)\b/.test(text))
    return clarify('Which hours exactly? Teaching runs from 10 AM to 1 PM.', [
      { label: '10 to 11', text: `${resourcesText(resources)} unavailable from 10 to 11` },
      { label: '11 to 12', text: `${resourcesText(resources)} unavailable from 11 to 12` },
      { label: '12 to 1', text: `${resourcesText(resources)} unavailable from 12 to 1` },
    ])
  if (!windows.length && !wholeDay && !/\btoday\b/.test(text))
    return clarify('For which hours today?', retry)

  const [from, to] = windows[0] ?? [DAY_START, DAY_END]
  if (to <= from && from < DAY_END) return clarify('The end time is not after the start time. Check the hours.')
  const periods = PERIODS.filter(p => p.start < to && p.end > from).map(p => p.id)
  if (!periods.length) return { kind: 'info', message: 'That is outside teaching hours (10 AM to 1 PM), so no lecture needs to change.' }
  return { kind: 'ok', disruption: { text: original, resources, periods } }
}

function resourcesText(rs: Resource[]) {
  return rs.map(r => r.type === 'faculty' ? `${FACULTY.find(f => f.id === r.id)!.name} sir` : VENUES.find(v => v.id === r.id)!.name).join(' and ') + (rs.length > 1 ? ' are' : ' is')
}
