import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { Layers } from 'lucide-react';
import axiosInstance from '../api/axiosInstance';
import MeshBackground from '../components/MeshBackground.jsx';
import Spinner from '../components/Spinner';

function Login() {
  const navigate = useNavigate();
  const [loginMode, setLoginMode] = useState('password');
  const [otpStep, setOtpStep] = useState(1);
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [otpEmail, setOtpEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    let timer;
    if (resendCooldown > 0) {
      timer = setInterval(() => setResendCooldown((prev) => prev - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const storeSession = (data) => {
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    navigate('/dashboard');
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validatePasswordMode = () => {
    const nextErrors = {};
    if (!formData.email.trim()) nextErrors.email = 'Email is required';
    if (!formData.password) nextErrors.password = 'Password is required';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    if (!validatePasswordMode()) return;
    setLoading(true);

    try {
      const res = await axiosInstance.post('/auth/login', {
        email: formData.email.trim(),
        password: formData.password,
      });
      storeSession(res.data);
    } catch (err) {
      setApiError(err.response?.data?.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setApiError('');
    setLoading(true);
    try {
      const res = await axiosInstance.post('/auth/google', {
        credential: credentialResponse.credential,
      });
      storeSession(res.data);
    } catch (err) {
      setApiError(err.response?.data?.message || 'Google sign-in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtpSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    setErrors({});
    if (!otpEmail.trim()) {
      setErrors({ otpEmail: 'Email is required' });
      return;
    }

    setOtpLoading(true);
    try {
      await axiosInstance.post('/auth/send-otp', { email: otpEmail.trim() });
      setOtpStep(2);
      setResendCooldown(60);
    } catch (err) {
      setApiError(err.response?.data?.message || 'Failed to send code. Please try again.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtpSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    setErrors({});
    if (!otpCode.trim()) {
      setErrors({ otpCode: 'Verification code is required' });
      return;
    }
    if (otpCode.trim().length !== 6) {
      setErrors({ otpCode: 'Verification code must be 6 digits' });
      return;
    }

    setOtpLoading(true);
    try {
      const res = await axiosInstance.post('/auth/verify-otp', {
        email: otpEmail.trim(),
        code: otpCode.trim(),
      });
      storeSession(res.data);
    } catch (err) {
      setApiError(err.response?.data?.message || 'Invalid or expired code');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0) return;
    setApiError('');
    setOtpLoading(true);
    try {
      await axiosInstance.post('/auth/send-otp', { email: otpEmail.trim() });
      setResendCooldown(60);
    } catch (err) {
      setApiError(err.response?.data?.message || 'Failed to resend code. Please try again.');
    } finally {
      setOtpLoading(false);
    }
  };

  const toggleMode = () => {
    setApiError('');
    setErrors({});
    if (loginMode === 'password') {
      setLoginMode('otp');
      setOtpStep(1);
      setOtpEmail(formData.email);
    } else {
      setLoginMode('password');
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <MeshBackground />
      <div className="glass fade-in w-full max-w-[420px] rounded-3xl p-8 sm:p-10">
        <div className="mb-8 flex flex-col items-center">
          <div className="btn-gradient mb-4 flex h-14 w-14 items-center justify-center rounded-2xl shadow-lg">
            <Layers size={26} className="text-white" />
          </div>
          <h1 className="display-font mb-1 text-2xl font-bold text-sky-900">
            {loginMode === 'password' ? 'Welcome back' : 'Sign in with Code'}
          </h1>
          <p className="text-center text-sm text-slate-500">
            {loginMode === 'password'
              ? 'Sign in to manage your forms and responses'
              : otpStep === 1
                ? 'Enter your email to receive a verification code'
                : `Enter the 6-digit code sent to ${otpEmail}`}
          </p>
        </div>

        {apiError && (
          <div className="mb-5 rounded-xl border border-red-200/80 bg-red-50/70 px-4 py-3 text-sm text-red-700">
            {apiError}
          </div>
        )}

        {loginMode === 'password' && (
          <>
            <form onSubmit={handlePasswordSubmit} className="space-y-4" noValidate>
              <Field
                id="email"
                label="Email"
                type="email"
                placeholder="abc@gmail.com"
                value={formData.email}
                onChange={handleChange}
                error={errors.email}
              />
              <Field
                id="password"
                label="Password"
                type="password"
                placeholder="********"
                value={formData.password}
                onChange={handleChange}
                error={errors.password}
              />
              <div className="flex justify-end">
                <button type="button" className="text-xs text-sky-600 transition-colors hover:text-sky-800">
                  Forgot password?
                </button>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="btn-gradient flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? <Spinner className="h-5 w-5 text-white animate-spin" /> : 'Sign In'}
              </button>
            </form>

            <Divider />

            <div className="mb-3 flex justify-center rounded-xl overflow-hidden border border-white/40">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={() => setApiError('Google sign-in was unsuccessful. Please try again.')}
                useOneTap
                theme="outline"
                size="large"
                shape="rectangular"
                text="continue_with"
                logo_alignment="left"
                width="356"
              />
            </div>

            <button
              type="button"
              onClick={toggleMode}
              className="w-full py-1 text-center text-sm text-sky-600 transition-colors hover:text-sky-800"
            >
              Sign in with Email Code instead
            </button>
          </>
        )}

        {loginMode === 'otp' && (
          <div className="space-y-5">
            {otpStep === 1 ? (
              <form onSubmit={handleSendOtpSubmit} className="space-y-4">
                <Field
                  id="otpEmail"
                  label="Email Address"
                  type="email"
                  placeholder="abc@gmail.com"
                  value={otpEmail}
                  onChange={(e) => setOtpEmail(e.target.value)}
                  error={errors.otpEmail}
                />
                <button
                  type="submit"
                  disabled={otpLoading}
                  className="btn-gradient flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {otpLoading ? <Spinner className="h-5 w-5 text-white animate-spin" /> : 'Send Code'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtpSubmit} className="space-y-4">
                <Field
                  id="otpCode"
                  label="Verification Code"
                  type="text"
                  placeholder="123456"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  error={errors.otpCode}
                  maxLength={6}
                  centered
                />
                <button
                  type="submit"
                  disabled={otpLoading}
                  className="btn-gradient flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {otpLoading ? <Spinner className="h-5 w-5 text-white animate-spin" /> : 'Verify and Sign In'}
                </button>
                <div className="text-center text-sm">
                  {resendCooldown > 0 ? (
                    <span className="text-slate-400">Resend code in {resendCooldown}s</span>
                  ) : (
                    <button type="button" onClick={handleResendOtp} className="font-medium text-sky-700 hover:text-sky-900">
                      Resend code
                    </button>
                  )}
                </div>
              </form>
            )}

            <button type="button" onClick={toggleMode} className="w-full text-sm text-sky-600 hover:text-sky-800">
              Back to standard login
            </button>
          </div>
        )}

        <p className="mt-5 text-center text-sm text-slate-500">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-semibold text-sky-600 transition-colors hover:text-sky-800">
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}

function Field({ id, label, error, centered = false, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-sky-800">
        {label}
      </label>
      <input
        id={id}
        name={id}
        className={`glass-input w-full rounded-xl px-4 py-3 text-sm text-sky-900 placeholder-sky-400 ${centered ? 'text-center text-lg font-semibold tracking-widest' : ''}`}
        {...props}
      />
      {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
    </div>
  );
}

function Divider() {
  return (
    <div className="my-5 flex items-center gap-3">
      <div className="h-px flex-1 bg-white/40" />
      <span className="text-xs font-medium text-slate-400">OR</span>
      <div className="h-px flex-1 bg-white/40" />
    </div>
  );
}

export default Login;
