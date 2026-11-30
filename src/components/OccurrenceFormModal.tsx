import React, { useEffect, useRef, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { User } from 'firebase/auth';
import { Loader2, X } from 'lucide-react';
import {
  db,
  handleFirestoreError,
  OperationType,
} from '../services/firebase';
import {
  OCCURRENCE_OPTIONS,
  OccurrenceType,
  getOccurrencePoints,
  normalizeNeighborhood,
} from '../utils/tranquility';
import {
  filterSalvadorNeighborhoods,
  findSalvadorNeighborhood,
} from '../data/salvadorNeighborhoods';

interface OccurrenceFormModalProps {
  user: User;
  userDisplayName: string;
  defaultNeighborhood?: string;
  onClose: () => void;
  onCreated: (neighborhoodName: string) => void;
}

export const OccurrenceFormModal: React.FC<OccurrenceFormModalProps> = ({
  user,
  userDisplayName,
  defaultNeighborhood = '',
  onClose,
  onCreated,
}) => {
  const [bairro, setBairro] = useState(defaultNeighborhood);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [tipo, setTipo] = useState<OccurrenceType>('Assalto');
  const [descricao, setDescricao] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const suggestionsRef = useRef<HTMLDivElement>(null);

  const suggestions = filterSalvadorNeighborhoods(bairro, 6);

  useEffect(() => {
    const onOutsideClick = (event: MouseEvent) => {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const officialBairro = findSalvadorNeighborhood(bairro);
    if (!officialBairro) {
      setError(
        'Selecione um bairro oficial de Salvador (BA) na lista de sugestões.'
      );
      return;
    }

    const cleanDesc = descricao.trim().slice(0, 280);
    if (cleanDesc.length < 3) {
      setError('Escreva uma descrição breve com pelo menos 3 caracteres.');
      return;
    }

    setLoading(true);
    try {
      const safeUserName = (
        userDisplayName ||
        user.displayName ||
        user.email ||
        'Morador'
      )
        .trim()
        .slice(0, 120);

      await addDoc(collection(db, 'occurrences'), {
        bairro: officialBairro.slice(0, 100),
        bairroNormalizado: normalizeNeighborhood(officialBairro).slice(0, 100),
        tipo,
        pontos: getOccurrencePoints(tipo),
        descricao: cleanDesc,
        userId: user.uid,
        userName: safeUserName,
        createdAt: serverTimestamp(),
      });

      onCreated(officialBairro);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'occurrences');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      className="fixed inset-0 z-50 bg-[#082552]/45 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-white w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] shadow-2xl border border-slate-100 p-5 sm:p-7 pb-[max(1.5rem,env(safe-area-inset-bottom))] max-h-[92dvh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2
              id="report-modal-title"
              className="text-lg font-bold text-[#0B2545]"
            >
              Reportar ocorrência
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Apenas bairros de Salvador · Validade de 60 minutos
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar formulário"
            className="min-h-[44px] min-w-[44px] rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-2xl bg-red-50 border border-red-200/80 text-red-700 text-xs font-medium"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div ref={suggestionsRef} className="relative">
            <label
              htmlFor="modal-bairro"
              className="block text-xs font-semibold text-slate-600 mb-1.5 ml-1"
            >
              Nome do bairro (Salvador)
            </label>
            <input
              id="modal-bairro"
              type="text"
              required
              autoComplete="off"
              maxLength={100}
              value={bairro}
              onFocus={() => setShowSuggestions(true)}
              onChange={(e) => {
                setBairro(e.target.value);
                setShowSuggestions(true);
                setError(null);
              }}
              placeholder="Ex: Barra, Pituba, Itapuã..."
              className="w-full px-4 py-3 bg-slate-100/80 border border-transparent rounded-2xl text-base sm:text-sm text-[#082552] placeholder:text-slate-400 focus:bg-white focus:border-[#0B5FFF]/40 focus:outline-none focus:ring-4 focus:ring-[#0B5FFF]/10 transition"
            />

            {showSuggestions && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-2xl border border-slate-200 shadow-xl overflow-y-auto max-h-[220px] z-50">
                {suggestions.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-slate-500">
                    Nenhum bairro de Salvador encontrado.
                  </div>
                ) : (
                  suggestions.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setBairro(item);
                        setShowSuggestions(false);
                        setError(null);
                      }}
                      className="w-full min-h-[44px] text-left px-4 py-2.5 text-sm text-[#0B2545] hover:bg-slate-100 flex items-center justify-between border-b last:border-b-0 border-slate-100 transition-colors"
                    >
                      <span className="font-medium">{item}</span>
                      <span className="text-xs text-slate-400">Salvador</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-600 mb-2 ml-1">
              Tipo de ocorrência
            </span>
            <div className="flex flex-wrap gap-2">
              {OCCURRENCE_OPTIONS.map((option) => {
                const selected = option.label === tipo;
                return (
                  <button
                    key={option.label}
                    type="button"
                    onClick={() => setTipo(option.label)}
                    className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all whitespace-nowrap ${
                      selected
                        ? 'bg-[#0B2545] text-white border-[#0B2545] shadow-sm'
                        : 'bg-slate-100/80 text-slate-600 border-transparent hover:bg-slate-200/70'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="modal-descricao"
              className="block text-xs font-semibold text-slate-600 mb-1.5 ml-1"
            >
              Descrição breve do ocorrido
            </label>
            <textarea
              id="modal-descricao"
              required
              rows={3}
              minLength={3}
              maxLength={280}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Descreva rapidamente o que aconteceu e um ponto de referência..."
              className="w-full px-4 py-3 bg-slate-100/80 border border-transparent rounded-2xl text-base sm:text-sm text-[#082552] placeholder:text-slate-400 focus:bg-white focus:border-[#0B5FFF]/40 focus:outline-none focus:ring-4 focus:ring-[#0B5FFF]/10 transition"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] py-3 px-4 rounded-2xl bg-[#1D6FE9] hover:bg-[#1660CF] active:scale-[0.99] text-white font-semibold text-sm shadow-md shadow-[#1D6FE9]/25 transition flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Enviar ocorrência
          </button>
        </form>
      </div>
    </div>
  );
};
