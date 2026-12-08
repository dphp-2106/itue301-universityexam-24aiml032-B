import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function NavBar() {
  const { token, user, role, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="navbar">
      <div className="navbar__brand">
        <Link
          to={
            token
              ? role === 'doctor'
                ? '/doctor'
                : role === 'admin'
                  ? '/admin'
                  : '/dashboard'
              : '/'
          }
        >
          MediSlot
        </Link>
      </div>
      <nav className="navbar__links">
        {!token && <Link to="/">Login</Link>}
        {token && role === 'patient' && (
          <>
            <Link to="/dashboard">Dashboard</Link>
            <Link to="/book">Book Appointment</Link>
            <Link to="/my-appointments">My Appointments</Link>
            <Link to="/doctors">Find Doctors</Link>
            <Link to="/profile">Profile</Link>
          </>
        )}
        {token && role === 'doctor' && (
          <Link to="/doctor">Doctor Panel</Link>
        )}
        {token && role === 'admin' && (
          <Link to="/admin">Admin Panel</Link>
        )}
        {token && (
          <div className="navbar__user">
            <span className="navbar__user-info">
              {user?.name} ({role})
            </span>
            <button type="button" className="btn btn--outline" onClick={handleLogout}>
              Logout
            </button>
          </div>
        )}
      </nav>
    </header>
  );
}
