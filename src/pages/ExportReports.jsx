// src/pages/ExportReports.jsx
import React, { useState, useEffect, useMemo } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getPaginationRowModel,
  flexRender,
} from "@tanstack/react-table";
import {
  FileSpreadsheet,
  Calendar,
  Download,
  Filter,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  Eye,
} from "lucide-react";
import { Card, Button } from "../components/ui";

const PRESETS = [
  { id: "all", label: "All Time" },
  { id: "today", label: "Today" },
  { id: "7days", label: "Last 7 Days" },
  { id: "30days", label: "Last 30 Days" },
  { id: "thisMonth", label: "This Month" },
];

function ExportReports() {
  const [activePreset, setActivePreset] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] = useState([]);
  const [hasPreviewed, setHasPreviewed] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Quick preset helper
  const applyPreset = (preset) => {
    const today = new Date();
    const formatDate = (d) => {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
    };

    setActivePreset(preset);
    setError(null);
    setSuccessMsg(null);
    setHasPreviewed(false);
    setPreviewData([]);

    if (preset === "all") {
      setStartDate("");
      setEndDate("");
      return;
    }

    if (preset === "today") {
      const todayStr = formatDate(today);
      setStartDate(todayStr);
      setEndDate(todayStr);
      return;
    }

    if (preset === "7days") {
      const past = new Date();
      past.setDate(today.getDate() - 7);
      setStartDate(formatDate(past));
      setEndDate(formatDate(today));
      return;
    }

    if (preset === "30days") {
      const past = new Date();
      past.setDate(today.getDate() - 30);
      setStartDate(formatDate(past));
      setEndDate(formatDate(today));
      return;
    }

    if (preset === "thisMonth") {
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      setStartDate(formatDate(firstDay));
      setEndDate(formatDate(today));
      return;
    }
  };

  const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const getApiBaseAndParams = () => {
    let base = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || "";
    if (!base.endsWith("/api/v1")) {
      base = `${base}/api/v1`;
    }
    const params = new URLSearchParams();
    if (startDate) params.append("startDate", startDate);
    if (endDate) params.append("endDate", endDate);
    return { base, queryString: params.toString() };
  };

  const handlePreview = async () => {
    setPreviewLoading(true);
    setError(null);
    setSuccessMsg(null);

    if (startDate && endDate && startDate > endDate) {
      setError("Start date cannot be later than end date.");
      setPreviewLoading(false);
      return;
    }

    try {
      const { base, queryString } = getApiBaseAndParams();
      const url = `${base}/auth/export/incidents/preview${queryString ? `?${queryString}` : ""}`;
      const authToken = localStorage.getItem("toms_token");

      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      if (response.status === 404) {
        const fallbackParams = new URLSearchParams(queryString);
        fallbackParams.set("limit", "100");
        const fallbackUrl = `${base}/incidents?${fallbackParams.toString()}`;
        const fallbackRes = await fetch(fallbackUrl, {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        });
        if (!fallbackRes.ok) {
          const msg = await fallbackRes.text();
          throw new Error(`Server responded ${fallbackRes.status}: ${msg}`);
        }
        const fallbackJson = await fallbackRes.json();
        const rows = Array.isArray(fallbackJson.data)
          ? fallbackJson.data
          : Array.isArray(fallbackJson.incidents)
          ? fallbackJson.incidents
          : [];
        const normalized = rows.map((r) => ({
          ...r,
          offence_titles:
            r.offence_titles ||
            (Array.isArray(r.offences)
              ? r.offences.map((o) => o.title || o.offence_title).filter(Boolean).join(", ")
              : ""),
        }));
        setPreviewData(normalized);
        setHasPreviewed(true);
        return;
      }

      if (!response.ok) {
        const msg = await response.text();
        throw new Error(`Server responded ${response.status}: ${msg}`);
      }

      const json = await response.json();
      setPreviewData(Array.isArray(json.data) ? json.data : []);
      setHasPreviewed(true);
    } catch (err) {
      console.error("Preview error:", err);
      setError(err.message || "Failed to load preview data.");
    } finally {
      setPreviewLoading(false);
    }
  };

  useEffect(() => {
    if (startDate && endDate && startDate > endDate) {
      setError("Start date cannot be later than end date.");
      return;
    }
    handlePreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate, activePreset]);

  const handleDownload = async () => {
    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    // Validate date order if both are set
    if (startDate && endDate && startDate > endDate) {
      setError("Start date cannot be later than end date.");
      setLoading(false);
      return;
    }

    try {
      let base = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || "";
      if (!base.endsWith("/api/v1")) {
        base = `${base}/api/v1`;
      }

      // Build query params
      const params = new URLSearchParams();
      if (startDate) params.append("startDate", startDate);
      if (endDate) params.append("endDate", endDate);

      const queryString = params.toString();
      const url = `${base}/auth/export/incidents${queryString ? `?${queryString}` : ""}`;

      const authToken = localStorage.getItem("toms_token");

      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      if (!response.ok) {
        const msg = await response.text();
        throw new Error(`Server responded ${response.status}: ${msg}`);
      }

      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition");
      let filename = "incident_reports.xlsx";
      if (disposition && disposition.includes("filename=")) {
        filename = disposition.split("filename=")[1].replace(/"/g, "").trim();
      }

      downloadBlob(blob, filename);
      setSuccessMsg(`Report successfully downloaded as "${filename}"`);
    } catch (err) {
      console.error("Export error:", err);
      setError(err.message || "Failed to download reports.");
    } finally {
      setLoading(false);
    }
  };

  const hasFilter = Boolean(startDate || endDate);

  const columns = useMemo(
    () => [
      {
        accessorKey: "plate_number",
        header: "Plate Number",
        cell: (info) => (
          <span className="font-mono font-semibold text-slate-900 whitespace-nowrap">
            {info.getValue() || "—"}
          </span>
        ),
      },
      {
        id: "vehicle",
        header: "Vehicle",
        accessorFn: (row) =>
          [row.vehicle_color, row.vehicle_make, row.vehicle_model, row.vehicle_type]
            .filter(Boolean)
            .join(" "),
        cell: (info) => (
          <span className="text-slate-700 whitespace-nowrap">
            {info.getValue() || "—"}
          </span>
        ),
      },
      {
        accessorKey: "incident_date",
        header: "Incident Date",
        cell: (info) => (
          <span className="text-slate-700 whitespace-nowrap">
            {info.getValue() || "—"}
          </span>
        ),
      },
      {
        accessorKey: "manual_location",
        header: "Location",
        cell: (info) => {
          const val = info.getValue();
          return (
            <span className="block text-slate-700 max-w-[200px] truncate" title={val || ""}>
              {val || "—"}
            </span>
          );
        },
      },
      {
        accessorKey: "offence_titles",
        header: "Offences",
        cell: (info) => {
          const val = info.getValue();
          return (
            <span className="block text-slate-700 max-w-[240px] truncate" title={val || ""}>
              {val || "—"}
            </span>
          );
        },
      },
      {
        accessorKey: "remarks",
        header: "Remarks",
        cell: (info) => {
          const val = info.getValue();
          return (
            <span className="block text-slate-600 max-w-[200px] truncate" title={val || ""}>
              {val || "—"}
            </span>
          );
        },
      },
    ],
    []
  );

  const table = useReactTable({
    data: previewData,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: {
        pageSize: 10,
      },
    },
  });

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center justify-center shrink-0">
            <FileSpreadsheet size={26} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Export Incident Reports
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Generate and download traffic incident records as formatted Microsoft Excel (.xlsx) files.
            </p>
          </div>
        </div>
      </div>

      {/* Main Filter & Export Form */}
      <Card>
        <div className="space-y-6 p-2">
          {/* Quick Presets */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Quick Date Presets
            </label>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map(({ id, label }) => {
                const isActive = activePreset === id;

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => applyPreset(id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                      isActive
                        ? "bg-emerald-800 text-white border-emerald-800 shadow-xs"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Date Range Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Calendar size={14} className="text-emerald-700" />
                Start Date (From)
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setActivePreset(null);
                  setError(null);
                }}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Calendar size={14} className="text-emerald-700" />
                End Date (To)
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setActivePreset(null);
                  setError(null);
                }}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition"
              />
            </div>

            <div className="flex items-end">
              {hasFilter && (
                <button
                  type="button"
                  onClick={() => applyPreset("all")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
                >
                  <RotateCcw size={13} />
                  Reset Dates
                </button>
              )}
            </div>
          </div>

          {/* Active Range Preview Box */}
          <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200/60 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Filter size={16} className="text-emerald-800 shrink-0" />
              <span className="text-xs font-medium text-emerald-950">
                Selected Scope:{" "}
                <strong className="font-bold text-emerald-900">
                  {startDate && endDate
                    ? `${startDate}  to  ${endDate}`
                    : startDate
                    ? `From ${startDate} onward`
                    : endDate
                    ? `Up to ${endDate}`
                    : "All Time (Complete Database Records)"}
                </strong>
              </span>
            </div>
            <span className="text-[11px] font-mono text-emerald-800 bg-emerald-100/70 px-2 py-0.5 rounded-md font-semibold">
              Format: Excel (.xlsx)
            </span>
          </div>

          {/* Error & Success Feedback */}
          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium animate-in fade-in">
              <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium animate-in fade-in">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              size="lg"
              icon={Eye}
              loading={previewLoading}
              onClick={handlePreview}
              className="w-full sm:w-auto font-bold px-6"
            >
              {previewLoading ? "Loading Preview..." : "Preview Data"}
            </Button>
            <Button
              variant="primary"
              size="lg"
              icon={Download}
              loading={loading}
              onClick={handleDownload}
              className="w-full sm:w-auto font-bold px-8 shadow-md shadow-emerald-900/20"
            >
              {loading ? "Generating Excel File..." : "Download Excel Report (.xlsx)"}
            </Button>
          </div>
        </div>
      </Card>

      {/* Data Preview Table */}
      {hasPreviewed && (
        <Card>
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Export Data Preview
                </h2>
                <p className="text-xs text-slate-500">
                  Showing {previewData.length} matching {previewData.length === 1 ? "record" : "records"}
                </p>
              </div>
            </div>

            {previewData.length === 0 ? (
              <div className="p-8 text-center rounded-xl bg-slate-50 border border-slate-200/80 text-slate-500 text-sm">
                No incident records found for the selected date range.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="min-w-full divide-y divide-slate-200 text-xs">
                    <thead className="bg-slate-50">
                      {table.getHeaderGroups().map((headerGroup) => (
                        <tr key={headerGroup.id}>
                          {headerGroup.headers.map((header) => (
                            <th
                              key={header.id}
                              className="px-3 py-2.5 text-left font-bold text-slate-700"
                            >
                              {header.isPlaceholder
                                ? null
                                : flexRender(
                                    header.column.columnDef.header,
                                    header.getContext()
                                  )}
                            </th>
                          ))}
                        </tr>
                      ))}
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {table.getRowModel().rows.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50/70">
                          {row.getVisibleCells().map((cell) => (
                            <td key={cell.id} className="px-3 py-2">
                              {flexRender(
                                cell.column.columnDef.cell,
                                cell.getContext()
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <span>Rows per page:</span>
                    <select
                      value={table.getState().pagination.pageSize}
                      onChange={(e) => table.setPageSize(Number(e.target.value))}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                    >
                      {[10, 25, 50, 100].map((size) => (
                        <option key={size} value={size}>
                          {size}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-medium">
                      Page {table.getState().pagination.pageIndex + 1} of{" "}
                      {table.getPageCount() || 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => table.setPageIndex(0)}
                        disabled={!table.getCanPreviousPage()}
                        className="px-2 py-1 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        First
                      </button>
                      <button
                        type="button"
                        onClick={() => table.previousPage()}
                        disabled={!table.getCanPreviousPage()}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        onClick={() => table.nextPage()}
                        disabled={!table.getCanNextPage()}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        Next
                      </button>
                      <button
                        type="button"
                        onClick={() => table.setPageIndex(table.getPageCount() - 1)}
                        disabled={!table.getCanNextPage()}
                        className="px-2 py-1 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        Last
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

export default ExportReports;