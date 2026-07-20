import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { Layers } from 'lucide-react';
import axiosInstance from '../api/axiosInstance';
import MeshBackground from '../components/MeshBackground.jsx';
import Spinner from '../components/Spinner';

function Register() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validate = () => {
    const nextErrors = {};
    if (!formData.name.trim()) nextErrors.name = 'Name is required';
    if (!formData.email.trim()) nextErrors.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(formData.email)) nextErrors.email = 'Enter a valid email address';
    if (!formData.password) nextErrors.password = 'Password is required';
    else if (formData.password.length < 6) nextErrors.password = 'Password must be at least 6 characters';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    if (!validate()) return;
    setLoading(true);

    try {
      await axiosInstance.post('/auth/register', {
        name: formData.name.trim(),
        email: formData.email.trim(),
        password: formData.password,
      });
      navigate('/login');
    } catch (err) {
      setApiError(err.response?.data?.message || 'Registration failed. Please try again.');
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
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      navigate('/dashboard');
    } catch (err) {
      setApiError(err.response?.data?.message || 'Google sign-in failed. Please try again.');
    } finally {
      setLoading(false);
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
            Create account
          </h1>
          <p className="text-center text-sm text-slate-500">
            Start building beautiful forms today
          </p>
        </div>

        {apiError && (
          <div className="mb-5 rounded-xl border border-red-200/80 bg-red-50/70 px-4 py-3 text-sm text-red-700">
            {apiError}
          </div>
        )}

        <form onSubmit={handlePasswordSubmit} className="space-y-4" noValidate>
          <Field id="name" label="Full Name" type="text" placeholder="Alex Morgan" value={formData.name} onChange={handleChange} error={errors.name} />
          <Field id="email" label="Email" type="email" placeholder="alex@company.com" value={formData.email} onChange={handleChange} error={errors.email} />
          <Field id="password" label="Password" type="password" placeholder="********" value={formData.password} onChange={handleChange} error={errors.password} />
          <button
            type="submit"
            disabled={loading}
            className="btn-gradient flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
          >
            {loading ? <Spinner className="h-5 w-5 text-white animate-spin" /> : 'Create Account'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-white/40" />
          <span className="text-xs font-medium text-slate-400">OR</span>
          <div className="h-px flex-1 bg-white/40" />
        </div>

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

        <p className="mt-5 text-center text-sm text-slate-500">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-sky-600 transition-colors hover:text-sky-800">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

function Field({ id, label, error, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-sky-800">
        {label}
      </label>
      <input
        id={id}
        name={id}
        className="glass-input w-full rounded-xl px-4 py-3 text-sm text-sky-900 placeholder-sky-400"
        {...props}
      />
      {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
    </div>
  );
}

export default Register;
