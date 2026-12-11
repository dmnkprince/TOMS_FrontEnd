import React, { useState, useEffect, useRef } from 'react';
import { Search } from 'lucide-react';
import { Button, Input, Select } from '../ui';

const SEARCH_MODES = [
  { value: 'reference', label: 'Incident ID / Ref No' },
  { value: 'plate', label: 'Plate No' },
  { value: 'mot', label: 'MOT No' },
];

export default function ImpoundLookupBar({ onSearch, onClear, loading = false }) {
  const [mode, setMode] = useState('reference');
  const [query, setQuery] = useState('');
  const isLiveMode = mode === 'plate' || mode === 'mot';
  const onSearchRef = useRef(onSearch);
  const onClearRef = useRef(onClear);
  onSearchRef.current = onSearch;
  onClearRef.current = onClear;

  const placeholder =
    mode === 'reference'
      ? 'Enter Incident ID or Reference No (e.g. REF-...)...'
      : mode === 'plate'
      ? 'Type Plate No to filter (hyphens optional)...'
      : 'Type MOT / Body No to filter...';

  useEffect(() => {
    if (!isLiveMode) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      onClearRef.current?.();
      return;
    }
    const timer = setTimeout(() => {
      onSearchRef.current(trimmed, mode);
    }, 300);
    return () => clearTimeout(timer);
  }, [query, mode, isLiveMode]);

  const handleTrigger = () => {
    const trimmed = query.trim();
    if (!trimmed || loading) return;
    onSearch(trimmed, mode);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleTrigger();
    }
  };

  return (
    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
      <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
        Quick Lookup from Database
      </label>
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="sm:w-52 shrink-0">
          <Select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value);
              setQuery('');
              onClear?.();
            }}
            options={SEARCH_MODES}
          />
        </div>
        <div className="flex-1">
          <Input
            icon={Search}
            placeholder={placeholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={handleTrigger}
          disabled={loading || !query.trim()}
          className="shrink-0"
        >
          <Search className="w-4 h-4 mr-1.5" />
          {loading ? 'Fetching...' : 'Fetch from DB'}
        </Button>
      </div>
    </div>
  );
}
