import { useEffect, useState } from 'react'
import { AlertTriangle, ArrowRight, Check, CheckCircle2, LoaderCircle, OctagonX, RotateCcw, Undo2 } from 'lucide-react'
import { PERIODS } from '../engine/data'
import { facultyById, venueById } from '../engine/scheduler'
import { noticeFor } from '../engine/notice'
import type { Change, ParseResult, Proposal } from '../engine/types'
import type { Entry, Store } from '../store'
import { CopyButton } from './bits'

export const EXAMPLES = ['Patil sir is on leave after 11', 'Lab 2 computers are down today', 'Room 302 is unavailable from 12 to 1', 'Kulkarni sir is unavailable after 12', 'Kulkarni sir is unavailable after 11']

interface ConsoleProps { input: string; setInput: (s: string) => void; submit: (s: string) => void; feedback: ParseResult | null; count: number }

export function Console({ input, setInput, submit, feedback, count }: ConsoleProps) {
  return (
    <section id="console" className="scroll-mt-20 rounded-md border border-ai/60 bg-card shadow-[0_0_40px_-12px_rgb(139_92_246/.55)]">
      <div className="p-5">
        <h2 className="text-xl font-semibold tracking-tight">What’s disrupting today’s schedule?</h2>
        <p className="mt-1 text-xs text-dim">{count ? `Working from the updated timetable (${count} disruption${count > 1 ? 's' : ''} already recorded).` : 'Type it the way you would say it.'} Parsed by rules in your browser; no AI service is connected.</p>
        <form className="mt-4 flex flex-col gap-2 sm:flex-row" onSubmit={e => { e.preventDefault(); submit(input) }}>
          <label className="flex flex-1 items-center gap-2 rounded border border-line bg-bg px-3 focus-within:border-cyan">
            <span className="font-semibold text-cyan" aria-hidden="true">›</span>
            <input id="disruption-input" value={input} onChange={e => setInput(e.target.value)} placeholder="Example: Patil sir is on leave after 11…" aria-label="Describe the disruption" className="w-full bg-transparent py-3 text-[15px] outline-none placeholder:text-dim/60" />
          </label>
          <button className="btn btn-primary px-6" disabled={!input.trim()}>Analyze disruption</button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">{EXAMPLES.map(x => <button key={x} className="chip" onClick={() => submit(x)}>{x}</button>)}</div>
        {feedback && feedback.kind !== 'ok' && (
          <div role="status" className={`rise mt-4 rounded border p-3 ${feedback.kind === 'clarify' ? 'border-warn/60 bg-warn/10' : 'border-cyan/50 bg-cyan/5'}`}>
            <p className="text-sm font-semibold">{feedback.kind === 'clarify' ? 'I need one more detail' : 'Nothing to reschedule'}</p>
            <p className="mt-0.5 text-[13px]">{feedback.kind === 'clarify' ? feedback.question : feedback.message}</p>
            {feedback.kind === 'clarify' && feedback.options.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{feedback.options.map(o => <button key={o.label} className="chip !text-ink" onClick={() => submit(o.text)}>{o.label}</button>)}</div>}
          </div>
        )}
      </div>
    </section>
  )
}

const resourceNames = (p: Proposal) => p.disruption.resources.map(r => r.type === 'faculty' ? facultyById(r.id).name : venueById(r.id).name).join(', ')
const hours = (ids: number[]) => ids.map(i => PERIODS[i].label).join(', ')

