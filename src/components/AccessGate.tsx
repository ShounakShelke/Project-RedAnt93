import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, KeyRound, ShieldAlert, User } from 'lucide-react';
import { isSupabaseConfigured, verifyAccessKey } from '../lib/supabase';
import { RedAntLogo } from './RedAntLogo';
import type { SecurityAlertInfo } from '../types';

const ACCOUNT_USERNAME = 'shounak.17s@gmail.com';
interface AccessGateProps {
  onUnlock: (alertInfo: SecurityAlertInfo | null) => void;
  subtitle?: string;
  submitLabel?: string;
  onCancel?: () => void;
  zIndexClass?: string;
}

export const AccessGate: React.FC<AccessGateProps> = ({
  onUnlock,
  subtitle = '',
  submitLabel = 'Unlock Workspace',
  onCancel,
  zIndexClass = 'z-50',
}) => {
  const [keyInput, setKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [cooldownSecs, setCooldownSecs] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!onCancel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  useEffect(() => {
    if (cooldownSecs <= 0) return;
    const t = setInterval(() => {
      setCooldownSecs((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [cooldownSecs]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyInput.trim() || loading || cooldownSecs > 0) return;
    setLoading(true);
    setErrorMsg('');

    const res = await verifyAccessKey(keyInput.trim());
    setLoading(false);

    if (res.ok) {
      const alertInfo =
        res.failed_alerts && res.failed_alerts > 0
          ? {
              count: res.failed_alerts,
              timestamps: res.failed_timestamps || [],
            }
          : null;
      onUnlock(alertInfo);
      return;
    }

    setKeyInput('');
    if (res.locked) {
      const secs = res.remaining_secs || (res.cooldown_mins || 1) * 60;
      setCooldownSecs(secs);
      setErrorMsg(`5+ failed attempts. Cooldown active (${res.cooldown_mins || 1}m).`);
    } else {
      const attempts = res.attempts ?? 1;
      setErrorMsg(`Invalid access key (${attempts}/5 before exponential lockout).`);
    }
  };

  const formatCooldown = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div
      onClick={onCancel}
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center bg-black/55 p-4 backdrop-blur-2xl`}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 26 }}
        onClick={(e) => e.stopPropagation()}
        className="glass w-full max-w-[420px] p-8 text-center"
      >
        <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl border border-red-500/35 bg-[#0a0a0c] shadow-[0_12px_36px_rgba(239,68,68,0.28)]">
          <RedAntLogo size={38} />
        </div>

        <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--ink)]">
          Project RedAnt93
        </h1>
        {subtitle && <p className="mt-1 text-xs text-[var(--ink-2)]">{subtitle}</p>}

        <form onSubmit={handleSubmit} className="mt-6 space-y-3">
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-3)]" />
            <input
              type="email"
              value={ACCOUNT_USERNAME}
              readOnly
              autoComplete="username"
              aria-label="Account username"
              className="input-clean cursor-default pl-10 pr-4 text-center font-mono text-xs tracking-wide opacity-85"
            />
          </div>

          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-3)]" />
            <input
              ref={inputRef}
              type={showKey ? 'text' : 'password'}
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              disabled={cooldownSecs > 0 || loading}
              placeholder={cooldownSecs > 0 ? `Locked (${formatCooldown(cooldownSecs)})` : 'Enter Access Key'}
              autoComplete="current-password"
              className="input-clean pl-10 pr-10 text-center font-mono tracking-[0.22em]"
            />
            <button
              type="button"
              onClick={() => setShowKey((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ink-3)] hover:text-[var(--ink)]"
              aria-label={showKey ? 'Hide access key' : 'Show access key'}
            >
              {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          {errorMsg && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-500/12 px-3 py-2 text-xs font-medium text-red-400"
            >
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>
                {errorMsg}
                {cooldownSecs > 0 ? ` Retry in ${formatCooldown(cooldownSecs)}` : ''}
              </span>
            </motion.div>
          )}

          <button
            type="submit"
            disabled={loading || cooldownSecs > 0 || !keyInput.trim()}
            className="chip-btn accent w-full justify-center py-2.5 text-sm font-semibold disabled:opacity-50"
          >
            {loading
              ? 'Verifying...'
              : cooldownSecs > 0
                ? `Locked (${formatCooldown(cooldownSecs)})`
                : submitLabel}
          </button>

          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="chip-btn w-full justify-center py-2 text-xs text-[var(--ink-2)]"
            >
              Back to Lock Screen
            </button>
          )}
        </form>

        <div className="mt-5 flex items-center justify-center gap-2 text-[11px] text-[var(--ink-3)]">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isSupabaseConfigured ? 'bg-emerald-500' : 'bg-amber-400'
            }`}
          />
          <span>
            {isSupabaseConfigured
              ? 'Verified via Supabase Security RPC'
              : 'Local Prototype Gate (configure .env for Supabase RPC)'}
          </span>
        </div>
      </motion.div>
    </div>
  );
};
