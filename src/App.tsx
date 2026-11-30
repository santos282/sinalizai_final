import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  Timestamp,
  where,
} from 'firebase/firestore';
import {
  Loader2,
  LogOut,
  MapPin,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from './services/firebase';
import { AuthScreen } from './components/AuthScreen';
import { StatusCard } from './components/StatusCard';
import { OccurrenceCard } from './components/OccurrenceCard';
import { OccurrenceFormModal } from './components/OccurrenceFormModal';
import { ProfileModal } from './components/ProfileModal';
import {
  Occurrence,
  calculateTranquility,
  normalizeNeighborhood,
} from './utils/tranquility';
import {
  filterSalvadorNeighborhoods,
  findSalvadorNeighborhood,
} from './data/salvadorNeighborhoods';

const QUICK_NEIGHBORHOODS = [
  'Barra',
  'Centro',
  'Pituba',
  'Itapuã',
  'Rio Vermelho',
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [authLoading, setAuthLoading] = useState(true);
  const [isAuthProcessing, setIsAuthProcessing] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [activeNeighborhood, setActiveNeighborhood] = useState('');
  const [occurrences, setOccurrences] = useState<Occurrence[]>([]);
  const [loadingOccurrences, setLoadingOccurrences] = useState(false);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const searchWrapperRef = useRef<HTMLDivElement>(null);

  if (fatalError) {
    throw fatalError;
  }

  // Atualiza relógio a cada 15s para expiração automática após 60 min
  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  // Fecha dropdown de sugestões ao clicar fora
  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (
        searchWrapperRef.current &&
        !searchWrapperRef.current.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Observa estado real do Firebase Auth
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);

      if (currentUser) {
        let nextName = currentUser.displayName || currentUser.email || 'Usuário';
        let nextPhoto = currentUser.photoURL || '';

        try {
          const snap = await getDoc(doc(db, 'users', currentUser.uid));
          if (snap.exists()) {
            const data = snap.data();
            if (typeof data.name === 'string' && data.name.trim()) {
              nextName = data.name;
            }
            if (typeof data.photoDataUrl === 'string') {
              nextPhoto = data.photoDataUrl || nextPhoto;
            }
          }
        } catch {
          // Usa os dados básicos do Firebase Auth se o perfil ainda não existir
        }

        setDisplayName(nextName);
        setPhotoUrl(nextPhoto);
      } else {
        setDisplayName('');
        setPhotoUrl('');
        setActiveNeighborhood('');
        setSearchInput('');
        setSearchError(null);
        setOccurrences([]);
        setIsReportModalOpen(false);
        setIsProfileModalOpen(false);
      }

      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Listener em tempo real das ocorrências do bairro selecionado
  useEffect(() => {
    if (!user || isAuthProcessing || !activeNeighborhood) {
      setOccurrences([]);
      return;
    }

    setLoadingOccurrences(true);
    const normalized = normalizeNeighborhood(activeNeighborhood);

    const q = query(
      collection(db, 'occurrences'),
      where('bairroNormalizado', '==', normalized)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: Occurrence[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data({ serverTimestamps: 'estimate' });
          const createdAt = data.createdAt as Timestamp | undefined;
          return {
            id: docSnap.id,
            bairro: String(data.bairro || activeNeighborhood),
            bairroNormalizado: String(data.bairroNormalizado || normalized),
            tipo: data.tipo,
            pontos: Number(data.pontos || 1),
            descricao: String(data.descricao || ''),
            userId: String(data.userId || ''),
            userName: String(data.userName || 'Morador'),
            createdAtMs: createdAt ? createdAt.toMillis() : Date.now(),
          };
        });

        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setOccurrences(list);
        setNowMs(Date.now());
        setLoadingOccurrences(false);
      },
      (err) => {
        setLoadingOccurrences(false);
        if (auth.currentUser) {
          try {
            handleFirestoreError(err, OperationType.LIST, 'occurrences');
          } catch (structuredErr) {
            setFatalError(structuredErr as Error);
          }
        }
      }
    );

    return () => unsubscribe();
  }, [user?.uid, isAuthProcessing, activeNeighborhood]);

  const tranquilitySummary = useMemo(
    () => calculateTranquility(occurrences, nowMs),
    [occurrences, nowMs]
  );

  const searchSuggestions = useMemo(
    () => filterSalvadorNeighborhoods(searchInput, 6),
    [searchInput]
  );

  const handleSignOut = async () => {
    setActiveNeighborhood('');
    setSearchInput('');
    setSearchError(null);
    setOccurrences([]);
    setIsReportModalOpen(false);
    setIsProfileModalOpen(false);
    setDisplayName('');
    setPhotoUrl('');
    await signOut(auth);
  };

  const selectNeighborhood = (officialName: string) => {
    setSearchInput(officialName);
    setActiveNeighborhood(officialName);
    setShowSuggestions(false);
    setSearchError(null);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSuggestions(false);

    const cleaned = searchInput.trim();
    if (!cleaned) {
      setSearchError('Digite o nome de um bairro de Salvador.');
      return;
    }

    const official = findSalvadorNeighborhood(cleaned);
    if (!official) {
      setSearchError(
        `O bairro "${cleaned}" não faz parte dos bairros oficiais de Salvador (BA). Escolha uma opção da lista.`
      );
      return;
    }

    selectNeighborhood(official);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#1D6FE9] animate-spin" />
      </div>
    );
  }

  if (!user || isAuthProcessing) {
    return (
      <AuthScreen
        onAuthProcessing={setIsAuthProcessing}
        onUserNameResolved={(resolvedName) => setDisplayName(resolvedName)}
      />
    );
  }

  const resolvedUserName =
    displayName || user.displayName || user.email || 'Morador';

  return (
    <div className="min-h-[100dvh] search-page-canvas relative overflow-x-hidden flex flex-col">
      {/* Elementos suaves ao fundo para manter a estética limpa azul e branca */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -left-24 top-20 w-80 h-80 rounded-full bg-[#1E5BFF]/12 blur-2xl" />
        <div className="absolute -right-20 top-32 w-96 h-96 rounded-full bg-[#0B5FFF]/10 blur-3xl" />
        <div className="hidden sm:block absolute left-1/3 -bottom-24 w-72 h-72 rounded-full bg-[#0DB81A]/8 blur-3xl" />
      </div>

      {/* Barra superior translúcida com degradê suave entre azul e verde */}
      <header className="sticky top-0 z-30 h-14 bg-gradient-to-r from-[#082552]/95 via-[#0C4C8A]/95 via-60% to-[#0E8A4E]/92 backdrop-blur-xl border-b border-white/15 shadow-[0_6px_24px_rgba(8,37,82,0.14)]">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-full flex items-center justify-end gap-3">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setIsProfileModalOpen(true)}
              aria-label="Editar perfil"
              className="min-h-[42px] inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-white/12 hover:bg-white/20 text-white transition-colors min-w-0"
            >
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt={resolvedUserName}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-white/35 shrink-0"
                />
              ) : (
                <span className="w-7 h-7 rounded-full bg-[#0B5FFF] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  {resolvedUserName.trim().slice(0, 2).toUpperCase()}
                </span>
              )}
              <span className="text-xs sm:text-sm text-blue-50 font-medium truncate max-w-[140px] sm:max-w-[240px]">
                {resolvedUserName}
              </span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full bg-white/12 hover:bg-white/22 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-8 space-y-5 sm:space-y-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {/* Card de Pesquisa com destaque principal para a Logo SinalizAi */}
        <section
          aria-label="Pesquisa de bairros de Salvador"
          className="relative z-20 rounded-[24px] sm:rounded-[28px] border border-white/90 shadow-[0_24px_60px_rgba(8,37,82,0.12)]"
        >
          {/* Faixa superior em Azul Royal dando destaque à logo oficial */}
          <div className="relative overflow-hidden rounded-t-[24px] sm:rounded-t-[28px] bg-gradient-to-r from-[#082552] via-[#0D3692] to-[#1248BF] px-5 py-4 sm:px-8 sm:py-6 border-b border-white/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-8 -top-10 w-56 h-56 rounded-full bg-[#2E6BFF]/25 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-10 -bottom-14 w-44 h-44 rounded-full bg-[#0DB81A]/15 blur-2xl"
            />

            <div className="relative z-10 flex items-center">
              <img
                src="/assets/aistudio/Logo_SinalizAi_com_Pin_Protetor__1__3f0068ce.png"
                alt="SinalizAi"
                referrerPolicy="no-referrer"
                className="h-10 sm:h-14 md:h-16 w-auto object-contain select-none drop-shadow-[0_6px_18px_rgba(3,12,38,0.35)]"
              />
            </div>

            <div className="relative z-10 sm:text-right">
              <p className="text-xs sm:text-sm font-semibold text-white">
                Comunidade que te protege.
              </p>
              <p className="text-[11px] sm:text-xs text-blue-100/80 mt-0.5">
                Salvador · BA · 171 bairros oficiais
              </p>
            </div>
          </div>

          {/* Corpo clássico de pesquisa em vidro fosco */}
          <div className="search-right-glass backdrop-blur-2xl rounded-b-[24px] sm:rounded-b-[28px] p-4 sm:p-7 space-y-4 sm:space-y-5">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3.5 sm:gap-4">
              <div className="max-w-xl">
                <p className="text-[11px] sm:text-xs font-semibold tracking-[0.16em] uppercase text-[#0D3692]">
                  Consulta por bairro
                </p>
                <h1 className="text-xl sm:text-[28px] font-bold tracking-tight text-[#082552] leading-tight mt-1 text-balance">
                  Como está a tranquilidade do seu bairro?
                </h1>
              </div>

              <button
                type="button"
                onClick={() => setIsReportModalOpen(true)}
                className="w-full md:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 active:scale-[0.98] text-white font-bold text-xs tracking-wider shadow-lg shadow-emerald-600/20 transition whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                REPORTAR OCORRÊNCIA
              </button>
            </div>

            <form
              onSubmit={handleSearch}
              className="flex flex-col sm:flex-row gap-2.5 sm:gap-3"
            >
              <div ref={searchWrapperRef} className="relative flex-1">
                <div className="flex items-center bg-white/85 backdrop-blur-md border border-white rounded-full px-3.5 sm:px-4 min-h-[48px] sm:min-h-[50px] shadow-sm focus-within:bg-white focus-within:ring-4 focus-within:ring-[#0B5FFF]/15 transition">
                  <Search className="w-4 h-4 text-[#082552]/70 shrink-0" />
                  <span
                    aria-hidden="true"
                    className="w-px h-5 bg-[#082552]/20 mx-2.5 sm:mx-3 shrink-0"
                  />
                  <input
                    type="text"
                    autoComplete="off"
                    aria-label="Nome do bairro de Salvador"
                    value={searchInput}
                    onFocus={() => setShowSuggestions(true)}
                    onChange={(e) => {
                      setSearchInput(e.target.value);
                      setShowSuggestions(true);
                      setSearchError(null);
                    }}
                    placeholder="DIGITE UM BAIRRO (EX: BARRA, PITUBA)"
                    className="w-full bg-transparent text-base sm:text-sm text-[#082552] placeholder:text-[#082552]/45 placeholder:text-xs placeholder:tracking-wider focus:outline-none"
                  />
                  {searchInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput('');
                        setSearchError(null);
                        setShowSuggestions(true);
                      }}
                      aria-label="Limpar busca"
                      className="ml-1 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full text-[#082552]/55 hover:text-[#082552] hover:bg-slate-100 transition"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {showSuggestions && (
                  <div className="absolute left-0 right-0 top-full mt-2 bg-white/95 backdrop-blur-xl rounded-2xl border border-white shadow-2xl overflow-y-auto max-h-[264px] z-40">
                    {searchSuggestions.length === 0 ? (
                      <div className="px-4 py-3 text-xs text-slate-500">
                        Nenhum bairro de Salvador encontrado com esse nome.
                      </div>
                    ) : (
                      searchSuggestions.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => selectNeighborhood(item)}
                          className="w-full min-h-[44px] text-left px-4 py-2.5 text-sm text-[#082552] hover:bg-blue-50/70 flex items-center justify-between border-b last:border-b-0 border-slate-100 transition-colors"
                        >
                          <span className="font-medium truncate pr-2">
                            {item}
                          </span>
                          <span className="text-xs text-slate-400 shrink-0">
                            Salvador
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="w-full sm:w-auto min-h-[48px] sm:min-h-[50px] px-8 py-3 rounded-full bg-[#082552] hover:bg-[#0B3675] active:scale-[0.99] text-white font-semibold text-sm shadow-lg shadow-[#082552]/20 transition whitespace-nowrap shrink-0"
              >
                Pesquisar
              </button>
            </form>

            {searchError && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl bg-red-50/95 border border-red-200/80 text-red-700 text-xs font-medium"
              >
                {searchError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="text-xs font-medium text-[#082552]/65 mr-1">
                Acesso rápido:
              </span>
              {QUICK_NEIGHBORHOODS.map((name) => {
                const isSelected = activeNeighborhood === name;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => selectNeighborhood(name)}
                    className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#082552] text-white shadow-sm'
                        : 'bg-white/80 hover:bg-white text-[#082552] border border-white shadow-sm'
                    }`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Estado inicial antes da primeira pesquisa */}
        {!activeNeighborhood ? (
          <section className="bg-white/80 backdrop-blur-xl rounded-[28px] border border-white/90 shadow-[0_18px_50px_rgba(8,37,82,0.07)] p-8 sm:p-10 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#0B5FFF]/10 text-[#0B5FFF] flex items-center justify-center mx-auto mb-3">
              <MapPin className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-[#082552]">
              Selecione um bairro de Salvador para consultar
            </h2>
            <p className="text-sm text-slate-600 mt-1.5 max-w-md mx-auto leading-relaxed">
              Digite o nome de qualquer um dos 171 bairros oficiais de Salvador
              ou escolha um atalho acima para ver o Status de Tranquilidade e os
              relatos recentes.
            </p>
          </section>
        ) : loadingOccurrences ? (
          <div className="bg-white/80 backdrop-blur-xl rounded-[28px] border border-white/90 shadow-[0_18px_50px_rgba(8,37,82,0.07)] p-10 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-6 h-6 text-[#0B5FFF] animate-spin" />
            <p className="text-xs text-slate-500">
              Consultando registros de {activeNeighborhood}...
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-20">
              <StatusCard
                neighborhood={activeNeighborhood}
                summary={tranquilitySummary}
              />
            </div>

            <section className="lg:col-span-7 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <h2 className="text-sm font-bold text-[#082552]">
                  Ocorrências registradas ({occurrences.length})
                </h2>
                <span className="text-xs text-[#082552]/65 font-medium">
                  Janela ativa: 60 min
                </span>
              </div>

              {occurrences.length === 0 ? (
                <div className="bg-white/85 backdrop-blur-xl rounded-[24px] border border-white/95 shadow-[0_12px_32px_rgba(8,37,82,0.06)] p-7 text-center text-sm text-slate-600">
                  Nenhuma ocorrência registrada para{' '}
                  <strong className="text-[#082552]">
                    {activeNeighborhood}
                  </strong>{' '}
                  até o momento.
                </div>
              ) : (
                <div className="space-y-3">
                  {occurrences.map((occ) => (
                    <OccurrenceCard
                      key={occ.id}
                      occurrence={occ}
                      nowMs={nowMs}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {isReportModalOpen && (
        <OccurrenceFormModal
          user={user}
          userDisplayName={resolvedUserName}
          defaultNeighborhood={activeNeighborhood}
          onClose={() => setIsReportModalOpen(false)}
          onCreated={(createdNeighborhood) => {
            setIsReportModalOpen(false);
            selectNeighborhood(createdNeighborhood);
          }}
        />
      )}

      {isProfileModalOpen && (
        <ProfileModal
          user={user}
          currentName={resolvedUserName}
          currentPhotoUrl={photoUrl}
          onClose={() => setIsProfileModalOpen(false)}
          onSaved={(nextName, nextPhoto) => {
            setDisplayName(nextName);
            setPhotoUrl(nextPhoto);
            setIsProfileModalOpen(false);
          }}
        />
      )}
    </div>
  );
}
