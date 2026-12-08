import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL;
const ALLOWED_TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
];

export default function BookAppointmentPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedDoctorId = searchParams.get('doctorId') || '';

  const [doctors, setDoctors] = useState([]);
  const [doctorsLoading, setDoctorsLoading] = useState(true);

  const [doctorSearch, setDoctorSearch] = useState('');
  const [specializationFilter, setSpecializationFilter] = useState('All');

  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [timeSlot, setTimeSlot] = useState(ALLOWED_TIME_SLOTS[0]);
  const [visitType, setVisitType] = useState('in-person');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookedNo, setBookedNo] = useState('');

  useEffect(() => {
    const fetchDoctors = async () => {
      setDoctorsLoading(true);
      try {
        const res = await fetch(`${API_URL}/doctors`);
        const data = await res.json();
        if (res.ok && Array.isArray(data.doctors)) {
          setDoctors(data.doctors);
          const preselected = data.doctors.find(
            (d) => d._id === preselectedDoctorId && d.isAvailable && !d.onLeave
          );
          const firstAvailable = data.doctors.find((d) => d.isAvailable && !d.onLeave);
          if (preselected) {
            setDoctorId(preselected._id);
          } else if (firstAvailable) {
            setDoctorId(firstAvailable._id);
          } else if (data.doctors.length > 0) {
            setDoctorId(data.doctors[0]._id);
          }
        }
      } catch {
        setError('Unable to load doctor list.');
      } finally {
        setDoctorsLoading(false);
      }
    };

    fetchDoctors();
  }, [preselectedDoctorId]);

  const specializations = [
    'All',
    ...Array.from(new Set(doctors.map((d) => d.specialization).filter(Boolean))),
  ];

  const filteredDoctors = doctors.filter((doc) => {
    const q = doctorSearch.trim().toLowerCase();
    if (
      q &&
      !doc.name?.toLowerCase().includes(q) &&
      !doc.specialization?.toLowerCase().includes(q)
    ) {
      return false;
    }
    if (
      specializationFilter !== 'All' &&
      doc.specialization !== specializationFilter
    ) {
      return false;
    }
    return true;
  });

  // Derived during render from selected doctor and visitType (not stored in separate state)
  const selectedDoctor = doctors.find((d) => d._id === doctorId);
  const payableFee = selectedDoctor
    ? visitType === 'video'
      ? Math.round(selectedDoctor.consultationFee * 0.8)
      : selectedDoctor.consultationFee
    : 0;

  const doctorSlots =
    selectedDoctor?.availableSlots?.length > 0
      ? selectedDoctor.availableSlots
      : ALLOWED_TIME_SLOTS;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBookedNo('');
    setSubmitting(true);

    try {
      const res = await fetch(`${API_URL}/appointments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          doctorId,
          date,
          timeSlot,
          visitType,
        }),
      });

      if (res.status === 401) {
        logout();
        navigate('/');
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Failed to book appointment.');
        return;
      }

      setBookedNo(data.appointment.appointmentNo);
    } catch {
      setError('Unable to book appointment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="page-container">
      <div className="card">
        <h2>Book an Appointment</h2>

        {doctorsLoading && <p className="loading-text">Loading doctors...</p>}
        {error && <div className="alert alert--error">{error}</div>}
        {bookedNo && (
          <div className="alert alert--success">
            Appointment booked successfully! Your Appointment No is{' '}
            <strong>{bookedNo}</strong>.
          </div>
        )}

        <div className="form-row doctor-section">
          <label className="form__field">
            <span>Search Doctor</span>
            <input
              type="search"
              placeholder="Search by doctor name..."
              value={doctorSearch}
              onChange={(e) => setDoctorSearch(e.target.value)}
            />
          </label>
          <label className="form__field">
            <span>Filter by Specialization</span>
            <select
              value={specializationFilter}
              onChange={(e) => setSpecializationFilter(e.target.value)}
            >
              {specializations.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>
          </label>
        </div>

        <form onSubmit={handleSubmit} className="form">
          <label className="form__field">
            <span>Doctor</span>
            <select
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              required
              disabled={doctorsLoading}
            >
              <option value="" disabled>
                Select a doctor
              </option>
              {filteredDoctors.map((doc) => {
                const isAvail = doc.isAvailable && !doc.onLeave;
                return (
                  <option key={doc._id} value={doc._id} disabled={!isAvail}>
                    {doc.name} — {doc.specialization} (₹{doc.consultationFee})
                    {!isAvail ? ' [Unavailable]' : ''}
                  </option>
                );
              })}
            </select>
          </label>

          {selectedDoctor && (
            <div className="patient-meta">
              <div>
                <strong>Specialization:</strong> {selectedDoctor.specialization} |{' '}
                <strong>Status:</strong>{' '}
                {selectedDoctor.isAvailable && !selectedDoctor.onLeave
                  ? 'Available'
                  : 'Unavailable'}
              </div>
              <div>
                <strong>Working Days:</strong>{' '}
                {(selectedDoctor.workingDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']).join(', ')}
              </div>
            </div>
          )}

          <label className="form__field">
            <span>Date</span>
            <input
              type="date"
              value={date}
              min={new Date().toISOString().split('T')[0]}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </label>

          <label className="form__field">
            <span>Time Slot</span>
            <select
              value={timeSlot}
              onChange={(e) => setTimeSlot(e.target.value)}
              required
            >
              {doctorSlots.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </label>

          <label className="form__field">
            <span>Visit Type</span>
            <select
              value={visitType}
              onChange={(e) => setVisitType(e.target.value)}
              required
            >
              <option value="in-person">In-Person (100% fee)</option>
              <option value="video">Video Consultation (20% off)</option>
            </select>
          </label>

          <div className="fee-banner">
            Payable fee: <strong>₹{payableFee}</strong>
          </div>

          <button
            type="submit"
            className="btn btn--primary"
            disabled={submitting || doctorsLoading || !doctorId}
          >
            {submitting ? 'Booking...' : 'Confirm Booking'}
          </button>
        </form>
      </div>
    </section>
  );
}
