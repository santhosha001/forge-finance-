import type { DateRange, RangePreset } from '../types'
import { getDateRange } from '../lib/format'
import { Input, Select } from './ui'

const options: Array<{ value: RangePreset; label: string }> = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This Week' },
  { value: 'month', label: 'This Month' },
  { value: 'lastMonth', label: 'Last Month' },
  { value: 'year', label: 'This Year' },
  { value: 'custom', label: 'Custom Range' },
  { value: 'all', label: 'All Time' },
]

export function DateRangeControl({ range, onChange }: { range: DateRange; onChange: (range: DateRange) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={range.preset} onChange={(e) => onChange(getDateRange(e.target.value as RangePreset, range.start, range.end))} className="h-9 w-auto min-w-[140px] py-1 text-xs">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </Select>
      {range.preset === 'custom' ? (
        <>
          <Input type="date" value={range.start} onChange={(e) => onChange({ ...range, start: e.target.value })} className="h-9 w-auto py-1 text-xs" aria-label="Start date" />
          <span className="text-xs text-slate-400">to</span>
          <Input type="date" value={range.end} onChange={(e) => onChange({ ...range, end: e.target.value })} className="h-9 w-auto py-1 text-xs" aria-label="End date" />
        </>
      ) : <span className="hidden text-xs text-slate-400 md:inline">{range.start === '0000-01-01' ? 'All dates' : `${range.start} → ${range.end}`}</span>}
    </div>
  )
}
