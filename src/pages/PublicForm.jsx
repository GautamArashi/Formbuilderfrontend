import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Check, Layers, Send } from 'lucide-react';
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
      const initialAnswers = {};
      res.data.fields.forEach((field) => {
        initialAnswers[field.fieldId] = field.type === 'checkbox' ? [] : '';
      });
      setAnswers(initialAnswers);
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
    form.fields.forEach((field) => {
      if (!field.required) return;
      const value = answers[field.fieldId];
      if (field.type === 'checkbox') {
        if (!value || value.length === 0) nextErrors[field.fieldId] = 'This field is required';
      } else if (value === undefined || value === null || String(value).trim() === '') {
        nextErrors[field.fieldId] = 'This field is required';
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
            color: form.theme?.primaryColor || '#0ea5e9',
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

  if (loading) {
    return (
      <PublicShell>
        <div className="glass flex flex-col items-center gap-3 rounded-2xl p-8">
          <Spinner className="h-8 w-8 text-sky-700 animate-spin" />
          <span className="text-sm font-medium text-slate-500">Loading form...</span>
        </div>
      </PublicShell>
    );
  }

  if (errorMsg) {
    return (
      <PublicShell>
        <div className="glass max-w-lg rounded-3xl p-10 text-center">
          <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50/70 text-red-600">
            <Layers size={28} />
          </div>
          <h2 className="display-font mb-2 text-xl font-bold text-sky-900">
            {is404 ? 'Form Unavailable' : 'Error Loading Form'}
          </h2>
          <p className="mb-6 text-sm text-slate-500">{errorMsg}</p>
          {!is404 && (
            <button type="button" onClick={fetchPublicForm} className="btn-gradient rounded-xl px-5 py-2.5 text-sm font-semibold text-white">
              Retry
            </button>
          )}
        </div>
      </PublicShell>
    );
  }

  const primaryColor = form?.theme?.primaryColor || '#0ea5e9';
  const backgroundColor = form?.theme?.backgroundColor || '#e0f2fe';
  const fontFamily = fontMapping[form?.theme?.fontFamily] || form?.theme?.fontFamily || fontMapping.Inter;

  if (submitted) {
    return (
      <PublicShell style={{ backgroundColor, fontFamily }}>
        <div className="glass fade-in max-w-[560px] rounded-3xl p-10 text-center sm:p-12">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full border-2 border-emerald-300/70 bg-emerald-100/60">
            <Check size={36} className="text-emerald-500" />
          </div>
          <h2 className="display-font mb-3 text-2xl font-bold text-sky-900">Thank you!</h2>
          <p className="mb-6 text-sm text-slate-500">Your response has been recorded. We appreciate your feedback.</p>
          <button type="button" onClick={() => setSubmitted(false)} className="btn-gradient rounded-xl px-6 py-2.5 text-sm font-semibold text-white">
            Submit Another
          </button>
        </div>
      </PublicShell>
    );
  }

  return (
    <PublicShell style={{ backgroundColor, fontFamily }}>
      <div className="w-full max-w-[560px] fade-in">
        <div className="mb-6 text-center">
          <div className="glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-sky-700">
            <Layers size={12} />
            FormBuilder
          </div>
        </div>

        <div className="glass rounded-3xl p-6 sm:p-8">
          <div className="mb-8">
            <h1 className="display-font mb-2 text-2xl font-bold text-sky-900">
              {form.title}
            </h1>
            {form.description && (
              <p className="text-sm leading-relaxed text-slate-500">{form.description}</p>
            )}
          </div>

          {form.isPaid && (
            <div className="mb-5 rounded-xl border border-amber-200/70 bg-amber-100/50 p-4 text-sm font-medium text-amber-800">
              This form requires a payment of Rs. {form.price} to submit.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {[...form.fields].sort((a, b) => (a.order || 0) - (b.order || 0)).map((field) => (
              <FieldRenderer
                key={field.fieldId}
                field={field}
                value={answers[field.fieldId]}
                error={errors[field.fieldId]}
                primaryColor={primaryColor}
                onInputChange={handleInputChange}
                onCheckboxChange={handleCheckboxChange}
              />
            ))}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl py-3.5 font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-70"
              style={{ background: primaryColor }}
            >
              {submitting ? (
                <Spinner className="h-5 w-5 text-white animate-spin" />
              ) : (
                <>
                  <Send size={16} />
                  {form.isPaid ? `Pay and Submit (Rs. ${form.price})` : 'Submit Response'}
                </>
              )}
            </button>
          </form>
        </div>

        <div className="mt-4 text-center">
          <span className="text-xs text-slate-400">Powered by FormBuilder</span>
        </div>
      </div>
    </PublicShell>
  );
}

function PublicShell({ children, style }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12" style={style}>
      <MeshBackground />
      {children}
    </div>
  );
}

function FieldRenderer({ field, value, error, primaryColor, onInputChange, onCheckboxChange }) {
  return (
    <div>
      <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-sky-800">
        {field.label}
        {field.required && <span style={{ color: primaryColor }}>*</span>}
      </label>

      {(field.type === 'text' || field.type === 'email' || field.type === 'number') && (
        <input
          type={field.type}
          placeholder={field.placeholder || ''}
          value={value || ''}
          onChange={(e) => onInputChange(field.fieldId, e.target.value)}
          className="glass-input w-full rounded-xl px-4 py-3 text-sm text-sky-900 placeholder-sky-300"
        />
      )}

      {field.type === 'textarea' && (
        <textarea
          rows={4}
          placeholder={field.placeholder || ''}
          value={value || ''}
          onChange={(e) => onInputChange(field.fieldId, e.target.value)}
          className="glass-input w-full resize-none rounded-xl px-4 py-3 text-sm text-sky-900 placeholder-sky-300"
        />
      )}

      {field.type === 'date' && (
        <input
          type="date"
          value={value || ''}
          onChange={(e) => onInputChange(field.fieldId, e.target.value)}
          className="glass-input w-full rounded-xl px-4 py-3 text-sm text-sky-900 sm:max-w-xs"
        />
      )}

      {field.type === 'dropdown' && (
        <select
          value={value || ''}
          onChange={(e) => onInputChange(field.fieldId, e.target.value)}
          className="glass-input w-full rounded-xl px-4 py-3 text-sm text-sky-900"
        >
          <option value="">Select an option</option>
          {(field.options || []).map((option, index) => <option key={index} value={option}>{option}</option>)}
        </select>
      )}

      {field.type === 'checkbox' && (
        <div className="mt-2 space-y-2">
          {(field.options || []).map((option, index) => (
            <label key={index} className="glass flex cursor-pointer items-center gap-3 rounded-xl px-4 py-2.5 text-sm text-sky-700">
              <input
                type="checkbox"
                checked={(value || []).includes(option)}
                onChange={() => onCheckboxChange(field.fieldId, option)}
                className="h-4 w-4 rounded border-sky-300"
              />
              {option}
            </label>
          ))}
        </div>
      )}

      {field.type === 'radio' && (
        <div className="mt-2 space-y-2">
          {(field.options || []).map((option, index) => (
            <label key={index} className="glass flex cursor-pointer items-center gap-3 rounded-xl px-4 py-2.5 text-sm text-sky-700">
              <input
                type="radio"
                name={field.fieldId}
                value={option}
                checked={value === option}
                onChange={() => onInputChange(field.fieldId, option)}
                className="h-4 w-4 border-sky-300"
              />
              {option}
            </label>
          ))}
        </div>
      )}

      {error && <p className="mt-2 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}

export default PublicForm;
