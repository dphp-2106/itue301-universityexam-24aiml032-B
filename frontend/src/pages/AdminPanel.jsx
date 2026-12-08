import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL;
const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const ALL_SLOTS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'];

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

export default function AdminPanel() {
  const { token, role, user, login, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Data states
  const [stats, setStats] = useState(null);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [reports, setReports] = useState(null);
  const [settings, setSettings] = useState({
    clinicName: '',
    contactPhone: '',
    contactEmail: '',
    address: '',
    allowVideoConsultations: true,
    videoDiscountPercent: 20,
  });

  // Filters & Search
  const [patientSearch, setPatientSearch] = useState('');
  const [apptSearchNo, setApptSearchNo] = useState('');
  const [apptPatientFilter, setApptPatientFilter] = useState('');
  const [apptDoctorFilter, setApptDoctorFilter] = useState('');
  const [apptDateFilter, setApptDateFilter] = useState('');
  const [apptStatusFilter, setApptStatusFilter] = useState('All');

  // Detail drawers / modals
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [patientHistory, setPatientHistory] = useState([]);
  const [selectedDoctorHistory, setSelectedDoctorHistory] = useState(null);
  const [doctorHistory, setDoctorHistory] = useState([]);
  const [selectedAppointment, setSelectedAppointment] = useState(null);

  // Doctor add & edit
  const [newDoc, setNewDoc] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    specialization: '',
    consultationFee: '500',
    isAvailable: true,
  });
  const [editingDoc, setEditingDoc] = useState(null);

  // Schedule editor
  const [scheduleDocId, setScheduleDocId] = useState('');
  const scheduleInitializedRef = useRef(false);
  const [scheduleForm, setScheduleForm] = useState({
    isAvailable: true,
    onLeave: false,
    workingDays: ALL_DAYS.slice(0, 6),
    consultationStart: '09:00',
    consultationEnd: '12:30',
    availableSlots: ALL_SLOTS,
  });

  // Profile & password
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
  });

  const apiFetch = useCallback(
    async (path, options = {}) => {
      const res = await fetch(`${API_URL}${path}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          ...(options.headers || {}),
        },
      });
      if (res.status === 401) {
        logout();
        navigate('/');
        return null;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Request failed');
      }
      return data;
    },
    [token, logout, navigate]
  );

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dashData, patData, docData, apptData, repData, setData] = await Promise.all([
        apiFetch('/admin/dashboard'),
        apiFetch('/admin/patients'),
        apiFetch('/admin/doctors'),
        apiFetch('/admin/appointments'),
        apiFetch('/admin/reports'),
        apiFetch('/admin/settings'),
      ]);

      if (!dashData) return;
      setStats(dashData.stats);
      setPatients(patData.patients || []);
      setDoctors(docData.doctors || []);
      setAppointments(apptData.appointments || []);
      setReports(repData.reports);
      if (setData.settings) setSettings(setData.settings);

      if ((docData.doctors || []).length > 0 && !scheduleInitializedRef.current) {
        scheduleInitializedRef.current = true;
        const first = docData.doctors[0];
        setScheduleDocId(first._id);
        setScheduleForm({
          isAvailable: first.isAvailable,
          onLeave: Boolean(first.onLeave),
          workingDays: first.workingDays || ALL_DAYS.slice(0, 6),
          consultationStart: first.consultationStart || '09:00',
          consultationEnd: first.consultationEnd || '12:30',
          availableSlots: first.availableSlots || ALL_SLOTS,
        });
      }
    } catch (err) {
      setError(err.message || 'Unable to load admin dashboard.');
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    if (role === 'admin') {
      loadAllAdminData();
    }
  }, [role, loadAllAdminData]);

  if (role !== 'admin') {
    return <Navigate to="/my-appointments" replace />;
  }

  const showNotice = (msg) => {
    setNotice(msg);
    setError('');
    setTimeout(() => setNotice(''), 3500);
  };

  // Patient handlers
  const handleTogglePatientActive = async (patient) => {
    try {
      const data = await apiFetch(`/admin/patients/${patient._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !patient.isActive }),
      });
      setPatients((prev) => prev.map((p) => (p._id === patient._id ? data.patient : p)));
      showNotice(
        `${data.patient.name} is now ${data.patient.isActive ? 'Active' : 'Deactivated'}.`
      );
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeletePatient = async (patient) => {
    if (!window.confirm(`Delete patient account for ${patient.name}? This cannot be undone.`)) {
      return;
    }
    try {
      await apiFetch(`/admin/patients/${patient._id}`, { method: 'DELETE' });
      setPatients((prev) => prev.filter((p) => p._id !== patient._id));
      if (selectedPatient?._id === patient._id) setSelectedPatient(null);
      showNotice(`Deleted patient ${patient.name}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleViewPatient = async (patient) => {
    try {
      const data = await apiFetch(`/admin/patients/${patient._id}/appointments`);
      setSelectedPatient(patient);
      setPatientHistory(data.appointments || []);
    } catch (err) {
      setError(err.message);
    }
  };

  // Doctor handlers
  const handleAddDoctor = async (e) => {
    e.preventDefault();
    try {
      const data = await apiFetch('/admin/doctors', {
        method: 'POST',
        body: JSON.stringify({
          ...newDoc,
          consultationFee: Number(newDoc.consultationFee),
        }),
      });
      setDoctors((prev) => [data.doctor, ...prev]);
      setNewDoc({
        name: '',
        email: '',
        password: '',
        phone: '',
        specialization: '',
        consultationFee: '500',
        isAvailable: true,
      });
      showNotice(`Added ${data.doctor.name} (${data.doctor.userId?.email || newDoc.email}).`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleDoctorAvailability = async (doc) => {
    try {
      const data = await apiFetch(`/admin/doctors/${doc._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable: !doc.isAvailable }),
      });
      setDoctors((prev) => prev.map((d) => (d._id === doc._id ? data.doctor : d)));
      showNotice(
        `${data.doctor.name} marked ${data.doctor.isAvailable ? 'Available' : 'Unavailable'}.`
      );
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveDoctorEdit = async (e) => {
    e.preventDefault();
    if (!editingDoc) return;
    try {
      const data = await apiFetch(`/admin/doctors/${editingDoc._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editingDoc.name,
          specialization: editingDoc.specialization,
          consultationFee: Number(editingDoc.consultationFee),
          isAvailable: editingDoc.isAvailable,
          isActive: editingDoc.isActive,
        }),
      });
      setDoctors((prev) => prev.map((d) => (d._id === editingDoc._id ? data.doctor : d)));
      setEditingDoc(null);
      showNotice(`Updated ${data.doctor.name}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRemoveDoctor = async (doc) => {
    if (!window.confirm(`Remove ${doc.name} from the active doctor list?`)) return;
    try {
      const data = await apiFetch(`/admin/doctors/${doc._id}`, { method: 'DELETE' });
      setDoctors((prev) => prev.map((d) => (d._id === doc._id ? data.doctor : d)));
      showNotice(`${doc.name} removed from active list.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleViewDoctorHistory = async (doc) => {
    try {
      const data = await apiFetch(`/admin/doctors/${doc._id}/appointments`);
      setSelectedDoctorHistory(doc);
      setDoctorHistory(data.appointments || []);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleResetDoctorPassword = async (doc) => {
    const newPassword = window.prompt(
      `Enter a new password (min 6 characters) for ${doc.name}:`
    );
    if (!newPassword) return;
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    try {
      const data = await apiFetch(`/admin/doctors/${doc._id}/reset-password`, {
        method: 'PATCH',
        body: JSON.stringify({ newPassword }),
      });
      showNotice(data.message || `Password reset for ${doc.name}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  // Appointment handlers
  const handleCancelAppointment = async (appt) => {
    if (!window.confirm(`Cancel appointment ${appt.appointmentNo}?`)) return;
    try {
      const data = await apiFetch(`/admin/appointments/${appt._id}/cancel`, {
        method: 'PATCH',
      });
      setAppointments((prev) =>
        prev.map((a) => (a._id === appt._id ? data.appointment : a))
      );
      if (selectedAppointment?._id === appt._id) {
        setSelectedAppointment(data.appointment);
      }
      showNotice(`Appointment ${appt.appointmentNo} cancelled.`);
    } catch (err) {
      setError(err.message);
    }
  };

  // Schedule handlers
  const handleSelectScheduleDoctor = (docId) => {
    setScheduleDocId(docId);
    const doc = doctors.find((d) => d._id === docId);
    if (doc) {
      setScheduleForm({
        isAvailable: doc.isAvailable,
        onLeave: Boolean(doc.onLeave),
        workingDays: doc.workingDays || ALL_DAYS.slice(0, 6),
        consultationStart: doc.consultationStart || '09:00',
        consultationEnd: doc.consultationEnd || '12:30',
        availableSlots: doc.availableSlots || ALL_SLOTS,
      });
    }
  };

  const toggleArrayItem = (arr, item) =>
    arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    if (!scheduleDocId) return;
    try {
      const data = await apiFetch(`/admin/doctors/${scheduleDocId}`, {
        method: 'PATCH',
        body: JSON.stringify(scheduleForm),
      });
      setDoctors((prev) => prev.map((d) => (d._id === scheduleDocId ? data.doctor : d)));
      showNotice(`Schedule saved for ${data.doctor.name}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  // Export reports to CSV
  const handleExportCSV = () => {
    if (!reports) return;
    const rows = [
      ['Doctor', 'Specialization', 'Total Bookings', 'Completed', 'Cancelled', 'Revenue (INR)'],
      ...reports.doctorWise.map((d) => [
        d.doctorName,
        d.specialization,
        d.total,
        d.completed,
        d.cancelled,
        d.revenue,
      ]),
    ];
    const csvContent = rows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `medislot-report-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotice('Report exported to CSV.');
  };

  // Profile & Settings handlers
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      const data = await apiFetch('/admin/profile', {
        method: 'PATCH',
        body: JSON.stringify(profileForm),
      });
      login(data.user, token);
      showNotice('Admin profile updated.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/change-password', {
        method: 'PATCH',
        body: JSON.stringify(passwordForm),
      });
      setPasswordForm({ currentPassword: '', newPassword: '' });
      showNotice('Password changed successfully.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      const data = await apiFetch('/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(settings),
      });
      setSettings(data.settings);
      showNotice('Clinic settings saved.');
    } catch (err) {
      setError(err.message);
    }
  };

  // Client-side filtered views
  const filteredPatients = patients.filter((p) => {
    const q = patientSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name?.toLowerCase().includes(q) ||
      p.email?.toLowerCase().includes(q) ||
      p.phone?.includes(q)
    );
  });

  const filteredAppointments = appointments.filter((a) => {
    if (
      apptSearchNo.trim() &&
      !a.appointmentNo?.toLowerCase().includes(apptSearchNo.trim().toLowerCase())
    ) {
      return false;
    }
    if (apptPatientFilter && a.patientId?._id !== apptPatientFilter) return false;
    if (apptDoctorFilter && a.doctorId?._id !== apptDoctorFilter) return false;
    if (apptStatusFilter !== 'All' && a.status !== apptStatusFilter) return false;
    if (apptDateFilter) {
      const apptDate = new Date(a.date).toISOString().slice(0, 10);
      if (apptDate !== apptDateFilter) return false;
    }
    return true;
  });

  const maxStatusCount = stats
    ? Math.max(
        1,
        stats.bookedAppointments,
        stats.checkedInAppointments,
        stats.inConsultationAppointments,
        stats.completedAppointments,
        stats.cancelledAppointments
      )
    : 1;

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-sidebar__title">MediSlot Admin</div>
        <div className="admin-sidebar__role">{user?.name || 'Admin'}</div>
        <nav className="admin-sidebar__nav">
          {[
            ['dashboard', 'Dashboard'],
            ['patients', 'Patients'],
            ['doctors', 'Doctors'],
            ['appointments', 'Appointments'],
            ['schedules', 'Schedule Management'],
            ['reports', 'Reports & Analytics'],
            ['settings', 'Settings'],
            ['profile', 'My Profile'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`sidebar-btn ${activeTab === key ? 'sidebar-btn--active' : ''}`}
              onClick={() => setActiveTab(key)}
            >
              {label}
            </button>
          ))}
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
        {loading && <p className="loading-text">Loading Admin Dashboard...</p>}
        {error && <div className="alert alert--error">{error}</div>}
        {notice && <div className="alert alert--success">{notice}</div>}

        {!loading && activeTab === 'dashboard' && stats && (
          <div>
            <h2 className="section-heading">Dashboard Overview</h2>
            <div className="stats-grid">
              <div className="card stat-card">
                <span className="label">Total Patients</span>
                <strong>{stats.totalPatients}</strong>
              </div>
              <div className="card stat-card">
                <span className="label">Total Doctors</span>
                <strong>{stats.totalDoctors}</strong>
              </div>
              <div className="card stat-card">
                <span className="label">Total Appointments</span>
                <strong>{stats.totalAppointments}</strong>
              </div>
              <div className="card stat-card">
                <span className="label">Today&apos;s Appointments</span>
                <strong>{stats.todaysAppointments}</strong>
              </div>
              <div className="card stat-card">
                <span className="label">Completed Appointments</span>
                <strong>{stats.completedAppointments}</strong>
              </div>
              <div className="card stat-card">
                <span className="label">Cancelled Appointments</span>
                <strong>{stats.cancelledAppointments}</strong>
              </div>
              <div className="card stat-card">
                <span className="label">Available Doctors</span>
                <strong>{stats.availableDoctors}</strong>
              </div>
              <div className="card stat-card">
                <span className="label">Unavailable Doctors</span>
                <strong>{stats.unavailableDoctors}</strong>
              </div>
            </div>

            <div className="card doctor-section">
              <h3>Appointment Statistics Chart</h3>
              <div className="chart-bars">
                {[
                  ['booked', stats.bookedAppointments],
                  ['checked-in', stats.checkedInAppointments],
                  ['in-consultation', stats.inConsultationAppointments],
                  ['completed', stats.completedAppointments],
                  ['cancelled', stats.cancelledAppointments],
                ].map(([statusKey, count]) => (
                  <div key={statusKey} className="chart-row">
                    <span className="chart-label">{statusKey}</span>
                    <div className="chart-track">
                      <div
                        className="chart-fill"
                        style={{
                          width: `${Math.round((count / maxStatusCount) * 100)}%`,
                          backgroundColor: STATUS_COLOURS[statusKey],
                        }}
                      />
                    </div>
                    <span className="chart-count">{count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card table-wrap">
              <h3>Recent Appointments</h3>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Appt No</th>
                    <th>Patient</th>
                    <th>Doctor</th>
                    <th>Date &amp; Slot</th>
                    <th>Type / Fee</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.slice(0, 6).map((a) => (
                    <tr key={a._id}>
                      <td>{a.appointmentNo}</td>
                      <td>{a.patientId?.name || 'Patient'}</td>
                      <td>{a.doctorId?.name || 'Doctor'}</td>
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
                  {appointments.length === 0 && (
                    <tr>
                      <td colSpan={6} className="empty-text">
                        No recent appointments.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!loading && activeTab === 'patients' && (
          <div>
            <div className="page-header">
              <h2>Patient Management</h2>
              <input
                type="search"
                className="search-input"
                placeholder="Search by name, email, or phone..."
                value={patientSearch}
                onChange={(e) => setPatientSearch(e.target.value)}
              />
            </div>

            <div className="card table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Registered On</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPatients.map((p) => (
                    <tr key={p._id}>
                      <td>{p.name}</td>
                      <td>{p.email}</td>
                      <td>{p.phone}</td>
                      <td>{formatDateDDMMYYYY(p.createdAt)}</td>
                      <td>
                        <span
                          className="badge"
                          style={{
                            backgroundColor: p.isActive !== false ? '#16a34a' : '#6b7280',
                            color: '#fff',
                          }}
                        >
                          {p.isActive !== false ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="table-actions">
                        <button
                          type="button"
                          className="btn btn--sm btn--primary"
                          onClick={() => handleViewPatient(p)}
                        >
                          Details &amp; History
                        </button>
                        <button
                          type="button"
                          className="btn btn--sm btn--secondary"
                          onClick={() => handleTogglePatientActive(p)}
                        >
                          {p.isActive !== false ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          className="btn btn--sm btn--danger"
                          onClick={() => handleDeletePatient(p)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredPatients.length === 0 && (
                    <tr>
                      <td colSpan={6} className="empty-text">
                        No patients found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {selectedPatient && (
              <div className="card doctor-section">
                <div className="page-header">
                  <h3>
                    {selectedPatient.name} — Appointment History ({patientHistory.length})
                  </h3>
                  <button
                    type="button"
                    className="btn btn--sm btn--secondary"
                    onClick={() => setSelectedPatient(null)}
                  >
                    Close
                  </button>
                </div>
                <p className="doctor-spec">
                  Email: {selectedPatient.email} | Phone: {selectedPatient.phone} | Registered:{' '}
                  {formatDateDDMMYYYY(selectedPatient.createdAt)}
                </p>
                {patientHistory.length === 0 ? (
                  <p className="empty-text">No appointments booked by this patient.</p>
                ) : (
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Appt No</th>
                        <th>Doctor</th>
                        <th>Date</th>
                        <th>Slot</th>
                        <th>Type</th>
                        <th>Fee</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {patientHistory.map((a) => (
                        <tr key={a._id}>
                          <td>{a.appointmentNo}</td>
                          <td>{a.doctorId?.name || 'Doctor'}</td>
                          <td>{formatDateDDMMYYYY(a.date)}</td>
                          <td>{a.timeSlot}</td>
                          <td>{a.visitType}</td>
                          <td>₹{a.fee}</td>
                          <td>{a.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        )}

        {!loading && activeTab === 'doctors' && (
          <div>
            <h2 className="section-heading">Doctor Management</h2>

            <div className="card doctor-section">
              <h3>Add New Doctor Account</h3>
              <form onSubmit={handleAddDoctor} className="form">
                <div className="form-row">
                  <label className="form__field">
                    <span>Name</span>
                    <input
                      type="text"
                      value={newDoc.name}
                      onChange={(e) => setNewDoc({ ...newDoc, name: e.target.value })}
                      placeholder="Dr. Kavita Joshi"
                      required
                    />
                  </label>
                  <label className="form__field">
                    <span>Doctor Email</span>
                    <input
                      type="email"
                      value={newDoc.email}
                      onChange={(e) => setNewDoc({ ...newDoc, email: e.target.value })}
                      placeholder="kavita@medislot.com"
                      required
                    />
                  </label>
                  <label className="form__field">
                    <span>Initial Password (min 6)</span>
                    <input
                      type="password"
                      minLength={6}
                      value={newDoc.password}
                      onChange={(e) => setNewDoc({ ...newDoc, password: e.target.value })}
                      placeholder="Initial password"
                      required
                    />
                  </label>
                </div>
                <div className="form-row">
                  <label className="form__field">
                    <span>Phone (10 digits)</span>
                    <input
                      type="tel"
                      pattern="\d{10}"
                      value={newDoc.phone}
                      onChange={(e) => setNewDoc({ ...newDoc, phone: e.target.value })}
                      placeholder="9876543215"
                      required
                    />
                  </label>
                  <label className="form__field">
                    <span>Specialization</span>
                    <input
                      type="text"
                      value={newDoc.specialization}
                      onChange={(e) =>
                        setNewDoc({ ...newDoc, specialization: e.target.value })
                      }
                      placeholder="Neurology"
                      required
                    />
                  </label>
                  <label className="form__field">
                    <span>Consultation Fee (₹100 - ₹5000)</span>
                    <input
                      type="number"
                      min={100}
                      max={5000}
                      value={newDoc.consultationFee}
                      onChange={(e) =>
                        setNewDoc({ ...newDoc, consultationFee: e.target.value })
                      }
                      required
                    />
                  </label>
                </div>
                <label className="checkbox-field">
                  <input
                    type="checkbox"
                    checked={newDoc.isAvailable}
                    onChange={(e) =>
                      setNewDoc({ ...newDoc, isAvailable: e.target.checked })
                    }
                  />
                  <span>Available immediately</span>
                </label>
                <button type="submit" className="btn btn--primary">
                  Add Doctor
                </button>
              </form>
            </div>

            {editingDoc && (
              <div className="card doctor-section">
                <h3>Edit Doctor: {editingDoc.name}</h3>
                <form onSubmit={handleSaveDoctorEdit} className="form">
                  <div className="form-row">
                    <label className="form__field">
                      <span>Name</span>
                      <input
                        type="text"
                        value={editingDoc.name}
                        onChange={(e) =>
                          setEditingDoc({ ...editingDoc, name: e.target.value })
                        }
                        required
                      />
                    </label>
                    <label className="form__field">
                      <span>Specialization</span>
                      <input
                        type="text"
                        value={editingDoc.specialization}
                        onChange={(e) =>
                          setEditingDoc({ ...editingDoc, specialization: e.target.value })
                        }
                        required
                      />
                    </label>
                    <label className="form__field">
                      <span>Fee (₹)</span>
                      <input
                        type="number"
                        min={100}
                        max={5000}
                        value={editingDoc.consultationFee}
                        onChange={(e) =>
                          setEditingDoc({
                            ...editingDoc,
                            consultationFee: e.target.value,
                          })
                        }
                        required
                      />
                    </label>
                  </div>
                  <div className="form-row">
                    <label className="checkbox-field">
                      <input
                        type="checkbox"
                        checked={editingDoc.isAvailable}
                        onChange={(e) =>
                          setEditingDoc({ ...editingDoc, isAvailable: e.target.checked })
                        }
                      />
                      <span>Available</span>
                    </label>
                    <label className="checkbox-field">
                      <input
                        type="checkbox"
                        checked={editingDoc.isActive !== false}
                        onChange={(e) =>
                          setEditingDoc({ ...editingDoc, isActive: e.target.checked })
                        }
                      />
                      <span>Active in Clinic</span>
                    </label>
                  </div>
                  <div className="table-actions">
                    <button type="submit" className="btn btn--primary">
                      Save Changes
                    </button>
                    <button
                      type="button"
                      className="btn btn--secondary"
                      onClick={() => setEditingDoc(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}

            <div className="card table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Login Email</th>
                    <th>Specialization</th>
                    <th>Fee</th>
                    <th>Availability</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {doctors.map((d) => (
                    <tr key={d._id}>
                      <td>{d.name}</td>
                      <td>{d.userId?.email || 'N/A'}</td>
                      <td>{d.specialization}</td>
                      <td>₹{d.consultationFee}</td>
                      <td>
                        <button
                          type="button"
                          className={`btn btn--sm ${d.isAvailable ? 'btn--primary' : 'btn--secondary'}`}
                          onClick={() => handleToggleDoctorAvailability(d)}
                        >
                          {d.onLeave ? 'On Leave' : d.isAvailable ? 'Available' : 'Unavailable'}
                        </button>
                      </td>
                      <td>{d.isActive !== false ? 'Active' : 'Removed'}</td>
                      <td className="table-actions">
                        <button
                          type="button"
                          className="btn btn--sm btn--primary"
                          onClick={() => setEditingDoc({ ...d })}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn--sm btn--secondary"
                          onClick={() => handleViewDoctorHistory(d)}
                        >
                          History
                        </button>
                        <button
                          type="button"
                          className="btn btn--sm btn--secondary"
                          onClick={() => handleResetDoctorPassword(d)}
                        >
                          Reset Password
                        </button>
                        {d.isActive !== false && (
                          <button
                            type="button"
                            className="btn btn--sm btn--danger"
                            onClick={() => handleRemoveDoctor(d)}
                          >
                            Remove
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedDoctorHistory && (
              <div className="card doctor-section">
                <div className="page-header">
                  <h3>
                    {selectedDoctorHistory.name} — Appointments ({doctorHistory.length})
                  </h3>
                  <button
                    type="button"
                    className="btn btn--sm btn--secondary"
                    onClick={() => setSelectedDoctorHistory(null)}
                  >
                    Close
                  </button>
                </div>
                {doctorHistory.length === 0 ? (
                  <p className="empty-text">No appointments for this doctor.</p>
                ) : (
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Appt No</th>
                        <th>Patient</th>
                        <th>Date</th>
                        <th>Slot</th>
                        <th>Type</th>
                        <th>Fee</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {doctorHistory.map((a) => (
                        <tr key={a._id}>
                          <td>{a.appointmentNo}</td>
                          <td>{a.patientId?.name || 'Patient'}</td>
                          <td>{formatDateDDMMYYYY(a.date)}</td>
                          <td>{a.timeSlot}</td>
                          <td>{a.visitType}</td>
                          <td>₹{a.fee}</td>
                          <td>{a.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        )}

        {!loading && activeTab === 'appointments' && (
          <div>
            <h2 className="section-heading">Appointment Management</h2>

            <div className="chip-group doctor-section">
              {['All', 'booked', 'checked-in', 'in-consultation', 'completed', 'cancelled'].map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    className={`btn btn--sm ${apptStatusFilter === st ? 'btn--primary' : 'btn--secondary'}`}
                    onClick={() => setApptStatusFilter(st)}
                  >
                    {st}
                  </button>
                )
              )}
            </div>

            <div className="card doctor-section">
              <div className="form-row">
                <label className="form__field">
                  <span>Appointment No</span>
                  <input
                    type="search"
                    placeholder="MS..."
                    value={apptSearchNo}
                    onChange={(e) => setApptSearchNo(e.target.value)}
                  />
                </label>
                <label className="form__field">
                  <span>Patient</span>
                  <select
                    value={apptPatientFilter}
                    onChange={(e) => setApptPatientFilter(e.target.value)}
                  >
                    <option value="">All Patients</option>
                    {patients.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="form__field">
                  <span>Doctor</span>
                  <select
                    value={apptDoctorFilter}
                    onChange={(e) => setApptDoctorFilter(e.target.value)}
                  >
                    <option value="">All Doctors</option>
                    {doctors.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="form__field">
                  <span>Date</span>
                  <input
                    type="date"
                    value={apptDateFilter}
                    onChange={(e) => setApptDateFilter(e.target.value)}
                  />
                </label>
              </div>
            </div>

            <div className="card table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Appt No</th>
                    <th>Patient</th>
                    <th>Doctor</th>
                    <th>Date &amp; Slot</th>
                    <th>Type / Fee</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAppointments.map((a) => (
                    <tr key={a._id}>
                      <td>{a.appointmentNo}</td>
                      <td>{a.patientId?.name || 'Patient'}</td>
                      <td>{a.doctorId?.name || 'Doctor'}</td>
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
                      <td className="table-actions">
                        <button
                          type="button"
                          className="btn btn--sm btn--primary"
                          onClick={() => setSelectedAppointment(a)}
                        >
                          Details
                        </button>
                        {a.status !== 'completed' && a.status !== 'cancelled' && (
                          <button
                            type="button"
                            className="btn btn--sm btn--danger"
                            onClick={() => handleCancelAppointment(a)}
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredAppointments.length === 0 && (
                    <tr>
                      <td colSpan={7} className="empty-text">
                        No appointments match the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {selectedAppointment && (
              <div className="card doctor-section">
                <div className="page-header">
                  <h3>Appointment Details: {selectedAppointment.appointmentNo}</h3>
                  <button
                    type="button"
                    className="btn btn--sm btn--secondary"
                    onClick={() => setSelectedAppointment(null)}
                  >
                    Close
                  </button>
                </div>
                <div className="patient-meta">
                  <div>
                    <strong>Patient:</strong> {selectedAppointment.patientId?.name} (
                    {selectedAppointment.patientId?.phone} · {selectedAppointment.patientId?.email})
                  </div>
                  <div>
                    <strong>Doctor:</strong> {selectedAppointment.doctorId?.name} (
                    {selectedAppointment.doctorId?.specialization})
                  </div>
                  <div>
                    <strong>Schedule:</strong> {formatDateDDMMYYYY(selectedAppointment.date)} at{' '}
                    {selectedAppointment.timeSlot}
                  </div>
                  <div>
                    <strong>Visit Type &amp; Fee:</strong> {selectedAppointment.visitType} · ₹
                    {selectedAppointment.fee}
                  </div>
                  <div>
                    <strong>Status:</strong> {selectedAppointment.status}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {!loading && activeTab === 'schedules' && (
          <div>
            <h2 className="section-heading">Schedule Management</h2>
            <div className="card">
              <form onSubmit={handleSaveSchedule} className="form">
                <label className="form__field">
                  <span>Select Doctor</span>
                  <select
                    value={scheduleDocId}
                    onChange={(e) => handleSelectScheduleDoctor(e.target.value)}
                  >
                    {doctors.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name} ({d.specialization})
                      </option>
                    ))}
                  </select>
                </label>

                <div className="form-row">
                  <label className="checkbox-field">
                    <input
                      type="checkbox"
                      checked={scheduleForm.isAvailable}
                      onChange={(e) =>
                        setScheduleForm({ ...scheduleForm, isAvailable: e.target.checked })
                      }
                    />
                    <span>Available for Booking</span>
                  </label>
                  <label className="checkbox-field">
                    <input
                      type="checkbox"
                      checked={scheduleForm.onLeave}
                      onChange={(e) =>
                        setScheduleForm({
                          ...scheduleForm,
                          onLeave: e.target.checked,
                          isAvailable: e.target.checked ? false : scheduleForm.isAvailable,
                        })
                      }
                    />
                    <span>Mark Doctor On Leave (Disable Booking)</span>
                  </label>
                </div>

                <div className="form-row">
                  <label className="form__field">
                    <span>Working Hours Start</span>
                    <input
                      type="time"
                      value={scheduleForm.consultationStart}
                      onChange={(e) =>
                        setScheduleForm({
                          ...scheduleForm,
                          consultationStart: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label className="form__field">
                    <span>Working Hours End</span>
                    <input
                      type="time"
                      value={scheduleForm.consultationEnd}
                      onChange={(e) =>
                        setScheduleForm({
                          ...scheduleForm,
                          consultationEnd: e.target.value,
                        })
                      }
                    />
                  </label>
                </div>

                <div className="form__field">
                  <span>Doctor Working Days</span>
                  <div className="chip-group">
                    {ALL_DAYS.map((day) => (
                      <label key={day} className="chip-check">
                        <input
                          type="checkbox"
                          checked={scheduleForm.workingDays.includes(day)}
                          onChange={() =>
                            setScheduleForm({
                              ...scheduleForm,
                              workingDays: toggleArrayItem(scheduleForm.workingDays, day),
                            })
                          }
                        />
                        <span>{day}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="form__field">
                  <span>Available Time Slots</span>
                  <div className="chip-group">
                    {ALL_SLOTS.map((slot) => (
                      <label key={slot} className="chip-check">
                        <input
                          type="checkbox"
                          checked={scheduleForm.availableSlots.includes(slot)}
                          onChange={() =>
                            setScheduleForm({
                              ...scheduleForm,
                              availableSlots: toggleArrayItem(
                                scheduleForm.availableSlots,
                                slot
                              ),
                            })
                          }
                        />
                        <span>{slot}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <button type="submit" className="btn btn--primary">
                  Save Doctor Schedule
                </button>
              </form>
            </div>
          </div>
        )}

        {!loading && activeTab === 'reports' && reports && (
          <div>
            <div className="page-header">
              <h2>Reports &amp; Analytics</h2>
              <div className="table-actions">
                <button type="button" className="btn btn--primary" onClick={handleExportCSV}>
                  Export CSV
                </button>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => window.print()}
                >
                  Print / Export PDF
                </button>
              </div>
            </div>

            <div className="stats-grid">
              <div className="card stat-card">
                <span className="label">Weekly Appointments (7 Days)</span>
                <strong>{reports.weekly.last7DaysCount}</strong>
              </div>
              <div className="card stat-card">
                <span className="label">In-Person vs Video</span>
                <strong>
                  {reports.visitTypeStats.inPerson} / {reports.visitTypeStats.video}
                </strong>
              </div>
              <div className="card stat-card">
                <span className="label">
                  Cancellations ({reports.cancellationStats.cancellationRate}%)
                </span>
                <strong>{reports.cancellationStats.totalCancelled}</strong>
              </div>
              <div className="card stat-card">
                <span className="label">Registered Patients</span>
                <strong>{reports.patientRegistrations.totalPatients}</strong>
              </div>
            </div>

            <div className="card doctor-section">
              <h3>Doctor-Wise &amp; Most-Booked Doctors</h3>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Doctor</th>
                    <th>Specialization</th>
                    <th>Total Bookings</th>
                    <th>Completed</th>
                    <th>Cancelled</th>
                    <th>Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.doctorWise.map((d) => (
                    <tr key={d.doctorName}>
                      <td>{d.doctorName}</td>
                      <td>{d.specialization}</td>
                      <td>{d.total}</td>
                      <td>{d.completed}</td>
                      <td>{d.cancelled}</td>
                      <td>₹{d.revenue}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="form-row">
              <div className="card doctor-section">
                <h3>Daily Appointment Report</h3>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Appointments</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reports.daily.map((d) => (
                      <tr key={d.date}>
                        <td>{formatDateDDMMYYYY(d.date)}</td>
                        <td>{d.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="card doctor-section">
                <h3>Monthly Appointment Report</h3>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Appointments</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reports.monthly.map((m) => (
                      <tr key={m.month}>
                        <td>{m.month}</td>
                        <td>{m.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {!loading && activeTab === 'settings' && (
          <div>
            <h2 className="section-heading">Clinic Settings</h2>
            <div className="card doctor-section">
              <h3>Clinic Name &amp; Contact Information</h3>
              <form onSubmit={handleSaveSettings} className="form">
                <div className="form-row">
                  <label className="form__field">
                    <span>Clinic Name</span>
                    <input
                      type="text"
                      value={settings.clinicName}
                      onChange={(e) =>
                        setSettings({ ...settings, clinicName: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label className="form__field">
                    <span>Contact Phone</span>
                    <input
                      type="text"
                      value={settings.contactPhone}
                      onChange={(e) =>
                        setSettings({ ...settings, contactPhone: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label className="form__field">
                    <span>Contact Email</span>
                    <input
                      type="email"
                      value={settings.contactEmail}
                      onChange={(e) =>
                        setSettings({ ...settings, contactEmail: e.target.value })
                      }
                      required
                    />
                  </label>
                </div>

                <label className="form__field">
                  <span>Clinic Address</span>
                  <input
                    type="text"
                    value={settings.address}
                    onChange={(e) =>
                      setSettings({ ...settings, address: e.target.value })
                    }
                  />
                </label>

                <div className="form-row">
                  <label className="checkbox-field">
                    <input
                      type="checkbox"
                      checked={settings.allowVideoConsultations}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          allowVideoConsultations: e.target.checked,
                        })
                      }
                    />
                    <span>Allow Video Consultations</span>
                  </label>
                  <label className="form__field">
                    <span>Video Discount (%)</span>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={settings.videoDiscountPercent}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          videoDiscountPercent: e.target.value,
                        })
                      }
                    />
                  </label>
                </div>

                <button type="submit" className="btn btn--primary">
                  Save Clinic Settings
                </button>
              </form>
            </div>
          </div>
        )}

        {!loading && activeTab === 'profile' && (
          <div>
            <h2 className="section-heading">My Profile</h2>
            <div className="form-row">
              <div className="card doctor-section">
                <h3>Edit Admin Profile</h3>
                <form onSubmit={handleSaveProfile} className="form">
                  <label className="form__field">
                    <span>Name</span>
                    <input
                      type="text"
                      value={profileForm.name}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, name: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label className="form__field">
                    <span>Email</span>
                    <input
                      type="email"
                      value={profileForm.email}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, email: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label className="form__field">
                    <span>Phone</span>
                    <input
                      type="tel"
                      pattern="\d{10}"
                      value={profileForm.phone}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, phone: e.target.value })
                      }
                      required
                    />
                  </label>
                  <button type="submit" className="btn btn--primary">
                    Update Profile
                  </button>
                </form>
              </div>

              <div className="card doctor-section">
                <h3>Change Password</h3>
                <form onSubmit={handleChangePassword} className="form">
                  <label className="form__field">
                    <span>Current Password</span>
                    <input
                      type="password"
                      value={passwordForm.currentPassword}
                      onChange={(e) =>
                        setPasswordForm({
                          ...passwordForm,
                          currentPassword: e.target.value,
                        })
                      }
                      required
                    />
                  </label>
                  <label className="form__field">
                    <span>New Password (min 6 chars)</span>
                    <input
                      type="password"
                      minLength={6}
                      value={passwordForm.newPassword}
                      onChange={(e) =>
                        setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                      }
                      required
                    />
                  </label>
                  <button type="submit" className="btn btn--primary">
                    Change Password
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
