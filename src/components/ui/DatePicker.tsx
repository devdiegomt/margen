import { useState } from 'react';
import { Popover } from './Popover';
import { todayLocal } from '../../lib/dates';

interface Props {
  value: string;                    // 'YYYY-MM-DD' o ''
  onChange: (value: string) => void;
}

const DAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

function toKey(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toKey(d.getFullYear(), d.getMonth(), d.getDate());
}

function label(value: string): string {
  if (!value) return 'Sin fecha';
  const today = todayLocal();
  if (value === today) return 'Hoy';
  if (value === addDays(1)) return 'Mañana';
  const [y, m, d] = value.split('-').map(Number);
  const sameYear = y === new Date().getFullYear();
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(new Date(y, m - 1, d));
}

/** Calendario propio: reemplaza el <input type="date"> del sistema. */
export function DatePicker({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const base = value ? new Date(`${value}T00:00:00`) : new Date();
  const [view, setView] = useState({ y: base.getFullYear(), m: base.getMonth() });

  const today = todayLocal();
  const firstDay = new Date(view.y, view.m, 1);
  // getDay() da 0 para domingo; queremos que la semana empiece en lunes
  const offset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();

  const pick = (key: string) => {
    onChange(key);
    setOpen(false);
  };

  const shiftMonth = (delta: number) => {
    setView(v => {
      const d = new Date(v.y, v.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  };

  return (
    <div className="picker">
      <button
        type="button"
        className={`picker__trigger ${value ? 'has-value' : ''}`}
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
      >
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
             strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M3 10h18M8 3v4M16 3v4" />
        </svg>
        <span>{label(value)}</span>
      </button>

      <Popover open={open} onClose={() => setOpen(false)} label="Elegir fecha">
        <div className="cal__quick">
          <button type="button" onClick={() => pick(today)}>Hoy</button>
          <button type="button" onClick={() => pick(addDays(1))}>Mañana</button>
          <button type="button" onClick={() => pick(addDays(7))}>En 7 días</button>
        </div>

        <div className="cal__head">
          <button type="button" onClick={() => shiftMonth(-1)} aria-label="Mes anterior">‹</button>
          <span>{MONTHS[view.m]} {view.y}</span>
          <button type="button" onClick={() => shiftMonth(1)} aria-label="Mes siguiente">›</button>
        </div>

        <div className="cal__grid">
          {DAYS.map(d => <span key={d} className="cal__dow">{d}</span>)}
          {Array.from({ length: offset }, (_, i) => <span key={`e${i}`} />)}
          {Array.from({ length: daysInMonth }, (_, i) => {
            const day = i + 1;
            const key = toKey(view.y, view.m, day);
            return (
              <button
                key={key}
                type="button"
                className={`cal__day ${key === value ? 'is-selected' : ''} ${
                  key === today ? 'is-today' : ''
                }`}
                onClick={() => pick(key)}
              >
                {day}
              </button>
            );
          })}
        </div>

        {value && (
          <button type="button" className="cal__clear" onClick={() => pick('')}>
            Quitar fecha
          </button>
        )}
      </Popover>
    </div>
  );
}
