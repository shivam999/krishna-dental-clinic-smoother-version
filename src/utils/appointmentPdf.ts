import type { BookingRequest } from '../data/clinic';
import {
  buildAppointmentPdfDoc,
  getAppointmentPdfFilename,
} from './appointmentPdfDoc';

export function downloadAppointmentPdf(booking: BookingRequest): void {
  const doc = buildAppointmentPdfDoc(booking);
  doc.save(getAppointmentPdfFilename(booking.visitDate));
}
