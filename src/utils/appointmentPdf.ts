import { CLINIC_IMAGES, type BookingRequest } from '../data/clinic';
import {
  buildAppointmentPdfDoc,
  getAppointmentPdfFilename,
} from './appointmentPdfDoc';

let cachedClinicLogoDataUrl: string | null | undefined;
let logoLoadPromise: Promise<string | null> | null = null;

function loadClinicLogoDataUrl(): Promise<string | null> {
  if (cachedClinicLogoDataUrl !== undefined) {
    return Promise.resolve(cachedClinicLogoDataUrl);
  }
  if (logoLoadPromise) {
    return logoLoadPromise;
  }

  logoLoadPromise = fetch(CLINIC_IMAGES.logoPdf)
    .then((res) => (res.ok ? res.blob() : null))
    .then(
      (blob) =>
        new Promise<string | null>((resolve) => {
          if (!blob) {
            resolve(null);
            return;
          }
          const reader = new FileReader();
          reader.onloadend = () => {
            resolve(typeof reader.result === 'string' ? reader.result : null);
          };
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(blob);
        }),
    )
    .catch(() => null)
    .then((dataUrl) => {
      cachedClinicLogoDataUrl = dataUrl;
      return dataUrl;
    });

  return logoLoadPromise;
}

export async function downloadAppointmentPdf(
  booking: BookingRequest,
  cancelUrl?: string | null,
): Promise<void> {
  const logoDataUrl = await loadClinicLogoDataUrl();
  const doc = await buildAppointmentPdfDoc(booking, logoDataUrl, cancelUrl);
  doc.save(getAppointmentPdfFilename(booking.visitDate));
}
