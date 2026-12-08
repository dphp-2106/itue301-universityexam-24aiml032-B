import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppointmentCard from '../components/AppointmentCard';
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

export default function MyAppointmentsPage() {
  const { token, role, logout } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [categoryTab, setCategoryTab] = useState('All');
  const [searchNo, setSearchNo] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [visitTypeFilter, setVisitTypeFilter] = useState('All');
  const [selectedAppt, setSelectedAppt] = useState(null);

  useEffect(() => {
    if (role === 'doctor') {
      navigate('/doctor', { replace: true });
      return;
    }
    if (role === 'admin') {
      navigate('/admin', { replace: true });
      return;
    }

    const fetchAppointments = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`${API_URL}/appointments/my`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (res.status === 401) {
          logout();
          navigate('/');
          return;
        }

        if (!res.ok) {
          throw new Error('Failed to load appointments');
        }

        const data = await res.json();
        setAppointments(data.appointments || []);
      } catch {
        setError('Unable to load your appointments. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchAppointments();
  }, [token, role, logout, navigate]);

  const handleCancel = async (appointmentNo) => {
    const target = appointments.find((a) => a.appointmentNo === appointmentNo);
    if (!target) return;

    try {
      const res = await fetch(`${API_URL}/appointments/${target._id}/cancel`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.status === 401) {
        logout();
        navigate('/');
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Unable to cancel appointment.');
        return;
      }

      setAppointments((prev) =>
        prev.map((item) =>
          item._id === target._id ? data.appointment : item
        )
      );
      if (selectedAppt?._id === target._id) {
        setSelectedAppt(data.appointment);
      }
      setNotice(`Appointment ${appointmentNo} has been cancelled.`);
      setTimeout(() => setNotice(''), 3500);
    } catch {
      setError('Unable to cancel appointment. Please try again.');
    }
  };

  const filteredAppointments = appointments.filter((a) => {
    if (
      categoryTab === 'Upcoming' &&
      !['booked', 'checked-in', 'in-consultation'].includes(a.status)
    ) {
      return false;
    }
    if (categoryTab === 'Past' && a.status !== 'completed') return false;
    if (categoryTab === 'Cancelled' && a.status !== 'cancelled') return false;
    if (
      searchNo.trim() &&
      !a.appointmentNo?.toLowerCase().includes(searchNo.trim().toLowerCase())
    ) {
      return false;
    }
    return (
      (statusFilter === 'All' || a.status === statusFilter) &&
      (visitTypeFilter === 'All' || a.visitType === visitTypeFilter)
    );
  });

  return (
    <section className="page-container">
      <div className="page-header">
        <h2>My Appointments</h2>

        <div className="filters">
          <input
            type="search"
            className="search-input"
            placeholder="Search appointment no..."
            value={searchNo}
            onChange={(e) => setSearchNo(e.target.value)}
          />

          <label className="filter-field">
            <span>Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All</option>
              <option value="booked">booked</option>
              <option value="checked-in">checked-in</option>
              <option value="in-consultation">in-consultation</option>
              <option value="completed">completed</option>
              <option value="cancelled">cancelled</option>
            </select>
          </label>

          <label className="filter-field">
            <span>Visit Type:</span>
            <select
              value={visitTypeFilter}
              onChange={(e) => setVisitTypeFilter(e.target.value)}
            >
              <option value="All">All</option>
              <option value="in-person">in-person</option>
              <option value="video">video</option>
            </select>
          </label>
        </div>
      </div>

      <div className="chip-group doctor-section">
        {['All', 'Upcoming', 'Past', 'Cancelled'].map((tab) => (
          <button
            key={tab}
            type="button"
            className={`btn btn--sm ${categoryTab === tab ? 'btn--primary' : 'btn--secondary'}`}
            onClick={() => setCategoryTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {loading && <p className="loading-text">Loading your appointments...</p>}
      {error && <div className="alert alert--error">{error}</div>}
      {notice && <div className="alert alert--success">{notice}</div>}

      {selectedAppt && (
        <div className="card doctor-section">
          <div className="page-header">
            <div>
              <h3>Appointment Details: {selectedAppt.appointmentNo}</h3>
              {selectedAppt.visitType === 'video' && (
                <span className="badge badge--video">VIDEO CONSULTATION</span>
              )}
            </div>
            <button
              type="button"
              className="btn btn--sm btn--secondary"
              onClick={() => setSelectedAppt(null)}
            >
              Close
            </button>
          </div>
          <div className="patient-meta">
            <div>
              <strong>Doctor:</strong> {selectedAppt.doctorId?.name || 'Doctor'} (
              {selectedAppt.doctorId?.specialization || 'Specialist'})
            </div>
            <div>
              <strong>Date &amp; Time Slot:</strong> {formatDateDDMMYYYY(selectedAppt.date)} at{' '}
              {selectedAppt.timeSlot}
            </div>
            <div>
              <strong>Visit Type:</strong> {selectedAppt.visitType} |{' '}
              <strong>Consultation Fee:</strong> ₹{selectedAppt.fee}
            </div>
            <div>
              <strong>Status:</strong> {selectedAppt.status} |{' '}
              <strong>Booked On:</strong> {formatDateDDMMYYYY(selectedAppt.createdAt)}
            </div>
          </div>

          {selectedAppt.visitType === 'video' && (
            <div className="video-note">
              <strong>Video Consultation Instructions:</strong> Please join 5 minutes before{' '}
              {selectedAppt.timeSlot} from a quiet space with camera &amp; microphone enabled.
            </div>
          )}

          {selectedAppt.status === 'booked' && (
            <div className="appointment-card__actions">
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => handleCancel(selectedAppt.appointmentNo)}
              >
                Cancel Appointment
              </button>
            </div>
          )}
        </div>
      )}

      {!loading && !error && filteredAppointments.length === 0 && (
        <p className="empty-text">No appointments match the selected filters.</p>
      )}

      <div className="appointments-grid">
        {filteredAppointments.map((appt) => (
          <div key={appt._id} className="appt-card-wrap">
            <AppointmentCard
              appointmentNo={appt.appointmentNo}
              doctorName={
                appt.doctorId?.specialization
                  ? `${appt.doctorId.name} (${appt.doctorId.specialization})`
                  : appt.doctorId?.name || 'Doctor'
              }
              date={appt.date}
              timeSlot={appt.timeSlot}
              visitType={appt.visitType}
              status={appt.status}
              fee={appt.fee}
              onCancel={handleCancel}
            />
            <button
              type="button"
              className="btn btn--sm btn--secondary details-btn"
              onClick={() => setSelectedAppt(appt)}
            >
              View Details
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
