import React from 'react';
import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import {
  Occurrence,
  formatDateTime,
  formatRelativeTime,
  isOccurrenceRecent,
} from '../utils/tranquility';

interface OccurrenceCardProps {
  occurrence: Occurrence;
  nowMs: number;
}

export const OccurrenceCard: React.FC<OccurrenceCardProps> = ({
  occurrence,
  nowMs,
}) => {
  const recent = isOccurrenceRecent(occurrence.createdAtMs, nowMs);

  return (
    <article
      className={`bg-white/85 backdrop-blur-xl rounded-[24px] border p-5 transition-opacity ${
        recent
          ? 'border-white/95 shadow-[0_12px_32px_rgba(8,37,82,0.06)]'
          : 'border-white/70 opacity-70'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              recent
                ? 'bg-[#0B5FFF]/10 text-[#0B5FFF]'
                : 'bg-slate-100 text-slate-400'
            }`}
            aria-hidden="true"
          >
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h4 className="text-sm font-bold text-[#082552] truncate">
              {occurrence.tipo}
            </h4>
            <p className="text-xs text-slate-500 truncate">
              {occurrence.bairro}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
            recent ? 'text-emerald-700' : 'text-slate-500'
          }`}
        >
          {recent ? (
            <CheckCircle2 className="w-3.5 h-3.5" />
          ) : (
            <Clock className="w-3.5 h-3.5" />
          )}
          {recent ? 'Recente' : 'Expirada'}
        </span>
      </div>

      <p className="text-sm text-slate-700 mt-3.5 leading-relaxed">
        {occurrence.descricao}
      </p>

      <div className="mt-3.5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span className="font-mono-tabular">
          {formatRelativeTime(occurrence.createdAtMs, nowMs)} ·{' '}
          {formatDateTime(occurrence.createdAtMs)}
        </span>
        <span>
          {recent ? 'Ativa no cálculo' : 'Expirada · não contabilizada'}
        </span>
      </div>
    </article>
  );
};
