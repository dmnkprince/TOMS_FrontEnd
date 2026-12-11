import { apiClient } from './apiClient';
import { getIncidents } from './incidentService';

/**
 * Compresses an image File to a lightweight JPEG base64 data URL.
 */
export function compressImageToBase64(file, maxWidth = 800, quality = 0.7) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve('');
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function lookupFromIncidentsFallback(query) {
  const rawUpper = String(query || '').trim().toUpperCase();
  const clean = rawUpper.replace(/[^A-Z0-9]/g, '');
  if (!clean) return null;

  const refParts = rawUpper.split('-').filter(Boolean);
  const extractedId =
    refParts.length >= 3 && refParts[0] === 'REF'
      ? refParts.slice(1, -1).join('').replace(/[^A-Z0-9]/g, '')
      : clean;

  const incRes = await getIncidents(null, { limit: 100 });
  const incidents = Array.isArray(incRes)
    ? incRes
    : Array.isArray(incRes?.incidents)
    ? incRes.incidents
    : Array.isArray(incRes?.data)
    ? incRes.data
    : [];

  const match = incidents.find((item) => {
    const ref = String(item.reference_number || item.id || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const plate = String(item.vehiclePlate || item.plate_number || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const mot = String(item.bodyNumber || item.body_number || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return (
      ref === clean ||
      plate === clean ||
      mot === clean ||
      (extractedId && (plate === extractedId || mot === extractedId)) ||
      (clean.length >= 4 && (ref.includes(clean) || plate.includes(clean) || mot.includes(clean)))
    );
  });

  if (!match) return null;

  return {
    reference_number: match.reference_number || match.id,
    plate_number: match.vehiclePlate !== '—' ? match.vehiclePlate : '',
    body_number: match.bodyNumber !== '—' ? match.bodyNumber : '',
    offence_titles: match.offenceType !== '—' ? match.offenceType : '',
    vehicle_type: match.vehicleType !== '—' ? match.vehicleType : '',
    vehicle_make: match.vehicleMake !== '—' ? match.vehicleMake : '',
    vehicle_color: match.vehicleColor !== '—' ? match.vehicleColor : '',
  };
}

export async function lookupImpoundVehicle(query) {
  try {
    const res = await apiClient.get('/impounds/lookup', { params: { query } });
    const data = res.data?.data || { incident: null, seizure: null };
    if (!data.incident) {
      const localMatch = await lookupFromIncidentsFallback(query);
      if (localMatch) {
        return { incident: localMatch, seizure: data.seizure || null };
      }
    }
    return data;
  } catch (err) {
    if (err.response?.status === 404 || !err.response) {
      const localMatch = await lookupFromIncidentsFallback(query);
      return { incident: localMatch, seizure: null };
    }
    throw err;
  }
}

export async function createSeizure(payload) {
  const plateOrMot =
    payload.plate_or_mot_number ||
    [payload.plate_number, payload.mot_number].filter(Boolean).join(' / ');
  const res = await apiClient.post('/impounds/seizures', {
    ...payload,
    plate_or_mot_number: plateOrMot,
  });
  return res.data;
}

export async function getSeizures() {
  const res = await apiClient.get('/impounds/seizures');
  return res.data?.data || [];
}

export async function createRelease(payload) {
  const plateOrMot =
    payload.plate_or_mot_number ||
    [payload.plate_number, payload.mot_number].filter(Boolean).join(' / ');
  const res = await apiClient.post('/impounds/releases', {
    ...payload,
    plate_or_mot_number: plateOrMot,
  });
  return res.data;
}

export async function getReleases() {
  const res = await apiClient.get('/impounds/releases');
  return res.data?.data || [];
}
