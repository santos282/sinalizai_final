import React, { useRef, useState } from 'react';
import { updateProfile, User } from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Camera, Loader2, Trash2, X } from 'lucide-react';
import {
  db,
  handleFirestoreError,
  OperationType,
} from '../services/firebase';

interface ProfileModalProps {
  user: User;
  currentName: string;
  currentPhotoUrl: string;
  onClose: () => void;
  onSaved: (nextName: string, nextPhotoUrl: string) => void;
}

const MAX_PHOTO_CHARS = 58000;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (name.trim().slice(0, 2) || 'US').toUpperCase();
}

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () =>
        reject(new Error('Formato de imagem inválido ou corrompido.'));
      img.onload = () => {
        const sizes = [192, 144, 112];
        const qualities = [0.82, 0.7, 0.55];

        for (const size of sizes) {
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Erro ao processar a imagem.'));
            return;
          }

          // Recorte quadrado centralizado
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;

          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, size, size);
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

          for (const q of qualities) {
            const dataUrl = canvas.toDataURL('image/jpeg', q);
            if (dataUrl.length <= MAX_PHOTO_CHARS) {
              resolve(dataUrl);
              return;
            }
          }
        }

        reject(
          new Error(
            'A imagem selecionada ficou muito grande mesmo após compressão. Escolha outra foto.'
          )
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  user,
  currentName,
  currentPhotoUrl,
  onClose,
  onSaved,
}) => {
  const [name, setName] = useState(currentName);
  const [photoDataUrl, setPhotoDataUrl] = useState(currentPhotoUrl);
  const [processingImage, setProcessingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Selecione uma foto no formato JPG, PNG ou WebP.');
      return;
    }

    setError(null);
    setProcessingImage(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setPhotoDataUrl(compressed);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar a foto.'
      );
    } finally {
      setProcessingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanName = name.trim().slice(0, 120);
    if (!cleanName) {
      setError('O nome completo não pode ficar vazio.');
      return;
    }

    // Se a foto atual for um URL externo do Google e não foi alterada para base64,
    // salvamos apenas se for uma base64 válida ou string vazia no campo photoDataUrl do Firestore.
    const isBase64 = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(
      photoDataUrl
    );
    const firestorePhotoValue = isBase64 ? photoDataUrl : '';

    setSaving(true);
    try {
      await updateProfile(user, { displayName: cleanName });

      const userRef = doc(db, 'users', user.uid);
      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          await updateDoc(userRef, {
            name: cleanName,
            photoDataUrl: firestorePhotoValue,
          });
        } else {
          await setDoc(userRef, {
            name: cleanName,
            email: (user.email || `${user.uid}@sinalizai.local`)
              .toLowerCase()
              .slice(0, 160),
            photoDataUrl: firestorePhotoValue,
            createdAt: serverTimestamp(),
          });
        }
      } catch (fsErr) {
        handleFirestoreError(
          fsErr,
          OperationType.UPDATE,
          `users/${user.uid}`
        );
      }

      const finalDisplayPhoto =
        firestorePhotoValue ||
        (!photoDataUrl ? '' : user.photoURL || '');
      onSaved(cleanName, finalDisplayPhoto);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) {
        throw err;
      }
      setError('Não foi possível salvar seu perfil. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      className="fixed inset-0 z-50 bg-[#082552]/45 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-white w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] shadow-2xl border border-slate-100 p-5 sm:p-7 pb-[max(1.5rem,env(safe-area-inset-bottom))] max-h-[92dvh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2
              id="profile-modal-title"
              className="text-lg font-bold text-[#082552]"
            >
              Meu perfil
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Personalize sua foto e nome de exibição
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar perfil"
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

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Avatar + Controles de Foto */}
          <div className="flex flex-col items-center gap-3 py-2">
            <div className="relative">
              {photoDataUrl ? (
                <img
                  src={photoDataUrl}
                  alt={name || 'Foto de perfil'}
                  referrerPolicy="no-referrer"
                  className="w-24 h-24 rounded-full object-cover border-2 border-slate-200 shadow-sm"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[#0B5FFF] to-[#082552] text-white text-2xl font-bold flex items-center justify-center shadow-sm">
                  {getInitials(name || user.email || 'US')}
                </div>
              )}

              {processingImage && (
                <div className="absolute inset-0 rounded-full bg-white/80 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 text-[#0B5FFF] animate-spin" />
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={processingImage || saving}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-xs font-semibold text-[#082552] inline-flex items-center gap-1.5 transition-colors"
              >
                <Camera className="w-3.5 h-3.5 text-[#0B5FFF]" />
                {photoDataUrl ? 'Trocar foto' : 'Colocar foto'}
              </button>

              {photoDataUrl && (
                <button
                  type="button"
                  disabled={processingImage || saving}
                  onClick={() => setPhotoDataUrl('')}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 inline-flex items-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remover foto
                </button>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="profile-name"
              className="block text-xs font-semibold text-slate-600 mb-1.5 ml-1"
            >
              Nome completo
            </label>
            <input
              id="profile-name"
              type="text"
              required
              minLength={1}
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Seu nome completo"
              className="w-full px-4 py-3 bg-slate-100/80 border border-transparent rounded-2xl text-base sm:text-sm text-[#082552] placeholder:text-slate-400 focus:bg-white focus:border-[#0B5FFF]/40 focus:outline-none focus:ring-4 focus:ring-[#0B5FFF]/10 transition"
            />
          </div>

          {user.email && (
            <div>
              <span className="block text-xs font-semibold text-slate-600 mb-1.5 ml-1">
                E-mail da conta
              </span>
              <div className="px-4 py-3 bg-slate-50 border border-slate-200/70 rounded-2xl text-sm text-slate-500 truncate">
                {user.email}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={saving || processingImage}
            className="w-full min-h-[48px] py-3 px-4 rounded-2xl bg-[#0B5FFF] hover:bg-[#084ED4] active:scale-[0.99] text-white font-semibold text-sm shadow-md shadow-[#0B5FFF]/25 transition flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Salvar perfil
          </button>
        </form>
      </div>
    </div>
  );
};
