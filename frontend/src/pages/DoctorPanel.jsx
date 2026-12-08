import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL;

const STATUS_COLOURS = {
  booked: '#2563eb',
  'checked-in': '#0d9488',
  'in-consultation': '#ea580c',
  completed: '#16a34a',
  cancelled: '#6b7280',
};

const NEXT_STATUS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

const formatDateDDMMYYYY = (dateValue) => {
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return String(dateValue);
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
};

export default function DoctorPanel() {
  const { token, role, user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('appointments');
  const [statusFilter, setStatusFilter] = useState('All');
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [updatingId, setUpdatingId] = useState('');

  useEffect(() => {
    if (role !== 'doctor') return;

    const loadDoctorData = async () => {
      setLoading(true);
      setError('');
      try {
        const [apptRes, docRes] = await Promise.all([
          fetch(`${API_URL}/appointments/doctor`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${API_URL}/doctors`),
        ]);

        if (apptRes.status === 401) {
          logout();
          navigate('/');
          return;
        }

        if (!apptRes.ok || !docRes.ok) {
          throw new Error('Failed to load doctor panel data');
        }

        const apptData = await apptRes.json();
        const docData = await docRes.json();
        const allDoctors = docData.doctors || [];
        const ownDoctors = allDoctors.filter((d) => d.userId && d.userId === user?.id);
        setAppointments(apptData.appointments || []);
        setDoctors(ownDoctors);
      } catch {
        setError('Unable to load appointments. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    loadDoctorData();
  }, [token, role, user?.id, logout, navigate]);

  if (role !== 'doctor') {
    return <Navigate to="/my-appointments" replace />;
  }

  const showNotice = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3000);
  };

  const handleAdvanceStatus = async (appointmentId) => {
    setUpdatingId(appointmentId);
    setError('');
    try {
      const res = await fetch(`${API_URL}/appointments/${appointmentId}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 401) {
        logout();
        navigate('/');
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Unable to update appointment status.');
        return;
      }

      setAppointments((prev) =>
        prev.map((item) =>
          item._id === appointmentId
            ? { ...data.appointment, patientId: item.patientId }
            : item
        )
      );
      showNotice(`Appointment ${data.appointment.appointmentNo} updated to "${data.appointment.status}".`);
    } catch {
      setError('Unable to update appointment status.');
    } finally {
      setUpdatingId('');
    }
  };

  const handleToggleAvailability = async (doctorId) => {
    setError('');
    try {
      const res = await fetch(`${API_URL}/doctors/${doctorId}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 401) {
        logout();
        navigate('/');
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Unable to update doctor availability.');
        return;
      }

      setDoctors((prev) =>
        prev.map((doc) => (doc._id === doctorId ? data.doctor : doc))
      );
      showNotice(
        `${data.doctor.name} is now ${data.doctor.isAvailable ? 'Available' : 'Unavailable'}.`
      );
    } catch {
      setError('Unable to update doctor availability.');
    }
  };

  const ownDoctor = doctors[0] || null;
  const filteredAppointments = appointments.filter(
    (a) => statusFilter === 'All' || a.status === statusFilter
  );

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-sidebar__title">Doctor Panel</div>
        <div className="admin-sidebar__role">{user?.name || 'Doctor'}</div>
        <nav className="admin-sidebar__nav">
          <button
            type="button"
            className={`sidebar-btn ${activeTab === 'appointments' ? 'sidebar-btn--active' : ''}`}
            onClick={() => setActiveTab('appointments')}
          >
            Assigned Appointments
          </button>
          <button
            type="button"
            className={`sidebar-btn ${activeTab === 'availability' ? 'sidebar-btn--active' : ''}`}
            onClick={() => setActiveTab('availability')}
          >
            My Availability
          </button>
          <button
            type="button"
            className={`sidebar-btn ${activeTab === 'details' ? 'sidebar-btn--active' : ''}`}
            onClick={() => setActiveTab('details')}
          >
            Doctor Details
          </button>
          <button
            type="button"
            className="sidebar-btn sidebar-btn--logout"
            onClick={() => {
              logout();
              navigate('/');
            }}
          >
            Logout
          </button>
        </nav>
      </aside>

      <div className="admin-main">
        {loading && <p className="loading-text">Loading doctor tools...</p>}
        {error && <div className="alert alert--error">{error}</div>}
        {notice && <div className="alert alert--success">{notice}</div>}

        {!loading && activeTab === 'appointments' && (
          <div>
            <div className="page-header">
              <h2>Assigned Appointments ({filteredAppointments.length})</h2>
            </div>

            <div className="chip-group doctor-section">
              {['All', 'booked', 'checked-in', 'in-consultation', 'completed', 'cancelled'].map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    className={`btn btn--sm ${statusFilter === st ? 'btn--primary' : 'btn--secondary'}`}
                    onClick={() => setStatusFilter(st)}
                  >
                    {st}
                  </button>
                )
              )}
            </div>

            {filteredAppointments.length === 0 ? (
              <p className="empty-text">No appointments match the selected filter.</p>
            ) : (
              <div className="appointments-grid">
                {filteredAppointments.map((appt) => {
                  const nextStatus = NEXT_STATUS[appt.status];
                  const badgeColor = STATUS_COLOURS[appt.status] || '#6b7280';

                  return (
                    <article key={appt._id} className="appointment-card">
                      <div className="appointment-card__header">
                        <div>
                          <span className="appointment-card__no">{appt.appointmentNo}</span>
                          {appt.visitType === 'video' && (
                            <span className="badge badge--video">VIDEO</span>
                          )}
                        </div>
                        <span
                          className="badge badge--status"
                          style={{ backgroundColor: badgeColor, color: '#ffffff' }}
                        >
                          {appt.status}
                        </span>
                      </div>

                      <h3 className="appointment-card__doctor">
                        {appt.doctorId?.name || 'Doctor'}
                      </h3>

                      <div className="patient-meta">
                        <div>
                          <strong>Patient:</strong> {appt.patientId?.name || 'Unknown'}
                        </div>
                        <div>
                          <strong>Phone:</strong> {appt.patientId?.phone || 'N/A'}
                        </div>
                        <div>
                          <strong>Email:</strong> {appt.patientId?.email || 'N/A'}
                        </div>
                      </div>

                      <div className="appointment-card__details">
                        <div>
                          <span className="label">Date</span>
                          <span>{formatDateDDMMYYYY(appt.date)}</span>
                        </div>
                        <div>
                          <span className="label">Time Slot</span>
                          <span>{appt.timeSlot}</span>
                        </div>
                        <div>
                          <span className="label">Visit Type</span>
                          <span>{appt.visitType}</span>
                        </div>
                        <div>
                          <span className="label">Fee</span>
                          <span>₹{appt.fee}</span>
                        </div>
                      </div>

                      {nextStatus && (
                        <div className="appointment-card__actions">
                          <button
                            type="button"
                            className="btn btn--primary"
                            disabled={updatingId === appt._id}
                            onClick={() => handleAdvanceStatus(appt._id)}
                          >
                            {updatingId === appt._id
                              ? 'Updating...'
                              : `Advance to ${nextStatus}`}
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {!loading && activeTab === 'availability' && (
          <div>
            <h2 className="section-heading">My Availability</h2>
            <div className="card doctor-section">
              <div className="doctor-availability-list">
                {doctors.map((doc) => (
                  <div key={doc._id} className="doctor-availability-item">
                    <div>
                      <strong>{doc.name}</strong>
                      <span className="doctor-spec">
                        {' '}
                        · {doc.specialization} (₹{doc.consultationFee})
                      </span>
                      {doc.onLeave && (
                        <span className="doctor-spec"> · Currently On Leave</span>
                      )}
                    </div>
                    <button
                      type="button"
                      className={`btn ${doc.isAvailable ? 'btn--primary' : 'btn--danger'}`}
                      onClick={() => handleToggleAvailability(doc._id)}
                    >
                      {doc.isAvailable ? 'Available' : 'Unavailable'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {!loading && activeTab === 'details' && (
          <div>
            <h2 className="section-heading">Doctor Details</h2>

            <div className="stats-grid">
              <div className="card stat-card">
                <span className="label">Assigned Appointments</span>
                <strong>{appointments.length}</strong>
              </div>
              <div className="card stat-card">
                <span className="label">Pending / Booked</span>
                <strong>{appointments.filter((a) => a.status === 'booked').length}</strong>
              </div>
              <div className="card stat-card">
                <span className="label">Completed</span>
                <strong>{appointments.filter((a) => a.status === 'completed').length}</strong>
              </div>
            </div>

            <div className="card doctor-section">
              <h3>Profile &amp; Schedule Information</h3>
              <div className="patient-meta">
                <div>
                  <strong>Name:</strong> {user?.name}
                </div>
                <div>
                  <strong>Email:</strong> {user?.email}
                </div>
                <div>
                  <strong>Phone:</strong> {user?.phone || 'N/A'}
                </div>
                <div>
                  <strong>Role:</strong> {role}
                </div>
                {ownDoctor && (
                  <>
                    <div>
                      <strong>Specialization:</strong> {ownDoctor.specialization}
                    </div>
                    <div>
                      <strong>Consultation Fee:</strong> ₹{ownDoctor.consultationFee} (Video: ₹
                      {Math.round(ownDoctor.consultationFee * 0.8)})
                    </div>
                    <div>
                      <strong>Status:</strong>{' '}
                      {ownDoctor.onLeave
                        ? 'On Leave'
                        : ownDoctor.isAvailable
                          ? 'Available'
                          : 'Unavailable'}
                    </div>
                    <div>
                      <strong>Working Days:</strong>{' '}
                      {(ownDoctor.workingDays || []).join(', ') || 'Mon - Sat'}
                    </div>
                    <div>
                      <strong>Consultation Hours:</strong>{' '}
                      {ownDoctor.consultationStart || '09:00'} –{' '}
                      {ownDoctor.consultationEnd || '12:30'}
                    </div>
                    <div>
                      <strong>Available Slots:</strong>{' '}
                      {(ownDoctor.availableSlots || []).join(', ')}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
