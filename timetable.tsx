import { PERIODS, VENUES } from '../engine/data'
import { facultyById, venueById } from '../engine/scheduler'
import type { Lecture } from '../engine/types'
import { Badge, TONES, toneOf } from './bits'

interface Props { lectures: Lecture[]; pending: string[]; selected: string | null; onSelect: (id: string | null) => void; flash: string[] }

export function TimetableTable({ lectures, pending, selected, onSelect, flash }: Props) {
  return (
    <div className="-m-4 overflow-x-auto">
      <table className="w-full min-w-[620px] border-collapse">
        <thead><tr>{['Time', 'Class', 'Subject', 'Faculty', 'Room', 'Status'].map(h => <th key={h} className="th">{h}</th>)}</tr></thead>
        <tbody>
          {[...lectures].sort((a, b) => a.period - b.period || a.cls.localeCompare(b.cls)).map(l => {
            const tone = toneOf(l, pending), held = l.status === 'onhold'
            const cell = (now: string, was: string) => held
              ? <span className="text-dim line-through">{now}</span>
              : <>{now}{now !== was && <span className="ml-2 text-[11px] text-dim line-through">{was}</span>}</>
            return (
              <tr key={l.id} onClick={() => onSelect(selected === l.id ? null : l.id)} className={`cursor-pointer hover:bg-cyan/5 ${selected === l.id ? 'bg-cyan/10' : ''} ${flash.includes(l.id) ? 'flash' : ''}`}>
                <td className="td font-semibold" style={{ boxShadow: `inset 3px 0 0 ${TONES[tone].edge}` }}>
                  <button className="text-left" aria-label={`Details for ${l.cls} ${l.subject}`}>{PERIODS[l.period].label}</button>
                </td>
                <td className="td">{l.cls}</td>
                <td className="td font-medium">{l.subject}</td>
                <td className="td">{cell(facultyById(l.facultyId).name, facultyById(l.originalFacultyId).name)}</td>
                <td className="td">{cell(venueById(l.venueId).name, venueById(l.originalVenueId).name)}</td>
                <td className="td"><Badge tone={tone} label={held ? 'On hold' : tone === 'lab' ? 'Lab' : undefined} /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/** Room-by-period board: each column is an hour, each row a venue. */
export function Board({ lectures, pending, selected, onSelect, flash }: Props) {
  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[560px] gap-1.5" style={{ gridTemplateColumns: '72px repeat(3, 1fr)' }}>
        <span />{PERIODS.map(p => <span key={p.id} className="border-l border-line pl-2 text-xs text-dim">{p.label}</span>)}
        {VENUES.map(v => [
          <span key={v.id} className="self-center text-xs font-semibold">{v.name}</span>,
          ...PERIODS.map(p => {
            const here = lectures.filter(l => l.period === p.id && l.venueId === v.id && l.status !== 'onhold')
            return (
              <div key={v.id + p.id} className="min-h-14 rounded-[3px] border border-dashed border-line/70">
                {here.map(l => (
                  <button key={l.id} onClick={() => onSelect(l.id)} className={`h-full w-full rounded-[3px] border-l-[3px] border px-2 py-1.5 text-left ${TONES[toneOf(l, pending)].block} ${selected === l.id ? 'ring-1 ring-cyan' : ''} ${flash.includes(l.id) ? 'flash' : ''}`}>
                    <span className="block text-xs font-semibold">{l.cls} {l.subject}</span>
                    <span className="block text-[11px] text-dim">{facultyById(l.facultyId).name}</span>
                  </button>
                ))}
              </div>
            )
          }),
        ])}
      </div>
    </div>
  )
}

export function Details({ lecture: l, onClose }: { lecture: Lecture; onClose: () => void }) {
  const rows: [string, string][] = [
    ['Time', PERIODS[l.period].label], ['Class', l.cls], ['Subject', l.subject],
    ['Faculty', facultyById(l.facultyId).name], ['Originally', `${facultyById(l.originalFacultyId).name}, ${venueById(l.originalVenueId).name}`],
    ['Room', venueById(l.venueId).name], ['Session type', l.labType ? 'Computer lab' : 'Classroom lecture'],
    ['State', l.status === 'onhold' ? 'On hold, no valid cover' : l.status === 'rescheduled' ? 'Rescheduled' : 'As timetabled'],
  ]
  return (
    <div className="rise mt-6 rounded border border-cyan/60 bg-bg/60 p-3">
      <div className="mb-2 flex justify-between"><h3 className="text-sm font-semibold">{l.cls} {l.subject}</h3><button className="text-xs text-dim hover:text-cyan" onClick={onClose}>Close</button></div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-4">
        {rows.map(([k, v]) => <div key={k}><dt className="text-dim">{k}</dt><dd className="font-medium">{v}</dd></div>)}
      </dl>
    </div>
  )
}
