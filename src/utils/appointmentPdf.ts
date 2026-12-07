import { jsPDF } from 'jspdf';
import { CLINIC_INFO, type BookingRequest } from '../data/clinic';

function formatDisplayDate(iso: string): string {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return iso;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function downloadAppointmentPdf(booking: BookingRequest): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;

  // Branded Teal Header Banner
  doc.setFillColor(7, 94, 99);
  doc.rect(0, 0, pageWidth, 42, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(CLINIC_INFO.clinicName.toUpperCase(), margin, 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const pdfDoctorRole = CLINIC_INFO.doctorRole.replace(/^BDS\s*·\s*/i, '');
  doc.text(`${CLINIC_INFO.doctorFull}  |  ${pdfDoctorRole}`, margin, 26);

  doc.setFontSize(9.5);
  doc.text(
    `${CLINIC_INFO.locationRegion}  |  Phone: ${CLINIC_INFO.phoneDisplay} / ${CLINIC_INFO.alternatePhoneDisplay}`,
    margin,
    34,
  );

  // Title & Reference Row
  let y = 56;
  doc.setTextColor(27, 27, 34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('Appointment Confirmation Slip', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(74, 68, 85);
  doc.text(`Ref: ${booking.id.toUpperCase()}`, pageWidth - margin, y, { align: 'right' });

  y += 6;
  doc.setDrawColor(200, 215, 209);
  doc.setLineWidth(0.4);
  doc.line(margin, y, pageWidth - margin, y);

  // Appointment Details Box
  y += 8;
  const rows: { label: string; value: string }[] = [
    { label: 'Patient Full Name', value: booking.patientName },
  ];

  const ageGenderValue = [
    booking.patientAge?.trim() ? `${booking.patientAge.trim()} yrs` : '',
    booking.patientGender?.trim(),
  ]
    .filter(Boolean)
    .join(' / ');
  if (ageGenderValue) {
    rows.push({ label: 'Age / Gender', value: ageGenderValue });
  }

  rows.push({ label: 'Mobile Number', value: booking.patientPhone });

  const locationValue = [booking.patientCity?.trim(), booking.patientState?.trim()]
    .filter(Boolean)
    .join(', ');
  if (locationValue) {
    rows.push({ label: 'Village / Town / City', value: locationValue });
  }

  rows.push(
    { label: 'Treatment / Reason', value: booking.visitReason },
    { label: 'Appointment Date', value: formatDisplayDate(booking.visitDate) },
    { label: 'Preferred Time', value: booking.timeSlot },
  );

  if (booking.notes.trim()) {
    rows.push({ label: 'Symptoms / Notes', value: booking.notes.trim() });
  }

  // Pre-calculate box height
  const labelWidth = 48;
  const valueWidth = contentWidth - labelWidth - 12;
  let boxHeight = 10;
  const preparedRows = rows.map((row) => {
    const lines = doc.splitTextToSize(row.value, valueWidth) as string[];
    const rowHeight = Math.max(8, lines.length * 5.5 + 3.5);
    boxHeight += rowHeight;
    return { ...row, lines, rowHeight };
  });

  doc.setFillColor(247, 248, 245);
  doc.setDrawColor(200, 215, 209);
  doc.roundedRect(margin, y, contentWidth, boxHeight, 3, 3, 'FD');

  let rowY = y + 9;
  for (const row of preparedRows) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(74, 68, 85);
    doc.text(row.label, margin + 6, rowY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(27, 27, 34);
    doc.text(row.lines, margin + labelWidth + 6, rowY);

    rowY += row.rowHeight;
  }

  // Visit Instructions & Clinic Details
  y += boxHeight + 12;
  doc.setFillColor(220, 236, 231);
  doc.roundedRect(margin, y, contentWidth, 34, 3, 3, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(7, 94, 99);
  doc.text('Clinic Location & Hours', margin + 6, y + 8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(27, 27, 34);
  const addressLines = doc.splitTextToSize(CLINIC_INFO.address, contentWidth - 12) as string[];
  doc.text(addressLines, margin + 6, y + 15);
  const weekdayHours = CLINIC_INFO.hoursWeekday.replace(/[–—]/g, '-');
  const sundayHours = CLINIC_INFO.hoursSunday.replace(/[–—]/g, '-');
  doc.text(
    `Mon-Sat: ${weekdayHours}   |   Sun: ${sundayHours}`,
    margin + 6,
    y + 26,
  );

  // Helpful Footer Note
  y += 44;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9.5);
  doc.setTextColor(74, 68, 85);
  const footerNote =
    'Please arrive 10 minutes before your scheduled slot. No advance payment is required - pay at the clinic after your consultation. Our desk will confirm your appointment via call or SMS.';
  const noteLines = doc.splitTextToSize(footerNote, contentWidth) as string[];
  doc.text(noteLines, margin, y);

  const safeDate = booking.visitDate || 'appointment';
  doc.save(`Krishna-Dental-Appointment-${safeDate}.pdf`);
}
