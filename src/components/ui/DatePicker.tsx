/**
 * DatePicker.tsx
 * Selector de fecha propio en React puro con estética Obsidian + Violet + Sky.
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { Select } from "./Select";

interface DatePickerProps {
  value: string;
  onChange: (date: string) => void;
  className?: string;
  placeholder?: string;
  maxDate?: string;
}

const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];
const DIAS_SEMANA = ["Do", "Lu", "Ma", "Mi", "Ju", "Vi", "Sá"];

function parseDate(
  val: string,
): { year: number; month: number; day: number } | null {
  if (!val || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return null;
  const [y, m, d] = val.split("-").map(Number);
  return { year: y, month: m - 1, day: d };
}

function formatDate(year: number, month: number, day: number): string {
  const m = String(month + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function displayDate(val: string): string {
  const parsed = parseDate(val);
  if (!parsed) return "";
  const { year, month, day } = parsed;
  return `${String(day).padStart(2, "0")} ${MESES[month].slice(0, 3)} ${year}`;
}

export default function DatePicker({
  value,
  onChange,
  className = "",
  placeholder = "Seleccionar fecha",
  maxDate,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);

  const today = new Date();
  const parsed = parseDate(value);
  const [viewYear, setViewYear] = useState(parsed?.year ?? today.getFullYear());
  const [viewMonth, setViewMonth] = useState(parsed?.month ?? today.getMonth());

  useEffect(() => {
    const p = parseDate(value);
    if (p) {
      setViewYear(p.year);
      setViewMonth(p.month);
    }
  }, [value]);

  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    openUp: boolean;
  }>({
    top: 0,
    left: 0,
    openUp: false,
  });

  const updatePosition = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const popoverWidth = 276;
    const estimatedHeight = 320;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedHeight && rect.top > spaceBelow;
    const clampedLeft = Math.min(
      Math.max(8, rect.left),
      Math.max(8, window.innerWidth - popoverWidth - 8),
    );

    setCoords({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left: clampedLeft,
      openUp,
    });
  }, []);

  const handleOutsideClick = useCallback((e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (
      (containerRef.current && containerRef.current.contains(target)) ||
      (popoverRef.current && popoverRef.current.contains(target)) ||
      target.closest('[data-ui-portal="select"]')
    ) {
      return;
    }
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, handleOutsideClick, updatePosition]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else setViewMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else setViewMonth((m) => m + 1);
  };

  const buildDays = () => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  };

  const selectDay = (day: number) => {
    onChange(formatDate(viewYear, viewMonth, day));
    setOpen(false);
  };

  const todayStr = formatDate(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  const effectiveMax = maxDate ?? undefined;
  const cells = buildDays();
  const label = displayDate(value);

  const maxParsed = effectiveMax ? parseDate(effectiveMax) : null;
  const canGoNext = maxParsed
    ? viewYear < maxParsed.year ||
      (viewYear === maxParsed.year && viewMonth < maxParsed.month)
    : true;

  const maxYear = maxParsed ? maxParsed.year : today.getFullYear();
  const years = Array.from(
    { length: maxYear - (today.getFullYear() - 10) + 1 },
    (_, i) => today.getFullYear() - 10 + i,
  );

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center gap-2 px-3 py-2 bg-[#0A0A10] border rounded-xl text-xs sm:text-sm text-left outline-none transition-all ${
          open
            ? "border-violet-500 ring-2 ring-violet-500/20"
            : "border-white/10 hover:border-violet-500/40 hover:bg-[#0E0E16]"
        }`}
      >
        <Calendar
          className={`w-4 h-4 flex-shrink-0 transition-colors ${
            open ? "text-violet-400" : "text-slate-400"
          }`}
        />
        <span
          className={`truncate font-medium ${label ? "text-white" : "text-slate-500"}`}
        >
          {label || placeholder}
        </span>
      </button>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            data-ui-portal="datepicker"
            className="z-[950] bg-[#0E0E16] border border-white/12 rounded-2xl shadow-2xl p-3.5 w-[276px]"
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              transform: coords.openUp ? "translateY(-100%)" : undefined,
            }}
          >
            <div className="flex items-center justify-between gap-1 mb-3">
              <button
                type="button"
                onClick={prevMonth}
                className="p-1.5 rounded-lg hover:bg-white/[0.07] text-slate-400 hover:text-white transition-colors shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1.5 flex-1 justify-center">
                <Select
                  size="sm"
                  searchable={false}
                  value={String(viewMonth)}
                  onChange={(val) => setViewMonth(Number(val))}
                  options={MESES.map((m, i) => {
                    const disabled =
                      maxParsed !== null &&
                      viewYear === maxParsed.year &&
                      i > maxParsed.month;
                    return {
                      value: String(i),
                      label: m.slice(0, 3),
                      searchText: m,
                      disabled,
                    };
                  })}
                  className="w-[88px]"
                />

                <Select
                  size="sm"
                  searchable={false}
                  value={String(viewYear)}
                  onChange={(val) => setViewYear(Number(val))}
                  options={years.map((y) => ({
                    value: String(y),
                    label: String(y),
                  }))}
                  className="w-[78px]"
                />
              </div>

              <button
                type="button"
                onClick={nextMonth}
                disabled={!canGoNext}
                className="p-1.5 rounded-lg hover:bg-white/[0.07] text-slate-400 hover:text-white transition-colors disabled:opacity-25 disabled:cursor-not-allowed shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 mb-1">
              {DIAS_SEMANA.map((d) => (
                <div
                  key={d}
                  className="text-center text-[10px] font-bold text-slate-500 uppercase py-1"
                >
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {cells.map((day, idx) => {
                if (day === null) return <div key={`e-${idx}`} />;

                const dateStr = formatDate(viewYear, viewMonth, day);
                const isSelected = dateStr === value;
                const isToday = dateStr === todayStr;
                const isFuture = effectiveMax ? dateStr > effectiveMax : false;

                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => !isFuture && selectDay(day)}
                    disabled={isFuture}
                    className={`h-8 w-full rounded-lg text-xs font-medium tabular-nums transition-colors ${
                      isFuture
                        ? "text-slate-700 cursor-not-allowed"
                        : isSelected
                          ? "bg-violet-600 text-white font-bold shadow-sm"
                          : isToday
                            ? "bg-sky-500/15 text-sky-300 font-bold ring-1 ring-sky-500/40"
                            : "text-slate-300 hover:bg-white/[0.08] hover:text-white"
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 pt-2.5 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => {
                  onChange(todayStr);
                  setViewYear(today.getFullYear());
                  setViewMonth(today.getMonth());
                  setOpen(false);
                }}
                className="w-full text-xs text-sky-400 hover:text-sky-300 hover:bg-sky-500/10 rounded-lg font-semibold py-1.5 transition-colors"
              >
                Seleccionar Hoy
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
