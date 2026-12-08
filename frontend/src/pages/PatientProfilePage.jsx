import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL;

const formatDateDDMMYYYY = (dateValue) => {
  if (!dateValue) return 'N/A';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return String(dateValue);
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
};

export default function PatientProfilePage() {
  const { token, user, login, logout, requestLogout } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    createdAt: user?.createdAt || '',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const fetchProfile = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`${API_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          logout();
          navigate('/');
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to load profile');
        setProfile({
          name: data.user.name || '',
          email: data.user.email || '',
          phone: data.user.phone || '',
          createdAt: data.user.createdAt || '',
        });
      } catch (err) {
        setError(err.message || 'Unable to load profile.');
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [token, logout, navigate]);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await fetch(`${API_URL}/auth/profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: profile.name,
          phone: profile.phone,
        }),
      });
      if (res.status === 401) {
        logout();
        navigate('/');
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Unable to update profile.');
        return;
      }
      login(data.user, token);
      setNotice('Profile updated successfully.');
    } catch {
      setError('Unable to update profile. Please try again.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <h2>My Profile</h2>
        <button
          type="button"
          className="btn btn--danger"
          onClick={requestLogout}
        >
          Logout
        </button>
      </div>

      {loading && <p className="loading-text">Loading profile...</p>}
      {error && <div className="alert alert--error">{error}</div>}
      {notice && <div className="alert alert--success">{notice}</div>}

      {!loading && (
        <div className="card doctor-section">
          <h3>Personal Details</h3>
          <form onSubmit={handleUpdateProfile} className="form">
            <label className="form__field">
              <span>Full Name</span>
              <input
                type="text"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                required
              />
            </label>

            <label className="form__field">
              <span>Registered Email</span>
              <input type="email" value={profile.email} disabled />
            </label>

            <label className="form__field">
              <span>Phone Number (10 digits)</span>
              <input
                type="tel"
                pattern="\d{10}"
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                required
              />
            </label>

            <div className="patient-meta">
              <div>
                <strong>Registration Date:</strong>{' '}
                {formatDateDDMMYYYY(profile.createdAt)}
              </div>
            </div>

            <button type="submit" className="btn btn--primary">
              Save Profile Changes
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
