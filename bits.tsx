import { useState, type ReactNode } from 'react'
import { Check, Copy } from 'lucide-react'
import type { Lecture } from '../engine/types'

export type Tone = 'regular' | 'lab' | 'disrupted' | 'rescheduled'
export const toneOf = (l: Lecture, pending: string[] = []): Tone =>
  l.status === 'onhold' || pending.includes(l.id) ? 'disrupted' : l.status === 'rescheduled' ? 'rescheduled' : l.labType ? 'lab' : 'regular'

export const TONES: Record<Tone, { label: string; badge: string; block: string; edge: string }> = {
  regular: { label: 'Regular', badge: 'text-[#9DB7E8] border-[#3B5585] bg-[#3B5585]/15', block: 'bg-[#22365C] border-[#4A6BA5]', edge: '#4A6BA5' },
  lab: { label: 'Lab', badge: 'text-[#C4B1FD] border-ai/60 bg-ai/15', block: 'bg-ai/20 border-ai/70', edge: '#8B5CF6' },
  disrupted: { label: 'Disrupted', badge: 'text-warn border-warn/60 bg-warn/15', block: 'bg-warn/20 border-warn', edge: '#F59E0B' },
  rescheduled: { label: 'Rescheduled', badge: 'text-cyan border-cyan/60 bg-cyan/10', block: 'bg-cyan/15 border-cyan', edge: '#00D4FF' },
}

export function Badge({ tone, label }: { tone: Tone; label?: string }) {
  return <span className={`inline-block whitespace-nowrap rounded-[3px] border px-2 py-0.5 text-[11px] font-semibold ${TONES[tone].badge}`}>{label ?? TONES[tone].label}</span>
}

export function Panel({ title, aside, children, className = '', id }: { title: string; aside?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`panel min-w-0 scroll-mt-20 ${className}`}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h2 className="text-[15px] font-semibold">{title}</h2>{aside}
      </header>
      <div className="p-4">{children}</div>
    </section>
  )
}

export function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle')
  const copy = async () => {
    let ok = false
    try { await navigator.clipboard.writeText(text); ok = true } catch {
      const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select()
      try { ok = document.execCommand('copy') } catch { ok = false }
      t.remove()
    }
    setState(ok ? 'done' : 'failed'); setTimeout(() => setState('idle'), 2000)
  }
  return <button className="btn shrink-0" onClick={copy}>{state === 'done' ? <Check size={14} className="text-ok" /> : <Copy size={14} />}{state === 'done' ? 'Copied' : state === 'failed' ? 'Select text to copy' : 'Copy notice'}</button>
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="py-6 text-center text-[13px] text-dim">{children}</p>

export function Logo() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
      <circle cx="17" cy="17" r="14.5" fill="none" stroke="#00D4FF" strokeWidth="3" strokeDasharray="16 6.78" transform="rotate(-35 17 17)" />
      <circle cx="17" cy="17" r="9" fill="#0B1220" stroke="#8B5CF6" strokeWidth="1.5" />
      <path d="M17 11.5V17l4 2.5" fill="none" stroke="#EAF2FF" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
