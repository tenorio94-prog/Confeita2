import { CountFlow } from '../../CurrencyFlow';
import type { DayCapacityInfo } from '../../../utils/appEngine';

export interface WeekDayCapacityItem {
  iso: string;
  cap: DayCapacityInfo;
  pendingCount: number;
  parts: {
    weekday: string;
    dayNum: string;
  };
  isToday: boolean;
}

interface OvenThermometerBarProps {
  dailyLimit: number;
  weekDays: WeekDayCapacityItem[];
  selectedDay: string | null;
  onSelectDay: (iso: string | null) => void;
}

export function OvenThermometerBar({
  dailyLimit,
  weekDays,
  selectedDay,
  onSelectDay,
}: OvenThermometerBarProps) {
  return (
    <section
      aria-label="Calendário e capacidade do forno da semana"
      className="space-y-2.5"
    >
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs font-semibold text-[#5C504A] tabular-nums">
          Forno nos próximos 7 dias · {dailyLimit} vagas/dia
        </p>
        {selectedDay && (
          <button
            type="button"
            onClick={() => onSelectDay(null)}
            className="text-xs font-semibold text-[#C92A4F] hover:underline cursor-pointer"
          >
            Ver semana toda
          </button>
        )}
      </div>

      <div className="flex sm:grid sm:grid-cols-7 gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
        {weekDays.map(({ iso, cap, pendingCount, parts, isToday }) => {
          const active = selectedDay === iso;
          const pct = cap.closed
            ? 0
            : Math.min(100, Math.round((cap.booked / cap.limit) * 100));

          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelectDay(active ? null : iso)}
              className={`shrink-0 min-w-[88px] sm:min-w-0 rounded-[14px] px-2.5 py-2.5 text-left border transition-all active:scale-[0.98] cursor-pointer space-y-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                active
                  ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714] shadow-[0_6px_16px_-6px_rgba(31,23,20,0.3)]'
                  : cap.closed
                    ? 'bg-[#EDE6DA]/70 text-[#887B73] border-[#1F1714]/[0.06]'
                    : 'bg-[#FFFFFF] text-[#1F1714] border-[#1F1714]/[0.09] confeita-card-surface hover:border-[#1F1714]/30'
              }`}
            >
              <div className="flex items-baseline justify-between gap-1">
                <span
                  className={`text-xs font-semibold ${
                    active
                      ? 'text-[#FEFCF9]/80'
                      : isToday
                        ? 'text-[#C92A4F] font-bold'
                        : 'text-[#5C504A]'
                  }`}
                >
                  {isToday ? 'Hoje' : parts.weekday}
                </span>
                <span className="text-xs font-bold tabular-nums">
                  {parts.dayNum}
                </span>
              </div>

              {cap.closed ? (
                <p className="text-xs font-medium">Folga</p>
              ) : (
                <div className="space-y-1">
                  <div className="text-xs font-bold tabular-nums flex items-center justify-between gap-1">
                    <span>
                      <CountFlow value={cap.booked} />/{cap.limit}
                    </span>
                    {cap.full && !active ? (
                      <span className="text-xs font-bold text-[#C92A4F]">
                        Lotado
                      </span>
                    ) : pendingCount > 0 ? (
                      <span
                        data-testid={`day-pending-${iso}`}
                        className={`text-xs font-bold whitespace-nowrap ${
                          active ? 'text-[#F6C8D2]' : 'text-[#C92A4F]'
                        }`}
                      >
                        +{pendingCount} pend.
                      </span>
                    ) : null}
                  </div>
                  <div
                    className={`h-1.5 rounded-full overflow-hidden ${
                      active ? 'bg-[#FEFCF9]/20' : 'bg-[#F0E9DD]'
                    }`}
                  >
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full rounded-full transition-all duration-300 ${
                        active
                          ? 'bg-[#FEFCF9]'
                          : cap.full || pct > 90
                            ? 'bg-[#C92A4F]'
                            : pct > 65
                              ? 'bg-[#B45309]'
                              : 'bg-[#1E6B52]'
                      }`}
                    />
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
