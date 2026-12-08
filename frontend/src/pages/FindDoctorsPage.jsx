import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const API_URL = import.meta.env.VITE_API_URL;

export default function FindDoctorsPage() {
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [specializationFilter, setSpecializationFilter] = useState('All');
  const [availabilityFilter, setAvailabilityFilter] = useState('All');

  useEffect(() => {
    const fetchDoctors = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`${API_URL}/doctors`);
        if (!res.ok) throw new Error('Failed to load doctors');
        const data = await res.json();
        setDoctors(data.doctors || []);
      } catch {
        setError('Unable to load doctors directory. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    fetchDoctors();
  }, []);

  const specializations = [
    'All',
    ...Array.from(new Set(doctors.map((d) => d.specialization).filter(Boolean))),
  ];

  const filteredDoctors = doctors.filter((doc) => {
    const q = search.trim().toLowerCase();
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
    const isAvail = doc.isAvailable && !doc.onLeave;
    if (availabilityFilter === 'Available' && !isAvail) return false;
    if (availabilityFilter === 'Unavailable' && isAvail) return false;
    return true;
  });

  return (
    <div>
      <div className="page-header">
        <h2>Find Doctors</h2>
      </div>

      <div className="card doctor-section">
        <div className="form-row">
          <label className="form__field">
            <span>Search Doctor</span>
            <input
              type="search"
              placeholder="Search by name or specialization..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <label className="form__field">
            <span>Specialization</span>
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
          <label className="form__field">
            <span>Availability</span>
            <select
              value={availabilityFilter}
              onChange={(e) => setAvailabilityFilter(e.target.value)}
            >
              <option value="All">All</option>
              <option value="Available">Available</option>
              <option value="Unavailable">Unavailable</option>
            </select>
          </label>
        </div>
      </div>

      {loading && <p className="loading-text">Loading doctors...</p>}
      {error && <div className="alert alert--error">{error}</div>}

      {!loading && !error && filteredDoctors.length === 0 && (
        <p className="empty-text">No doctors match your search criteria.</p>
      )}

      <div className="appointments-grid">
        {filteredDoctors.map((doc) => {
          const isAvail = doc.isAvailable && !doc.onLeave;
          return (
            <article key={doc._id} className="appointment-card">
              <div className="appointment-card__header">
                <span className="appointment-card__no">{doc.specialization}</span>
                <span
                  className="badge"
                  style={{
                    backgroundColor: isAvail ? '#16a34a' : '#6b7280',
                    color: '#fff',
                  }}
                >
                  {doc.onLeave ? 'On Leave' : isAvail ? 'Available' : 'Unavailable'}
                </span>
              </div>

              <h3 className="appointment-card__doctor">{doc.name}</h3>

              <div className="patient-meta">
                <div>
                  <strong>In-Person Fee:</strong> ₹{doc.consultationFee}
                </div>
                <div>
                  <strong>Video Fee (20% off):</strong> ₹
                  {Math.round(doc.consultationFee * 0.8)}
                </div>
                <div>
                  <strong>Working Days:</strong>{' '}
                  {(doc.workingDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']).join(', ')}
                </div>
                <div>
                  <strong>Hours:</strong> {doc.consultationStart || '09:00'} –{' '}
                  {doc.consultationEnd || '12:30'}
                </div>
              </div>

              <div className="appointment-card__actions">
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={!isAvail}
                  onClick={() => navigate(`/book?doctorId=${doc._id}`)}
                >
                  {isAvail ? 'Book Appointment' : 'Currently Unavailable'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
