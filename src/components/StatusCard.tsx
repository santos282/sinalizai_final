import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  HelpCircle,
} from 'lucide-react';
import { TranquilitySummary } from '../utils/tranquility';

interface StatusCardProps {
  neighborhood: string;
  summary: TranquilitySummary;
}

export const StatusCard: React.FC<StatusCardProps> = ({
  neighborhood,
  summary,
}) => {
  const palette = {
    VERDE: {
      surface: 'bg-gradient-to-br from-emerald-50/90 via-white to-white border-emerald-200/80',
      labelColor: 'text-emerald-700',
      titleColor: 'text-emerald-950',
      barColor: 'bg-emerald-500',
      barWidth: '18%',
      iconWrap: 'bg-emerald-500/12 text-emerald-700',
      icon: <CheckCircle2 className="w-6 h-6" />,
    },
    AMARELO: {
      surface: 'bg-gradient-to-br from-amber-50/90 via-white to-white border-amber-200/80',
      labelColor: 'text-amber-700',
      titleColor: 'text-amber-950',
      barColor: 'bg-amber-500',
      barWidth: `${Math.min(72, Math.max(34, summary.totalPoints * 11))}%`,
      iconWrap: 'bg-amber-500/15 text-amber-700',
      icon: <AlertTriangle className="w-6 h-6" />,
    },
    VERMELHO: {
      surface: 'bg-gradient-to-br from-red-50/90 via-white to-white border-red-200/80',
      labelColor: 'text-red-700',
      titleColor: 'text-red-950',
      barColor: 'bg-red-600',
      barWidth: '100%',
      iconWrap: 'bg-red-500/12 text-red-700',
      icon: <ShieldAlert className="w-6 h-6" />,
    },
    SEM_DADOS: {
      surface: 'bg-white/85 backdrop-blur-xl border-white/90',
      labelColor: 'text-[#0B5FFF]',
      titleColor: 'text-[#082552]',
      barColor: 'bg-slate-300',
      barWidth: '0%',
      iconWrap: 'bg-[#0B5FFF]/10 text-[#0B5FFF]',
      icon: <HelpCircle className="w-6 h-6" />,
    },
  }[summary.level];

  return (
    <section
      aria-label={`Status de tranquilidade do bairro ${neighborhood}`}
      className={`rounded-[28px] border backdrop-blur-xl p-6 sm:p-7 shadow-[0_18px_45px_rgba(8,37,82,0.08)] ${palette.surface}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">
            Salvador · Bairro consultado
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-[#082552] mt-0.5 truncate">
            {neighborhood}
          </h2>
        </div>

        <div
          className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${palette.iconWrap}`}
          aria-hidden="true"
        >
          {palette.icon}
        </div>
      </div>

      <div className="mt-5">
        <p className={`text-xs font-bold tracking-wide ${palette.labelColor}`}>
          {summary.statusLabel}
        </p>
        <h3 className={`text-lg font-bold mt-1 ${palette.titleColor}`}>
          {summary.title}
        </h3>
        <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
          {summary.description}
        </p>
      </div>

      {/* Barra sutil de intensidade */}
      <div
        className="mt-5 h-1.5 w-full bg-slate-200/70 rounded-full overflow-hidden"
        aria-hidden="true"
      >
        <div
          className={`h-full ${palette.barColor} rounded-full transition-all duration-300`}
          style={{ width: palette.barWidth }}
        />
      </div>

      {/* Métricas limpas separadas por linha fina (sem caixas dentro de caixas) */}
      <div className="mt-5 pt-4 border-t border-slate-200/60 grid grid-cols-2 gap-4">
        <div>
          <p className="text-xs text-slate-500">Ocorrências (60 min)</p>
          <p className="text-2xl font-bold text-[#082552] font-mono-tabular mt-0.5">
            {summary.recentCount}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Pontuação ativa</p>
          <p className="text-2xl font-bold text-[#082552] font-mono-tabular mt-0.5">
            {summary.level === 'SEM_DADOS' ? '—' : `${summary.totalPoints} pts`}
          </p>
        </div>
      </div>
    </section>
  );
};