export function Analysis({ proposal: p, still, onApply, onDismiss }: { proposal: Proposal; still: boolean; onApply: () => void; onDismiss: () => void }) {
  const solved = p.changes.filter(c => c.outcome === 'reassigned').length
  const failed = p.changes.length - solved
  const stages: [string, string, boolean][] = [
    ['Disruption received', `“${p.disruption.text}”`, true],
    ['Resource identified', `${resourceNames(p)}, periods ${hours(p.disruption.periods)}`, true],
    ['Affected lectures located', p.changes.length ? `${p.changes.length} lecture${p.changes.length > 1 ? 's' : ''}` : 'None', true],
    ['Replacement resources evaluated', p.changes.length ? `${solved} covered, ${failed} without cover` : 'Not needed', !failed],
    ['Clash validation completed', p.violations.length ? p.violations.join('; ') : 'Faculty, class and room clashes: 0', !p.violations.length],
    [failed && !solved ? 'No recovery plan possible' : 'Recovery plan generated', failed ? 'Coordinator attention needed' : 'Ready for approval', !failed],
  ]
  const [step, setStep] = useState(still ? stages.length : 0)
  useEffect(() => {
    if (step >= stages.length) return
    const t = setTimeout(() => setStep(s => s + 1), 320)
    return () => clearTimeout(t)
  }, [step, stages.length])
  const done = step >= stages.length

  return (
    <section id="analysis" className="panel scroll-mt-20" aria-live="polite">
      <header className="border-b border-line px-4 py-3"><h2 className="text-[15px] font-semibold">AI rescue analysis</h2></header>
      <div className="p-4">
        <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {stages.map(([title, detail, ok], i) => (
            <li key={title} className={`flex gap-2.5 rounded border p-2.5 ${i < step ? ok ? 'border-ai/50 bg-ai/10' : 'border-warn/60 bg-warn/10' : 'border-line opacity-50'}`}>
              <span className="mt-0.5">{i < step ? ok ? <Check size={15} className="text-ok" /> : <AlertTriangle size={15} className="text-warn" /> : i === step ? <LoaderCircle size={15} className="animate-spin text-ai" /> : <span className="block h-[15px] w-[15px] rounded-full border border-line" />}</span>
              <span className="min-w-0"><span className="block text-[13px] font-semibold">{title}</span>{i < step && <span className="block text-xs text-dim">{detail}</span>}</span>
            </li>
          ))}
        </ol>

        {done && <div className="rise mt-5 space-y-5">
          {!p.changes.length && <p className="rounded border border-ok/50 bg-ok/10 p-3 text-sm">No scheduled lecture is affected. Record it so later rescues treat {resourceNames(p)} as unavailable.</p>}
          {p.changes.length > 0 && <div className="grid gap-3 md:grid-cols-2">
            {(['Original timetable', 'Proposed timetable'] as const).map((title, side) => (
              <div key={title}>
                <h3 className="mb-2 text-[13px] font-semibold">{title}</h3>
                <ul className="space-y-1.5">
                  {p.lectures.map(after => {
                    const c = p.changes.find(x => x.lectureId === after.id)
                    const l = side === 0 && c ? c.before : after
                    const held = l.status === 'onhold' && (side === 1 || !c)
                    const style = !c ? 'border-line text-dim' : side === 0 ? 'border-warn bg-warn/15' : c.outcome === 'unresolved' ? 'border-bad bg-bad/15' : 'border-cyan bg-cyan/10'
                    return (
                      <li key={l.id} className={`grid grid-cols-[52px_1fr] gap-2 rounded border px-2.5 py-1.5 text-xs ${style}`}>
                        <span className="font-semibold">{PERIODS[l.period].label}</span>
                        <span>{l.cls} {l.subject} · {held ? 'On hold, not covered' : `${facultyById(l.facultyId).name} · ${venueById(l.venueId).name}`}</span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </div>}
          {p.changes.map(c => <Explanation key={c.lectureId} c={c} />)}
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <button className="btn btn-primary" disabled={p.violations.length > 0} onClick={onApply}>
              <CheckCircle2 size={15} />{!p.changes.length ? 'Record disruption' : !solved ? 'Record and put on hold' : failed ? 'Apply valid changes, hold the rest' : 'Approve and update timetable'}
            </button>
            <button className="btn" onClick={onDismiss}>Dismiss proposal</button>
            <span className="text-xs text-dim">Nothing changes until you approve.</span>
          </div>
        </div>}
      </div>
    </section>
  )
}

function Explanation({ c }: { c: Change }) {
  const failed = c.outcome === 'unresolved'
  const { before: b, after: a } = c
  const rows: [string, string][] = [['Affected class', b.cls], ['Subject', b.subject], ['Time', PERIODS[b.period].label], ['Original faculty', facultyById(b.facultyId).name]]
  if (!failed) rows.push([a.facultyId !== b.facultyId ? 'Replacement faculty' : 'Faculty (unchanged)', facultyById(a.facultyId).name],
    [a.venueId !== b.venueId ? 'Replacement room' : 'Room (unchanged)', a.venueId !== b.venueId ? `${venueById(b.venueId).name} to ${venueById(a.venueId).name}` : venueById(a.venueId).name])
  return (
    <article className={`rounded border ${failed ? 'border-bad bg-bad/10' : 'border-cyan/60 bg-bg/50'}`}>
      <h3 className="flex items-center gap-2 border-b border-line px-3 py-2 text-sm font-semibold">
        {failed ? <><OctagonX size={16} className="text-bad" />No Valid Recovery Found: {b.cls} {b.subject}</> : <><ArrowRight size={16} className="text-cyan" />Suggested change for {b.cls} {b.subject}</>}
      </h3>
      <div className="space-y-3 p-3 text-[13px]">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">{rows.map(([k, v]) => <div key={k}><dt className="text-xs text-dim">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>
        {c.brokeEarlierFix && <p className="text-warn">This conflicts with an earlier rescue, which is being {failed ? 'withdrawn' : 'repaired'}.</p>}
        <p><b>Why it is affected:</b> {c.cause}.</p>
        <p><b>{failed ? 'Why it cannot be recovered:' : 'Reason:'}</b> {c.reason}</p>
        {!failed && <ul className="flex flex-wrap gap-x-4 gap-y-1">{c.checks.map(x => <li key={x} className="flex items-center gap-1.5 text-xs text-ok"><Check size={13} />{x}</li>)}</ul>}
        {c.rejected.length > 0 && <details open={failed}><summary className="cursor-pointer text-xs text-cyan">Other options checked ({c.rejected.length})</summary>
          <ul className="mt-1.5 space-y-0.5 text-xs text-dim">{c.rejected.map(r => <li key={r.name}><b className="text-ink">{r.name}</b>: {r.why}</li>)}</ul></details>}
        <div className="flex flex-col gap-2 rounded border border-line bg-side p-3 sm:flex-row sm:items-start sm:justify-between">
          <p className="text-[13px]"><span className="block text-xs text-dim">Draft student notice</span>{noticeFor(c)}</p>
          <CopyButton text={noticeFor(c)} />
        </div>
      </div>
    </article>
  )
}

export function Outcome({ entry, store }: { entry: Entry; store: Store }) {
  const clean = entry.result === 'applied'
  const title = clean ? 'Recovery Completed Successfully' : entry.result === 'partial' ? 'Partial recovery applied' : entry.result === 'unresolved' ? 'No Valid Recovery Found' : 'Disruption recorded'
  return (
    <section role="status" className={`rise rounded-md border p-4 ${clean || entry.result === 'no change' ? 'border-ok bg-ok/10' : 'border-warn bg-warn/10'}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-semibold">{clean || entry.result === 'no change' ? <CheckCircle2 className="text-ok" size={20} /> : <AlertTriangle className="text-warn" size={20} />}{title}</h2>
        <div className="flex gap-2">
          <button className="btn" onClick={store.undo}><Undo2 size={14} />Undo</button>
          <button className="btn" onClick={store.reset}><RotateCcw size={14} />Reset demo</button>
        </div>
      </div>
      {entry.notices.map(n => (
        <div key={n.id} className="mt-3 flex flex-col gap-2 rounded border border-line bg-side p-3 sm:flex-row sm:items-start sm:justify-between">
          <p className="text-[13px]">{n.text}</p><CopyButton text={n.text} />
        </div>
      ))}
    </section>
  )
}
