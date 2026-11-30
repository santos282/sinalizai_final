export type OccurrenceType =
  | 'Assalto'
  | 'Troca de tiros'
  | 'Disparo de arma de fogo'
  | 'Iluminação ruim'
  | 'Outros';

export interface Occurrence {
  id: string;
  bairro: string;
  bairroNormalizado: string;
  tipo: OccurrenceType;
  pontos: number;
  descricao: string;
  userId: string;
  userName: string;
  createdAtMs: number;
}

export const OCCURRENCE_VALIDITY_MS = 60 * 60 * 1000; // 60 minutos

export const OCCURRENCE_OPTIONS: { label: OccurrenceType; points: number }[] = [
  { label: 'Assalto', points: 4 },
  { label: 'Troca de tiros', points: 7 },
  { label: 'Disparo de arma de fogo', points: 5 },
  { label: 'Iluminação ruim', points: 2 },
  { label: 'Outros', points: 1 },
];

export function getOccurrencePoints(tipo: OccurrenceType): number {
  const found = OCCURRENCE_OPTIONS.find((opt) => opt.label === tipo);
  return found ? found.points : 1;
}

export function normalizeNeighborhood(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

export function isOccurrenceRecent(createdAtMs: number, nowMs: number): boolean {
  return nowMs - createdAtMs <= OCCURRENCE_VALIDITY_MS;
}

export function formatDateTime(ms: number): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}

export function formatRelativeTime(ms: number, nowMs: number): string {
  const diffMin = Math.max(0, Math.floor((nowMs - ms) / 60000));
  if (diffMin < 1) return 'agora';
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  return `há ${diffDays}d`;
}

export type TranquilityLevel = 'SEM_DADOS' | 'VERDE' | 'AMARELO' | 'VERMELHO';

export interface TranquilitySummary {
  level: TranquilityLevel;
  title: string;
  statusLabel: string;
  description: string;
  recentCount: number;
  totalPoints: number;
}

export function calculateTranquility(
  occurrences: Occurrence[],
  nowMs: number
): TranquilitySummary {
  const recentOccurrences = occurrences.filter((occ) =>
    isOccurrenceRecent(occ.createdAtMs, nowMs)
  );

  const recentCount = recentOccurrences.length;
  const totalPoints = recentOccurrences.reduce((sum, occ) => sum + occ.pontos, 0);

  if (occurrences.length === 0) {
    return {
      level: 'SEM_DADOS',
      title: 'Sem dados recentes para avaliar este bairro',
      statusLabel: 'Sem dados recentes',
      description:
        'Nenhum relato foi registrado para este bairro até o momento. A ausência de registros não garante segurança.',
      recentCount: 0,
      totalPoints: 0,
    };
  }

  if (totalPoints === 0) {
    return {
      level: 'VERDE',
      title: 'Tranquilidade',
      statusLabel: 'VERDE · Tranquilidade',
      description:
        'Nenhuma ocorrência pontuada nos últimos 60 minutos. A ausência de relatos recentes não garante segurança.',
      recentCount,
      totalPoints: 0,
    };
  }

  if (totalPoints <= 6) {
    return {
      level: 'AMARELO',
      title: 'Atenção',
      statusLabel: 'AMARELO · Atenção',
      description:
        'Ocorrências de risco moderado nos últimos 60 minutos. Redobre os cuidados ao circular pela região.',
      recentCount,
      totalPoints,
    };
  }

  return {
    level: 'VERMELHO',
    title: 'Alerta',
    statusLabel: 'VERMELHO · Alerta',
    description:
      'Alto índice de ocorrências recentes nos últimos 60 minutos. Evite exposição na área se possível.',
    recentCount,
    totalPoints,
  };
}
