import React, { createContext, useContext, useState, useEffect, useRef } from 'react';

export type NotificationType = 'new' | 'ready' | 'additional';

export interface ToastAlert {
  id: string;
  message: string;
  type: NotificationType;
  timestamp: number;
}

interface NotificationContextType {
  soundEnabled: boolean;
  toggleSound: () => void;
  needsAudioUnlock: boolean;
  unlockAudio: () => void;
  unreadCount: number;
  clearUnread: () => void;
  toasts: ToastAlert[];
  removeToast: (id: string) => void;
  playTestSound: () => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem('notification_sound_enabled');
    return saved !== 'false';
  });
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState<boolean>(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [toasts, setToasts] = useState<ToastAlert[]>([]);

  // Ref to track last sound time for debouncing multiple simultaneous orders
  const lastSoundPlayedRef = useRef<{ time: number; type: string }>({ time: 0, type: '' });
  const audioCtxRef = useRef<AudioContext | null>(null);

  const getAudioContext = () => {
    if (!audioCtxRef.current) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        audioCtxRef.current = new AudioContextClass();
      }
    }
    return audioCtxRef.current;
  };

  const unlockAudio = () => {
    try {
      const ctx = getAudioContext();
      if (ctx) {
        if (ctx.state === 'suspended') {
          ctx.resume();
        }
        // Play brief silent oscillator to unlock browser autoplay restrictions
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        gain.gain.value = 0.001; // nearly silent
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.05);
      }
      setNeedsAudioUnlock(false);
      setSoundEnabled(true);
      localStorage.setItem('notification_sound_enabled', 'true');
    } catch (err) {
      console.error('Failed to unlock audio context:', err);
    }
  };

  const toggleSound = () => {
    const nextState = !soundEnabled;
    setSoundEnabled(nextState);
    localStorage.setItem('notification_sound_enabled', String(nextState));
    if (nextState) {
      unlockAudio();
    }
  };

  const clearUnread = () => {
    setUnreadCount(0);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const playChime = (type: NotificationType) => {
    if (!soundEnabled) return;

    // Debounce: if same or any sound played within last 1200ms, skip extra noise
    const now = Date.now();
    if (now - lastSoundPlayedRef.current.time < 1200) {
      return;
    }
    lastSoundPlayedRef.current = { time: now, type };

    try {
      const ctx = getAudioContext();
      if (!ctx) return;

      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {
          setNeedsAudioUnlock(true);
        });
      }

      if (ctx.state === 'suspended') {
        setNeedsAudioUnlock(true);
        return;
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'new' || type === 'additional') {
        // Kitchen Alert: Attention-grabbing two-tone bell (D5 -> A5)
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
        osc.frequency.setValueAtTime(880.00, ctx.currentTime + 0.15); // A5
        gain.gain.setValueAtTime(0.35, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
        osc.start();
        osc.stop(ctx.currentTime + 0.6);
      } else if (type === 'ready') {
        // Waiter Alert: Pleasant double chime (C5 -> E5 -> G5)
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
        osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.12); // E5
        osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.24); // G5
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);
        osc.start();
        osc.stop(ctx.currentTime + 0.7);
      }
    } catch (err) {
      console.warn('Audio playback prevented by browser autoplay policy:', err);
      setNeedsAudioUnlock(true);
    }
  };

  const playTestSound = () => {
    unlockAudio();
    playChime('ready');
  };

  // SSE Listener for real-time notifications across all devices
  useEffect(() => {
    let eventSource: EventSource | null = null;

    const connectSSE = () => {
      try {
        eventSource = new EventSource('/api/events');

        eventSource.onmessage = (e) => {
          try {
            const eventData = JSON.parse(e.data);
            
            // Broadcast event to window so dashboards can refresh data without extra SSE connections
            window.dispatchEvent(new CustomEvent('app_sse_update', { detail: eventData }));

            // Check current logged-in user role
            const userStr = localStorage.getItem('user');
            if (!userStr) return;
            const user = JSON.parse(userStr);
            const role = user?.role;

            if (!role) return;

            if (eventData.type === 'order_created') {
              const order = eventData.data;
              // Play sound on kitchen or admin devices
              if (role === 'kitchen' || role === 'admin') {
                const isAdd = Boolean(order?.isAdditional);
                const msg = isAdd 
                  ? `🔴 Ek Sipariş — Masa ${order?.tableNumber || '?'}`
                  : `🔴 Yeni Sipariş — Masa ${order?.tableNumber || '?'}`;
                
                const newToast: ToastAlert = {
                  id: `${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
                  message: msg,
                  type: isAdd ? 'additional' : 'new',
                  timestamp: Date.now()
                };

                setToasts(prev => [newToast, ...prev.slice(0, 4)]);
                setUnreadCount(prev => prev + 1);
                playChime(isAdd ? 'additional' : 'new');
              }
            } else if (eventData.type === 'order_updated' || eventData.type === 'order_status_updated') {
              const order = eventData.data;
              // Play sound on waiter or admin devices when order is ready
              if (order?.status === 'ready' && (role === 'waiter' || role === 'admin')) {
                const msg = `🟢 Sipariş Hazır — Masa ${order?.tableNumber || '?'}`;
                const newToast: ToastAlert = {
                  id: `${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
                  message: msg,
                  type: 'ready',
                  timestamp: Date.now()
                };

                setToasts(prev => [newToast, ...prev.slice(0, 4)]);
                setUnreadCount(prev => prev + 1);
                playChime('ready');
              }
            }
          } catch (err) {
            console.error('Error handling SSE notification event:', err);
          }
        };

        eventSource.onerror = () => {
          // Reconnect logic handled automatically by EventSource, but we can close on fatal error
        };
      } catch (err) {
        console.error('Failed to initialize SSE EventSource in NotificationProvider:', err);
      }
    };

    connectSSE();

    return () => {
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [soundEnabled]);

  return (
    <NotificationContext.Provider
      value={{
        soundEnabled,
        toggleSound,
        needsAudioUnlock,
        unlockAudio,
        unreadCount,
        clearUnread,
        toasts,
        removeToast,
        playTestSound
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotification = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }
  return context;
};
