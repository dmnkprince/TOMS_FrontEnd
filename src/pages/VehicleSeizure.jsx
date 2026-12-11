import React, { useState } from 'react';
import { ShieldAlert, Search, Upload, CheckCircle2, AlertCircle } from 'lucide-react';
import { Card, Button, Input, Select } from '../components/ui';
import ImpoundLookupBar from '../components/incidents/ImpoundLookupBar';
import {
  compressImageToBase64,
  lookupImpoundVehicle,
  createSeizure,
} from '../services/impoundService';

const DEPARTMENTS = [
  { value: 'Doo-Akpor Base', label: 'Doo-Akpor Base' },
  { value: 'Police Command', label: 'Police Command' },
  { value: 'Road Safety', label: 'Road Safety' },
];

function VehicleSeizure() {
  const today = new Date().toLocaleDateString('en-CA');
  const [form, setForm] = useState({
    incident_reference_number: '',
    plate_number: '',
    mot_number: '',
    offence_type: '',
    vehicle_type: '',
    vehicle_make: '',
    vehicle_color: '',
    driver_name: '',
    driver_license_number: '',
    driver_photo: '',
    date_arrested: today,
    fine_amount: '',
    department: 'Doo-Akpor Base',
  });
  const [lookupLoading, setLookupLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleLookup = async (customQuery) => {
    const q =
      typeof customQuery === 'string'
        ? customQuery.trim()
        : form.incident_reference_number.trim() ||
          form.plate_number.trim() ||
          form.mot_number.trim();
    if (!q) return;
    setLookupLoading(true);
    setFeedback(null);
    try {
      const { incident, seizure } = await lookupImpoundVehicle(q);
      if (seizure) {
        setFeedback({
          type: 'error',
          text: `This vehicle already has an active impound record (ID: ${seizure.id}, arrested ${seizure.date_arrested}).`,
        });
      } else if (incident) {
        setForm((prev) => ({
          ...prev,
          incident_reference_number: incident.reference_number || prev.incident_reference_number,
          plate_number: incident.plate_number || prev.plate_number,
          mot_number: incident.body_number || prev.mot_number,
          offence_type: incident.offence_titles || prev.offence_type,
          vehicle_type: incident.vehicle_type || prev.vehicle_type,
          vehicle_make: incident.vehicle_make || prev.vehicle_make,
          vehicle_color: incident.vehicle_color || prev.vehicle_color,
        }));
        setFeedback({ type: 'success', text: 'Vehicle details fetched from database.' });
      } else {
        setFeedback({
          type: 'info',
          text: 'No prior incident found. You can enter the vehicle details manually.',
        });
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Lookup failed.' });
    } finally {
      setLookupLoading(false);
    }
  };

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const base64 = await compressImageToBase64(file);
      setForm((prev) => ({ ...prev, driver_photo: base64 }));
    } catch {
      setFeedback({ type: 'error', text: 'Could not process driver photo.' });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);
    if (!form.plate_number.trim() && !form.mot_number.trim()) {
      setFeedback({ type: 'error', text: 'Please enter a Plate Number or MOT Number.' });
      return;
    }
    if (form.date_arrested && form.date_arrested > today) {
      setFeedback({ type: 'error', text: 'Date arrested cannot be in the future.' });
      return;
    }
    setSubmitting(true);
    try {
      await createSeizure(form);
      setFeedback({ type: 'success', text: 'Vehicle seizure recorded successfully.' });
      setForm({
        incident_reference_number: '',
        plate_number: '',
        mot_number: '',
        offence_type: '',
        vehicle_type: '',
        vehicle_make: '',
        vehicle_color: '',
        driver_name: '',
        driver_license_number: '',
        driver_photo: '',
        date_arrested: today,
        fine_amount: '',
        department: 'Doo-Akpor Base',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || err.message || 'Failed to record seizure.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 flex items-center justify-center shrink-0">
          <ShieldAlert size={24} />
        </div>
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Vehicle Seizure Form</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Capture impounded vehicle details, driver information, and custody department.
          </p>
        </div>
      </div>

      <Card>
        <form onSubmit={handleSubmit} className="space-y-5">
          <ImpoundLookupBar onSearch={handleLookup} loading={lookupLoading} />
          {feedback && (
            <div
              className={`flex items-center gap-2 p-3 rounded-xl text-xs font-medium border ${
                feedback.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              {feedback.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 flex flex-col sm:flex-row gap-2 items-stretch sm:items-end">
              <div className="flex-1">
                <Input
                  label="Incident Reference Number"
                  name="incident_reference_number"
                  value={form.incident_reference_number}
                  onChange={handleChange}
                  placeholder="Enter Incident Reference ID (e.g. REF-ABC123-202612071200)"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                icon={Search}
                loading={lookupLoading}
                onClick={handleLookup}
              >
                Fetch from DB
              </Button>
            </div>

            <Input
              label="Car Plate Number"
              name="plate_number"
              value={form.plate_number}
              readOnly
              className="bg-slate-50 cursor-not-allowed"
              placeholder="Fetched from DB"
            />
            <Input
              label="MOT Number"
              name="mot_number"
              value={form.mot_number}
              readOnly
              className="bg-slate-50 cursor-not-allowed"
              placeholder="Fetched from DB"
            />
            <Input
              label="Offence Type"
              name="offence_type"
              value={form.offence_type}
              readOnly
              className="bg-slate-50 cursor-not-allowed"
              placeholder="Fetched from DB"
            />
            <Input
              label="Vehicle Type"
              name="vehicle_type"
              value={form.vehicle_type}
              readOnly
              className="bg-slate-50 cursor-not-allowed"
              placeholder="Fetched from DB"
            />
            <Input
              label="Vehicle Make"
              name="vehicle_make"
              value={form.vehicle_make}
              readOnly
              className="bg-slate-50 cursor-not-allowed"
              placeholder="Fetched from DB"
            />
            <Input
              label="Vehicle Color"
              name="vehicle_color"
              value={form.vehicle_color}
              readOnly
              className="bg-slate-50 cursor-not-allowed"
              placeholder="Fetched from DB"
            />
            <Input
              label="Driver's Name *"
              name="driver_name"
              value={form.driver_name}
              onChange={handleChange}
              placeholder="Full name of driver"
              required
            />
            <Input
              label="Driver's Licence No."
              name="driver_license_number"
              value={form.driver_license_number}
              onChange={handleChange}
              placeholder="Licence number"
            />
            <Input
              label="Date Arrested *"
              type="date"
              name="date_arrested"
              value={form.date_arrested}
              max={today}
              onChange={handleChange}
              required
            />
            <Input
              label="Fine Amount (₦)"
              type="number"
              name="fine_amount"
              value={form.fine_amount}
              onChange={handleChange}
              placeholder="e.g. 15000"
            />
            <Select
              label="Department *"
              name="department"
              value={form.department}
              onChange={handleChange}
              options={DEPARTMENTS}
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
              Picture of Driver
            </label>
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                <Upload size={14} />
                Upload / Capture Photo
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
              {form.driver_photo && (
                <img
                  src={form.driver_photo}
                  alt="Driver preview"
                  className="w-20 h-20 object-cover rounded-xl border border-slate-200"
                />
              )}
            </div>
          </div>

          <div className="pt-2">
            <Button type="submit" variant="primary" size="lg" loading={submitting}>
              {submitting ? 'Saving Seizure...' : 'Submit Vehicle Seizure'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

export default VehicleSeizure;
