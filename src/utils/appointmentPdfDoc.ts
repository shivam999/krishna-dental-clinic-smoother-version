import type { jsPDF } from 'jspdf';

export interface AppointmentSlipPayload {
  id: string;
  patientName: string;
  patientAge?: string;
  patientGender?: string;
  patientPhone: string;
  patientCity?: string;
  patientState?: string;
  visitReason: string;
  visitDate: string;
  timeSlot: string;
  notes: string;
}

export const CLINIC_PDF_META = {
  clinicName: 'Krishna Dental Clinic',
  doctorFull: 'Dr. Saravan Kumar Vemula, BDS',
  doctorRole: 'Lead General Dentist and Bio Clear Specialist',
  locationRegion: 'Chilakaluripet · Palnadu 522616',
  address:
    'Opposite Sri Venkateswara Arya Vysya Kalyana Mandapam, Chilakaluripet, Andhra Pradesh 522616',
  phoneDisplay: '099486 04141',
  alternatePhoneDisplay: '93939 88929',
  hoursWeekday: '9:00 AM - 8:00 PM',
  hoursSunday: '10:30 AM - 3:00 PM',
} as const;

export function formatAppointmentDisplayDate(iso: string): string {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return iso;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function getAppointmentPdfFilename(visitDate: string): string {
  const safeDate = visitDate.replace(/[^0-9-]/g, '').slice(0, 16) || 'appointment';
  return `Krishna-Dental-Appointment-${safeDate}.pdf`;
}

const CLINIC_LOGO_ASPECT_RATIO = 773 / 1000;

export async function buildAppointmentPdfDoc(
  booking: AppointmentSlipPayload,
  logoDataUrl?: string | null,
  cancelUrl?: string | null,
): Promise<jsPDF> {
  const { jsPDF: JsPDF } = await import('jspdf');
  const doc = new JsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;

  // Branded Teal Header Banner
  const headerHeight = 44;
  doc.setFillColor(7, 94, 99);
  doc.rect(0, 0, pageWidth, headerHeight, 'F');

  let headerTextX = margin;
  if (logoDataUrl) {
    const badgeSize = 26;
    const badgeX = margin;
    const badgeY = (headerHeight - badgeSize) / 2;

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(200, 224, 220);
    doc.setLineWidth(0.35);
    doc.roundedRect(badgeX, badgeY, badgeSize, badgeSize, 4, 4, 'FD');

    const imgHeight = 22;
    const imgWidth = imgHeight * CLINIC_LOGO_ASPECT_RATIO;
    const imgX = badgeX + (badgeSize - imgWidth) / 2;
    const imgY = badgeY + (badgeSize - imgHeight) / 2;
    doc.addImage(logoDataUrl, 'JPEG', imgX, imgY, imgWidth, imgHeight);

    headerTextX = badgeX + badgeSize + 6;
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.text(CLINIC_PDF_META.clinicName.toUpperCase(), headerTextX, 18.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`${CLINIC_PDF_META.doctorFull}  |  ${CLINIC_PDF_META.doctorRole}`, headerTextX, 26.5);

  doc.setFontSize(9);
  doc.text(
    `${CLINIC_PDF_META.locationRegion}  |  Phone: ${CLINIC_PDF_META.phoneDisplay} / ${CLINIC_PDF_META.alternatePhoneDisplay}`,
    headerTextX,
    34,
  );

  // Title & Reference Row
  let y = 58;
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
    { label: 'Appointment Date', value: formatAppointmentDisplayDate(booking.visitDate) },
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
  const addressLines = doc.splitTextToSize(CLINIC_PDF_META.address, contentWidth - 12) as string[];
  doc.text(addressLines, margin + 6, y + 15);
  doc.text(
    `Mon-Sat: ${CLINIC_PDF_META.hoursWeekday}   |   Sun: ${CLINIC_PDF_META.hoursSunday}`,
    margin + 6,
    y + 26,
  );

  // Helpful Footer Note
  y += 44;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9.5);
  doc.setTextColor(74, 68, 85);
  const footerNote =
    'Please arrive 10 minutes before your scheduled slot. No advance payment is required - pay at the clinic after your consultation. Our desk will confirm your appointment via WhatsApp or call.';
  const noteLines = doc.splitTextToSize(footerNote, contentWidth) as string[];
  doc.text(noteLines, margin, y);

  if (cancelUrl && /^https?:\/\//i.test(cancelUrl)) {
    y += noteLines.length * 5 + 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(7, 94, 99);
    doc.textWithLink('Need to cancel and free this slot? Open your appointment slip page', margin, y, {
      url: cancelUrl,
    });
    doc.setFontSize(8);
    doc.setTextColor(90, 90, 102);
    const urlLines = doc.splitTextToSize(cancelUrl, contentWidth) as string[];
    doc.text(urlLines, margin, y + 4.5);
  }

  return doc;
}
