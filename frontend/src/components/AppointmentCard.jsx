const STATUS_COLOURS = {
  booked: '#2563eb',
  'checked-in': '#0d9488',
  'in-consultation': '#ea580c',
  completed: '#16a34a',
  cancelled: '#6b7280',
};

const formatDateDDMMYYYY = (dateValue) => {
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return String(dateValue);
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
};

export default function AppointmentCard({
  appointmentNo,
  doctorName,
  date,
  timeSlot,
  visitType,
  status,
  fee,
  onCancel,
}) {
  const badgeColor = STATUS_COLOURS[status] || '#6b7280';

  return (
    <article className="appointment-card">
      <div className="appointment-card__header">
        <div>
          <span className="appointment-card__no">{appointmentNo}</span>
          {visitType === 'video' && <span className="badge badge--video">VIDEO</span>}
        </div>
        <span
          className="badge badge--status"
          style={{ backgroundColor: badgeColor, color: '#ffffff' }}
        >
          {status}
        </span>
      </div>

      <h3 className="appointment-card__doctor">{doctorName}</h3>

      <div className="appointment-card__details">
        <div>
          <span className="label">Date</span>
          <span>{formatDateDDMMYYYY(date)}</span>
        </div>
        <div>
          <span className="label">Time Slot</span>
          <span>{timeSlot}</span>
        </div>
        <div>
          <span className="label">Visit Type</span>
          <span>{visitType}</span>
        </div>
        <div>
          <span className="label">Fee</span>
          <span>₹{fee}</span>
        </div>
      </div>

      {status === 'booked' && (
        <div className="appointment-card__actions">
          <button
            type="button"
            className="btn btn--danger"
            onClick={() => onCancel(appointmentNo)}
          >
            Cancel
          </button>
        </div>
      )}
    </article>
  );
}
