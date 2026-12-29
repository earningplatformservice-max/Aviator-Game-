import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Gift,
  KeyRound,
  Mail,
  Phone,
  RefreshCw,
} from 'lucide-react';
import { ApiError, apiRequest } from '../lib/api';
import { PublicUser } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

const HERO_IMAGE = '/src/assets/images/aviator_hero_night_sky_1797803439890.jpg';

type AuthMode = 'register' | 'login';
type AuthMethod = 'phone' | 'email';

interface AuthGateProps {
  onAuthenticated: (token: string, user: PublicUser) => void;
  minLimit: number;
  maxLimit: number;
}

interface ErrorState {
  message: string;
  suggestedMode?: AuthMode;
  suggestedProvider?: AuthMethod;
}

function AviatorMark() {
  return (
    <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#FF274D] to-[#B80624] flex items-center justify-center shadow-[0_0_14px_rgba(229,9,47,0.55)] shrink-0">
      <svg width="18" height="12" viewBox="0 0 116 54" fill="none" className="-rotate-12" aria-hidden="true">
        <path d="M26 24L12 6L36 18L26 24Z" fill="#FFFFFF" />
        <path d="M28 31L18 42L40 34L28 31Z" fill="#FFE4EA" />
        <path d="M110 27C94 17 58 14 26 21L22 32C54 39 92 36 110 27Z" fill="#FFFFFF" />
        <path d="M62 28L38 49L28 45L46 27L62 28Z" fill="#FFD1DC" />
      </svg>
    </span>
  );
}

function normalizePhoneDisplay(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('0092')) digits = digits.slice(4);
  else if (digits.startsWith('92') && digits.length >= 12) digits = digits.slice(2);
  if (digits.startsWith('0') && digits.length === 11) digits = digits.slice(1);
  return digits.slice(0, 10);
}

function extractError(err: unknown, fallback: string): ErrorState {
  if (err instanceof ApiError) {
    return {
      message: err.message,
      suggestedMode: err.suggestedMode,
      suggestedProvider: err.suggestedProvider,
    };
  }
  return {
    message: err instanceof Error ? err.message : fallback,
  };
}

