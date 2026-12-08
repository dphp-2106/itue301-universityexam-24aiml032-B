const appointmentEvents = require('../events/appointmentEvents');

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

appointmentEvents.on('appointment-booked', async ({ appointmentNo, doctorName, date, timeSlot }) => {
  try {
    const startTime = new Date().toISOString();
    console.log(
      `[REMINDER] start [${startTime}] - Sending SMS for ${appointmentNo} with ${doctorName} on ${new Date(date).toISOString().slice(0, 10)} at ${timeSlot}`
    );

    await delay(2000);

    const endTime = new Date().toISOString();
    console.log(
      `[REMINDER] done [${endTime}] - SMS reminder delivered for ${appointmentNo}`
    );
  } catch (err) {
    console.error('[REMINDER] error - Failed to process SMS reminder:', err.message);
  }
});
