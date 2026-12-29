import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Lock,
  Pencil,
  QrCode,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { formatPKR } from '../lib/api';
import { WalletTransaction } from '../types';

export type DepositPaymentMethod = 'JazzCash' | 'EasyPaisa' | 'SadaPay' | 'NayaPay' | 'Crypto';

interface DepositCheckoutModalProps {
  open: boolean;
  method: DepositPaymentMethod;
  methodLabel: string;
  merchantName: string;
  merchantNumber: string;
  qrUrl: string;
  cryptoNetwork?: string;
  amount: number;
  pkrAmount: number;
  isCrypto: boolean;
  orderNumber: string;
  initialPayerNumber: string;
  submittedTx: WalletTransaction | null;
  confirming: boolean;
  checking: boolean;
  checkMessage: string | null;
  onClose: () => void;
  onConfirmAccount: (payerNumber: string) => Promise<void>;
  onCheckResult: () => Promise<void>;
  onDone: () => void;
}

const APP_DEEP_LINKS: Record<DepositPaymentMethod, string> = {
  EasyPaisa: 'easypaisa://',
  JazzCash: 'jazzcash://',
  SadaPay: 'sadapay://',
  NayaPay: 'nayapay://',
  Crypto: 'bnc://',
};

function BrandLogo({ method }: { method: DepositPaymentMethod }) {
  if (method === 'EasyPaisa') {
    return (
      <span className="inline-flex items-center gap-1.5">
        <span className="w-7 h-7 rounded-lg bg-white flex items-center justify-center shrink-0">
          <span className="font-display font-black text-base text-[#00A859] leading-none">e</span>
        </span>
        <span className="font-display font-extrabold text-sm text-white tracking-tight">
          easy<span className="text-[#4ADE80]">paisa</span>
        </span>
      </span>
    );
  }
  if (method === 'JazzCash') {
    return (
      <span className="inline-flex items-center gap-1.5">
        <span className="w-7 h-7 rounded-lg bg-white flex flex-col items-center justify-center shrink-0 leading-none">
          <span className="font-display font-black text-[11px] text-[#D6001C]">JC</span>
          <span className="w-4 h-0.5 rounded-full bg-[#F5B942] mt-0.5" />
        </span>
        <span className="font-display font-extrabold text-sm text-white tracking-tight">
          Jazz<span className="text-[#F5B942]">Cash</span>
        </span>
      </span>
    );
  }
  if (method === 'SadaPay') {
    return (
      <span className="inline-flex items-center gap-1.5">
        <span className="w-7 h-7 rounded-lg bg-[#00D4A8] flex flex-col items-center justify-center shrink-0 leading-none">
          <span className="font-display font-black text-[11px] text-[#052B23]">SP</span>
          <span className="w-4 h-0.5 rounded-full bg-[#FF6B6B] mt-0.5" />
        </span>
        <span className="font-display font-extrabold text-sm text-white tracking-tight">
          Sada<span className="text-[#00D4A8]">Pay</span>
        </span>
      </span>
    );
  }
  if (method === 'NayaPay') {
    return (
      <span className="inline-flex items-center gap-1.5">
        <span className="w-7 h-7 rounded-lg bg-[#FF6B00] flex flex-col items-center justify-center shrink-0 leading-none">
          <span className="font-display font-black text-[11px] text-white">NP</span>
          <span className="w-4 h-0.5 rounded-full bg-white mt-0.5" />
        </span>
        <span className="font-display font-extrabold text-sm text-white tracking-tight">
          Naya<span className="text-[#FF8A33]">Pay</span>
        </span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="w-7 h-7 rounded-lg bg-[#26A17B] flex items-center justify-center shrink-0 text-white font-display font-black text-base leading-none">
        ₮
      </span>
      <span className="font-display font-extrabold text-sm text-white tracking-tight">
        Crypto <span className="text-[#4ADE80]">USDT</span>
      </span>
    </span>
  );
}

export function DepositCheckoutModal({
  open,
  method,
  methodLabel,
  merchantName,
  merchantNumber,
  qrUrl,
  cryptoNetwork,
  amount,
  pkrAmount,
  isCrypto,
  orderNumber,
  initialPayerNumber,
  submittedTx,
  confirming,
  checking,
  checkMessage,
  onClose,
  onConfirmAccount,
  onCheckResult,
  onDone,
}: DepositCheckoutModalProps) {
  const [lang, setLang] = useState<'en' | 'ur'>('en');
  const [step, setStep] = useState<1 | 2>(1);
  const [payerNumber, setPayerNumber] = useState(initialPayerNumber);
  const [inputError, setInputError] = useState('');
  const [remainingSec, setRemainingSec] = useState(15 * 60);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const isUr = lang === 'ur';

  useEffect(() => {
    if (!open) return;
    setStep(submittedTx ? 2 : 1);
    setPayerNumber(initialPayerNumber);
    setInputError('');
    setRemainingSec(15 * 60);
  }, [open, initialPayerNumber]);

  useEffect(() => {
    if (submittedTx && step === 1) {
      setStep(2);
    }
  }, [submittedTx, step]);

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => {
      setRemainingSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open]);

  if (!open) return null;

  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  const formattedTimer = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const txStatus = submittedTx?.status || 'pending';

  const copyValue = (key: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 1800);
  };

  const handleStepConfirm = async () => {
    setInputError('');
    const cleaned = payerNumber.trim();
    if (isCrypto) {
      if (cleaned.replace(/[^a-zA-Z0-9]/g, '').length < 6) {
        setInputError(
          isUr
            ? 'براہ کرم درست کرپٹو والیٹ ایڈریس یا Pay ID درج کریں۔'
            : 'Enter a valid crypto wallet address or Pay ID.'
        );
        return;
      }
    } else {
      const digits = cleaned.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 13) {
        setInputError(
          isUr
            ? 'براہ کرم درست 11 ہندسوں کا موبائل نمبر درج کریں۔'
            : 'Enter a valid 11-digit mobile wallet number (e.g. 03001234567).'
        );
        return;
      }
    }
    await onConfirmAccount(cleaned);
  };

  const handleSaveQr = () => {
    if (!qrUrl) return;
    const link = document.createElement('a');
    link.href = qrUrl;
    link.download = `${method.toLowerCase()}-qr-${orderNumber}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  const formattedDisplayAmount = isCrypto
    ? `$${amount.toFixed(2)}`
    : amount.toLocaleString('en-PK', { maximumFractionDigits: 0 });

  return (
    <div
      className="fixed inset-0 z-50 bg-[#F4F5F7] text-[#111214] overflow-y-auto"
      dir={isUr ? 'rtl' : 'ltr'}
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-20 bg-white border-b border-neutral-200 px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment"
            className="w-8 h-8 rounded-full hover:bg-neutral-100 flex items-center justify-center text-neutral-700 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#111214] leading-tight">
              {isUr ? 'پیمنٹ' : 'Payment'}
            </h2>
            <p className="text-[11px] text-neutral-500 truncate">
              {methodLabel} {isCrypto ? `(${cryptoNetwork || 'USDT'})` : 'QR'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0" dir="ltr">
          <div className="inline-flex items-center rounded-full bg-neutral-100 border border-neutral-200 p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2.5 py-1 rounded-full cursor-pointer transition-colors ${
                lang === 'en' ? 'bg-white text-[#111214] shadow-sm' : 'text-neutral-500'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang('ur')}
              className={`px-2.5 py-1 rounded-full cursor-pointer transition-colors ${
                lang === 'ur' ? 'bg-white text-[#111214] shadow-sm' : 'text-neutral-500'
              }`}
            >
              اردو
            </button>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-600">
            <QrCode className="w-3.5 h-3.5" />
            {step === 1 ? (isUr ? 'والیٹ پیمنٹ' : 'Wallet payment') : isUr ? 'اسکین اور پے' : 'Scan to pay'}
          </span>
        </div>
      </header>

      <div className="max-w-md mx-auto px-3 sm:px-4 py-4 pb-10 space-y-4">
        {/* Glossy Dark Payment Card */}
        <div
          dir="ltr"
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1B1D22] via-[#121316] to-[#0A0B0D] text-white p-4 shadow-[0_14px_34px_rgba(0,0,0,0.28)] border border-white/10"
        >
          <div className="absolute -top-12 -right-12 w-36 h-36 rounded-full bg-white/[0.04] pointer-events-none" />
          <div className="absolute bottom-0 right-10 w-24 h-24 rounded-full bg-[#F5B942]/[0.06] pointer-events-none" />

          <div className="flex items-center justify-between gap-2 relative z-10">
            <BrandLogo method={method} />
            <span className="font-mono text-[10px] text-neutral-400 tracking-tight truncate">
              No. {orderNumber}
            </span>
          </div>

          <div className="mt-3 relative z-10">
            <div className="w-9 h-6 rounded-md bg-gradient-to-br from-[#E2E4E9] via-[#B8BDC7] to-[#7D838F] border border-white/30" />
          </div>

          <div className="mt-3 flex items-end justify-between gap-2 relative z-10">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-neutral-400 font-semibold">
                AMOUNT TO PAY
              </div>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-xs font-semibold text-neutral-300">
                  {isCrypto ? 'USD' : 'PKR'}
                </span>
                <span className="font-display text-3xl font-black tabular-nums leading-none">
                  {formattedDisplayAmount}
                </span>
              </div>
              {isCrypto && (
                <div className="text-[11px] text-[#4ADE80] font-mono mt-1">
                  ≈ {formatPKR(pkrAmount, true)}
                </div>
              )}
            </div>

            <div className="h-9 px-3 rounded-full bg-[#242117] border border-[#F5B942]/45 flex items-center gap-1.5 text-xs font-mono font-bold text-[#F5B942] tabular-nums shrink-0">
              <span className="w-3.5 h-3.5 rounded-full border-2 border-[#F5B942] border-t-transparent animate-spin" />
              <span className="text-[11px] font-sans font-semibold text-neutral-200">
                Remaining
              </span>
              <span>{formattedTimer}</span>
            </div>
          </div>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center justify-center gap-3 text-xs font-semibold">
          <div className={`flex items-center gap-1.5 ${step === 1 ? 'text-[#111214]' : 'text-emerald-700'}`}>
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black ${
                step === 1
                  ? 'bg-[#F5B942] text-[#111214]'
                  : 'bg-[#F5B942] text-[#111214]'
              }`}
            >
              {step === 2 ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : '1'}
            </span>
            <span>{isUr ? 'آپ کا اکاؤنٹ' : 'Your account'}</span>
          </div>
          <span className="w-8 h-px bg-neutral-300" />
          <div className={`flex items-center gap-1.5 ${step === 2 ? 'text-[#111214]' : 'text-neutral-400'}`}>
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black ${
                step === 2 ? 'bg-[#F5B942] text-[#111214]' : 'bg-neutral-200 text-neutral-500'
              }`}
            >
              2
            </span>
            <span>{isUr ? 'اسکین اور پے' : 'Scan and pay'}</span>
          </div>
        </div>

        {/* APPROVED RECEIPT STATE */}
        {txStatus === 'approved' && (
          <div className="rounded-2xl bg-white border border-emerald-200 shadow-sm p-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-black text-[#111214]">
                {isUr ? 'ادائیگی کامیاب (Successful)' : 'Payment Successful'}
              </h3>
              <p className="text-xs text-neutral-600">
                {isUr
                  ? `${formatPKR(pkrAmount, true)} آپ کے بیلنس میں شامل کر دیے گئے ہیں۔`
                  : `${formatPKR(pkrAmount, true)} has been credited to your live balance.`}
              </p>
            </div>
            <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-neutral-500">{isUr ? 'آرڈر نمبر' : 'Order No.'}</span>
                <span className="font-mono font-bold text-[#111214]">{orderNumber}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-500">{isUr ? 'طریقہ' : 'Method'}</span>
                <span className="font-bold text-[#111214]">{methodLabel}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-500">{isUr ? 'رقم' : 'Credited'}</span>
                <span className="font-mono font-bold text-emerald-700">
                  {formatPKR(pkrAmount, true)}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onDone}
              className="w-full h-12 rounded-xl bg-[#111214] hover:bg-neutral-800 text-white font-bold text-sm cursor-pointer"
            >
              {isUr ? 'مکمل / واپس جائیں' : 'Done — Back to Wallet'}
            </button>
          </div>
        )}

        {/* REJECTED STATE */}
        {txStatus === 'rejected' && (
          <div className="rounded-2xl bg-white border border-rose-200 shadow-sm p-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <XCircle className="w-9 h-9" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-black text-[#111214]">
                {isUr ? 'ادائیگی ناکام (Failed)' : 'Payment Failed'}
              </h3>
              <p className="text-xs text-neutral-600">
                {isUr
                  ? 'ایڈمن نے یہ درخواست مسترد کر دی ہے۔ براہ کرم درست معلومات کے ساتھ دوبارہ کوشش کریں۔'
                  : 'Admin could not verify this payment. Please check details or contact support.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onDone}
              className="w-full h-12 rounded-xl bg-[#111214] hover:bg-neutral-800 text-white font-bold text-sm cursor-pointer"
            >
              {isUr ? 'دوبارہ کوشش کریں' : 'Try Again'}
            </button>
          </div>
        )}

        {/* STEP 1: CONFIRM ACCOUNT */}
        {txStatus === 'pending' && step === 1 && (
          <div className="rounded-2xl bg-white border border-neutral-200 shadow-sm p-5 space-y-4">
            <div className="flex items-start gap-2.5">
              <span className="w-7 h-7 rounded-lg border-2 border-[#111214] flex items-center justify-center shrink-0 mt-0.5 text-xs font-black">
                0
              </span>
              <div>
                <h3 className="text-base font-extrabold text-[#111214]">
                  {isUr
                    ? `اپنا ${methodLabel} اکاؤنٹ کنفرم کریں`
                    : `Confirm your ${methodLabel} account`}
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5 leading-relaxed">
                  {isCrypto
                    ? isUr
                      ? 'وہ کرپٹو والیٹ ایڈریس یا Pay ID درج کریں جس سے آپ ادائیگی بھیجیں گے۔'
                      : 'Enter the crypto wallet address or Pay ID you will send from.'
                    : isUr
                    ? 'وہ موبائل نمبر درج کریں جو آپ کے والیٹ سے منسلک ہے۔'
                    : "Enter the number linked to the wallet you'll use to pay."}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-neutral-700">
                {isCrypto
                  ? isUr
                    ? 'آپ کا والیٹ ایڈریس / Pay ID'
                    : 'Your wallet address / Pay ID'
                  : isUr
                  ? `آپ کا ${methodLabel} نمبر`
                  : `Your ${methodLabel} number`}
              </label>
              <div
                dir="ltr"
                className="flex items-center h-12 rounded-xl border border-neutral-300 focus-within:border-[#111214] bg-neutral-50 px-3 gap-2"
              >
                <span className="text-xs font-extrabold text-neutral-500 shrink-0">
                  {isCrypto ? 'ID' : 'PK'}
                </span>
                <input
                  type="text"
                  value={payerNumber}
                  onChange={(e) => {
                    setPayerNumber(e.target.value);
                    setInputError('');
                  }}
                  placeholder={isCrypto ? 'T... / 0x... / Pay ID' : '03001234567'}
                  className="flex-1 bg-transparent font-mono text-sm font-bold text-[#111214] placeholder:text-neutral-400 focus:outline-none min-w-0"
                />
                <Pencil className="w-4 h-4 text-neutral-400 shrink-0" />
              </div>
              {inputError ? (
                <p className="text-[11px] font-semibold text-rose-600">{inputError}</p>
              ) : (
                <p className="text-[11px] text-neutral-500">
                  {isUr
                    ? 'اگر یہ آپ کا نمبر نہیں تو اوپر صحیح نمبر لکھیں۔'
                    : 'Not your number? Type the right one above.'}
                </p>
              )}
            </div>

            <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2.5 flex items-start gap-2 text-xs text-[#92400E]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
              <span>
                {isUr
                  ? 'کسی اور والیٹ سے ادائیگی کرنے پر تصدیق میں تاخیر ہو سکتی ہے۔'
                  : 'Paying from a different wallet may delay confirmation.'}
              </span>
            </div>

            <button
              type="button"
              disabled={confirming}
              onClick={handleStepConfirm}
              className="w-full h-12 rounded-xl bg-[#111214] hover:bg-neutral-800 disabled:opacity-60 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {confirming ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isUr ? 'کنفرم ہو رہا ہے...' : 'Confirming...'}
                </>
              ) : (
                <>
                  <span>{isUr ? 'اکاؤنٹ کنفرم کریں' : 'Confirm account'}</span>
                  <ArrowRight className={`w-4 h-4 ${isUr ? 'rotate-180' : ''}`} />
                </>
              )}
            </button>
          </div>
        )}

        {/* STEP 2: SCAN AND PAY */}
        {txStatus === 'pending' && step === 2 && (
          <div className="rounded-2xl bg-white border border-neutral-200 shadow-sm p-5 space-y-4">
            <div>
              <h3 className="text-lg font-extrabold text-[#111214]">
                {isUr ? 'اسکین اور پے کریں' : 'Scan and pay'}
              </h3>
              <p className="text-xs text-neutral-600 mt-0.5">
                {isUr ? (
                  <>
                    صرف <strong className="font-mono text-[#111214]">{payerNumber}</strong> سے
                    ادائیگی کریں
                  </>
                ) : (
                  <>
                    Pay only from{' '}
                    <strong className="font-mono text-[#111214]">{payerNumber}</strong>
                  </>
                )}
              </p>
            </div>

            {/* QR Display Box with scan brackets */}
            <div className="flex flex-col items-center space-y-2.5">
              {qrUrl ? (
                <button
                  type="button"
                  onClick={handleSaveQr}
                  className="relative p-3 bg-white rounded-2xl border border-neutral-200 shadow-sm cursor-pointer group"
                >
                  <span className="absolute top-1.5 left-1.5 w-4 h-4 border-t-2 border-l-2 border-[#F5B942] rounded-tl" />
                  <span className="absolute top-1.5 right-1.5 w-4 h-4 border-t-2 border-r-2 border-[#F5B942] rounded-tr" />
                  <span className="absolute bottom-1.5 left-1.5 w-4 h-4 border-b-2 border-l-2 border-[#F5B942] rounded-bl" />
                  <span className="absolute bottom-1.5 right-1.5 w-4 h-4 border-b-2 border-r-2 border-[#F5B942] rounded-br" />
                  <img
                    src={qrUrl}
                    alt={`${methodLabel} QR Code`}
                    className="w-52 h-52 object-contain mx-auto"
                  />
                </button>
              ) : (
                <div className="w-full rounded-xl bg-neutral-50 border border-dashed border-neutral-300 p-5 text-center space-y-2">
                  <QrCode className="w-10 h-10 text-neutral-400 mx-auto" />
                  <p className="text-xs font-semibold text-neutral-700">
                    {isUr
                      ? 'ایڈمن نے ابھی QR کوڈ اپلوڈ نہیں کیا۔ نیچے دیے گئے نمبر پر ادائیگی بھیجیں۔'
                      : 'Admin has not uploaded a QR image yet. Send directly to the account below.'}
                  </p>
                </div>
              )}

              {qrUrl && (
                <p className="text-[11px] text-neutral-500">
                  {savedNotice
                    ? isUr
                      ? '✓ QR کوڈ فون میں سیو ہو گیا!'
                      : '✓ QR code saved to your device!'
                    : isUr
                    ? '↓ QR کوڈ سیو کرنے کے لیے ٹیپ کریں'
                    : '↓ Tap the QR code to save it'}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold">
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 inline-flex items-center gap-1">
                  <Check className="w-3 h-3" />
                  {isUr ? 'مقررہ رقم بھیجیں' : 'Exact amount'}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 inline-flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  {isUr ? 'صرف اس آرڈر کے لیے' : 'This order only'}
                </span>
              </div>
            </div>

            {/* Action Buttons: Save QR + Open App */}
            <div className="space-y-2">
              {qrUrl && (
                <button
                  type="button"
                  onClick={handleSaveQr}
                  className="w-full h-11 rounded-xl bg-white hover:bg-neutral-50 border border-neutral-300 text-[#111214] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  {isUr ? 'QR کوڈ سیو کریں' : 'Save QR code'}
                </button>
              )}
              <a
                href={APP_DEEP_LINKS[method]}
                className="w-full h-11 rounded-xl bg-[#111214] hover:bg-neutral-800 text-white font-bold text-sm inline-flex items-center justify-center gap-2"
              >
                <ExternalLink className="w-4 h-4" />
                {isUr ? `${methodLabel} ایپ کھولیں` : `Open ${methodLabel}`}
              </a>
            </div>

            {/* Merchant Account Copy Box */}
            {merchantNumber && (
              <div
                dir="ltr"
                className="rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-neutral-500 font-semibold">
                    {merchantName ? `${methodLabel} · ${merchantName}` : `${methodLabel} Account`}
                  </div>
                  <div className="font-mono text-sm font-black text-[#111214] truncate">
                    {merchantNumber}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyValue('merchant', merchantNumber)}
                  className="h-8 px-3 rounded-lg bg-[#111214] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {copiedKey === 'merchant' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            )}

            {/* How to pay */}
            <div className="pt-2 space-y-2.5">
              <h4 className="text-xs font-extrabold text-[#111214]">
                {isUr ? 'ادائیگی کیسے کریں' : 'How to pay'}
              </h4>
              <ol className="space-y-2 text-xs text-neutral-600">
                {(isUr
                  ? [
                      'QR کوڈ کو اپنے فون کی گیلری میں سیو کریں۔',
                      `${methodLabel} ایپ کھولیں، Scan QR پر ٹیپ کریں اور گیلری سے QR تصویر منتخب کریں۔`,
                      `رقم (${isCrypto ? `$${amount.toFixed(2)}` : formatPKR(amount)}) چیک کریں اور صرف ${payerNumber} سے پیمنٹ کریں۔`,
                      'ادائیگی کے بعد اسی پیج پر واپس آئیں اور نیچے Check payment result دبائیں۔',
                    ]
                  : [
                      'Tap the QR code to save it to your phone.',
                      `Open ${methodLabel}, tap Scan QR, and pick the saved image from your gallery.`,
                      `Check the amount (${isCrypto ? `$${amount.toFixed(2)}` : formatPKR(amount)}), then pay from ${payerNumber}.`,
                      'After paying, come back to this page and tap Check payment result.',
                    ]
                ).map((text, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-neutral-100 border border-neutral-200 text-[#111214] font-bold text-[11px] flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{text}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Important Warning Box */}
            <div className="rounded-xl bg-[#FFF5F5] border border-[#FECACA] p-3.5 space-y-1.5 text-xs text-[#991B1B]">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {isUr ? 'اہم ہدایات' : 'Important'}
              </div>
              <ul className="list-disc pl-4 space-y-1 text-[11px] leading-relaxed">
                <li>
                  {isUr
                    ? `صرف ${methodLabel} ایپ استعمال کریں۔`
                    : `Use the ${methodLabel} app only.`}
                </li>
                <li>
                  {isUr
                    ? 'بالکل درست رقم بھیجیں، رقم تبدیل نہ کریں۔'
                    : 'Send the exact amount shown above. Do not change it.'}
                </li>
                <li>
                  {isUr
                    ? 'یہ آرڈر ایک بار کے لیے ہے۔ دوبارہ ادائیگی نہ کریں۔'
                    : 'This order is valid once. Already paid? Do not pay again.'}
                </li>
              </ul>
            </div>

            {/* Check payment result */}
            <div className="pt-1 text-center space-y-2">
              <div className="text-xs font-semibold text-neutral-600 inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                {isUr ? 'ادائیگی کا انتظار ہے...' : 'Waiting for payment...'}
              </div>
              {checkMessage && (
                <p className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                  {checkMessage}
                </p>
              )}
              <button
                type="button"
                disabled={checking}
                onClick={onCheckResult}
                className="w-full h-11 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-[#92400E] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {checking && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {isUr ? 'ادائیگی کا نتیجہ چیک کریں' : 'Check payment result'}
              </button>
            </div>
          </div>
        )}

        {/* Footer Security Note */}
        <div className="text-center text-[11px] text-neutral-400 inline-flex items-center justify-center gap-1.5 w-full">
          <Lock className="w-3 h-3" />
          <span>{isUr ? 'ادائیگیاں محفوظ طریقے سے پروسیس ہوتی ہیں۔' : 'Payments are processed securely.'}</span>
        </div>
      </div>
    </div>
  );
}
