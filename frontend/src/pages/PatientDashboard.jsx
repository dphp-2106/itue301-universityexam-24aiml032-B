import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL;

const STATUS_COLOURS = {
  booked: '#2563eb',
  'checked-in': '#0d9488',
  'in-consultation': '#ea580c',
  completed: '#16a34a',
  cancelled: '#6b7280',
};

const formatDateDDMMYYYY = (dateValue) => {
  if (!dateValue) return 'N/A';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return String(dateValue);
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
};

export default function PatientDashboard() {
  const { token, user, logout } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchMyAppointments = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`${API_URL}/appointments/my`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          logout();
          navigate('/');
          return;
        }
        if (!res.ok) throw new Error('Failed to load dashboard');
        const data = await res.json();
        setAppointments(data.appointments || []);
      } catch {
        setError('Unable to load your dashboard data. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchMyAppointments();
  }, [token, logout, navigate]);

  const upcomingList = appointments.filter((a) =>
    ['booked', 'checked-in', 'in-consultation'].includes(a.status)
  );
  const completedCount = appointments.filter((a) => a.status === 'completed').length;
  const cancelledCount = appointments.filter((a) => a.status === 'cancelled').length;

  const nextUpcoming = [...upcomingList].sort(
    (a, b) => new Date(a.date) - new Date(b.date)
  )[0];

  const notifications = appointments.slice(0, 4).map((a) => {
    if (a.status === 'cancelled') {
      return `Appointment ${a.appointmentNo} with ${a.doctorId?.name || 'Doctor'} was cancelled.`;
    }
    if (a.status === 'completed') {
      return `Consultation ${a.appointmentNo} with ${a.doctorId?.name || 'Doctor'} is completed.`;
    }
    if (a.status === 'checked-in' || a.status === 'in-consultation') {
      return `Status update: ${a.appointmentNo} is currently "${a.status}".`;
    }
    return `Booking confirmed (${a.appointmentNo}) for ${formatDateDDMMYYYY(a.date)} at ${a.timeSlot}. SMS reminder scheduled.`;
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Welcome back, {user?.name || 'Patient'}</h2>
          <p className="doctor-spec">
            Manage your clinic appointments, doctors, and health profile.
          </p>
        </div>
        <Link to="/book" className="btn btn--primary">
          + Quick Book Appointment
        </Link>
      </div>

      {loading && <p className="loading-text">Loading your dashboard...</p>}
      {error && <div className="alert alert--error">{error}</div>}

      {!loading && !error && (
        <>
          <div className="stats-grid">
            <div className="card stat-card">
              <span className="label">Total Appointments</span>
              <strong>{appointments.length}</strong>
            </div>
            <div className="card stat-card">
              <span className="label">Upcoming</span>
              <strong>{upcomingList.length}</strong>
            </div>
            <div className="card stat-card">
              <span className="label">Completed</span>
              <strong>{completedCount}</strong>
            </div>
            <div className="card stat-card">
              <span className="label">Cancelled</span>
              <strong>{cancelledCount}</strong>
            </div>
          </div>

          <div className="form-row">
            <div className="card doctor-section">
              <h3>Next Upcoming Appointment</h3>
              {nextUpcoming ? (
                <div className="patient-meta">
                  <div>
                    <strong>{nextUpcoming.appointmentNo}</strong>{' '}
                    {nextUpcoming.visitType === 'video' && (
                      <span className="badge badge--video">VIDEO</span>
                    )}
                  </div>
                  <div>
                    <strong>Doctor:</strong> {nextUpcoming.doctorId?.name} (
                    {nextUpcoming.doctorId?.specialization})
                  </div>
                  <div>
                    <strong>Schedule:</strong> {formatDateDDMMYYYY(nextUpcoming.date)} at{' '}
                    {nextUpcoming.timeSlot}
                  </div>
                  <div>
                    <strong>Status:</strong> {nextUpcoming.status} · Fee: ₹{nextUpcoming.fee}
                  </div>
                  {nextUpcoming.visitType === 'video' && (
                    <div className="video-note">
                      Video Consultation: Join 5 minutes before {nextUpcoming.timeSlot} with a
                      stable internet connection.
                    </div>
                  )}
                </div>
              ) : (
                <p className="empty-text">
                  No upcoming appointments.{' '}
                  <Link to="/book">Book one now</Link>.
                </p>
              )}
            </div>

            <div className="card doctor-section">
              <h3>Notifications &amp; Reminders</h3>
              {notifications.length === 0 ? (
                <p className="empty-text">No notifications yet.</p>
              ) : (
                <ul className="notification-list">
                  {notifications.map((msg, idx) => (
                    <li key={idx}>{msg}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="card table-wrap">
            <div className="page-header">
              <h3>Recent Appointment History</h3>
              <Link to="/my-appointments" className="btn btn--sm btn--secondary">
                View All
              </Link>
            </div>
            {appointments.length === 0 ? (
              <p className="empty-text">You have not booked any appointments yet.</p>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Appt No</th>
                    <th>Doctor</th>
                    <th>Specialization</th>
                    <th>Date &amp; Slot</th>
                    <th>Type / Fee</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.slice(0, 5).map((a) => (
                    <tr key={a._id}>
                      <td>{a.appointmentNo}</td>
                      <td>{a.doctorId?.name || 'Doctor'}</td>
                      <td>{a.doctorId?.specialization || '-'}</td>
                      <td>
                        {formatDateDDMMYYYY(a.date)} · {a.timeSlot}
                      </td>
                      <td>
                        {a.visitType} · ₹{a.fee}
                      </td>
                      <td>
                        <span
                          className="badge"
                          style={{
                            backgroundColor: STATUS_COLOURS[a.status] || '#6b7280',
                            color: '#fff',
                          }}
                        >
                          {a.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
