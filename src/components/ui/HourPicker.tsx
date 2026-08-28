import { useState } from 'react';
import { Popover } from './Popover';

interface Props {
  value: number;                 // 0-23
  onChange: (hour: number) => void;
}

const HOURS = [6, 7, 8, 9, 10, 12, 15, 18, 20, 21, 22];

function label(h: number): string {
  return `${h}:00`;
}

/** Selector de hora propio, en lugar del <select> del sistema. */
export function HourPicker({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);

  const pick = (h: number) => {
    onChange(h);
    setOpen(false);
  };

  return (
    <div className="picker picker--inline">
      <button
        type="button"
        className="picker__trigger has-value"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
      >
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
             strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
        </svg>
        <span>{label(value)}</span>
      </button>

      <Popover open={open} onClose={() => setOpen(false)} label="Elegir hora">
        <div className="hours">
          {HOURS.map(h => (
            <button
              key={h}
              type="button"
              className={`hours__opt ${h === value ? 'is-active' : ''}`}
              onClick={() => pick(h)}
            >
              {label(h)}
            </button>
          ))}
        </div>
      </Popover>
    </div>
  );
}
