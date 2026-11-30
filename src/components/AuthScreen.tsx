import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../services/firebase';

const LOGO_SRC =
  '/assets/aistudio/Logo_SinalizAi_com_Pin_Protetor__1__3f0068ce.png';

interface AuthScreenProps {
  onAuthProcessing: (busy: boolean) => void;
  onUserNameResolved: (name: string) => void;
}

function getFriendlyAuthError(code?: string): string {
  switch (code) {
    case 'auth/email-already-in-use':
      return 'Este e-mail já está cadastrado. Tente entrar com sua senha.';
    case 'auth/invalid-email':
      return 'O endereço de e-mail informado não é válido.';
    case 'auth/weak-password':
      return 'A senha deve ter pelo menos 6 caracteres.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou senha incorretos.';
    case 'auth/operation-not-allowed':
      return 'O login por E-mail/Senha precisa estar ativado no Firebase Console (Authentication → Sign-in method). Você também pode entrar com o Google abaixo.';
    case 'auth/popup-closed-by-user':
      return 'A janela de login com Google foi fechada antes de concluir.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.';
    default:
      return 'Não foi possível concluir a autenticação. Verifique os dados e tente novamente.';
  }
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onAuthProcessing,
  onUserNameResolved,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const toggleMode = () => {
    setMode((prev) => (prev === 'login' ? 'register' : 'login'));
    setError(null);
    setInfoMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    const cleanName = fullName.trim().slice(0, 120);
    const cleanEmail = email.trim().toLowerCase().slice(0, 160);

    if (mode === 'register' && !cleanName) {
      setError('Informe seu nome completo.');
      return;
    }

    setLoading(true);
    onAuthProcessing(true);

    try {
      if (mode === 'register') {
        const credential = await createUserWithEmailAndPassword(
          auth,
          cleanEmail,
          password
        );

        await updateProfile(credential.user, {
          displayName: cleanName,
        });

        try {
          await setDoc(doc(db, 'users', credential.user.uid), {
            name: cleanName,
            email: cleanEmail,
            createdAt: serverTimestamp(),
          });
        } catch (fsErr) {
          handleFirestoreError(
            fsErr,
            OperationType.CREATE,
            `users/${credential.user.uid}`
          );
        }

        onUserNameResolved(cleanName);
      } else {
        const credential = await signInWithEmailAndPassword(
          auth,
          cleanEmail,
          password
        );
        onUserNameResolved(
          credential.user.displayName || credential.user.email || 'Usuário'
        );
      }
    } catch (err: unknown) {
      const firebaseErr = err as { code?: string };
      setError(getFriendlyAuthError(firebaseErr?.code));
    } finally {
      onAuthProcessing(false);
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    setError(null);
    setInfoMessage(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError('Digite seu e-mail acima para receber o link de redefinição.');
      return;
    }

    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setInfoMessage(
        `Enviamos um e-mail de redefinição de senha para ${cleanEmail}.`
      );
    } catch (err: unknown) {
      const firebaseErr = err as { code?: string };
      setError(getFriendlyAuthError(firebaseErr?.code));
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setInfoMessage(null);
    setGoogleLoading(true);
    onAuthProcessing(true);

    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const u = credential.user;
      const resolvedName = (u.displayName || u.email || 'Usuário').slice(0, 120);
      const resolvedEmail = (u.email || '').toLowerCase().slice(0, 160);

      try {
        const userRef = doc(db, 'users', u.uid);
        const existingSnap = await getDoc(userRef);
        if (!existingSnap.exists() && resolvedEmail) {
          await setDoc(userRef, {
            name: resolvedName,
            email: resolvedEmail,
            createdAt: serverTimestamp(),
          });
        }
      } catch (fsErr) {
        handleFirestoreError(fsErr, OperationType.WRITE, `users/${u.uid}`);
      }

      onUserNameResolved(resolvedName);
    } catch (err: unknown) {
      const firebaseErr = err as { code?: string };
      setError(getFriendlyAuthError(firebaseErr?.code));
    } finally {
      onAuthProcessing(false);
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] auth-page-canvas relative overflow-hidden flex items-center justify-center px-3.5 py-5 sm:p-8">
      {/* Elementos geométricos decorativos atrás do card nas cores da marca */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -left-24 top-1/2 -translate-y-1/2 w-80 h-80 rounded-full bg-gradient-to-br from-[#2E6BFF] to-[#0B43C7] opacity-75 blur-[2px]" />
        <div className="hidden sm:block absolute left-1/2 -translate-x-1/2 -top-12 w-36 h-36 rounded-full bg-[#1E5BFF] opacity-65" />
        <div className="hidden sm:block absolute left-[44%] -bottom-12 w-32 h-32 rounded-full bg-[#0DB81A] opacity-80" />
        <div className="absolute -right-16 top-1/3 w-64 h-64 rounded-full bg-gradient-to-tr from-[#1E5BFF] to-[#0DB81A] opacity-70 blur-[2px]" />
      </div>

      {/* Card principal em vidro fosco dividido em 2 painéis */}
      <div className="relative z-10 w-full max-w-[940px] rounded-[24px] sm:rounded-[28px] border border-white/30 shadow-[0_28px_80px_rgba(3,12,38,0.55)] backdrop-blur-2xl overflow-visible">
        <div className="grid grid-cols-1 md:grid-cols-12 rounded-[24px] sm:rounded-[28px] overflow-hidden">
          {/* Painel Esquerdo: Fundo Azul Royal com Logo Transparente + Boas-vindas */}
          <section
            aria-label="Boas-vindas ao SinalizAi"
            className="md:col-span-5 bg-gradient-to-br from-[#082552]/95 via-[#0D3692]/92 to-[#1248BF]/90 backdrop-blur-xl px-5 py-6 sm:px-9 sm:py-10 flex flex-col justify-between items-start border-b md:border-b-0 md:border-r border-white/20"
          >
            <div className="w-full">
              <img
                src={LOGO_SRC}
                alt="SinalizAi"
                referrerPolicy="no-referrer"
                className="w-full max-w-[180px] sm:max-w-[235px] h-auto object-contain select-none"
              />
            </div>

            <div className="my-4 sm:my-6 md:my-8 space-y-2.5 sm:space-y-3">
              <p className="text-xs font-semibold tracking-[0.2em] uppercase text-sky-300">
                Bem-vindo
              </p>
              <h1 className="text-xl sm:text-[28px] font-bold text-white tracking-tight leading-snug">
                {mode === 'login' ? 'Novo por aqui?' : 'Já possui conta?'}
              </h1>
              <div className="w-12 h-1 rounded-full bg-[#22C55E]" />
              <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed">
                {mode === 'login'
                  ? 'Crie sua conta gratuita para consultar os bairros de Salvador e reportar ocorrências.'
                  : 'Acesse com seu e-mail e senha para acompanhar a tranquilidade da sua região.'}
              </p>

              <button
                type="button"
                onClick={toggleMode}
                className="mt-2 min-h-[44px] px-7 py-2.5 rounded-full bg-white hover:bg-blue-50 text-[#082552] font-semibold text-sm shadow-md transition-all active:scale-[0.98]"
              >
                {mode === 'login' ? 'Criar conta' : 'Fazer login'}
              </button>
            </div>

            <p className="text-[11px] sm:text-xs text-blue-200/75">
              Salvador · BA · 171 bairros oficiais
            </p>
          </section>

          {/* Painel Direito: Formulário Translúcido */}
          <section
            aria-label={mode === 'login' ? 'Formulário de login' : 'Formulário de cadastro'}
            className="md:col-span-7 auth-right-mesh backdrop-blur-2xl px-5 py-6 sm:px-10 sm:py-10 flex flex-col justify-center relative"
          >
            <div className="max-w-[380px] w-full mx-auto">
              <h2 className="text-center text-xl sm:text-2xl font-medium tracking-[0.14em] uppercase text-[#082552] mb-5 sm:mb-6">
                {mode === 'login' ? 'Faça Login' : 'Criar Conta'}
              </h2>

              {error && (
                <div
                  role="alert"
                  className="mb-4 p-3 rounded-2xl bg-red-50/95 border border-red-200 text-red-700 text-xs leading-relaxed font-medium"
                >
                  {error}
                </div>
              )}

              {infoMessage && (
                <div
                  role="status"
                  className="mb-4 p-3 rounded-2xl bg-emerald-50/95 border border-emerald-200 text-emerald-800 text-xs leading-relaxed font-medium"
                >
                  {infoMessage}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === 'register' && (
                  <div className="flex items-center bg-white/75 backdrop-blur-md border border-white/85 rounded-full px-4 min-h-[48px] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#0B5FFF]/15 transition">
                    <User className="w-4 h-4 text-[#082552]/70 shrink-0" />
                    <span
                      aria-hidden="true"
                      className="w-px h-5 bg-[#082552]/20 mx-3 shrink-0"
                    />
                    <input
                      id="auth-fullname"
                      type="text"
                      required
                      maxLength={120}
                      aria-label="Nome completo"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="NOME COMPLETO"
                      className="w-full bg-transparent text-base sm:text-sm text-[#082552] placeholder:text-[#082552]/45 placeholder:text-xs placeholder:tracking-wider focus:outline-none"
                    />
                  </div>
                )}

                <div className="flex items-center bg-white/75 backdrop-blur-md border border-white/85 rounded-full px-4 min-h-[48px] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#0B5FFF]/15 transition">
                  <Mail className="w-4 h-4 text-[#082552]/70 shrink-0" />
                  <span
                    aria-hidden="true"
                    className="w-px h-5 bg-[#082552]/20 mx-3 shrink-0"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    maxLength={160}
                    aria-label="E-mail"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="E-MAIL"
                    className="w-full bg-transparent text-base sm:text-sm text-[#082552] placeholder:text-[#082552]/45 placeholder:text-xs placeholder:tracking-wider focus:outline-none"
                  />
                </div>

                <div className="flex items-center bg-white/75 backdrop-blur-md border border-white/85 rounded-full px-4 min-h-[48px] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#0B5FFF]/15 transition">
                  <Lock className="w-4 h-4 text-[#082552]/70 shrink-0" />
                  <span
                    aria-hidden="true"
                    className="w-px h-5 bg-[#082552]/20 mx-3 shrink-0"
                  />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    aria-label="Senha"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="SENHA"
                    className="w-full bg-transparent text-base sm:text-sm text-[#082552] placeholder:text-[#082552]/45 placeholder:text-xs placeholder:tracking-wider focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Ocultar senha' : 'Mostrar senha'
                    }
                    className="ml-1 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-full text-[#082552]/65 hover:text-[#082552] transition"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {mode === 'login' && (
                  <div className="flex items-center justify-end px-2">
                    <button
                      type="button"
                      onClick={handlePasswordReset}
                      className="min-h-[36px] inline-flex items-center text-xs font-medium text-[#082552]/80 hover:text-[#082552] underline underline-offset-2 transition"
                    >
                      Esqueceu a senha?
                    </button>
                  </div>
                )}

                <div className="pt-1 flex justify-center">
                  <button
                    type="submit"
                    disabled={loading || googleLoading}
                    className="w-full sm:w-56 min-h-[48px] py-3 px-6 rounded-full bg-[#082552] hover:bg-[#0B3675] active:scale-[0.99] text-white font-semibold text-sm shadow-lg shadow-[#082552]/25 transition flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                    {mode === 'login' ? 'Entrar' : 'Criar Conta'}
                  </button>
                </div>
              </form>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-[#082552]/15" />
                <span className="text-xs font-medium text-[#082552]/60">
                  ou
                </span>
                <div className="h-px flex-1 bg-[#082552]/15" />
              </div>

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={loading || googleLoading}
                  className="w-full sm:w-56 min-h-[44px] py-2.5 px-5 rounded-full bg-white/80 hover:bg-white text-[#082552] font-semibold text-xs border border-white shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {googleLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#0B5FFF]" />
                  ) : (
                    <svg
                      className="w-4 h-4 shrink-0"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                  )}
                  Continuar com Google
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
