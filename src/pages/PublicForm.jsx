import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Layers,
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import axiosInstance from '../api/axiosInstance';
import MeshBackground from '../components/MeshBackground.jsx';
import Spinner from '../components/Spinner';

const fontMapping = {
  Inter: "'Inter', sans-serif",
  Roboto: "'Roboto', sans-serif",
  Poppins: "'Poppins', sans-serif",
  Georgia: 'Georgia, serif',
  'Courier New': "'Courier New', Courier, monospace",
};

const fieldTypesWithTextInput = new Set(['text', 'email', 'number']);

function PublicForm() {
  const { id } = useParams();
  const [form, setForm] = useState(null);
  const [answers, setAnswers] = useState({});
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [is404, setIs404] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const fetchPublicForm = async () => {
    setLoading(true);
    setErrorMsg('');
    setIs404(false);
    try {
      const res = await axiosInstance.get(`/forms/${id}/public`);
      setForm(res.data);

      setAnswers(buildInitialAnswers(res.data.fields));
    } catch (err) {
      if (err.response?.status === 404) {
        setIs404(true);
        setErrorMsg('This form is not available or is unpublished.');
      } else {
        setErrorMsg(err.response?.data?.message || 'Failed to load form. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPublicForm();
  }, [id]);

  const sortedFields = useMemo(
    () => [...(form?.fields || [])].sort((a, b) => (a.order || 0) - (b.order || 0)),
    [form?.fields]
  );

  const theme = useMemo(() => {
    const primaryColor = form?.theme?.primaryColor || '#2563eb';
    const backgroundColor = form?.theme?.backgroundColor || '#f3f7fb';
    const fontFamily = fontMapping[form?.theme?.fontFamily] || form?.theme?.fontFamily || fontMapping.Inter;

    return {
      primaryColor,
      backgroundColor,
      fontFamily,
      primarySoft: hexToRgba(primaryColor, 0.12),
      primaryBorder: hexToRgba(primaryColor, 0.22),
    };
  }, [form]);

  const completion = useMemo(() => {
    if (!sortedFields.length) return { answered: 0, total: 0, percent: 0, required: 0 };

    const answered = sortedFields.filter((field) => hasAnswer(field, answers[field.fieldId])).length;
    const required = sortedFields.filter((field) => field.required).length;

    return {
      answered,
      total: sortedFields.length,
      percent: Math.round((answered / sortedFields.length) * 100),
      required,
    };
  }, [answers, sortedFields]);

  const handleInputChange = (fieldId, value) => {
    setAnswers((prev) => ({ ...prev, [fieldId]: value }));
    if (errors[fieldId]) {
      setErrors((prev) => ({ ...prev, [fieldId]: '' }));
    }
  };

  const handleCheckboxChange = (fieldId, option) => {
    const current = answers[fieldId] || [];
    const updated = current.includes(option)
      ? current.filter((item) => item !== option)
      : [...current, option];

    handleInputChange(fieldId, updated);
  };

  const validate = () => {
    const nextErrors = {};

    sortedFields.forEach((field) => {
      if (!field.required) return;

      if (!hasAnswer(field, answers[field.fieldId])) {
        nextErrors[field.fieldId] = 'Please complete this required field.';
      }
    });

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setErrorMsg('');

    try {
      if (form.isPaid) {
        if (!window.Razorpay) {
          toast.error('Razorpay SDK failed to load. Please refresh the page.');
          setSubmitting(false);
          return;
        }

        const orderRes = await axiosInstance.post(`/forms/${id}/create-order`);
        const { orderId, amount, currency, keyId } = orderRes.data;

        const options = {
          key: keyId,
          amount,
          currency,
          name: form.title,
          description: 'Form submission payment',
          order_id: orderId,
          handler: async (response) => {
            setSubmitting(true);
            try {
              await axiosInstance.post(`/forms/${id}/verify-payment`, {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                answers,
              });
              setSubmitted(true);
            } catch (err) {
              toast.error(err.response?.data?.message || 'Payment verification failed. Please try again.');
            } finally {
              setSubmitting(false);
            }
          },
          modal: {
            ondismiss: () => {
              setSubmitting(false);
              toast.error('Payment cancelled');
            },
          },
          prefill: {
            email: Object.values(answers).find((value) => typeof value === 'string' && value.includes('@')) || '',
          },
          theme: {
            color: theme.primaryColor,
          },
        };

        const razorpay = new window.Razorpay(options);
        razorpay.open();
      } else {
        await axiosInstance.post(`/forms/${id}/responses`, { answers });
        setSubmitted(true);
        setSubmitting(false);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit response. Please try again.');
      setSubmitting(false);
    }
  };

  const handleSubmitAnother = () => {
    setAnswers(buildInitialAnswers(sortedFields));
    setErrors({});
    setSubmitted(false);
  };

  if (loading) {
    return (
      <PublicShell theme={theme}>
        <section className="w-full max-w-xl rounded-[28px] border border-white/70 bg-white/85 p-8 text-center shadow-2xl shadow-slate-200/70 backdrop-blur-xl">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100">
            <Spinner className="h-7 w-7 animate-spin text-slate-700" />
          </div>
          <h1 className="text-lg font-semibold text-slate-950">Loading your form</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">Preparing the latest version for you.</p>
          <div className="mt-7 space-y-3">
            <div className="h-3 rounded-full bg-slate-100" />
            <div className="h-3 rounded-full bg-slate-100" />
            <div className="h-3 w-2/3 rounded-full bg-slate-100" />
          </div>
        </section>
      </PublicShell>
    );
  }

  if (errorMsg) {
    return (
      <PublicShell theme={theme}>
        <section className="w-full max-w-xl rounded-[28px] border border-white/70 bg-white/90 p-8 text-center shadow-2xl shadow-slate-200/70 backdrop-blur-xl sm:p-10">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <AlertCircle size={30} />
          </div>
          <h1 className="text-2xl font-bold text-slate-950">
            {is404 ? 'Form unavailable' : 'Could not load form'}
          </h1>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-slate-500">{errorMsg}</p>

          {!is404 && (
            <button
              type="button"
              onClick={fetchPublicForm}
              className="mt-7 inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-300 transition hover:-translate-y-0.5 focus:outline-none focus:ring-4"
              style={{ backgroundColor: theme.primaryColor, '--tw-ring-color': theme.primarySoft }}
            >
              <RefreshCw size={16} />
              Retry
            </button>
          )}
        </section>
      </PublicShell>
    );
  }

  if (submitted) {
    return (
      <PublicShell theme={theme}>
        <section className="w-full max-w-xl rounded-[28px] border border-white/70 bg-white/90 p-8 text-center shadow-2xl shadow-slate-200/70 backdrop-blur-xl sm:p-12">
          <div
            className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full"
            style={{ backgroundColor: theme.primarySoft, color: theme.primaryColor }}
          >
            <CheckCircle2 size={42} />
          </div>
          <h1 className="text-3xl font-bold text-slate-950">Response submitted</h1>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-slate-500">
            Thank you. Your response has been recorded successfully.
          </p>
          <button
            type="button"
            onClick={handleSubmitAnother}
            className="mt-8 inline-flex items-center justify-center rounded-xl px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-300 transition hover:-translate-y-0.5 focus:outline-none focus:ring-4"
            style={{ backgroundColor: theme.primaryColor, '--tw-ring-color': theme.primarySoft }}
          >
            Submit another response
          </button>
        </section>
      </PublicShell>
    );
  }

  return (
    <PublicShell theme={theme}>
      <main className="grid w-full max-w-6xl gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <aside className="rounded-[28px] border border-white/70 bg-white/80 p-6 shadow-xl shadow-slate-200/60 backdrop-blur-xl lg:sticky lg:top-8 lg:self-start">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600">
            <Layers size={14} style={{ color: theme.primaryColor }} />
            FormBuilder
          </div>

          <h1 className="mt-6 text-3xl font-bold leading-tight text-slate-950 sm:text-4xl">
            {form.title}
          </h1>

          {form.description && (
            <p className="mt-4 text-sm leading-6 text-slate-600">{form.description}</p>
          )}

          <div className="mt-7 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-4 text-sm">
              <span className="font-semibold text-slate-800">Completion</span>
              <span className="font-semibold" style={{ color: theme.primaryColor }}>
                {completion.percent}%
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${completion.percent}%`, backgroundColor: theme.primaryColor }}
              />
            </div>
            <p className="mt-3 text-xs leading-5 text-slate-500">
              {completion.answered} of {completion.total} fields answered
              {completion.required > 0 ? `, ${completion.required} required` : ''}
            </p>
          </div>

          <div
            className="mt-4 flex items-start gap-3 rounded-2xl border p-4 text-sm"
            style={{ backgroundColor: theme.primarySoft, borderColor: theme.primaryBorder }}
          >
            <ShieldCheck className="mt-0.5 shrink-0" size={18} style={{ color: theme.primaryColor }} />
            <p className="leading-5 text-slate-700">Your information is submitted securely.</p>
          </div>
        </aside>

        <section className="rounded-[28px] border border-white/70 bg-white/90 p-5 shadow-2xl shadow-slate-200/70 backdrop-blur-xl sm:p-8">
          {form.isPaid && (
            <div className="mb-6 flex items-start gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-amber-700">
                <CreditCard size={20} />
              </div>
              <div>
                <p className="font-semibold">Payment required</p>
                <p className="mt-1 text-sm leading-5 text-amber-800">
                  This form requires a payment of Rs. {form.price} before your response is submitted.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {sortedFields.map((field, index) => (
              <FieldRenderer
                key={field.fieldId}
                field={field}
                index={index}
                value={answers[field.fieldId]}
                error={errors[field.fieldId]}
                theme={theme}
                onInputChange={handleInputChange}
                onCheckboxChange={handleCheckboxChange}
              />
            ))}

            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-slate-300 transition hover:-translate-y-0.5 focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0 sm:text-base"
                style={{ backgroundColor: theme.primaryColor, '--tw-ring-color': theme.primarySoft }}
              >
                {submitting ? (
                  <>
                    <Spinner className="h-5 w-5 animate-spin text-white" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Send size={18} />
                    {form.isPaid ? `Pay Rs. ${form.price} and submit` : 'Submit response'}
                  </>
                )}
              </button>

              <p className="mt-4 text-center text-xs leading-5 text-slate-400">
                Powered by FormBuilder
              </p>
            </div>
          </form>
        </section>
      </main>
    </PublicShell>
  );
}

function PublicShell({ children, theme }) {
  return (
    <div
      className="relative min-h-screen overflow-hidden px-4 py-8 sm:px-6 lg:px-8"
      style={{
        backgroundColor: theme?.backgroundColor || '#f3f7fb',
        fontFamily: theme?.fontFamily || fontMapping.Inter,
      }}
    >
      <MeshBackground />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.86),transparent_32%),radial-gradient(circle_at_bottom_right,rgba(255,255,255,0.68),transparent_34%)]" />
      <div className="relative z-10 flex min-h-[calc(100vh-4rem)] items-center justify-center">
        {children}
      </div>
    </div>
  );
}

function FieldRenderer({ field, index, value, error, theme, onInputChange, onCheckboxChange }) {
  const errorId = `${field.fieldId}-error`;
  const labelId = `${field.fieldId}-label`;
  const hasOptions = field.type === 'checkbox' || field.type === 'radio';

  return (
    <fieldset
      className="rounded-2xl border bg-white p-4 transition focus-within:shadow-lg focus-within:shadow-slate-200/70 sm:p-5"
      style={{
        borderColor: error ? '#fecaca' : '#e2e8f0',
        boxShadow: error ? '0 0 0 1px rgba(239, 68, 68, 0.18)' : undefined,
      }}
    >
      <div className="mb-3 flex items-start gap-3">
        <span
          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold"
          style={{ backgroundColor: theme.primarySoft, color: theme.primaryColor }}
        >
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <legend id={labelId} className="text-sm font-bold leading-6 text-slate-950">
            {field.label}
            {field.required && (
              <span className="ml-1 font-bold" style={{ color: theme.primaryColor }}>
                *
              </span>
            )}
          </legend>
          {field.placeholder && hasOptions && (
            <p className="mt-1 text-xs leading-5 text-slate-500">{field.placeholder}</p>
          )}
        </div>
      </div>

      {fieldTypesWithTextInput.has(field.type) && (
        <input
          type={field.type}
          placeholder={field.placeholder || ''}
          value={value || ''}
          onChange={(e) => onInputChange(field.fieldId, e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          aria-labelledby={labelId}
          aria-required={field.required}
          required={field.required}
          className={inputClassName}
          style={{ '--tw-ring-color': theme.primarySoft }}
        />
      )}

      {field.type === 'textarea' && (
        <textarea
          rows={5}
          placeholder={field.placeholder || ''}
          value={value || ''}
          onChange={(e) => onInputChange(field.fieldId, e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          aria-labelledby={labelId}
          aria-required={field.required}
          required={field.required}
          className={`${inputClassName} resize-y`}
          style={{ '--tw-ring-color': theme.primarySoft }}
        />
      )}

      {field.type === 'date' && (
        <input
          type="date"
          value={value || ''}
          onChange={(e) => onInputChange(field.fieldId, e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          aria-labelledby={labelId}
          aria-required={field.required}
          required={field.required}
          className={`${inputClassName} sm:max-w-xs`}
          style={{ '--tw-ring-color': theme.primarySoft }}
        />
      )}

      {field.type === 'dropdown' && (
        <select
          value={value || ''}
          onChange={(e) => onInputChange(field.fieldId, e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          aria-labelledby={labelId}
          aria-required={field.required}
          required={field.required}
          className={inputClassName}
          style={{ '--tw-ring-color': theme.primarySoft }}
        >
          <option value="">Select an option</option>
          {(field.options || []).map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      )}

      {field.type === 'checkbox' && (
        <div className="grid gap-2 sm:grid-cols-2">
          {(field.options || []).map((option) => {
            const checked = (value || []).includes(option);

            return (
              <label
                key={option}
                className="flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-sm font-medium transition hover:bg-slate-50"
                style={{
                  borderColor: checked ? theme.primaryBorder : '#e2e8f0',
                  backgroundColor: checked ? theme.primarySoft : '#ffffff',
                  color: checked ? '#0f172a' : '#334155',
                }}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onCheckboxChange(field.fieldId, option)}
                  className="h-4 w-4 rounded border-slate-300"
                  style={{ accentColor: theme.primaryColor }}
                  aria-required={field.required}
                />
                <span>{option}</span>
              </label>
            );
          })}
        </div>
      )}

      {field.type === 'radio' && (
        <div className="grid gap-2 sm:grid-cols-2">
          {(field.options || []).map((option) => {
            const checked = value === option;

            return (
              <label
                key={option}
                className="flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-sm font-medium transition hover:bg-slate-50"
                style={{
                  borderColor: checked ? theme.primaryBorder : '#e2e8f0',
                  backgroundColor: checked ? theme.primarySoft : '#ffffff',
                  color: checked ? '#0f172a' : '#334155',
                }}
              >
                <input
                  type="radio"
                  name={field.fieldId}
                  value={option}
                  checked={checked}
                  onChange={() => onInputChange(field.fieldId, option)}
                  className="h-4 w-4 border-slate-300"
                  style={{ accentColor: theme.primaryColor }}
                  aria-required={field.required}
                />
                <span>{option}</span>
              </label>
            );
          })}
        </div>
      )}

      {error && (
        <p id={errorId} className="mt-3 flex items-center gap-2 text-xs font-semibold text-red-600">
          <AlertCircle size={14} />
          {error}
        </p>
      )}
    </fieldset>
  );
}

function hasAnswer(field, value) {
  if (field.type === 'checkbox') return Array.isArray(value) && value.length > 0;
  return value !== undefined && value !== null && String(value).trim() !== '';
}

function buildInitialAnswers(fields = []) {
  return fields.reduce((initialAnswers, field) => {
    initialAnswers[field.fieldId] = field.type === 'checkbox' ? [] : '';
    return initialAnswers;
  }, {});
}

function hexToRgba(hex, alpha) {
  if (!hex || typeof hex !== 'string') return `rgba(37, 99, 235, ${alpha})`;

  const normalized = hex.replace('#', '');
  if (![3, 6].includes(normalized.length)) return `rgba(37, 99, 235, ${alpha})`;

  const expanded = normalized.length === 3
    ? normalized.split('').map((char) => `${char}${char}`).join('')
    : normalized;

  const value = Number.parseInt(expanded, 16);
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;

  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

const inputClassName = [
  'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-950 shadow-sm',
  'placeholder:text-slate-400 focus:border-transparent focus:outline-none focus:ring-4',
].join(' ');

export default PublicForm;
