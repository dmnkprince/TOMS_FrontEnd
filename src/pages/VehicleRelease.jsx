import React, { useState } from 'react';
import { CheckSquare, Search, Upload, CheckCircle2, AlertCircle, Printer } from 'lucide-react';
import { Card, Button, Input, Select, Modal, Badge } from '../components/ui';
import ImpoundLookupBar from '../components/incidents/ImpoundLookupBar';
import {
  compressImageToBase64,
  lookupImpoundVehicle,
  createRelease,
} from '../services/impoundService';

function VehicleRelease() {
  const today = new Date().toLocaleDateString('en-CA');
  const [form, setForm] = useState({
    seizure_id: '',
    incident_reference_number: '',
    plate_number: '',
    mot_number: '',
    offence_type: '',
    vehicle_type: '',
    vehicle_make: '',
    vehicle_color: '',
    date_arrested: '',
    released_date: today,
    released_to: '',
    officer_name: '',
    department: '',
    amount_cited: '',
    citation_status: 'Paid / Cleared',
    receipt_photo: '',
    driver_photo: '',
  });
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupMatches, setLookupMatches] = useState([]);
  const [hasSelectedRecord, setHasSelectedRecord] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [submittedRelease, setSubmittedRelease] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
      ...(name === 'plate_number' || name === 'mot_number' || name === 'incident_reference_number'
        ? { seizure_id: '' }
        : {}),
    }));
  };

  const applyReleaseMatch = (sz, inc = null) => {
    setForm((prev) => ({
      ...prev,
      seizure_id: sz?.id || prev.seizure_id,
      incident_reference_number:
        sz?.incident_reference_number ||
        inc?.reference_number ||
        prev.incident_reference_number,
      plate_number:
        sz?.plate_number ||
        inc?.plate_number ||
        sz?.plate_or_mot_number?.split('/')[0]?.trim() ||
        prev.plate_number,
      mot_number:
        sz?.mot_number ||
        inc?.body_number ||
        sz?.plate_or_mot_number?.split('/')[1]?.trim() ||
        prev.mot_number,
      offence_type: sz?.offence_type || inc?.offence_titles || prev.offence_type,
      vehicle_type: sz?.vehicle_type || inc?.vehicle_type || prev.vehicle_type,
      vehicle_make: sz?.vehicle_make || inc?.vehicle_make || prev.vehicle_make,
      vehicle_color: sz?.vehicle_color || inc?.vehicle_color || prev.vehicle_color,
      date_arrested: sz?.date_arrested || prev.date_arrested,
      department: sz?.department || prev.department,
      amount_cited:
        sz?.fine_amount !== undefined && sz?.fine_amount !== null
          ? String(sz.fine_amount)
          : prev.amount_cited,
      driver_photo: sz?.driver_photo || prev.driver_photo,
    }));
    setLookupMatches([]);
    setHasSelectedRecord(true);
    setFeedback({
      type: 'success',
      text: sz
        ? 'Fetched details from Vehicle Seizure record.'
        : 'Fetched vehicle details from Incident database.',
    });
  };

  const handleLookup = async (customQuery, mode = 'reference') => {
    const q =
      typeof customQuery === 'string'
        ? customQuery.trim()
        : form.plate_number.trim() ||
          form.mot_number.trim() ||
          form.incident_reference_number.trim();
    if (!q) return;
    setLookupLoading(true);
    setFeedback(null);
    setLookupMatches([]);
    setHasSelectedRecord(false);
    try {
      const { incident, incidents = [], seizure, seizures = [] } = await lookupImpoundVehicle(q, mode);
      const seizureList = seizures.length > 0 ? seizures : seizure ? [seizure] : [];
      const seizureRefs = new Set(
        seizureList.map((s) => s.incident_reference_number).filter(Boolean)
      );
      const citedIncidents = (incidents.length > 0 ? incidents : incident ? [incident] : []).filter(
        (inc) =>
          String(inc.status || '').toLowerCase() === 'cited' &&
          !seizureRefs.has(inc.reference_number)
      );
      const combinedMatches = [
        ...seizureList.map((sz) => ({ _type: 'seizure', data: sz })),
        ...citedIncidents.map((inc) => ({ _type: 'incident', data: inc })),
      ];
      const isLiveFilter = mode === 'plate' || mode === 'mot';
      if (combinedMatches.length > 1 || (isLiveFilter && combinedMatches.length === 1)) {
        setLookupMatches(combinedMatches);
        setFeedback({
          type: 'info',
          text: `Found ${combinedMatches.length} ${combinedMatches.length === 1 ? 'record' : 'records'} to process. Click Select below.`,
        });
      } else if (isLiveFilter && combinedMatches.length === 0) {
        setFeedback({
          type: 'info',
          text: 'No active impound/seizure or unpaid citation found for this vehicle.',
        });
      } else if (seizureList.length === 1 || incident) {
        applyReleaseMatch(seizureList[0] || null, incident);
      } else {
        setFeedback({
          type: 'info',
          text: 'No matching seizure or incident found. You can enter details manually.',
        });
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Lookup failed.' });
    } finally {
      setLookupLoading(false);
    }
  };

  const handleReceiptChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const base64 = await compressImageToBase64(file);
      setForm((prev) => ({ ...prev, receipt_photo: base64 }));
    } catch {
      setFeedback({ type: 'error', text: 'Could not process receipt photo.' });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);
    if (!form.plate_number.trim() && !form.mot_number.trim()) {
      setFeedback({ type: 'error', text: 'Please enter a Plate Number or MOT Number.' });
      return;
    }
    if (form.date_arrested && form.released_date && form.released_date < form.date_arrested) {
      setFeedback({ type: 'error', text: 'Released date cannot be earlier than the arrest date.' });
      return;
    }
    if (form.date_arrested && form.date_arrested > today) {
      setFeedback({ type: 'error', text: 'Date arrested cannot be in the future.' });
      return;
    }
    if (form.released_date && form.released_date > today) {
      setFeedback({ type: 'error', text: 'Released date cannot be in the future.' });
      return;
    }
    setSubmitting(true);
    try {
      await createRelease(form);
      setSubmittedRelease({ ...form });
      setFeedback({ type: 'success', text: 'Vehicle release recorded successfully.' });
      setForm({
        seizure_id: '',
        incident_reference_number: '',
        plate_number: '',
        mot_number: '',
        offence_type: '',
        vehicle_type: '',
        vehicle_make: '',
        vehicle_color: '',
        date_arrested: '',
        released_date: today,
        released_to: '',
        officer_name: '',
        department: '',
        amount_cited: '',
        citation_status: 'Paid / Cleared',
        receipt_photo: '',
        driver_photo: '',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || err.message || 'Failed to record release.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center justify-center shrink-0">
          <CheckSquare size={24} />
        </div>
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Vehicle Release Form</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Fetch impounded vehicle details and record official release with receipt.
          </p>
        </div>
      </div>

      <Card>
        <form onSubmit={handleSubmit} className="space-y-5">
          <ImpoundLookupBar
            onSearch={handleLookup}
            onClear={() => {
              setLookupMatches([]);
              setHasSelectedRecord(false);
            }}
            loading={lookupLoading}
          />

          {lookupMatches.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-slate-600 font-medium">
                Found <span className="font-bold text-slate-900">{lookupMatches.length}</span>{' '}
                {lookupMatches.length === 1 ? 'record' : 'records'}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {lookupMatches.map((entry, idx) => {
                  const isSeizure = entry._type === 'seizure';
                  const item = entry.data;
                  return (
                    <div
                      key={item.id || item.reference_number || idx}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-emerald-200 bg-white shadow-sm"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-slate-900 text-sm">
                            {item.plate_number || item.plate_or_mot_number || '—'}
                          </span>
                          <Badge variant="warning">
                            {isSeizure ? 'Impounded' : 'Cited (Unpaid)'}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-600 truncate">
                          {[item.vehicle_color, item.vehicle_make, item.vehicle_type]
                            .filter(Boolean)
                            .join(' ') || '—'}
                        </p>
                        <p className="text-xs font-medium text-emerald-800 truncate">
                          {(isSeizure ? item.offence_type : item.offence_titles) || 'Traffic Violation'} •{' '}
                          {isSeizure
                            ? `Arrested ${item.date_arrested || '—'}`
                            : item.incident_date
                            ? String(item.incident_date).slice(0, 10)
                            : '—'}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          isSeizure ? applyReleaseMatch(item, null) : applyReleaseMatch(null, item)
                        }
                      >
                        Select
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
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

          {hasSelectedRecord && (
            <>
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
              label="Date Arrested"
              type="date"
              name="date_arrested"
              value={form.date_arrested}
              max={today}
              onChange={handleChange}
            />
            <Input
              label="Department"
              name="department"
              value={form.department}
              onChange={handleChange}
              placeholder="Fetched from seizure form"
            />
            <Input
              label="Amount Cited (₦)"
              type="number"
              name="amount_cited"
              value={form.amount_cited}
              onChange={handleChange}
              placeholder="e.g. 15000"
            />
            <Input
              label="Released Date *"
              type="date"
              name="released_date"
              value={form.released_date}
              max={today}
              onChange={handleChange}
              required
            />
            <Input
              label="Released To Whom *"
              name="released_to"
              value={form.released_to}
              onChange={handleChange}
              placeholder="Full name of recipient"
              required
            />
            <Input
              label="Name of Officer *"
              name="officer_name"
              value={form.officer_name}
              onChange={handleChange}
              placeholder="Releasing officer's name"
              required
            />
            <Select
              label="Citation / Payment Status *"
              name="citation_status"
              value={form.citation_status}
              onChange={handleChange}
              options={[
                { value: 'Paid / Cleared', label: 'Paid / Cleared' },
                { value: 'Cited (Unpaid)', label: 'Cited (Unpaid)' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
                Picture of Receipt
              </label>
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                  <Upload size={14} />
                  Upload Receipt
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleReceiptChange}
                    className="hidden"
                  />
                </label>
                {form.receipt_photo && (
                  <img
                    src={form.receipt_photo}
                    alt="Receipt preview"
                    className="w-20 h-20 object-cover rounded-xl border border-slate-200"
                  />
                )}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
                Picture of Driver (from Seizure)
              </label>
              {form.driver_photo ? (
                <img
                  src={form.driver_photo}
                  alt="Driver from seizure"
                  className="w-20 h-20 object-cover rounded-xl border border-slate-200"
                />
              ) : (
                <p className="text-xs text-slate-400">No driver photo loaded.</p>
              )}
            </div>
          </div>

          <div className="pt-2">
            <Button type="submit" variant="primary" size="lg" loading={submitting}>
              {submitting ? 'Saving Release...' : 'Submit Vehicle Release'}
            </Button>
          </div>
            </>
          )}
        </form>
      </Card>

      {submittedRelease && (
        <Modal
          isOpen={Boolean(submittedRelease)}
          onClose={() => setSubmittedRelease(null)}
          title="Vehicle Release Clearance"
          subtitle={`Reference: ${submittedRelease.incident_reference_number || 'N/A'}`}
          size="lg"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button variant="secondary" icon={Printer} onClick={() => window.print()}>
                Print Clearance
              </Button>
              <Button variant="primary" onClick={() => setSubmittedRelease(null)}>
                Close
              </Button>
            </div>
          }
        >
          <div className="space-y-4 text-sm text-slate-800">
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="font-semibold">Citation / Payment Status</span>
              <Badge
                variant={
                  String(submittedRelease.citation_status).toLowerCase().includes('paid')
                    ? 'success'
                    : 'warning'
                }
              >
                {submittedRelease.citation_status}
              </Badge>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div><strong className="text-slate-500 block">Plate Number:</strong> {submittedRelease.plate_number || '—'}</div>
              <div><strong className="text-slate-500 block">MOT Number:</strong> {submittedRelease.mot_number || '—'}</div>
              <div><strong className="text-slate-500 block">Offence Type:</strong> {submittedRelease.offence_type || '—'}</div>
              <div><strong className="text-slate-500 block">Amount Cited:</strong> ₦{Number(submittedRelease.amount_cited || 0).toLocaleString()}</div>
              <div><strong className="text-slate-500 block">Vehicle:</strong> {[submittedRelease.vehicle_color, submittedRelease.vehicle_make, submittedRelease.vehicle_type].filter(Boolean).join(' ') || '—'}</div>
              <div><strong className="text-slate-500 block">Department:</strong> {submittedRelease.department || '—'}</div>
              <div><strong className="text-slate-500 block">Date Arrested:</strong> {submittedRelease.date_arrested || '—'}</div>
              <div><strong className="text-slate-500 block">Released Date:</strong> {submittedRelease.released_date}</div>
              <div><strong className="text-slate-500 block">Released To:</strong> {submittedRelease.released_to}</div>
              <div><strong className="text-slate-500 block">Releasing Officer:</strong> {submittedRelease.officer_name}</div>
            </div>
            {(submittedRelease.driver_photo || submittedRelease.receipt_photo) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                {submittedRelease.driver_photo && (
                  <div>
                    <strong className="text-xs text-slate-500 block mb-1">Driver Photo</strong>
                    <img
                      src={submittedRelease.driver_photo}
                      alt="Driver"
                      className="w-24 h-24 object-cover rounded-xl border border-slate-200"
                    />
                  </div>
                )}
                {submittedRelease.receipt_photo && (
                  <div>
                    <strong className="text-xs text-slate-500 block mb-1">Receipt Photo</strong>
                    <img
                      src={submittedRelease.receipt_photo}
                      alt="Receipt"
                      className="w-24 h-24 object-cover rounded-xl border border-slate-200"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

export default VehicleRelease;
