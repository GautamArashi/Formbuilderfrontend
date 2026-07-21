import { Link, useNavigate } from 'react-router-dom';
import { Layers, LogOut, User } from 'lucide-react';

function Navbar() {
  const navigate = useNavigate();
  const token = localStorage.getItem('token');

  const user = (() => {
    try {
      const raw = localStorage.getItem('user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })();

  if (!token) {
    return null;
  }

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  return (
    <nav
      className="glass sticky top-0 z-40 flex h-16 items-center justify-between rounded-none px-4 sm:px-8"
      style={{ borderLeft: 'none', borderRight: 'none', borderTop: 'none' }}
    >
      <Link to="/dashboard" className="flex items-center gap-3">
        <div className="btn-gradient flex h-8 w-8 items-center justify-center rounded-xl shadow-md">
          <Layers size={16} className="text-white" />
        </div>
        <span className="display-font text-lg font-bold text-sky-900">
          FormBuilder
        </span>
      </Link>

      <div className="flex items-center gap-3">
        <div className="glass hidden items-center gap-2 rounded-2xl px-3 py-1.5 sm:flex">
          <div className="btn-gradient flex h-7 w-7 items-center justify-center rounded-full">
            <User size={14} className="text-white" />
          </div>
          <span className="text-sm font-medium text-sky-900">
            {user?.name || 'User'}
          </span>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="glass flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm text-sky-700 transition-all hover:bg-white/30"
        >
          <LogOut size={14} />
          <span>Logout</span>
        </button>
      </div>
    </nav>
  );
}


export default Navbar;
