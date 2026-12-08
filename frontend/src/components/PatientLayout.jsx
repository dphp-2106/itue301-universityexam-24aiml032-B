import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function PatientLayout({ children }) {
  const { user, requestLogout } = useAuth();
  const location = useLocation();

  const links = [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/book', label: 'Book Appointment' },
    { to: '/my-appointments', label: 'My Appointments' },
    { to: '/doctors', label: 'Find Doctors' },
    { to: '/profile', label: 'My Profile' },
  ];

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-sidebar__title">Patient Portal</div>
        <div className="admin-sidebar__role">{user?.name || 'Patient'}</div>
        <nav className="admin-sidebar__nav">
          {links.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`sidebar-btn sidebar-link ${
                location.pathname === item.to ? 'sidebar-btn--active' : ''
              }`}
            >
              {item.label}
            </Link>
          ))}
          <button
            type="button"
            className="sidebar-btn sidebar-btn--logout"
            onClick={requestLogout}
          >
            Logout
          </button>
        </nav>
      </aside>
      <div className="admin-main">{children}</div>
    </div>
  );
}