export function AuthGate({ onAuthenticated, minLimit, maxLimit }: AuthGateProps) {
  const [mode, setMode] = useState<AuthMode>('register');
  const [method, setMethod] = useState<AuthMethod>('phone');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ErrorState | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Email fields
  const [emailName, setEmailName] = useState('');
  const [emailAddr, setEmailAddr] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [emailConfirm, setEmailConfirm] = useState('');

  // Phone OTP fields
  const [phoneName, setPhoneName] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [normalizedPhone, setNormalizedPhone] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [demoOtpHint, setDemoOtpHint] = useState('');
  const [resendLeft, setResendLeft] = useState(0);
  const [inviteRefCode, setInviteRefCode] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      const fromUrl = new URLSearchParams(window.location.search).get('ref')?.trim().toUpperCase();
      if (fromUrl) {
        sessionStorage.setItem('aeropulse_ref', fromUrl);
        return fromUrl;
      }
      return sessionStorage.getItem('aeropulse_ref') || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    try {
      const fromUrl = new URLSearchParams(window.location.search).get('ref')?.trim().toUpperCase();
      if (fromUrl) {
        sessionStorage.setItem('aeropulse_ref', fromUrl);
        setInviteRefCode(fromUrl);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (resendLeft <= 0) return;
    const timer = window.setInterval(() => {
      setResendLeft((cur) => (cur <= 1 ? 0 : cur - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendLeft]);

  const resetOtpFlow = () => {
    setOtpSent(false);
    setOtpCode('');
    setDemoOtpHint('');
    setResendLeft(0);
    setNormalizedPhone('');
  };

  const switchMode = (nextMode: AuthMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setError(null);
    resetOtpFlow();
  };

  const switchMethod = (nextMethod: AuthMethod) => {
    if (nextMethod === method) return;
    setMethod(nextMethod);
    setError(null);
    if (nextMethod !== 'phone') {
      resetOtpFlow();
    }
  };

  const applySuggestedSwitch = (nextMode?: AuthMode, nextMethod?: AuthMethod) => {
    if (nextMethod) setMethod(nextMethod);
    if (nextMode) setMode(nextMode);
    setError(null);
    resetOtpFlow();
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'register') {
      if (emailName.trim().length < 2) {
        setError({ message: 'Please enter your full name (at least 2 characters).' });
        return;
      }
      if (emailPassword.length < 6) {
        setError({ message: 'Password must be at least 6 characters.' });
        return;
      }
      if (emailPassword !== emailConfirm) {
        setError({ message: 'Passwords do not match. Please re-enter carefully.' });
        return;
      }
    }

    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/email/login' : '/api/auth/email/register';
      const payload =
        mode === 'login'
          ? { email: emailAddr.trim(), password: emailPassword }
          : {
              name: emailName.trim(),
              email: emailAddr.trim(),
              password: emailPassword,
              inviteCode: inviteRefCode || undefined,
            };
      const res = await apiRequest<{ token: string; user: PublicUser }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (mode === 'register') {
        try {
          sessionStorage.removeItem('aeropulse_ref');
        } catch {
          // ignore
        }
      }
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(
        extractError(err, mode === 'login' ? 'Email login failed.' : 'Account creation failed.')
      );
    } finally {
      setLoading(false);
    }
  };

  const requestOtp = async () => {
    setError(null);
    if (mode === 'register' && phoneName.trim().length < 2) {
      setError({ message: 'Please enter your full name before requesting OTP.' });
      return;
    }
    const cleanPhone = normalizePhoneDisplay(phoneInput);
    if (cleanPhone.length !== 10 || !cleanPhone.startsWith('3')) {
      setError({ message: 'Enter a valid Pakistani number (e.g. 03001234567 or 3001234567).' });
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest<{
        sent: boolean;
        phone: string;
        demoOtp: string;
        resendAfterSeconds?: number;
      }>('/api/auth/phone/send-otp', {
        method: 'POST',
        body: JSON.stringify({ phone: cleanPhone, mode }),
      });
      setNormalizedPhone(res.phone);
      setOtpSent(true);
      setOtpCode('');
      setDemoOtpHint(res.demoOtp);
      setResendLeft(res.resendAfterSeconds || 20);
    } catch (err) {
      setError(extractError(err, 'Could not send verification OTP.'));
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    await requestOtp();
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (otpCode.length !== 6) {
      setError({ message: 'Enter the full 6-digit OTP code.' });
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: PublicUser }>(
        '/api/auth/phone/verify-otp',
        {
          method: 'POST',
          body: JSON.stringify({
            phone: normalizedPhone || phoneInput,
            otp: otpCode,
            name: mode === 'register' ? phoneName.trim() : undefined,
            mode,
            inviteCode: mode === 'register' && inviteRefCode ? inviteRefCode : undefined,
          }),
        }
      );
      if (mode === 'register') {
        try {
          sessionStorage.removeItem('aeropulse_ref');
        } catch {
          // ignore
        }
      }
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(extractError(err, 'OTP verification failed.'));
    } finally {
      setLoading(false);
    }
  };

  const renderSuggestionLabel = () => {
    if (!error?.suggestedMode && !error?.suggestedProvider) return null;
    const targetMethod = error.suggestedProvider || method;
    const targetMode = error.suggestedMode || mode;
    const methodLabel = targetMethod === 'phone' ? 'Mobile Number' : 'Email';
    return targetMode === 'login'
      ? `Switch to ${methodLabel} Log In`
      : `Switch to ${methodLabel} Sign Up`;
  };

  return (
    <div className="min-h-screen w-full bg-[#09090D] text-white flex flex-col lg:flex-row items-stretch">
      {/* Left Hero Panel */}
      <div className="relative lg:w-[48%] xl:w-[52%] min-h-[168px] sm:min-h-[210px] lg:min-h-screen overflow-hidden flex flex-col justify-between p-5 sm:p-8 lg:p-14 bg-gradient-to-br from-[#1C0C12] via-[#121118] to-[#09090D]">
        <img
          src={HERO_IMAGE}
          alt="Crimson stunt jet climbing through the night sky"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090D] via-[#09090D]/55 to-[#09090D]/30" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#09090D]/80 via-transparent to-[#09090D]/60" />

        <div className="relative z-10 flex items-center gap-2.5">
          <AviatorMark />
          <span className="font-display italic font-black text-2xl tracking-tight text-white">
            Aviator
          </span>
        </div>

        <div className="relative z-10 max-w-lg mt-6 lg:mt-0">
          <h1 className="font-display text-2xl sm:text-3xl lg:text-5xl font-bold leading-[1.08] tracking-tight text-white [text-wrap:balance]">
            Fly higher. Cash out before takeoff ends.
          </h1>
          <p className="hidden sm:block mt-3 lg:mt-4 text-sm lg:text-base text-neutral-300 leading-relaxed max-w-md">
            Sign up or log in with your Pakistani Mobile Number or Email address to enter the game.
          </p>

          <div className="mt-3 lg:mt-8 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-neutral-300 font-mono tabular-nums">
            <span>
              {minLimit.toLocaleString('en-PK')} – {maxLimit.toLocaleString('en-PK')} PKR
            </span>
            <span aria-hidden="true" className="text-neutral-600">
              ·
            </span>
            <span>JazzCash &amp; EasyPaisa</span>
          </div>
        </div>
      </div>

      {/* Right Authentication Panel */}
      <div className="flex-1 lg:w-[52%] xl:w-[48%] flex items-start lg:items-center justify-center p-5 sm:p-8 lg:p-12 bg-[#09090D]">
        <div className="w-full max-w-[420px] rounded-2xl gaming-panel p-5 sm:p-7">
          {/* Sign Up / Log In Mode Switch */}
          <div
            role="tablist"
            aria-label="Account access mode"
            className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0E0E13] border border-white/10 mb-5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`min-h-[44px] rounded-lg text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'register'
                  ? 'bg-[#E5092F] text-white shadow-[0_4px_14px_rgba(229,9,47,0.35)]'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Sign Up
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`min-h-[44px] rounded-lg text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#28B800] text-white shadow-[0_4px_14px_rgba(40,184,0,0.3)]'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Log In
            </button>
          </div>

          <div className="mb-5">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              {mode === 'register' ? 'Create your account' : 'Log in to your account'}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-neutral-400">
              {mode === 'register'
                ? 'Continue with your Mobile Number or Email.'
                : 'Log in using your Mobile Number or Email.'}
            </p>
            {mode === 'register' && inviteRefCode && (
              <div className="mt-2.5 px-3 py-2 rounded-xl bg-emerald-500/12 border border-emerald-500/35 flex items-center gap-2 text-xs text-emerald-200">
                <Gift className="w-4 h-4 text-[#4ADE80] shrink-0" />
                <span>
                  Invited via link <strong className="font-mono text-white">{inviteRefCode}</strong> · First deposit bonus up to Rs 1,800 active
                </span>
              </div>
            )}
          </div>

          {/* 2-Option Selector: Mobile Number & Email Only */}
          <div className="grid grid-cols-2 gap-2 mb-5">
            <button
              type="button"
              onClick={() => switchMethod('phone')}
              className={`min-h-[48px] px-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                method === 'phone'
                  ? 'bg-[#24161D] border-[#E5092F] text-white shadow-[0_0_12px_rgba(229,9,47,0.2)]'
                  : 'bg-[#101016] border-white/10 text-neutral-400 hover:text-white hover:border-white/25'
              }`}
            >
              <Phone className="w-4 h-4 shrink-0" />
              <span>Mobile Number</span>
            </button>
            <button
              type="button"
              onClick={() => switchMethod('email')}
              className={`min-h-[48px] px-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                method === 'email'
                  ? 'bg-[#24161D] border-[#E5092F] text-white shadow-[0_0_12px_rgba(229,9,47,0.2)]'
                  : 'bg-[#101016] border-white/10 text-neutral-400 hover:text-white hover:border-white/25'
              }`}
            >
              <Mail className="w-4 h-4 shrink-0" />
              <span>Email</span>
            </button>
          </div>

          {/* Error Banner with Smart Switch */}
          {error && (
            <div className="mb-4 px-3.5 py-3 rounded-xl bg-[#E5092F]/12 border border-[#E5092F]/40 text-xs sm:text-sm text-rose-100 space-y-2">
              <p className="leading-snug">{error.message}</p>
              {renderSuggestionLabel() && (
                <button
                  type="button"
                  onClick={() =>
                    applySuggestedSwitch(error.suggestedMode, error.suggestedProvider)
                  }
                  className="inline-flex items-center gap-1 text-xs font-bold text-white underline underline-offset-4 hover:text-rose-200 cursor-pointer"
                >
                  {renderSuggestionLabel()}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {/* MOBILE NUMBER (+92) OTP */}
          {method === 'phone' && (
            <div className="space-y-3.5">
              {!otpSent ? (
                <form onSubmit={handleSendOtp} className="space-y-3.5">
                  {mode === 'register' && (
                    <div>
                      <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={phoneName}
                        onChange={(e) => setPhoneName(e.target.value)}
                        placeholder="e.g. Hamza Ahmed"
                        autoComplete="name"
                        className="w-full h-11 px-3.5 rounded-xl bg-[#0E0E13] border border-white/12 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#E5092F] transition-colors"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                      Mobile Number (Pakistan)
                    </label>
                    <div className="flex">
                      <span className="inline-flex items-center px-3 rounded-l-xl bg-[#1A1922] border border-r-0 border-white/12 text-sm font-mono text-neutral-200 select-none">
                        +92
                      </span>
                      <input
                        type="tel"
                        required
                        inputMode="tel"
                        value={phoneInput}
                        onChange={(e) =>
                          setPhoneInput(e.target.value.replace(/[^\d+\s-]/g, '').slice(0, 16))
                        }
                        placeholder="0300 1234567"
                        autoComplete="tel"
                        className="w-full h-11 px-3.5 rounded-r-xl bg-[#0E0E13] border border-white/12 text-sm font-mono text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#E5092F] transition-colors"
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-neutral-500">
                      Accepts 03001234567, 3001234567, or +923001234567.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className={`w-full h-12 rounded-xl disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      mode === 'register'
                        ? 'bg-[#E5092F] hover:bg-[#C8082A]'
                        : 'bg-[#28B800] hover:bg-[#23A100]'
                    }`}
                  >
                    <span>
                      {loading
                        ? 'Sending OTP...'
                        : mode === 'register'
                        ? 'Send OTP to Sign Up'
                        : 'Send OTP to Log In'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                  <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-2">
                    <div>
                      <span className="block text-[11px] text-amber-200/80">
                        Verification Code for +92 {normalizedPhone}
                      </span>
                      <strong className="font-mono text-base tracking-[0.2em] text-amber-200">
                        {demoOtpHint}
                      </strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOtpCode(demoOtpHint)}
                      className="h-8 px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/35 text-[11px] font-bold text-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Fill Code
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                      Enter 6-Digit OTP
                    </label>
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="••••••"
                      className="w-full h-12 px-3.5 rounded-xl bg-[#0E0E13] border border-white/12 text-lg font-mono tracking-[0.35em] text-center text-white placeholder:text-neutral-600 focus:outline-none focus:border-[#E5092F]"
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        resetOtpFlow();
                        setError(null);
                      }}
                      className="text-neutral-400 hover:text-white underline underline-offset-4 cursor-pointer"
                    >
                      Change number
                    </button>
                    <button
                      type="button"
                      disabled={resendLeft > 0 || loading}
                      onClick={requestOtp}
                      className="inline-flex items-center gap-1 text-neutral-300 disabled:text-neutral-500 hover:text-white cursor-pointer disabled:cursor-not-allowed"
                    >
                      <RefreshCw className="w-3 h-3" />
                      {resendLeft > 0 ? `Resend in ${resendLeft}s` : 'Resend OTP'}
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || otpCode.length !== 6}
                    className={`w-full h-12 rounded-xl disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      mode === 'register'
                        ? 'bg-[#E5092F] hover:bg-[#C8082A]'
                        : 'bg-[#28B800] hover:bg-[#23A100]'
                    }`}
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>
                      {loading
                        ? 'Verifying...'
                        : mode === 'register'
                        ? 'Verify & Create Account'
                        : 'Verify & Log In'}
                    </span>
                  </button>
                </form>
              )}
            </div>
          )}

          {/* EMAIL + PASSWORD */}
          {method === 'email' && (
            <form onSubmit={handleEmailSubmit} className="space-y-3.5">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={emailName}
                    onChange={(e) => setEmailName(e.target.value)}
                    placeholder="e.g. Bilal Raza"
                    autoComplete="name"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#0E0E13] border border-white/12 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#E5092F] transition-colors"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={emailAddr}
                  onChange={(e) => setEmailAddr(e.target.value)}
                  placeholder="name@example.com"
                  autoComplete="email"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0E0E13] border border-white/12 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#E5092F] transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'register' ? 6 : 1}
                    value={emailPassword}
                    onChange={(e) => setEmailPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-[#0E0E13] border border-white/12 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#E5092F] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-neutral-400 hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {mode === 'register' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-medium text-neutral-300">
                      Confirm Password
                    </label>
                    {emailConfirm.length > 0 && emailConfirm === emailPassword && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4ADE80]">
                        <Check className="w-3 h-3" />
                        Match
                      </span>
                    )}
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={emailConfirm}
                    onChange={(e) => setEmailConfirm(e.target.value)}
                    placeholder="Re-enter password"
                    autoComplete="new-password"
                    className={`w-full h-11 px-3.5 rounded-xl bg-[#0E0E13] border text-sm text-white placeholder:text-neutral-500 focus:outline-none transition-colors ${
                      emailConfirm.length > 0 && emailConfirm !== emailPassword
                        ? 'border-[#E5092F]'
                        : 'border-white/12 focus:border-[#E5092F]'
                    }`}
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className={`w-full h-12 rounded-xl disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-[#E5092F] hover:bg-[#C8082A]'
                    : 'bg-[#28B800] hover:bg-[#23A100]'
                }`}
              >
                <span>
                  {loading
                    ? 'Please wait...'
                    : mode === 'register'
                    ? 'Create Account'
                    : 'Log In'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* Secondary Mode Switch Link */}
          <p className="mt-5 text-center text-xs text-neutral-400">
            {mode === 'register' ? 'Already have an account? ' : 'New player? '}
            <button
              type="button"
              onClick={() => switchMode(mode === 'register' ? 'login' : 'register')}
              className="font-bold text-white underline underline-offset-4 hover:text-[#FF5271] cursor-pointer"
            >
              {mode === 'register' ? 'Log In' : 'Create Account'}
            </button>
          </p>

          <div className="mt-5 pt-4 border-t border-white/10">
            <PWAInstallButton variant="card" />
          </div>
        </div>
      </div>
    </div>
  );
}
