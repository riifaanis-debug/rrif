import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Button } from './Shared';
import { User, Phone, CreditCard, ArrowRight, Loader2, AlertCircle, Lock, UserPlus, LogIn } from 'lucide-react';
import Logo from './Logo';

interface AuthPageProps {
  onClose: () => void;
}

const AuthPage: React.FC<AuthPageProps> = ({ onClose }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [isAdminLogin, setIsAdminLogin] = useState(false);
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [formData, setFormData] = useState({
    fullName: '',
    nationalId: '',
    mobile: '',
    email: '',
    password: '',
  });
  const [otp, setOtp] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  
  const { login: authLogin } = useAuth();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError('');
  };

  const validateInput = () => {
    if (formData.nationalId.length !== 10) return "رقم الهوية يجب أن يتكون من 10 أرقام";
    if (!formData.mobile.startsWith('05') || formData.mobile.length !== 10) return "رقم الجوال يجب أن يبدأ بـ 05 ويتكون من 10 أرقام";
    return null;
  };

  const onlyNumbers = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!/[0-9]/.test(e.key) && e.key !== 'Backspace' && e.key !== 'Tab' && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Delete') {
      e.preventDefault();
    }
  };

  const handleInitialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!isAdminLogin) {
      const validationError = validateInput();
      if (validationError) {
        setError(validationError);
        return;
      }
    }

    setIsLoading(true);
    setError('');
    setInfoMessage('');

    if (isAdminLogin) {
      try {
        const response = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: formData.email, password: formData.password })
        });

        const data = await response.json();

        if (response.ok) {
          authLogin({
            token: data.token,
            user: data.user
          });
          onClose();
        } else {
          setError(data.message || "فشل تسجيل الدخول كمسؤول");
        }
      } catch (err) {
        setError("حدث خطأ في الاتصال بالخادم");
      } finally {
        setIsLoading(false);
      }
      return;
    }

    try {
      // 1. Check if user exists via backend
      const checkRes = await fetch(`/api/auth/check-user/${formData.nationalId}`);
      const { exists } = await checkRes.json();

      if (!isLogin && exists) {
        setError("هذا المستخدم مسجل مسبقاً، الرجاء تسجيل الدخول.");
        setIsLoading(false);
        return;
      }

      if (isLogin && !exists) {
        setError("لا يوجد حساب بهذا الرقم، يرجى التسجيل أولاً.");
        setIsLoading(false);
        return;
      }

      // 2. Call real API to send OTP
      const response = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: formData.mobile })
      });

      const data = await response.json();

      if (response.ok) {
        // Use 1463 as the hardcoded OTP
        const defaultOtp = "1463";
        setGeneratedOtp(defaultOtp);
        if (data.mock && data.message) {
          setInfoMessage(data.message);
        }
        console.log(`[OTP MODE] Code set to: ${defaultOtp}`);
        setStep('otp');
      } else {
        setError(data.message || "فشل إرسال رمز التحقق. يرجى التأكد من صحة الرقم أو المحاولة مرة أخرى لاحقاً. إذا استمرت المشكلة، يمكنك التواصل معنا عبر الواتساب: 966125911227");
      }
    } catch (err) {
      setError("حدث خطأ في الاتصال بالخادم");
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      // 1. Verify OTP via API
      const verifyResponse = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: formData.mobile, code: otp })
      });

      const verifyData = await verifyResponse.json();

      if (!verifyResponse.ok && !verifyData.mock) {
        setError(verifyData.message || "رمز التحقق غير صحيح");
        setIsLoading(false);
        return;
      }

      // 2. Proceed with Login/Registration logic via backend
      const loginResponse = await fetch('/api/auth/otp-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nationalId: formData.nationalId,
          mobile: formData.mobile,
          fullName: formData.fullName,
          isRegistration: !isLogin
        })
      });

      const loginData = await loginResponse.json();

      if (!loginResponse.ok) {
        setError(loginData.message || "فشل تسجيل الدخول");
        setIsLoading(false);
        return;
      }

      const userToLogin = loginData.user;
      const token = loginData.token;

      if (userToLogin) {
        authLogin({
          token: token,
          user: userToLogin
        });
        
        // Keep local storage for extra fields if needed, but primary auth is now backend
        const storageKey = `user_${formData.nationalId}`;
        localStorage.setItem(storageKey, JSON.stringify(userToLogin));
        localStorage.setItem('currentFile', JSON.stringify(userToLogin));
        onClose();
      }
    } catch (err) {
      setError("حدث خطأ أثناء معالجة الطلب");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={onClose} />
      
      <div className="relative w-full max-w-[320px] bg-white dark:bg-[#12031a] rounded-[24px] shadow-2xl overflow-hidden border border-gold/20 animate-in zoom-in-95 duration-300">
        <div className="p-5">
          <div className="text-center mb-4">
            <Logo className="w-[120px] h-auto justify-center mb-2 mx-auto" />
            <h2 className="text-lg font-bold text-brand dark:text-white">
              {isAdminLogin 
                ? 'دخول المسؤول'
                : step === 'form' 
                  ? (isLogin ? 'تسجيل الدخول' : 'إنشاء حساب جديد')
                  : 'تأكيد رقم الجوال'
              }
            </h2>
            <p className="text-muted text-[11px] mt-1">
              {isAdminLogin
                ? 'مرحباً بك في لوحة تحكم الإدارة'
                : step === 'form'
                  ? (isLogin ? 'مرحباً بك مجدداً في ريفانس المالية' : 'انضم إلينا لتحقيق استقرارك المالي')
                  : 'الرجاء ادخال رمز التحقق المستلم من قبل ريفانس المالية'
              }
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-xl flex items-center gap-2 text-red-600 dark:text-red-400 text-xs">
              <AlertCircle size={16} />
              <div className="flex-1">{error}</div>
            </div>
          )}

          {step === 'form' ? (
            <form onSubmit={handleInitialSubmit} className="space-y-3">
              {isAdminLogin ? (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-brand dark:text-gold/80 px-1">البريد الإلكتروني</label>
                    <div className="relative group">
                      <LogIn className="absolute right-3 top-1/2 -translate-y-1/2 text-muted group-focus-within:text-gold transition-colors" size={18} />
                      <input
                        type="email"
                        name="email"
                        required
                        value={formData.email}
                        onChange={handleChange}
                        className="w-full bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 rounded-xl py-2.5 pr-10 pl-4 text-sm focus:border-gold outline-none transition-all dark:text-white"
                        placeholder="admin@rifans.sa"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-brand dark:text-gold/80 px-1">كلمة المرور</label>
                    <div className="relative group">
                      <Lock className="absolute right-3 top-1/2 -translate-y-1/2 text-muted group-focus-within:text-gold transition-colors" size={18} />
                      <input
                        type="password"
                        name="password"
                        required
                        value={formData.password}
                        onChange={handleChange}
                        className="w-full bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 rounded-xl py-2.5 pr-10 pl-4 text-sm focus:border-gold outline-none transition-all dark:text-white"
                        placeholder="••••••••"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-brand dark:text-gold/80 px-1">رقم الهوية الوطنية</label>
                    <div className="relative group">
                      <CreditCard className="absolute right-3 top-1/2 -translate-y-1/2 text-muted group-focus-within:text-gold transition-colors" size={18} />
                      <input
                        type="text"
                        name="nationalId"
                        inputMode="numeric"
                        required
                        value={formData.nationalId}
                        onChange={handleChange}
                        onKeyDown={onlyNumbers}
                        maxLength={10}
                        className="w-full bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 rounded-xl py-2.5 pr-10 pl-4 text-sm focus:border-gold outline-none transition-all dark:text-white"
                        placeholder="10 أرقام"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-brand dark:text-gold/80 px-1">رقم الجوال</label>
                    <div className="relative group">
                      <Phone className="absolute right-3 top-1/2 -translate-y-1/2 text-muted group-focus-within:text-gold transition-colors" size={18} />
                      <input
                        type="tel"
                        name="mobile"
                        inputMode="numeric"
                        required
                        value={formData.mobile}
                        onChange={handleChange}
                        onKeyDown={onlyNumbers}
                        maxLength={10}
                        className="w-full bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 rounded-xl py-2.5 pr-10 pl-4 text-sm focus:border-gold outline-none transition-all dark:text-white text-left dir-ltr"
                        placeholder="05xxxxxxxx"
                      />
                    </div>
                  </div>
                </>
              )}

              <Button 
                type="submit" 
                className="w-full py-2.5 mt-3 text-sm gap-2"
                disabled={isLoading}
              >
                {isLoading ? (
                  <Loader2 className="animate-spin mx-auto" size={20} />
                ) : (
                  <>
                    {isAdminLogin ? 'تسجيل الدخول كمسؤول' : 'تسجيل الدخول'}
                    <ArrowRight size={18} className="rotate-180" />
                  </>
                )}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleOtpSubmit} className="space-y-6">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-brand dark:text-gold/80 px-1 text-center block">الرجاء ادخال رمز التحقق المستلم من قبل ريفانس المالية</label>
                <div className="relative group">
                  <Lock className="absolute right-3 top-1/2 -translate-y-1/2 text-muted group-focus-within:text-gold transition-colors" size={18} />
                  <input
                    type="number"
                    required
                    value={otp}
                    onChange={(e) => { setOtp(e.target.value); setError(''); }}
                    maxLength={4}
                    className="w-full bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 rounded-xl py-3 pr-10 pl-4 text-2xl text-center tracking-[1em] font-bold focus:border-gold outline-none transition-all dark:text-white"
                    placeholder="0000"
                  />
                </div>
              </div>

              <p className="text-xs text-center text-muted">
                لم يصلك الرمز؟ <button type="button" onClick={handleInitialSubmit} className="text-gold font-bold hover:underline">إعادة الإرسال</button>
              </p>

              <Button 
                type="submit" 
                className="w-full py-2.5 text-sm gap-2"
                disabled={isLoading}
              >
                {isLoading ? (
                  <Loader2 className="animate-spin mx-auto" size={20} />
                ) : (
                  <>
                    تأكيد الدخول
                    <LogIn size={18} />
                  </>
                )}
              </Button>

              <button 
                type="button" 
                onClick={() => { setStep('form'); setError(''); }}
                className="w-full text-sm text-muted hover:text-brand dark:hover:text-gold transition-colors"
              >
                العودة لتعديل البيانات
              </button>
            </form>
          )}

          <div className="mt-6 text-center space-y-2">
            {!isAdminLogin && (
              <button
                onClick={() => {
                  setIsLogin(!isLogin);
                  setStep('form');
                  setError('');
                }}
                className="text-sm text-brand dark:text-gold hover:underline font-medium block w-full"
              >
                {isLogin ? 'ليس لديك حساب؟ سجل الآن' : 'لديك حساب بالفعل؟ سجل دخولك'}
              </button>
            )}
            
            <button
              onClick={() => {
                setIsAdminLogin(!isAdminLogin);
                setStep('form');
                setError('');
              }}
              className="text-xs text-muted hover:text-gold transition-colors block w-full"
            >
              {isAdminLogin ? 'العودة لتسجيل دخول العملاء' : 'تسجيل دخول المسؤول'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
