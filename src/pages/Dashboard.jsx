import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Calendar, Copy, FileText, Hash, Link, Pencil, Plus, Trash2 } from 'lucide-react';
import axiosInstance from '../api/axiosInstance';
import MeshBackground from '../components/MeshBackground.jsx';
import Spinner from '../components/Spinner';

function Dashboard() {
  const navigate = useNavigate();
  const [forms, setForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creatingForm, setCreatingForm] = useState(false);
  const [duplicatingIds, setDuplicatingIds] = useState({});
  const [deletingIds, setDeletingIds] = useState({});

  const fetchForms = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axiosInstance.get('/forms');
      setForms(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load forms. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchForms();
  }, []);

  const handleCreateForm = async () => {
    if (creatingForm) return;
    setCreatingForm(true);
    try {
      const res = await axiosInstance.post('/forms', {
        title: 'Untitled Form',
        fields: [],
      });
      toast.success('Form created!');
      navigate(`/forms/${res.data._id}/edit`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create form. Please try again.');
    } finally {
      setCreatingForm(false);
    }
  };

  const handleDuplicate = async (formId) => {
    if (duplicatingIds[formId]) return;
    setDuplicatingIds((prev) => ({ ...prev, [formId]: true }));
    try {
      const res = await axiosInstance.post(`/forms/${formId}/duplicate`);
      setForms((prev) => [res.data, ...prev]);
      toast.success('Form duplicated!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to duplicate form. Please try again.');
    } finally {
      setDuplicatingIds((prev) => ({ ...prev, [formId]: false }));
    }
  };

  const handleDelete = async (formId) => {
    if (deletingIds[formId]) return;
    const confirmed = window.confirm('Are you sure you want to delete this form? This action cannot be undone.');
    if (!confirmed) return;

    setDeletingIds((prev) => ({ ...prev, [formId]: true }));
    try {
      await axiosInstance.delete(`/forms/${formId}`);
      setForms((prev) => prev.filter((form) => form._id !== formId));
      toast.success('Form deleted!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete form. Please try again.');
    } finally {
      setDeletingIds((prev) => ({ ...prev, [formId]: false }));
    }
  };

  const handleCopyLink = async (formId) => {
    const url = `${window.location.origin}/form/${formId}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Public form link copied!');
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      toast.success('Public form link copied!');
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Recently';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
    });
  };

  if (loading) {
    return (
      <DashboardShell>
        <div className="mx-auto max-w-7xl px-6 py-10">
          <div className="mb-8 flex items-center justify-between">
            <div className="skeleton h-9 w-48 rounded-xl" />
            <div className="skeleton h-11 w-44 rounded-2xl" />
          </div>
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <div key={item} className="glass rounded-2xl p-6">
                <div className="skeleton mb-5 h-10 w-10 rounded-xl" />
                <div className="skeleton mb-3 h-5 w-3/4 rounded-lg" />
                <div className="skeleton mb-2 h-4 w-full rounded-lg" />
                <div className="skeleton h-4 w-2/3 rounded-lg" />
              </div>
            ))}
          </div>
        </div>
      </DashboardShell>
    );
  }

  if (error && forms.length === 0) {
    return (
      <DashboardShell>
        <div className="mx-auto max-w-md px-4 py-24 text-center">
          <div className="glass mb-4 inline-flex h-16 w-16 items-center justify-center rounded-2xl text-red-500">
            <FileText size={28} />
          </div>
          <h2 className="display-font mb-2 text-xl font-bold text-sky-900">Failed to load forms</h2>
          <p className="mb-6 text-sm text-slate-500">{error}</p>
          <button type="button" onClick={fetchForms} className="btn-gradient rounded-xl px-5 py-2.5 text-sm font-semibold text-white">
            Retry
          </button>
        </div>
      </DashboardShell>
    );
  }

  const publishedCount = forms.filter((form) => form.isPublished).length;

  return (
    <DashboardShell>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="display-font mb-1 text-3xl font-bold text-sky-900">My Forms</h1>
            <p className="text-sm text-slate-500">
              {forms.length} forms / {publishedCount} published
            </p>
          </div>
          <button
            type="button"
            onClick={handleCreateForm}
            disabled={creatingForm}
            className="btn-gradient flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-semibold text-white shadow-lg disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
          >
            {creatingForm ? <Spinner className="h-4 w-4 text-white animate-spin" /> : <Plus size={16} />}
            Create New Form
          </button>
        </div>

        {forms.length === 0 ? (
          <div className="glass flex flex-col items-center justify-center rounded-3xl px-6 py-20 text-center">
            <div className="btn-gradient mb-4 flex h-14 w-14 items-center justify-center rounded-2xl shadow-lg">
              <FileText size={24} className="text-white" />
            </div>
            <h2 className="display-font mb-1 text-xl font-bold text-sky-900">No forms yet</h2>
            <p className="mb-6 text-sm text-slate-500">Create your first form and it will appear here.</p>
            <button type="button" onClick={handleCreateForm} disabled={creatingForm} className="btn-gradient rounded-xl px-5 py-2.5 text-sm font-semibold text-white">
              Create New Form
            </button>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {forms.map((form) => (
              <div key={form._id} className="glass card-hover flex flex-col gap-4 rounded-2xl p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="btn-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow">
                    <FileText size={18} className="text-white" />
                  </div>
                  <StatusPill published={form.isPublished} />
                </div>

                <div className="flex-1">
                  <h3 className="display-font mb-1.5 line-clamp-1 text-base font-semibold text-sky-900">
                    {form.title}
                  </h3>
                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-500">
                    {form.description || 'No description'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                  <span className="flex items-center gap-1">
                    <Hash size={11} />
                    {form.fields?.length || 0} fields
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar size={11} />
                    {formatDate(form.updatedAt)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1 border-t border-white/30 pt-2">
                  <ActionButton label="Edit" icon={<Pencil size={14} />} onClick={() => navigate(`/forms/${form._id}/edit`)} />
                  <ActionButton label="Share" icon={<Link size={14} />} onClick={() => handleCopyLink(form._id)} />
                  <ActionButton
                    label={duplicatingIds[form._id] ? 'Copying' : 'Duplicate'}
                    icon={duplicatingIds[form._id] ? <Spinner className="h-3.5 w-3.5 text-sky-600 animate-spin" /> : <Copy size={14} />}
                    onClick={() => handleDuplicate(form._id)}
                    disabled={duplicatingIds[form._id]}
                  />
                  <button
                    type="button"
                    onClick={() => handleDelete(form._id)}
                    disabled={deletingIds[form._id]}
                    className="ml-auto flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-500 transition-all hover:bg-red-50/60 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {deletingIds[form._id] ? <Spinner className="h-3.5 w-3.5 text-red-500 animate-spin" /> : <Trash2 size={14} />}
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}

function DashboardShell({ children }) {
  return (
    <div className="relative min-h-[calc(100vh-4rem)]">
      <MeshBackground />
      {children}
    </div>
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

function ActionButton({ label, icon, onClick, disabled = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-sky-600 transition-all hover:bg-sky-100/50 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {icon}
      {label}
    </button>
  );
}

export default Dashboard;
