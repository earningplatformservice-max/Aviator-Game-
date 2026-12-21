import React, { useState } from 'react';
import { ArrowRight, KeyRound, Mail, Phone, Plane } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { PublicUser } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

const HERO_IMAGE = '/src/assets/images/aviator_hero_night_sky_1797803439890.jpg';

type AuthTab = 'email' | 'phone' | 'google' | 'facebook';

interface AuthGateProps {
  onAuthenticated: (token: string, user: PublicUser) => void;
  minLimit: number;
  maxLimit: number;
}

export function AuthGate({ onAuthenticated, minLimit, maxLimit }: AuthGateProps) {
  const [tab, setTab] = useState<AuthTab>('email');
  const [emailMode, setEmailMode] = useState<'login' | 'register'>('register');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Email fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Phone OTP fields
  const [phone, setPhone] = useState('');
  const [phoneName, setPhoneName] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [demoOtpHint, setDemoOtpHint] = useState('');

  // Social quick sign-in fields
  const [socialName, setSocialName] = useState('');
  const [socialEmail, setSocialEmail] = useState('');

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setError('');
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = emailMode === 'login' ? '/api/auth/email/login' : '/api/auth/email/register';
      const payload =
        emailMode === 'login'
          ? { email, password }
          : { name: fullName, email, password };
      const res = await apiRequest<{ token: string; user: PublicUser }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ sent: boolean; demoOtp: string }>('/api/auth/phone/send-otp', {
        method: 'POST',
        body: JSON.stringify({ phone }),
      });
      setOtpSent(true);
      setDemoOtpHint(res.demoOtp);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: PublicUser }>('/api/auth/phone/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ phone, otp: otpCode, name: phoneName }),
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSocialSubmit = async (e: React.FormEvent, provider: 'google' | 'facebook') => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: PublicUser }>('/api/auth/social', {
        method: 'POST',
        body: JSON.stringify({
          provider,
          name: socialName || (provider === 'google' ? 'Sky Pilot' : 'Aero Member'),
          email: socialEmail,
        }),
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Social sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#0B0F17] text-[#F1F5F9] flex flex-col lg:flex-row items-stretch">
      {/* Left Hero Showcase */}
      <div className="relative lg:w-[54%] min-h-[300px] lg:min-h-screen overflow-hidden flex flex-col justify-between p-8 lg:p-14 bg-[#0D131F]">
        <img
          src={HERO_IMAGE}
          alt="Crimson stunt jet soaring into twilight sky"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17] via-[#0B0F17]/55 to-[#0B0F17]/35" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0F17]/80 via-transparent to-[#0B0F17]/60" />

        <div className="relative z-10 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#E11D48] flex items-center justify-center shadow-lg shadow-[#E11D48]/30">
            <Plane className="w-5 h-5 text-white -rotate-45" />
          </div>
          <span className="font-display text-2xl font-bold tracking-tight text-white">
            AeroPulse
          </span>
        </div>

        <div className="relative z-10 max-w-xl mt-12 lg:mt-0">
          <h1 className="font-display text-4xl sm:text-5xl font-bold leading-[1.08] tracking-tight text-white [text-wrap:balance]">
            Fly higher. Cash out before takeoff ends.
          </h1>
          <p className="mt-4 text-base text-slate-300 leading-relaxed max-w-md">
            Sign in with Google, Email, Mobile OTP, or Facebook to unlock live multiplayer rounds, instant virtual wallet limits, and real-time flight controls.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-300 font-mono tabular-nums">
            <span>Limit {minLimit.toLocaleString('en-PK')} – {maxLimit.toLocaleString('en-PK')} PKR</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>JazzCash & EasyPaisa</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>Deposit to Play</span>
          </div>
        </div>
      </div>

      {/* Right Authentication Panel */}
      <div className="lg:w-[46%] flex items-center justify-center p-6 sm:p-10 lg:p-14 bg-[#0B0F17]">
        <div className="w-full max-w-md">
          <div className="mb-7">
            <h2 className="font-display text-2xl font-bold text-white">
              Sign in to enter flight deck
            </h2>
            <p className="mt-1.5 text-sm text-slate-400">
              Account required before accessing the game arena.
            </p>
          </div>

          {/* 4 Provider Segmented Control */}
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#121926] border border-[#243046] mb-6">
            <button
              type="button"
              onClick={() => switchTab('email')}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'email'
                  ? 'bg-[#E11D48] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              Email
            </button>
            <button
              type="button"
              onClick={() => switchTab('phone')}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'phone'
                  ? 'bg-[#E11D48] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Phone className="w-3.5 h-3.5" />
              Mobile
            </button>
            <button
              type="button"
              onClick={() => switchTab('google')}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'google'
                  ? 'bg-[#E11D48] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span className="font-bold text-[13px] leading-none">G</span>
              Google
            </button>
            <button
              type="button"
              onClick={() => switchTab('facebook')}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'facebook'
                  ? 'bg-[#E11D48] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span className="font-bold text-[13px] leading-none">f</span>
              Facebook
            </button>
          </div>

          {error && (
            <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-[#E11D48]/12 border border-[#E11D48]/35 text-sm text-rose-200">
              {error}
            </div>
          )}

          {/* EMAIL AUTH */}
          {tab === 'email' && (
            <form onSubmit={handleEmailSubmit} className="space-y-4">
              <div className="flex items-center gap-4 border-b border-[#243046] pb-3 mb-2">
                <button
                  type="button"
                  onClick={() => {
                    setEmailMode('register');
                    setError('');
                  }}
                  className={`text-sm font-semibold pb-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    emailMode === 'register'
                      ? 'text-white border-b-2 border-[#E11D48] -mb-[13px]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmailMode('login');
                    setError('');
                  }}
                  className={`text-sm font-semibold pb-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    emailMode === 'login'
                      ? 'text-white border-b-2 border-[#E11D48] -mb-[13px]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Sign In
                </button>
              </div>

              {emailMode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Rahul Sharma"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#121926] border border-[#243046] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48] transition-colors"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="pilot@example.com"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#121926] border border-[#243046] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48] transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#121926] border border-[#243046] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48] transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-lg bg-[#10B981] hover:bg-[#059669] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {loading
                  ? 'Please wait...'
                  : emailMode === 'register'
                  ? 'Create Account & Play'
                  : 'Sign In to Game'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* MOBILE NUMBER + OTP AUTH */}
          {tab === 'phone' && (
            <div className="space-y-4">
              {!otpSent ? (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">
                      Display Name (optional)
                    </label>
                    <input
                      type="text"
                      value={phoneName}
                      onChange={(e) => setPhoneName(e.target.value)}
                      placeholder="e.g. Vikram"
                      className="w-full h-11 px-3.5 rounded-lg bg-[#121926] border border-[#243046] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">
                      Mobile Number
                    </label>
                    <div className="flex">
                      <span className="inline-flex items-center px-3 rounded-l-lg bg-[#161E2E] border border-r-0 border-[#243046] text-sm font-mono text-slate-300">
                        +92
                      </span>
                      <input
                        type="tel"
                        required
                        maxLength={10}
                        pattern="[0-9]{10}"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="3001234567"
                        className="w-full h-11 px-3.5 rounded-r-lg bg-[#121926] border border-[#243046] text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-[#E11D48]"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-12 rounded-lg bg-[#10B981] hover:bg-[#059669] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    {loading ? 'Sending OTP...' : 'Send Verification OTP'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div className="px-3.5 py-2.5 rounded-lg bg-[#F59E0B]/10 border border-[#F59E0B]/30 text-xs text-amber-200 flex items-center justify-between">
                    <span>Local OTP Code:</span>
                    <strong className="font-mono text-sm tracking-widest">{demoOtpHint}</strong>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">
                      Enter 6-Digit OTP for +92 {phone}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="123456"
                      className="w-full h-11 px-3.5 rounded-lg bg-[#121926] border border-[#243046] text-base font-mono tracking-[0.25em] text-center text-white placeholder:text-slate-600 focus:outline-none focus:border-[#E11D48]"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setOtpSent(false);
                        setOtpCode('');
                      }}
                      className="h-12 px-4 rounded-lg border border-[#243046] text-slate-300 hover:text-white text-sm font-medium cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Change
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 h-12 rounded-lg bg-[#10B981] hover:bg-[#059669] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <KeyRound className="w-4 h-4" />
                      {loading ? 'Verifying...' : 'Verify & Enter'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* GOOGLE SIGN-IN */}
          {tab === 'google' && (
            <form onSubmit={(e) => handleSocialSubmit(e, 'google')} className="space-y-4">
              <p className="text-xs text-slate-400 leading-relaxed">
                Local Google sign-in mode (external OAuth is not connected). Enter your Google account name and email to create or resume your player profile.
              </p>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Google Display Name
                </label>
                <input
                  type="text"
                  required
                  value={socialName}
                  onChange={(e) => setSocialName(e.target.value)}
                  placeholder="e.g. Aman Verma"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#121926] border border-[#243046] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#3B82F6]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Google Email
                </label>
                <input
                  type="email"
                  required
                  value={socialEmail}
                  onChange={(e) => setSocialEmail(e.target.value)}
                  placeholder="you@gmail.com"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#121926] border border-[#243046] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#3B82F6]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-lg bg-white hover:bg-slate-100 disabled:opacity-60 text-[#0B0F17] font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <span className="font-display font-extrabold text-base text-[#E11D48]">G</span>
                {loading ? 'Connecting...' : 'Continue with Google'}
              </button>
            </form>
          )}

          {/* FACEBOOK SIGN-IN */}
          {tab === 'facebook' && (
            <form onSubmit={(e) => handleSocialSubmit(e, 'facebook')} className="space-y-4">
              <p className="text-xs text-slate-400 leading-relaxed">
                Local Facebook sign-in mode (external OAuth is not connected). Enter your Facebook name and email to create or resume your profile.
              </p>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Facebook Profile Name
                </label>
                <input
                  type="text"
                  required
                  value={socialName}
                  onChange={(e) => setSocialName(e.target.value)}
                  placeholder="e.g. Rohan Patel"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#121926] border border-[#243046] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#3B82F6]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Facebook Email
                </label>
                <input
                  type="email"
                  required
                  value={socialEmail}
                  onChange={(e) => setSocialEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#121926] border border-[#243046] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#3B82F6]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-lg bg-[#1877F2] hover:bg-[#166FE5] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <span className="font-display font-extrabold text-base">f</span>
                {loading ? 'Connecting...' : 'Continue with Facebook'}
              </button>
            </form>
          )}

          <div className="pt-2 border-t border-white/10">
            <PWAInstallButton variant="card" />
          </div>
        </div>
      </div>
    </div>
  );
}
