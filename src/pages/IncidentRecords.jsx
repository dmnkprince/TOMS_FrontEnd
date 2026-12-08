// src/pages/IncidentRecords.jsx
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { formatDate, formatDateTime } from '../utils/formatters';
import {
  Plus,
  Search,
  Filter,
  FileSpreadsheet,
  RefreshCw,
  Clock,
  Download,
  Eye,
  Car,
  Calendar,
  MapPin,
  FileText,
  Shield,
  Palette,
  Wrench,
  CheckCircle2,
  RotateCcw,
  Edit3,
  Printer,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { Card, Table, Button, Input, Select, SearchableSelect, Badge, Modal, useToast } from '../components/ui';
import { getIncidents, syncOfflineIncidents, deleteIncident } from '../services/incidentService';
import { useAuth } from '../context/AuthContext';
import { NIGERIAN_STATES } from '../constants/states';
import EditIncidentModal from '../components/incidents/EditIncidentModal';
import PrintIncidentModal from '../components/incidents/PrintIncidentModal';

function IncidentRecords() {
  const { user } = useAuth();
  const addToast = useToast();
  const userRole = user?.role ? String(user.role).toLowerCase() : '';
  const canEdit = userRole === 'admin' || userRole === 'supervisor';

  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [searchMode, setSearchMode] = useState('plate');
  const [plateFilter, setPlateFilter] = useState('');
  const [motFilter, setMotFilter] = useState('');
  const [makeFilter, setMakeFilter] = useState('');
  const [modelFilter, setModelFilter] = useState('');
  const [fieldColorFilter, setFieldColorFilter] = useState('');
  const [selectedOffence, setSelectedOffence] = useState('');
  const [selectedState, setSelectedState] = useState('');
  const [selectedVehicleType, setSelectedVehicleType] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [exporting, setExporting] = useState(false);
  const [activeRecord, setActiveRecord] = useState(null);
  const [editingRecord, setEditingRecord] = useState(null);
  const [printingRecord, setPrintingRecord] = useState(null);
  const [deletingRecord, setDeletingRecord] = useState(null);
  const [deletingLoading, setDeletingLoading] = useState(false);

  const confirmDeleteRecord = async () => {
    if (!deletingRecord) return;
    setDeletingLoading(true);
    try {
      const recordId = deletingRecord.id || deletingRecord.reference_number;
      await deleteIncident(recordId);
      setIncidents((prev) =>
        prev.filter(
          (item) =>
            item.id !== recordId &&
            item.reference_number !== recordId &&
            item.id !== deletingRecord.id &&
            item.reference_number !== deletingRecord.reference_number
        )
      );
      if (
        activeRecord &&
        (activeRecord.id === deletingRecord.id ||
          activeRecord.reference_number === deletingRecord.reference_number ||
          activeRecord.id === recordId)
      ) {
        setActiveRecord(null);
      }
      setDeletingRecord(null);
      if (addToast) {
        addToast('Incident record deleted successfully.', 'success');
      }
    } catch (err) {
      console.error('Failed to delete incident', err);
      if (addToast) {
        addToast(err.response?.data?.message || err.message || 'Failed to delete record.', 'error');
      }
    } finally {
      setDeletingLoading(false);
    }
  };

  const handleSaveEditedRecord = (updatedRecord) => {
    setIncidents((prev) =>
      prev.map((item) => {
        const matchesId = item.id && (item.id === updatedRecord.id || item.id === updatedRecord.reference_number);
        const matchesRef = item.reference_number && (item.reference_number === updatedRecord.id || item.reference_number === updatedRecord.reference_number);
        return matchesId || matchesRef ? { ...item, ...updatedRecord } : item;
      })
    );
    if (
      activeRecord &&
      (activeRecord.id === updatedRecord.id ||
        activeRecord.reference_number === updatedRecord.id ||
        activeRecord.reference_number === updatedRecord.reference_number)
    ) {
      setActiveRecord((prev) => ({ ...prev, ...updatedRecord }));
    }
    if (addToast) {
      addToast('Incident record updated successfully.', 'success');
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      // Sync any pending offline records if online
      await syncOfflineIncidents().catch(() => {});
      const res = await getIncidents(user);
      const list = res.data || [];
      setIncidents(list);
    } catch (err) {
      console.error('Failed to load incidents', err);
    } finally {
      setLoading(false);
    }
  };

  const handleExportCSV = () => {
    if (!filtered || filtered.length === 0) return;
    const headers = [
      'Plate Number',
      'MOT Number',
      'Vehicle Type',
      'Make',
      'Model',
      'Color',
      'Time',
      'Date',
      'Offence Type',
      'Location',
      'State Registered',
      'Description',
    ];
    const rows = filtered.map((r) => [
      `"${r.vehiclePlate || ''}"`,
      `"${r.bodyNumber || ''}"`,
      `"${r.vehicleType || ''}"`,
      `"${r.vehicleMake || ''}"`,
      `"${r.vehicleModel || ''}"`,
      `"${r.vehicleColor || ''}"`,
      `"${r.time || ''}"`,
      `"${r.date || ''}"`,
      `"${r.offenceType || ''}"`,
      `"${r.location || ''}"`,
      `"${r.stateRegistered || ''}"`,
      `"${(r.description || '').replace(/"/g, '""')}"`,
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `TOMS_Incident_Report_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExport = async () => {
    const isAuthorized = user?.role === 'admin' || user?.role === 'supervisor';
    if (isAuthorized) {
      setExporting(true);
      try {
        let base = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || '';
        if (!base.endsWith('/api/v1')) base = `${base}/api/v1`;
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        const url = `${base}/auth/export/incidents${params.toString() ? `?${params.toString()}` : ''}`;
        const token = localStorage.getItem('toms_token');

        const response = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) throw new Error('Excel export failed');
        const blob = await response.blob();
        const disposition = response.headers.get('Content-Disposition');
        let filename = 'incident_reports.xlsx';
        if (disposition && disposition.includes('filename=')) {
          filename = disposition.split('filename=')[1].replace(/"/g, '').trim();
        }
        const urlObj = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = urlObj;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(urlObj);
        return;
      } catch (err) {
        console.warn('Backend Excel export failed, falling back to CSV export:', err);
      } finally {
        setExporting(false);
      }
    }
    handleExportCSV();
  };

  useEffect(() => {
    loadData();
  }, [user?.id, user?.role]);

  // Distinct offence types for the filter dropdown
  const offenceOptions = Array.from(
    new Set(incidents.map((i) => i.offenceType).filter(Boolean))
  );

  // Distinct vehicle types for the filter dropdown
  const vehicleTypeOptions = Array.from(
    new Set(incidents.map((i) => i.vehicleType).filter(Boolean))
  );

  const stripHyphens = (val) => String(val || '').toLowerCase().replace(/-/g, '');

  const filtered = incidents.filter((row) => {
    if (searchMode !== 'advanced') {
      if (searchMode === 'date') {
        const matchesStart = !startDate || (row.date && row.date >= startDate);
        const matchesEnd = !endDate || (row.date && row.date <= endDate);
        return matchesStart && matchesEnd;
      }

      const term = search.trim().toLowerCase();
      const termNoHyphen = stripHyphens(search.trim());
      if (!term) return true;

      switch (searchMode) {
        case 'plate':
          return stripHyphens(row.vehiclePlate).includes(termNoHyphen);
        case 'mot':
          return stripHyphens(row.bodyNumber).includes(termNoHyphen);
        case 'offenceType':
          return (row.offenceType || '').toLowerCase().includes(term);
        case 'state':
          return (row.stateRegistered || '').toLowerCase().includes(term);
        case 'make':
          return (row.vehicleMake || '').toLowerCase().includes(term);
        case 'model':
          return (row.vehicleModel || '').toLowerCase().includes(term);
        case 'vehicleType':
          return (row.vehicleType || '').toLowerCase().includes(term);
        default:
          return true;
      }
    }

    // Advanced Search: Stacked Filtration
    const matchesPlate =
      !plateFilter || stripHyphens(row.vehiclePlate).includes(stripHyphens(plateFilter));
    const matchesMot =
      !motFilter || stripHyphens(row.bodyNumber).includes(stripHyphens(motFilter));
    const matchesMake =
      !makeFilter || (row.vehicleMake || '').toLowerCase().includes(makeFilter.trim().toLowerCase());
    const matchesModel =
      !modelFilter || (row.vehicleModel || '').toLowerCase().includes(modelFilter.trim().toLowerCase());
    const matchesOffence = !selectedOffence || row.offenceType === selectedOffence;
    const matchesState =
      !selectedState || row.stateRegistered?.toLowerCase() === selectedState.toLowerCase();
    const matchesVehicleType =
      !selectedVehicleType || row.vehicleType === selectedVehicleType;
    const matchesStartDate = !startDate || (row.date && row.date >= startDate);
    const matchesEndDate = !endDate || (row.date && row.date <= endDate);

    return (
      matchesPlate &&
      matchesMot &&
      matchesMake &&
      matchesModel &&
      matchesOffence &&
      matchesState &&
      matchesVehicleType &&
      matchesStartDate &&
      matchesEndDate
    );
  });

  // Table columns displaying the details captured on the register incident page:
  // 1. Vehicle Plate Number
  // 2. MOT Number
  // 3. Vehicle Type
  // 4. Make
  // 5. Model
  // 6. Color
  // 7. Time (auto-captured from system time)
  // 8. Date (auto-captured from system date)
  // 9. Offence Type
  // 10. Location
  // 11. Description / Notes
  // 12. Action (View)
  const columns = [
    {
      label: 'Plate Number',
      key: 'vehiclePlate',
      render: (val) => (
        <span className="font-mono font-bold text-xs bg-emerald-50 text-emerald-900 border border-emerald-200/80 px-2.5 py-1 rounded-md tracking-wider">
          {val || '—'}
        </span>
      ),
    },
    {
      label: 'MOT Number',
      key: 'bodyNumber',
      render: (val) => (
        <span className="font-mono font-bold text-xs text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
          {val && val !== '—' ? val : '—'}
        </span>
      ),
    },
    {
      label: 'Vehicle Type',
      key: 'vehicleType',
      render: (val) => (
        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
          {val || 'Car'}
        </span>
      ),
    },
    {
      label: 'Make',
      key: 'vehicleMake',
      render: (val) => (
        <span className="text-xs font-medium text-slate-800">
          {val && val !== 'Standard' ? val : '—'}
        </span>
      ),
    },
    {
      label: 'Model',
      key: 'vehicleModel',
      render: (val) => (
        <span className="text-xs font-medium text-slate-800">
          {val && val !== 'Standard' ? val : '—'}
        </span>
      ),
    },
    {
      label: 'Color',
      key: 'vehicleColor',
      render: (val) => (
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-700">
          {val && val !== 'Standard' && val !== '—' && (
            <span
              className="w-2.5 h-2.5 rounded-full border border-slate-300 inline-block"
              style={{
                backgroundColor:
                  val.toLowerCase() === 'white'
                    ? '#ffffff'
                    : val.toLowerCase() === 'black'
                    ? '#111827'
                    : val.toLowerCase() === 'silver' || val.toLowerCase() === 'grey'
                    ? '#9ca3af'
                    : val.toLowerCase() === 'red' || val.toLowerCase() === 'maroon'
                    ? '#dc2626'
                    : val.toLowerCase() === 'blue'
                    ? '#2563eb'
                    : val.toLowerCase() === 'green'
                    ? '#16a34a'
                    : val.toLowerCase() === 'yellow' || val.toLowerCase() === 'gold'
                    ? '#eab308'
                    : '#cbd5e1',
              }}
            />
          )}
          {val && val !== 'Standard' ? val : '—'}
        </span>
      ),
    },
    {
      label: 'Time ',
      key: 'time',
      render: (val) => (
        <span className="font-mono font-bold text-xs text-emerald-800 bg-emerald-50/60 px-2 py-0.5 rounded border border-emerald-200/50">
          {val || '—'}
        </span>
      ),
    },
    {
      label: 'Date ',
      key: 'date',
      render: (val) => (
        <span className="font-mono text-xs text-slate-600">
          {val || '—'}
        </span>
      ),
    },
    {
      label: 'Offence Type',
      key: 'offenceType',
      render: (val) => (
        <span className="inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
          {val || 'Traffic Violation'}
        </span>
      ),
    },
    {
      label: 'Location',
      key: 'location',
      render: (val) => (
        <span className="text-xs text-slate-700">
          {val || '—'}
        </span>
      ),
    },
    {
      label: 'State',
      key: 'stateRegistered',
      render: (val) => (
        <span className="text-xs font-semibold text-slate-700 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
          {val && val !== '—' ? val : '—'}
        </span>
      ),
    },
    {
      label: 'Description / Notes',
      key: 'description',
      render: (val) => (
        <span className="text-xs text-slate-600 line-clamp-2 max-w-xs" title={val}>
          {val || '—'}
        </span>
      ),
    },
    {
      label: 'Action',
      key: 'action',
      align: 'center',
      render: (_, row) => (
        <div className="flex items-center justify-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button
            variant="secondary"
            size="sm"
            icon={Eye}
            onClick={() => setActiveRecord(row)}
            className="text-xs font-semibold hover:bg-emerald-50 hover:text-emerald-800"
            title="View Details"
          >
            
          </Button>
          {canEdit && (
            <>
              <Button
                variant="outline"
                size="sm"
                icon={Edit3}
                onClick={() => setEditingRecord(row)}
                className="text-xs font-semibold hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300"
                title="Edit Record"
              >
                
              </Button>
              <Button
                variant="outline"
                size="sm"
                icon={Trash2}
                onClick={() => setDeletingRecord(row)}
                className="text-xs font-semibold text-rose-700 hover:bg-rose-50 hover:text-rose-800 hover:border-rose-300"
                title="Delete Record"
              >
                
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner - Dark Green & White Theme */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/90 shadow-2xs">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center justify-center">
              <FileSpreadsheet size={22} />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                Incident Records
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Displays records of  traffic incident.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="md"
            icon={RefreshCw}
            onClick={loadData}
            loading={loading}
            title="Reload records"
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* Filter and Table Card (or Field Officer Search-Only Lookup) */}
      {String(user?.role || '').toLowerCase() === 'field_agent' ? (
        <Card>
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Field Vehicle Lookup</h2>
              <p className="text-xs text-slate-500">
                Search by Plate Number, MOT Number, Brand Name (Make), or Color (hyphens optional).
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="w-full sm:w-48">
                <Select
                  value={searchMode}
                  onChange={(e) => {
                    setSearchMode(e.target.value);
                    setSearch('');
                  }}
                  options={[
                    { value: 'plate', label: 'Plate No' },
                    { value: 'mot', label: 'MOT No' },
                    { value: 'make', label: 'Brand (Make)' },
                    { value: 'color', label: 'Color' },
                    { value: 'advanced', label: 'Advanced Search' },
                  ]}
                />
              </div>

              {searchMode !== 'advanced' && (
                <div className="flex-1">
                  <Input
                    icon={Search}
                    placeholder={
                      searchMode === 'plate'
                        ? 'Search Plate No (hyphens optional)...'
                        : searchMode === 'mot'
                        ? 'Search MOT No (hyphens optional)...'
                        : searchMode === 'make'
                        ? 'Search Brand / Make (e.g. Toyota)...'
                        : 'Search Color (e.g. Black)...'
                    }
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              )}
            </div>

            {searchMode === 'advanced' && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <Input
                    placeholder="Plate No (hyphens optional)"
                    value={plateFilter}
                    onChange={(e) => setPlateFilter(e.target.value)}
                  />
                  <Input
                    placeholder="MOT No (hyphens optional)"
                    value={motFilter}
                    onChange={(e) => setMotFilter(e.target.value)}
                  />
                  <Input
                    placeholder="Brand / Make (e.g. Toyota)"
                    value={makeFilter}
                    onChange={(e) => setMakeFilter(e.target.value)}
                  />
                  <Input
                    placeholder="Color (e.g. Black)"
                    value={fieldColorFilter}
                    onChange={(e) => setFieldColorFilter(e.target.value)}
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setPlateFilter('');
                      setMotFilter('');
                      setMakeFilter('');
                      setFieldColorFilter('');
                    }}
                    className="text-xs font-bold text-slate-600 hover:text-slate-900 underline"
                  >
                    Clear Filters
                  </button>
                </div>
              </div>
            )}

            {(() => {
              const hasInput =
                searchMode === 'advanced'
                  ? Boolean(
                      plateFilter.trim() ||
                        motFilter.trim() ||
                        makeFilter.trim() ||
                        fieldColorFilter.trim()
                    )
                  : Boolean(search.trim());

              if (!hasInput) {
                return (
                  <div className="p-8 text-center rounded-xl bg-slate-50 border border-slate-200/80 text-slate-500 text-sm">
                    {searchMode === 'advanced'
                      ? 'Enter one or more fields above to search records.'
                      : 'Enter a search term above to look up vehicle records.'}
                  </div>
                );
              }

              const fieldMatches = incidents.filter((row) => {
                if (searchMode !== 'advanced') {
                  const term = search.trim().toLowerCase();
                  const termNoHyphen = stripHyphens(search.trim());
                  switch (searchMode) {
                    case 'plate':
                      return stripHyphens(row.vehiclePlate).includes(termNoHyphen);
                    case 'mot':
                      return stripHyphens(row.bodyNumber).includes(termNoHyphen);
                    case 'make':
                      return (row.vehicleMake || '').toLowerCase().includes(term);
                    case 'color':
                      return (row.vehicleColor || '').toLowerCase().includes(term);
                    default:
                      return true;
                  }
                }

                const matchesPlate =
                  !plateFilter.trim() ||
                  stripHyphens(row.vehiclePlate).includes(stripHyphens(plateFilter));
                const matchesMot =
                  !motFilter.trim() ||
                  stripHyphens(row.bodyNumber).includes(stripHyphens(motFilter));
                const matchesMake =
                  !makeFilter.trim() ||
                  (row.vehicleMake || '').toLowerCase().includes(makeFilter.trim().toLowerCase());
                const matchesColor =
                  !fieldColorFilter.trim() ||
                  (row.vehicleColor || '').toLowerCase().includes(fieldColorFilter.trim().toLowerCase());

                return matchesPlate && matchesMot && matchesMake && matchesColor;
              });

              if (fieldMatches.length === 0) {
                return (
                  <div className="p-8 text-center rounded-xl bg-slate-50 border border-slate-200/80 text-slate-500 text-sm">
                    No matching record found.
                  </div>
                );
              }

              return (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-slate-500">
                    Found <strong className="text-emerald-800">{fieldMatches.length}</strong> matching {fieldMatches.length === 1 ? 'record' : 'records'}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {fieldMatches.map((row, idx) => (
                      <div
                        key={row.id || idx}
                        className="p-4 rounded-xl border border-slate-200 bg-white hover:border-emerald-300 transition flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-slate-900 text-sm">
                              {row.vehiclePlate || '—'}
                            </span>
                            {row.bodyNumber && row.bodyNumber !== '—' && (
                              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                MOT: {row.bodyNumber}
                              </span>
                            )}
                            {(() => {
                              const st = String(row.status || '').toLowerCase();
                              if (st === 'paid' || st === 'paid / cleared') {
                                return <Badge variant="success">Paid / Cleared</Badge>;
                              }
                              if (st === 'cited' || st === 'cited (unpaid)') {
                                return <Badge variant="warning">Cited (Unpaid)</Badge>;
                              }
                              return <Badge variant="neutral">Uncited</Badge>;
                            })()}
                          </div>
                          <p className="text-xs text-slate-600 truncate">
                            {[row.vehicleColor, row.vehicleMake, row.vehicleModel, row.vehicleType]
                              .filter((v) => v && v !== '—')
                              .join(' ') || '—'}
                          </p>
                          <p className="text-xs font-medium text-emerald-800 truncate">
                            {row.offenceType || 'Traffic Violation'} • {formatDate(row.date)}
                          </p>
                        </div>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setActiveRecord(row)}
                          className="shrink-0"
                        >
                          View
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        </Card>
      ) : (
      <Card>
        <div className="space-y-3 mb-5">
          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
            <div className="w-full md:w-52">
              <Select
                value={searchMode}
                onChange={(e) => {
                  setSearchMode(e.target.value);
                  setSearch('');
                }}
                options={[
                  { value: 'plate', label: 'Plate No' },
                  { value: 'mot', label: 'MOT No' },
                  { value: 'date', label: 'Date' },
                  { value: 'offenceType', label: 'Offence Type' },
                  { value: 'state', label: 'State' },
                  { value: 'make', label: 'Make' },
                  { value: 'model', label: 'Model' },
                  { value: 'vehicleType', label: 'Vehicle Type' },
                  { value: 'advanced', label: 'Advanced Search' },
                ]}
              />
            </div>

            {searchMode !== 'advanced' && (
              <div className={searchMode === 'date' ? 'w-full md:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2' : 'w-full md:w-72'}>
                {searchMode === 'date' ? (
                  <>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-slate-500">From:</span>
                      <Input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-slate-500">To:</span>
                      <Input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                      />
                    </div>
                  </>
                ) : searchMode === 'offenceType' ? (
                  <SearchableSelect
                    placeholder="Select Offence Type"
                    searchPlaceholder="Filter offence..."
                    value={search}
                    onChange={(val) => setSearch(val)}
                    options={offenceOptions}
                  />
                ) : searchMode === 'state' ? (
                  <SearchableSelect
                    placeholder="Select State"
                    searchPlaceholder="Filter state..."
                    value={search}
                    onChange={(val) => setSearch(val)}
                    options={NIGERIAN_STATES}
                  />
                ) : searchMode === 'vehicleType' ? (
                  <Select
                    placeholder="Select Vehicle Type"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    options={vehicleTypeOptions.map((v) => ({ value: v, label: v }))}
                  />
                ) : (
                  <Input
                    icon={Search}
                    placeholder={
                      searchMode === 'plate'
                        ? 'Search Plate No (hyphens optional)...'
                        : searchMode === 'mot'
                        ? 'Search MOT No (hyphens optional)...'
                        : `Search by ${searchMode}...`
                    }
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                )}
              </div>
            )}

            <div className="text-xs font-semibold text-slate-500 md:ml-auto flex items-center justify-between md:justify-end">
              <span>Showing <strong className="text-emerald-800 font-bold">{filtered.length}</strong> recorded incident{filtered.length === 1 ? '' : 's'}</span>
            </div>
          </div>

          {searchMode === 'advanced' && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <Input
                  placeholder="Plate No (hyphens optional)"
                  value={plateFilter}
                  onChange={(e) => setPlateFilter(e.target.value)}
                />
                <Input
                  placeholder="MOT No (hyphens optional)"
                  value={motFilter}
                  onChange={(e) => setMotFilter(e.target.value)}
                />
                <Input
                  placeholder="Make (e.g. Toyota)"
                  value={makeFilter}
                  onChange={(e) => setMakeFilter(e.target.value)}
                />
                <Input
                  placeholder="Model (e.g. Corolla)"
                  value={modelFilter}
                  onChange={(e) => setModelFilter(e.target.value)}
                />
                <SearchableSelect
                  placeholder="All Offence Types"
                  searchPlaceholder="Filter offence..."
                  value={selectedOffence}
                  onChange={(val) => setSelectedOffence(val)}
                  options={offenceOptions}
                />
                <SearchableSelect
                  placeholder="All States"
                  searchPlaceholder="Filter state..."
                  value={selectedState}
                  onChange={(val) => setSelectedState(val)}
                  options={NIGERIAN_STATES}
                />
                <Select
                  placeholder="All Vehicle Types"
                  value={selectedVehicleType}
                  onChange={(e) => setSelectedVehicleType(e.target.value)}
                  options={vehicleTypeOptions.map((v) => ({ value: v, label: v }))}
                />
                <div className="flex items-center gap-2">
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    title="From Date"
                  />
                  <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    title="To Date"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setPlateFilter('');
                    setMotFilter('');
                    setMakeFilter('');
                    setModelFilter('');
                    setSelectedOffence('');
                    setSelectedState('');
                    setSelectedVehicleType('');
                    setStartDate('');
                    setEndDate('');
                  }}
                  className="text-xs font-bold text-slate-600 hover:text-slate-900 underline"
                >
                  Clear All Filters
                </button>
              </div>
            </div>
          )}

          {/* Date Range Filter Row 
          <div className="flex flex-wrap items-center gap-3 pt-2.5 border-t border-slate-100 text-xs">
            <span className="font-semibold text-slate-600 flex items-center gap-1.5">
              <Calendar size={14} className="text-emerald-700" />
              Date Range:
            </span>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-600 transition"
                title="Start Date"
              />
              <span className="text-slate-400 font-medium">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-600 transition"
                title="End Date"
              />
            </div> 
            {(startDate || endDate) && (
              <button
                type="button"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                }}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition"
              >
                <RotateCcw size={11} />
                Clear Dates
              </button>
            )}
          </div> */}
        </div>

        {/* Mobile Incident Cards Feed */}
        <div className="block md:hidden space-y-3">
          {loading ? (
            <div className="py-12 text-center text-slate-500">
              <div className="flex flex-col items-center justify-center gap-2">
                <div className="w-7 h-7 border-2 border-emerald-600/30 border-t-emerald-700 rounded-full animate-spin" />
                <span className="text-xs font-semibold text-slate-500">Loading incidents...</span>
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200 p-6">
              <FileSpreadsheet size={32} className="mx-auto text-slate-300 mb-2" />
              <p className="text-sm font-semibold text-slate-700">No records found</p>
              <p className="text-xs text-slate-400 mt-1">Try adjusting your search terms or filters.</p>
            </div>
          ) : (
            filtered.map((item, idx) => (
              <div
                key={item.id || idx}
                onClick={() => setActiveRecord(item)}
                className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs active:scale-[0.99] transition cursor-pointer hover:border-emerald-300"
              >
                {/* Top Row: Plate + Offence Type */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block font-mono font-black text-sm text-emerald-950 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-300 tracking-wider shadow-2xs">
                      {item.vehiclePlate || '—'}
                    </span>
                    {item.bodyNumber && item.bodyNumber !== '—' && (
                      <span className="inline-block ml-2 text-[10px] font-mono text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 font-semibold">
                        MOT: {item.bodyNumber}
                      </span>
                    )}
                  </div>
                  <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 shrink-0 max-w-[150px] truncate">
                    {item.offenceType || 'Traffic Violation'}
                  </span>
                </div>

                {/* Vehicle & Sector Info */}
                <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-slate-100 text-xs">
                  <div className="flex items-center gap-1.5 text-slate-600">
                    <Car size={14} className="text-emerald-700 shrink-0" />
                    <span className="font-medium truncate">
                      {[item.vehicleType, item.vehicleMake, item.vehicleModel].filter(Boolean).join(' ') || 'Standard Vehicle'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-600 justify-end">
                    <Clock size={14} className="text-emerald-700 shrink-0" />
                    <span className="font-mono font-semibold text-[11px] text-slate-800">
                      {item.time || '—'} · {item.date || '—'}
                    </span>
                  </div>
                </div>

                {/* Location + Tap to View, Edit, Print or Delete */}
                <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-100 text-[11px]">
                  <div className="flex items-center gap-1 text-slate-500 truncate max-w-[50%]">
                    <MapPin size={13} className="text-emerald-700 shrink-0" />
                    <span className="truncate">{item.location || 'Location Not Specified'}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingRecord(item);
                          }}
                          className="text-emerald-800 font-bold hover:underline flex items-center gap-0.5"
                          title="Edit"
                        >
                          Edit <Edit3 size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPrintingRecord(item);
                          }}
                          className="text-slate-700 font-bold hover:underline flex items-center gap-0.5"
                          title="Print"
                        >
                          Print <Printer size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeletingRecord(item);
                          }}
                          className="text-rose-700 font-bold hover:underline flex items-center gap-0.5"
                          title="Delete"
                        >
                          Delete <Trash2 size={11} />
                        </button>
                      </>
                    )}
                    <span className="text-emerald-800 font-bold flex items-center gap-0.5">
                      Details <Eye size={12} />
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block">
          <Table
            columns={columns}
            data={filtered}
            loading={loading}
            paginate
            onRowClick={(row) => setActiveRecord(row)}
            emptyMessage="No incidents match the search criteria. Click 'Register Incident' to log a new traffic violation."
          />
        </div>
      </Card>
      )}

      {/* Detailed Incident Record Inspection Modal */}
      {activeRecord && (
        <Modal
          isOpen={Boolean(activeRecord)}
          onClose={() => setActiveRecord(null)}
          title="Incident Record Details"
          subtitle={`Incident Reference: ${activeRecord.reference_number || activeRecord.referenceNumber || activeRecord.id || 'N/A'}`}
          size="lg"
          footer={
            <div className="flex flex-wrap items-center justify-between gap-3 w-full">
              <div className="flex flex-wrap items-center gap-2">
                {canEdit && (
                  <>
                    <Button
                      variant="outline"
                      size="md"
                      icon={Edit3}
                      onClick={() => {
                        const rec = activeRecord;
                        setActiveRecord(null);
                        setEditingRecord(rec);
                      }}
                      className="hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300"
                    >
                      Edit 
					  </Button>
                    <Button
                      variant="outline"
                      size="md"
                      icon={Printer}
                      onClick={() => {
                        const rec = activeRecord;
                        setPrintingRecord(rec);
                      }}
                      className="hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300"
                    >
                      Print
                    </Button>
                    <Button
                      variant="outline"
                      size="md"
                      icon={Trash2}
                      onClick={() => {
                        const rec = activeRecord;
                        setDeletingRecord(rec);
                      }}
                      className="text-rose-700 hover:bg-rose-50 hover:text-rose-800 hover:border-rose-300"
                    >
                      Delete
					  </Button>
                  </>
                )}
              </div>
              <Button
                variant="primary"
                size="md"
                onClick={() => setActiveRecord(null)}
              >
                Close 
				</Button>
            </div>
          }
        >
          <div className="space-y-5 py-2">
            {/* Top Highlight Banner */}
            <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                  Vehicle Plate Number
                </span>
                <p className="text-2xl font-black font-mono text-emerald-950 mt-0.5 tracking-wider">
                  {activeRecord.vehiclePlate || '—'}
                </p>
                {activeRecord.bodyNumber && activeRecord.bodyNumber !== '—' && (
                  <span className="inline-block mt-1 text-[11px] font-mono text-emerald-800 bg-emerald-100/80 px-2 py-0.5 rounded font-bold border border-emerald-300">
                    MOT Number: {activeRecord.bodyNumber}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-white text-emerald-900 border border-emerald-300 shadow-2xs">
                  {activeRecord.vehicleType || 'Car'}
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-800 text-white shadow-2xs">
                  {activeRecord.offenceType || 'Violation'}
                </span>
              </div>
            </div>

            {/* Vehicle Specifics Grid */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
                <Car size={14} className="text-emerald-700" />
                Vehicle Specifications
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                    MOT Number
                  </span>
                  <span className="font-mono text-sm font-semibold text-slate-800">
                    {activeRecord.bodyNumber && activeRecord.bodyNumber !== '—'
                      ? activeRecord.bodyNumber
                      : '—'}
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                    Vehicle Make
                  </span>
                  <span className="text-sm font-semibold text-slate-800">
                    {activeRecord.vehicleMake && activeRecord.vehicleMake !== 'Standard'
                      ? activeRecord.vehicleMake
                      : '—'}
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                    Vehicle Model
                  </span>
                  <span className="text-sm font-semibold text-slate-800">
                    {activeRecord.vehicleModel && activeRecord.vehicleModel !== 'Standard'
                      ? activeRecord.vehicleModel
                      : '—'}
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                    Vehicle Color
                  </span>
                  <span className="text-sm font-semibold text-slate-800 inline-flex items-center gap-2">
                    {activeRecord.vehicleColor &&
                      activeRecord.vehicleColor !== 'Standard' &&
                      activeRecord.vehicleColor !== '—' && (
                        <span
                          className="w-3 h-3 rounded-full border border-slate-300 inline-block"
                          style={{
                            backgroundColor:
                              activeRecord.vehicleColor.toLowerCase() === 'white'
                                ? '#ffffff'
                                : activeRecord.vehicleColor.toLowerCase() === 'black'
                                ? '#111827'
                                : activeRecord.vehicleColor.toLowerCase() === 'silver' ||
                                  activeRecord.vehicleColor.toLowerCase() === 'grey' ||
                                  activeRecord.vehicleColor.toLowerCase() === 'gray'
                                ? '#9ca3af'
                                : activeRecord.vehicleColor.toLowerCase() === 'red' ||
                                  activeRecord.vehicleColor.toLowerCase() === 'maroon'
                                ? '#dc2626'
                                : activeRecord.vehicleColor.toLowerCase() === 'blue'
                                ? '#2563eb'
                                : activeRecord.vehicleColor.toLowerCase() === 'green'
                                ? '#16a34a'
                                : activeRecord.vehicleColor.toLowerCase() === 'yellow' ||
                                  activeRecord.vehicleColor.toLowerCase() === 'gold'
                                ? '#eab308'
                                : '#cbd5e1',
                          }}
                        />
                      )}
                    {activeRecord.vehicleColor && activeRecord.vehicleColor !== 'Standard'
                      ? activeRecord.vehicleColor
                      : '—'}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                    Vehicle Nickname
                  </span>
                  <span className="text-sm font-semibold text-slate-800">
                    {activeRecord.vehicleNickname || activeRecord.vehicle_nickname || '—'}
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                    Distinguishing Features
                  </span>
                  <span className="text-sm font-semibold text-slate-800">
                    {activeRecord.distinguishingFeatures || activeRecord.distinguishing_features || '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* Timing & Location Grid */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
                <Clock size={14} className="text-emerald-700" />
                Time, Date & Location
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                    Time 
                  </span>
                  <span className="font-mono text-sm font-bold text-emerald-800">
                    {activeRecord.time || '—'}
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                    Date
                  </span>
                  <span className="font-mono text-sm font-semibold text-slate-800">
                    {formatDate(activeRecord.date)}
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                    Location Sector
                  </span>
                  <span
                    className="text-sm font-semibold text-slate-800 truncate block"
                    title={activeRecord.location}
                  >
                    {activeRecord.location || '—'}
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                    State Registered
                  </span>
                  <span className="text-sm font-semibold text-slate-800">
                    {activeRecord.stateRegistered && activeRecord.stateRegistered !== '—'
                      ? activeRecord.stateRegistered
                      : '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* Video File Name */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                Video File Name
              </span>
              <div className="flex items-center gap-2 text-xs font-mono font-semibold text-slate-800">
                <FileText size={14} className="text-emerald-700 shrink-0" />
                <span className="truncate">
                  {activeRecord.videoFileName && activeRecord.videoFileName !== '—'
                    ? activeRecord.videoFileName
                    : activeRecord.video_file_name && activeRecord.video_file_name !== '—'
                      ? activeRecord.video_file_name
                      : '—'}
                </span>
              </div>
            </div>

            {/* Description / Circumstances */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                Description / Circumstances
              </span>
              <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                {activeRecord.description || 'No additional officer remarks recorded.'}
              </p>
            </div>

            {/* Recorded By Officer */}
            {activeRecord.registered_by && (
              <div className="flex items-center justify-between text-xs text-slate-500 px-1 pt-1 border-t border-slate-100">
                <span className="flex items-center gap-1.5 font-medium">
                  <Shield size={14} className="text-emerald-700" />
                  Recorded By:
                </span>
                <span className="font-semibold text-slate-800 text-right">
                  {activeRecord.registered_by}
                  {activeRecord.created_at && (
                    <span className="font-normal text-slate-500 ml-2">
                      • {formatDateTime(activeRecord.created_at)}
                    </span>
                  )}
                </span>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Edit Incident Modal for Admins & Supervisors */}
      {editingRecord && (
        <EditIncidentModal
          isOpen={Boolean(editingRecord)}
          onClose={() => setEditingRecord(null)}
          incident={editingRecord}
          onSave={handleSaveEditedRecord}
        />
      )}

      {/* Print Incident Citation Modal for Admins & Supervisors */}
      {printingRecord && (
        <PrintIncidentModal
          isOpen={Boolean(printingRecord)}
          onClose={() => setPrintingRecord(null)}
          incident={printingRecord}
        />
      )}

      {/* Delete Confirmation Modal for Admins & Supervisors */}
      {deletingRecord && (
        <Modal
          isOpen={Boolean(deletingRecord)}
          onClose={() => !deletingLoading && setDeletingRecord(null)}
          title="Confirm Delete Incident Record"
          subtitle={`Reference: ${deletingRecord.reference_number || deletingRecord.id || 'N/A'}`}
          size="sm"
          footer={
            <div className="flex items-center justify-end gap-2.5 w-full">
              <Button
                variant="secondary"
                size="md"
                disabled={deletingLoading}
                onClick={() => setDeletingRecord(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="md"
                icon={Trash2}
                loading={deletingLoading}
                onClick={confirmDeleteRecord}
                className="bg-rose-600 hover:bg-rose-700 text-white"
              >
                Delete Permanently
              </Button>
            </div>
          }
        >
          <div className="space-y-3 py-2 text-xs text-slate-700">
            <p>
              Are you sure you want to permanently delete the incident record for plate{' '}
              <strong className="font-mono text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">
                {deletingRecord.vehiclePlate || deletingRecord.plate_number || 'N/A'}
              </strong>?
            </p>
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 flex items-start gap-2">
              <AlertTriangle size={16} className="shrink-0 text-amber-600 mt-0.5" />
              <span>
                This action cannot be undone. An audit log entry will be permanently recorded for compliance.
              </span>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default IncidentRecords;
