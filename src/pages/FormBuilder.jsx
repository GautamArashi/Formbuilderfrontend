import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { QRCodeSVG } from 'qrcode.react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  AlignLeft,
  Calendar,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  Circle,
  Copy,
  Download,
  Eye,
  FileText,
  Globe,
  Hash,
  Mail,
  Plus,
  Save,
  Search,
  Share2,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import axiosInstance from '../api/axiosInstance';
import MeshBackground from '../components/MeshBackground.jsx';
import Spinner from '../components/Spinner';
import socket from '../api/socket';

const FIELD_TYPES = [
  { type: 'text', label: 'Text', icon: Type },
  { type: 'email', label: 'Email', icon: Mail },
  { type: 'number', label: 'Number', icon: Hash },
  { type: 'dropdown', label: 'Dropdown', icon: ChevronDown },
  { type: 'checkbox', label: 'Checkbox', icon: CheckSquare },
  { type: 'radio', label: 'Radio', icon: Circle },
  { type: 'date', label: 'Date', icon: Calendar },
  { type: 'textarea', label: 'Textarea', icon: AlignLeft },
];

const OPTION_TYPES = ['dropdown', 'checkbox', 'radio'];
const SWATCHES = ['#0EA5E9', '#8B5CF6', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#1E293B', '#6366F1'];
const BG_SWATCHES = ['#E0F2FE', '#FFFFFF', '#F8FAFC', '#F1F5F9', '#FAF5FF', '#ECFEFF', '#FFFBEB', '#FDF2F8'];
const FONTS = ['Inter', 'Poppins', 'Roboto', 'Georgia', 'Courier New'];
const PIE_COLORS = ['#0EA5E9', '#38BDF8'];

function FormBuilder() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('build');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [fields, setFields] = useState([]);
  const [isPublished, setIsPublished] = useState(false);
  const [theme, setTheme] = useState({
    primaryColor: '#0EA5E9',
    backgroundColor: '#E0F2FE',
    fontFamily: 'Inter',
  });
  const [isPaid, setIsPaid] = useState(false);
  const [price, setPrice] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [responses, setResponses] = useState([]);
  const [loadingResponses, setLoadingResponses] = useState(false);
  const [responsesError, setResponsesError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exportingCSV, setExportingCSV] = useState(false);

  const publicUrl = `${window.location.origin}/form/${id}`;

  const fetchForm = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axiosInstance.get(`/forms/${id}`);
      const form = res.data;
      setTitle(form.title || '');
      setDescription(form.description || '');
      setFields(form.fields || []);
      setIsPublished(Boolean(form.isPublished));
      setTheme({
        primaryColor: form.theme?.primaryColor || '#0EA5E9',
        backgroundColor: form.theme?.backgroundColor || '#E0F2FE',
        fontFamily: form.theme?.fontFamily || 'Inter',
      });
      setIsPaid(Boolean(form.isPaid));
      setPrice(form.price || 0);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load form. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const fetchResponses = async () => {
    setLoadingResponses(true);
    setResponsesError('');
    try {
      const res = await axiosInstance.get(`/forms/${id}/responses`);
      setResponses(res.data || []);
    } catch (err) {
      setResponsesError(err.response?.data?.message || 'Failed to load responses.');
    } finally {
      setLoadingResponses(false);
    }
  };

  useEffect(() => {
    fetchForm();
  }, [id]);

  useEffect(() => {
    if (activeTab === 'responses') {
      fetchResponses();
    }
  }, [activeTab, id]);

  useEffect(() => {
    if (activeTab !== 'responses') return undefined;
    socket.connect();
    socket.emit('join-form', id);

    const handleNewResponse = (data) => {
      toast.success('New response received!');
      if (data?.response) {
        setResponses((prev) => [data.response, ...prev]);
      }
    };

    socket.on('new-response', handleNewResponse);
    return () => {
      socket.off('new-response', handleNewResponse);
      socket.disconnect();
    };
  }, [activeTab, id]);

  const sortedFields = useMemo(
    () => [...fields].sort((a, b) => (a.order || 0) - (b.order || 0)),
    [fields]
  );

  const filteredResponses = useMemo(() => {
    if (!searchTerm) return responses;
    const query = searchTerm.toLowerCase();
    return responses.filter((response) => (
      Object.values(response.answers || {})
        .map((value) => (Array.isArray(value) ? value.join(' ') : String(value)))
        .join(' ')
        .toLowerCase()
        .includes(query)
    ));
  }, [responses, searchTerm]);

  const chartData = [
    { name: 'Submitted', value: responses.length },
    { name: 'Remaining', value: Math.max(0, 100 - responses.length) },
  ];
  const submissionPercent = Math.min(100, Math.round((responses.length / 100) * 100));

  const addField = (type) => {
    setFields((prev) => [
      ...prev,
      {
        fieldId: crypto.randomUUID(),
        type,
        label: 'Untitled Question',
        placeholder: '',
        required: false,
        options: OPTION_TYPES.includes(type) ? ['Option 1'] : [],
        order: prev.length,
      },
    ]);
  };

  const updateField = (fieldId, key, value) => {
    setFields((prev) => prev.map((field) => (field.fieldId === fieldId ? { ...field, [key]: value } : field)));
  };

  const deleteField = (fieldId) => {
    setFields((prev) => (
      prev
        .filter((field) => field.fieldId !== fieldId)
        .map((field, index) => ({ ...field, order: index }))
    ));
  };

  const duplicateField = (fieldId) => {
    const original = fields.find((field) => field.fieldId === fieldId);
    if (!original) return;
    setFields((prev) => [
      ...prev,
      {
        ...original,
        fieldId: crypto.randomUUID(),
        label: `${original.label} (copy)`,
        options: [...(original.options || [])],
        order: prev.length,
      },
    ]);
  };

  const addOption = (fieldId) => {
    setFields((prev) => prev.map((field) => {
      if (field.fieldId !== fieldId) return field;
      return { ...field, options: [...(field.options || []), `Option ${(field.options || []).length + 1}`] };
    }));
  };

  const updateOption = (fieldId, index, value) => {
    setFields((prev) => prev.map((field) => {
      if (field.fieldId !== fieldId) return field;
      const options = [...(field.options || [])];
      options[index] = value;
      return { ...field, options };
    }));
  };

  const removeOption = (fieldId, index) => {
    setFields((prev) => prev.map((field) => {
      if (field.fieldId !== fieldId) return field;
      return { ...field, options: (field.options || []).filter((_, optionIndex) => optionIndex !== index) };
    }));
  };

  const payload = (published = isPublished) => ({
    title,
    description,
    fields,
    isPublished: published,
    theme,
    isPaid,
    price,
  });

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await axiosInstance.put(`/forms/${id}`, payload());
      toast.success('Form saved successfully!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save form.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async () => {
    if (publishing) return;
    const next = !isPublished;
    setPublishing(true);
    try {
      await axiosInstance.put(`/forms/${id}`, payload(next));
      setIsPublished(next);
      toast.success(next ? 'Form published!' : 'Form unpublished!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update form.');
    } finally {
      setPublishing(false);
    }
  };

  const handleExportCSV = async () => {
    if (exportingCSV) return;
    setExportingCSV(true);
    try {
      const res = await axiosInstance.get(`/forms/${id}/responses/export`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${(title || 'form').replace(/[^a-z0-9]/gi, '_').toLowerCase()}_responses.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success('Responses exported successfully!');
    } catch {
      toast.error('Failed to export responses as CSV.');
    } finally {
      setExportingCSV(false);
    }
  };

  const copyPublicUrl = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Could not copy link.');
    }
  };

  if (loading) {
    return (
      <BuilderShell>
        <div className="mx-auto flex max-w-7xl gap-6 px-6 py-8">
          <div className="glass hidden w-52 shrink-0 rounded-2xl p-5 md:block">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((item) => <div key={item} className="skeleton mb-3 h-10 rounded-xl" />)}
          </div>
          <div className="flex-1 space-y-4">
            <div className="skeleton h-20 rounded-2xl" />
            <div className="skeleton h-32 rounded-2xl" />
            <div className="skeleton h-32 rounded-2xl" />
          </div>
        </div>
      </BuilderShell>
    );
  }

  if (error) {
    return (
      <BuilderShell>
        <div className="mx-auto max-w-2xl px-6 py-24 text-center">
          <div className="glass mb-4 inline-flex h-16 w-16 items-center justify-center rounded-2xl text-red-500">
            <FileText size={28} />
          </div>
          <h2 className="display-font mb-2 text-xl font-bold text-sky-900">Something went wrong</h2>
          <p className="mb-6 text-sm text-slate-500">{error}</p>
          <button type="button" onClick={fetchForm} className="btn-gradient rounded-xl px-5 py-2.5 text-sm font-semibold text-white">
            Retry
          </button>
        </div>
      </BuilderShell>
    );
  }

  return (
    <BuilderShell>
      <div
        className="glass sticky top-16 z-30 flex min-h-16 flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6"
        style={{ borderLeft: 'none', borderRight: 'none', borderTop: 'none' }}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="glass flex h-8 w-8 items-center justify-center rounded-xl text-sky-700 transition-all hover:bg-white/40"
            title="Back"
          >
            <ChevronLeft size={18} />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="display-font text-sm font-semibold text-sky-900">{title || 'Untitled Form'}</span>
              <StatusPill published={isPublished} />
            </div>
            <span className="text-xs text-slate-500">Build, theme, share, and review responses</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => window.open(`/form/${id}`, '_blank')} className="glass flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm text-sky-700 hover:bg-white/30">
            <Eye size={14} />Preview
          </button>
          <button type="button" onClick={() => setShareOpen(true)} className="glass flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm text-sky-700 hover:bg-white/30">
            <Share2 size={14} />Share
          </button>
          <button type="button" onClick={handleTogglePublish} disabled={publishing} className="btn-gradient flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-70">
            {publishing ? <Spinner className="h-4 w-4 text-white animate-spin" /> : <Globe size={14} />}
            {isPublished ? 'Unpublish' : 'Publish'}
          </button>
          <button type="button" onClick={handleSave} disabled={saving} className="glass-dark flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium text-sky-800 hover:bg-sky-900/20 disabled:opacity-70">
            {saving ? <Spinner className="h-4 w-4 text-sky-700 animate-spin" /> : <Save size={14} />}
            Save
          </button>
        </div>
      </div>

      <div className="flex justify-center px-6 py-4">
        <div className="glass flex rounded-2xl p-1">
          {[
            ['build', 'Build'],
            ['theme', 'Theme'],
            ['responses', 'Responses'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`rounded-xl px-5 py-2 text-sm font-medium transition-all ${activeTab === key ? 'tab-active font-semibold' : 'text-slate-500 hover:bg-white/20 hover:text-sky-700'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'build' && (
        <BuildTab
          title={title}
          description={description}
          fields={sortedFields}
          setTitle={setTitle}
          setDescription={setDescription}
          addField={addField}
          updateField={updateField}
          deleteField={deleteField}
          duplicateField={duplicateField}
          addOption={addOption}
          updateOption={updateOption}
          removeOption={removeOption}
        />
      )}

      {activeTab === 'theme' && (
        <ThemeTab
          title={title}
          description={description}
          theme={theme}
          setTheme={setTheme}
          isPaid={isPaid}
          setIsPaid={setIsPaid}
          price={price}
          setPrice={setPrice}
        />
      )}

      {activeTab === 'responses' && (
        <ResponsesTab
          fields={sortedFields}
          responses={responses}
          filteredResponses={filteredResponses}
          loadingResponses={loadingResponses}
          responsesError={responsesError}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          fetchResponses={fetchResponses}
          handleExportCSV={handleExportCSV}
          exportingCSV={exportingCSV}
          chartData={chartData}
          submissionPercent={submissionPercent}
        />
      )}

      {shareOpen && (
        <ShareModal
          publicUrl={publicUrl}
          copied={copied}
          onCopy={copyPublicUrl}
          onClose={() => setShareOpen(false)}
        />
      )}
    </BuilderShell>
  );
}

function BuilderShell({ children }) {
  return (
    <div className="relative min-h-[calc(100vh-4rem)]">
      <MeshBackground />
      {children}
    </div>
  );
}

function BuildTab({ title, description, fields, setTitle, setDescription, addField, updateField, deleteField, duplicateField, addOption, updateOption, removeOption }) {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 pb-8 sm:px-6 lg:flex-row">
      <aside className="glass h-fit shrink-0 rounded-2xl p-5 lg:sticky lg:top-36 lg:w-56">
        <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-sky-800">Add Field</p>
        <div className="grid grid-cols-2 gap-2">
          {FIELD_TYPES.map(({ type, label, icon: Icon }) => (
            <button key={type} type="button" onClick={() => addField(type)} className="glass flex flex-col items-center gap-1.5 rounded-xl px-2 py-3 text-sky-700 transition-all hover:bg-white/40 hover:text-sky-900">
              <Icon size={16} />
              <span className="text-xs font-medium">{label}</span>
            </button>
          ))}
        </div>
      </aside>

      <section className="min-w-0 flex-1">
        <div className="glass mb-4 rounded-2xl p-6 sm:p-8">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Form title"
            className="glass-input display-font mb-2 w-full rounded-xl px-4 py-2 text-2xl font-bold text-sky-900 placeholder-sky-300"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Form description"
            rows={2}
            className="glass-input w-full resize-none rounded-xl px-4 py-2 text-sm text-slate-600 placeholder-sky-300"
          />
        </div>

        {fields.length === 0 ? (
          <div className="glass flex flex-col items-center rounded-2xl px-6 py-16 text-center">
            <div className="btn-gradient mb-4 flex h-12 w-12 items-center justify-center rounded-2xl">
              <Plus size={22} className="text-white" />
            </div>
            <p className="display-font mb-1 text-base font-semibold text-sky-900">No fields yet</p>
            <p className="text-sm text-slate-500">Choose a field type to start building.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {fields.map((field) => (
              <FieldCard
                key={field.fieldId}
                field={field}
                updateField={updateField}
                deleteField={deleteField}
                duplicateField={duplicateField}
                addOption={addOption}
                updateOption={updateOption}
                removeOption={removeOption}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function FieldCard({ field, updateField, deleteField, duplicateField, addOption, updateOption, removeOption }) {
  const optionType = OPTION_TYPES.includes(field.type);

  return (
    <div className="glass card-hover rounded-2xl p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="btn-gradient flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
          <Type size={16} className="text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <input
              value={field.label}
              onChange={(e) => updateField(field.fieldId, 'label', e.target.value)}
              className="glass-input min-w-0 flex-1 rounded-lg px-3 py-1.5 text-sm font-semibold text-sky-900"
            />
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Required</span>
              <Toggle on={Boolean(field.required)} onChange={() => updateField(field.fieldId, 'required', !field.required)} />
              <button type="button" onClick={() => duplicateField(field.fieldId)} className="rounded-lg p-1 text-sky-500 hover:bg-sky-50/50 hover:text-sky-700">
                <Copy size={14} />
              </button>
              <button type="button" onClick={() => deleteField(field.fieldId)} className="rounded-lg p-1 text-red-400 hover:bg-red-50/60 hover:text-red-600">
                <Trash2 size={14} />
              </button>
            </div>
          </div>

          {!optionType && field.type !== 'date' && (
            field.type === 'textarea' ? (
              <textarea
                value={field.placeholder || ''}
                onChange={(e) => updateField(field.fieldId, 'placeholder', e.target.value)}
                placeholder="Placeholder"
                className="glass-input h-24 w-full resize-none rounded-xl px-4 py-3 text-sm text-sky-900 placeholder-sky-300"
              />
            ) : (
              <input
                type={field.type === 'number' ? 'number' : field.type === 'email' ? 'email' : 'text'}
                value={field.placeholder || ''}
                onChange={(e) => updateField(field.fieldId, 'placeholder', e.target.value)}
                placeholder="Placeholder"
                className="glass-input w-full rounded-xl px-4 py-3 text-sm text-sky-900 placeholder-sky-300"
              />
            )
          )}

          {field.type === 'date' && (
            <div className="glass-input rounded-xl px-4 py-3 text-sm text-sky-400">Date picker field</div>
          )}

          {optionType && (
            <div className="space-y-2">
              {(field.options || []).map((option, index) => (
                <div key={`${field.fieldId}-${index}`} className="flex items-center gap-2">
                  <input
                    value={option}
                    onChange={(e) => updateOption(field.fieldId, index, e.target.value)}
                    className="glass-input flex-1 rounded-xl px-4 py-2.5 text-sm text-sky-900"
                  />
                  <button type="button" onClick={() => removeOption(field.fieldId, index)} className="rounded-lg p-2 text-red-400 hover:bg-red-50/70">
                    <X size={14} />
                  </button>
                </div>
              ))}
              <button type="button" onClick={() => addOption(field.fieldId)} className="text-xs font-semibold text-sky-600 hover:text-sky-800">
                Add option
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ThemeTab({ title, description, theme, setTheme, isPaid, setIsPaid, price, setPrice }) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-8 sm:px-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="glass h-fit rounded-2xl p-6">
          <h3 className="display-font mb-6 text-base font-semibold text-sky-900">Customize Theme</h3>

          <ThemePicker label="Accent Color" colors={SWATCHES} value={theme.primaryColor} onChange={(value) => setTheme((prev) => ({ ...prev, primaryColor: value }))} />
          <ThemePicker label="Page Background" colors={BG_SWATCHES} value={theme.backgroundColor} onChange={(value) => setTheme((prev) => ({ ...prev, backgroundColor: value }))} />

          <div className="mb-6">
            <label className="mb-3 block text-xs font-semibold uppercase tracking-wider text-sky-800">Font Family</label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {FONTS.map((font) => (
                <button
                  key={font}
                  type="button"
                  onClick={() => setTheme((prev) => ({ ...prev, fontFamily: font }))}
                  className={`glass-input rounded-lg px-3 py-2 text-xs transition-all ${theme.fontFamily === font ? 'tab-active' : 'text-slate-500 hover:text-sky-700'}`}
                  style={{ fontFamily: font }}
                >
                  {font}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-white/30 py-3">
            <div>
              <p className="text-sm font-medium text-sky-900">Payment Collection</p>
              <p className="mt-0.5 text-xs text-slate-500">Accept payments through this form</p>
            </div>
            <Toggle on={isPaid} onChange={() => setIsPaid((prev) => !prev)} />
          </div>

          {isPaid && (
            <div className="mt-3">
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-sky-800">Price (INR)</label>
              <input
                type="number"
                min="1"
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className="glass-input w-full rounded-xl px-4 py-3 text-sm text-sky-900"
              />
            </div>
          )}
        </div>

        <div className="glass rounded-2xl p-6">
          <h3 className="display-font mb-4 text-base font-semibold text-sky-900">Live Preview</h3>
          <div className="rounded-2xl p-6" style={{ background: theme.backgroundColor, border: '1px solid rgba(255,255,255,0.5)' }}>
            <div className="glass rounded-2xl p-6" style={{ fontFamily: theme.fontFamily }}>
              <h4 className="mb-1 text-lg font-bold text-sky-900">{title || 'Customer Feedback Survey'}</h4>
              <p className="mb-5 text-sm text-slate-500">{description || 'Tell us about your experience'}</p>
              {['Full Name', 'Email Address'].map((label) => (
                <div key={label} className="mb-4">
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider" style={{ color: theme.primaryColor }}>
                    {label}
                  </label>
                  <div className="glass-input rounded-xl px-4 py-2.5 text-sm text-sky-400">Enter {label.toLowerCase()}...</div>
                </div>
              ))}
              <button type="button" className="mt-2 w-full rounded-xl py-2.5 text-sm font-semibold text-white" style={{ background: theme.primaryColor }}>
                Submit Response
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ThemePicker({ label, colors, value, onChange }) {
  return (
    <div className="mb-6">
      <label className="mb-3 block text-xs font-semibold uppercase tracking-wider text-sky-800">{label}</label>
      <div className="mb-3 flex flex-wrap gap-2">
        {colors.map((color) => (
          <button
            key={color}
            type="button"
            onClick={() => onChange(color)}
            className="h-8 w-8 rounded-xl border-2 transition-all"
            style={{ background: color, borderColor: value.toLowerCase() === color.toLowerCase() ? '#0c4a6e' : 'transparent', transform: value.toLowerCase() === color.toLowerCase() ? 'scale(1.12)' : 'scale(1)' }}
            title={color}
          />
        ))}
      </div>
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="glass-input h-10 w-full cursor-pointer rounded-xl px-3 py-2" />
    </div>
  );
}

function ResponsesTab({ fields, responses, filteredResponses, loadingResponses, responsesError, searchTerm, setSearchTerm, fetchResponses, handleExportCSV, exportingCSV, chartData, submissionPercent }) {
  if (loadingResponses) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="glass flex flex-col items-center gap-3 rounded-2xl p-8">
          <Spinner className="h-8 w-8 text-sky-700 animate-spin" />
          <span className="text-sm font-medium text-slate-500">Loading responses...</span>
        </div>
      </div>
    );
  }

  if (responsesError) {
    return (
      <div className="mx-auto max-w-2xl px-6 pb-8">
        <div className="glass rounded-2xl p-6 text-center">
          <p className="mb-4 text-sm text-red-700">{responsesError}</p>
          <button type="button" onClick={fetchResponses} className="btn-gradient rounded-xl px-4 py-2 text-xs font-semibold text-white">
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-8 sm:px-6">
      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <div className="glass rounded-2xl p-6 lg:col-span-2">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-sky-600">Total Submissions</p>
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <div>
              <p className="display-font text-5xl font-bold text-sky-900">{responses.length}</p>
              <p className="mt-1 text-xs text-slate-500">Target: 100 responses ({submissionPercent}% reached)</p>
            </div>
            <div className="grid flex-1 grid-cols-2 gap-4">
              {[{ label: 'Visible Rows', value: filteredResponses.length }, { label: 'Fields', value: fields.length }, { label: 'Published Link', value: 'Ready' }, { label: 'Export', value: 'CSV' }].map((item) => (
                <div key={item.label} className="glass rounded-xl p-3">
                  <p className="mb-0.5 text-xs text-slate-500">{item.label}</p>
                  <p className="text-xl font-bold text-sky-800">{item.value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="glass flex flex-col rounded-2xl p-5">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-sky-600">Submission Progress</p>
          <div className="h-32">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={chartData} cx="50%" cy="50%" innerRadius={32} outerRadius={52} paddingAngle={3} dataKey="value">
                  {chartData.map((_, index) => <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: 'rgba(255,255,255,0.9)', border: '1px solid rgba(255,255,255,0.5)', borderRadius: 12, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <button type="button" onClick={handleExportCSV} disabled={exportingCSV} className="btn-gradient mt-auto flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-70">
            {exportingCSV ? <Spinner className="h-3.5 w-3.5 text-white animate-spin" /> : <Download size={13} />}
            Export CSV
          </button>
        </div>
      </div>

      {responses.length === 0 ? (
        <div className="glass rounded-2xl p-12 text-center">
          <h2 className="display-font mb-1 text-lg font-semibold text-sky-900">No responses yet</h2>
          <p className="text-sm text-slate-500">Share your form to start collecting responses.</p>
        </div>
      ) : (
        <div className="glass overflow-hidden rounded-2xl">
          <div className="flex flex-col gap-3 border-b border-white/30 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="display-font text-sm font-semibold text-sky-900">All Responses</h3>
            <div className="glass-input flex items-center gap-2 rounded-xl px-3 py-2">
              <Search size={14} className="text-sky-400" />
              <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search responses..." className="w-48 bg-transparent text-sm text-sky-900 outline-none placeholder-sky-300" />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-white/20">
                  {fields.map((field) => <th key={field.fieldId} className="min-w-40 px-6 py-3 text-xs font-semibold uppercase tracking-wider text-sky-700">{field.label}</th>)}
                  <th className="min-w-40 px-6 py-3 text-xs font-semibold uppercase tracking-wider text-sky-700">Submitted At</th>
                </tr>
              </thead>
              <tbody>
                {filteredResponses.map((response) => (
                  <tr key={response._id} className="row-alt border-b border-white/10 transition-colors hover:bg-sky-50/30">
                    {fields.map((field) => (
                      <td key={field.fieldId} className="px-6 py-3.5 text-sm text-slate-600">
                        {formatAnswer(response.answers?.[field.fieldId])}
                      </td>
                    ))}
                    <td className="px-6 py-3.5 text-xs text-slate-400">
                      {response.createdAt ? new Date(response.createdAt).toLocaleString() : 'Unknown'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function ShareModal({ publicUrl, copied, onCopy, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button type="button" aria-label="Close modal" className="absolute inset-0 bg-sky-950/45 backdrop-blur-md" onClick={onClose} />
      <div className="glass fade-in relative z-10 w-full max-w-[460px] rounded-3xl p-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="display-font text-xl font-bold text-sky-900">Share Form</h2>
          <button type="button" onClick={onClose} className="glass flex h-8 w-8 items-center justify-center rounded-xl text-sky-600 hover:bg-white/40">
            <X size={16} />
          </button>
        </div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-sky-800">Public URL</label>
        <div className="mb-6 flex gap-2">
          <div className="glass-input flex min-w-0 flex-1 items-center truncate rounded-xl px-4 py-2.5 font-mono text-xs text-sky-700">{publicUrl}</div>
          <button type="button" onClick={onCopy} className={`flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold ${copied ? 'border border-emerald-200 bg-emerald-100 text-emerald-700' : 'btn-gradient text-white'}`}>
            {copied ? <><Check size={14} />Copied</> : <><Copy size={14} />Copy</>}
          </button>
        </div>
        <div className="text-center">
          <label className="mb-4 block text-xs font-semibold uppercase tracking-wider text-sky-800">QR Code</label>
          <div className="mb-3 inline-block rounded-2xl bg-white p-5 shadow-lg">
            <QRCodeSVG value={publicUrl} size={152} fgColor="#0C4A6E" />
          </div>
          <p className="text-xs text-slate-500">Scan to fill this form on mobile</p>
        </div>
      </div>
    </div>
  );
}

function Toggle({ on, onChange }) {
  return (
    <button
      type="button"
      onClick={onChange}
      className={`relative h-[22px] w-10 shrink-0 rounded-full transition-colors ${on ? 'bg-sky-500' : 'bg-slate-300/70'}`}
    >
      <span className={`absolute top-[3px] h-4 w-4 rounded-full bg-white shadow transition-all ${on ? 'left-[21px]' : 'left-[3px]'}`} />
    </button>
  );
}

function StatusPill({ published }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${
      published
        ? 'border-emerald-200/60 bg-emerald-100/70 text-emerald-700'
        : 'border-amber-200/60 bg-amber-100/70 text-amber-700'
    }`}>
      <span className={`h-1.5 w-1.5 rounded-full ${published ? 'bg-emerald-500' : 'bg-amber-500'}`} />
      {published ? 'Published' : 'Draft'}
    </span>
  );
}

function formatAnswer(value) {
  if (Array.isArray(value)) return value.join(', ');
  if (value === undefined || value === null || value === '') return '-';
  return String(value);
}

export default FormBuilder;
