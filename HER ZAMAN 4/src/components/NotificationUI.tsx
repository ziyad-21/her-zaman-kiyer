import React, { useEffect } from 'react';
import { useNotification } from '../context/NotificationContext';
import { Bell, BellOff, Volume2, X, CheckCircle2, AlertCircle } from 'lucide-react';
import { cn } from '../lib/utils';

export const NotificationToggleButton: React.FC<{ isDark?: boolean }> = ({ isDark }) => {
  const { soundEnabled, toggleSound, unreadCount } = useNotification();
  return (
    <button
      onClick={toggleSound}
      className={cn(
        "p-2 rounded-xl transition-all flex items-center gap-1.5 active:scale-90 relative shadow-sm",
        soundEnabled
          ? (isDark ? "bg-emerald-900/60 text-emerald-300 hover:bg-emerald-800 border border-emerald-700/50" : "bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border border-emerald-300")
          : (isDark ? "bg-rose-900/60 text-rose-300 hover:bg-rose-800 border border-rose-700/50" : "bg-rose-100 text-rose-800 hover:bg-rose-200 border border-rose-300")
      )}
      title={soundEnabled ? "Ses Açık 🔔" : "Ses Kapalı 🔕"}
    >
      {soundEnabled ? <Bell className="w-5 h-5 text-emerald-500" /> : <BellOff className="w-5 h-5 text-rose-500" />}
      {!soundEnabled && unreadCount > 0 && (
        <span className="absolute -top-1 -right-1 bg-rose-600 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-black animate-pulse shadow-md">
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </button>
  );
};

export const NotificationUI: React.FC = () => {
  const { 
    soundEnabled, 
    toggleSound, 
    needsAudioUnlock, 
    unlockAudio, 
    unreadCount, 
    clearUnread, 
    toasts, 
    removeToast 
  } = useNotification();

  // Auto-dismiss toasts after 6 seconds
  useEffect(() => {
    if (toasts.length === 0) return;
    const timer = setTimeout(() => {
      removeToast(toasts[toasts.length - 1].id);
    }, 6000);
    return () => clearTimeout(timer);
  }, [toasts, removeToast]);

  return (
    <>
      {/* 1. BROWSER AUTOPLAY UNLOCK BANNER */}
      {needsAudioUnlock && (
        <div className="fixed top-0 left-0 right-0 z-50 bg-gradient-to-r from-rose-600 via-red-600 to-amber-600 text-white px-4 py-3 shadow-2xl animate-bounce flex items-center justify-between gap-3 border-b-2 border-white/20">
          <div className="flex items-center gap-3 max-w-4xl mx-auto flex-1 justify-center text-center">
            <AlertCircle className="w-6 h-6 shrink-0 animate-pulse" />
            <div className="text-xs sm:text-sm font-black tracking-wide">
              <span>⚠️ Tarayıcı ses uyarısını engelledi. </span>
              <span className="underline decoration-2 underline-offset-4 cursor-pointer" onClick={unlockAudio}>
                Sesi etkinleştirmek için buraya tıklayın 🔔
              </span>
            </div>
          </div>
          <button
            onClick={unlockAudio}
            className="px-3 py-1.5 bg-white text-rose-600 font-black text-xs rounded-xl shadow-md hover:bg-rose-50 transition-all shrink-0 flex items-center gap-1.5"
          >
            <Volume2 className="w-4 h-4" />
            Sesi Etkinleştir 🔔
          </button>
        </div>
      )}

      {/* 2. VISUAL UNREAD ALERT WHEN SOUND IS MUTED OR BACKGROUNDED */}
      {!soundEnabled && unreadCount > 0 && (
        <div className="fixed top-4 right-4 z-40 max-w-sm bg-slate-900 text-white border-2 border-amber-500/80 rounded-2xl p-3.5 shadow-2xl flex items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-center gap-2.5">
            <div className="w-3 h-3 rounded-full bg-amber-500 animate-ping shrink-0" />
            <div>
              <div className="text-xs font-black text-amber-400">🔕 Sesli Bildirimler Kapalı</div>
              <div className="text-sm font-bold">{unreadCount} Yeni Bildirim Var</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={toggleSound}
              className="px-2.5 py-1.5 bg-amber-500 text-slate-950 font-black text-xs rounded-xl hover:bg-amber-400 transition-colors flex items-center gap-1"
              title="Sesi Aç"
            >
              <Bell className="w-3.5 h-3.5" />
              Sesi Aç
            </button>
            <button
              onClick={clearUnread}
              className="p-1.5 text-slate-400 hover:text-white transition-colors"
              title="Bildirimi Kapat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 3. TOAST NOTIFICATIONS STACK */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map(toast => (
          <div
            key={toast.id}
            className={cn(
              "pointer-events-auto rounded-2xl p-4 shadow-2xl border-2 flex items-start justify-between gap-3 transition-all transform animate-slide-in-right",
              toast.type === 'ready' 
                ? "bg-emerald-950/95 border-emerald-500/80 text-emerald-100 shadow-emerald-900/40" 
                : toast.type === 'additional'
                  ? "bg-rose-950/95 border-rose-500/80 text-rose-100 shadow-rose-900/40"
                  : "bg-blue-950/95 border-blue-500/80 text-blue-100 shadow-blue-900/40"
            )}
          >
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <span className="text-2xl shrink-0 mt-0.5">
                {toast.type === 'ready' ? '🟢' : '🔴'}
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-black text-sm sm:text-base leading-snug tracking-tight break-words">
                  {toast.message}
                </div>
                <div className="text-[11px] font-bold opacity-75 mt-1">
                  {new Date(toast.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </div>
              </div>
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="p-1 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </>
  );
};
