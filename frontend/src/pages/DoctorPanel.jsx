import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function DoctorPanel() {
  const { role } = useAuth();

  if (role !== 'doctor') {
    return <Navigate to="/my-appointments" replace />;
  }

  return (
    <section className="page-container">
      <div className="card">
        <h2>Doctor Panel</h2>
        <p className="placeholder-text">
          Placeholder for patient visit status updates (booked → checked-in →
          in-consultation → completed) and availability management.
        </p>
      </div>
    </section>
  );
}
