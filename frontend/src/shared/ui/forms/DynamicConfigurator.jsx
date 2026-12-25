import React, { useState, useEffect, useCallback } from 'react';
import api from '@/shared/api/httpClient.js';

const API = "/api/v1";

const fieldCls =
  'h-9 pointer-coarse:h-11 w-full rounded-control border border-control bg-surface px-3 text-body text-ink placeholder:text-ink-muted focus:border-accent-strong focus:outline-2 focus:outline-accent disabled:bg-sunken aria-invalid:border-danger';

export default function DynamicConfigurator({ classId, onConfigurationChange }) {
  const [characteristics, setCharacteristics] = useState([]);
  const [values, setValues] = useState({});
  const [loading, setLoading] = useState(false);

  const fetchCharacteristics = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get(`${API}/config/characteristic-classes/${classId}/characteristics`);
      const chars = res.data;
      setCharacteristics(chars);

      const initialValues = {};
      chars.forEach(char => {
        initialValues[char.id] = { value_id: null, custom_value: null };
      });
      setValues(initialValues);
      onConfigurationChange(initialValues);
    } catch (err) {
      console.error("Error fetching characteristics:", err);
    } finally {
      setLoading(false);
    }
  }, [classId, onConfigurationChange]);

  useEffect(() => {
    if (classId) {
      fetchCharacteristics();
    } else {
      setCharacteristics([]);
      setValues({});
      onConfigurationChange({});
    }
  }, [classId, fetchCharacteristics, onConfigurationChange]);

  const handleChange = (charId, val, isCustom = false) => {
    const newValues = {
      ...values,
      [charId]: isCustom ? { custom_value: val } : { value_id: val ? Number(val) : null },
    };
    setValues(newValues);
    onConfigurationChange(newValues);
  };

  if (!classId) return null;

  if (loading) {
    return <div className="text-body text-ink-muted animate-pulse mt-4">Loading configuration fields...</div>;
  }

  if (characteristics.length === 0) {
    return null;
  }

  return (
    <div className="mt-4 p-4 bg-sunken border border-line rounded-card space-y-4">
      <h3 className="text-section font-semibold text-ink mb-3 border-b border-line pb-2">
        Variant Configuration
      </h3>
      {characteristics.map(char => (
        <div key={char.id}>
          <label className="mb-1 block text-label font-medium text-ink-secondary">
            {char.name} {char.is_required && <span className="text-danger">*</span>}
          </label>
          {char.data_type === 'ENUM' || (char.data_type === 'STRING' && char.values && char.values.length > 0) ? (
            <select
              value={values[char.id]?.value_id || ""}
              onChange={e => handleChange(char.id, e.target.value, false)}
              className={fieldCls}
              required={char.is_required}
            >
              <option value="">Select {char.name}...</option>
              {char.values?.map(value => (
                <option key={value.id} value={value.id}>
                  {value.value}
                </option>
              ))}
            </select>
          ) : char.data_type === 'BOOLEAN' ? (
            <div className="flex items-center mt-2">
              <input
                type="checkbox"
                checked={values[char.id]?.custom_value === 'true'}
                onChange={e => handleChange(char.id, e.target.checked ? 'true' : 'false', true)}
                className="w-4 h-4 rounded border-control text-ink"
              />
              <span className="ml-2 text-body text-ink-secondary">Yes</span>
            </div>
          ) : char.data_type === 'NUMBER' ? (
            <input
              type="number"
              value={values[char.id]?.custom_value || ""}
              onChange={e => handleChange(char.id, e.target.value, true)}
              placeholder={`Enter ${char.name}...`}
              className={fieldCls}
              required={char.is_required}
            />
          ) : (
            <input
              type="text"
              value={values[char.id]?.custom_value || ""}
              onChange={e => handleChange(char.id, e.target.value, true)}
              placeholder={`Enter ${char.name}...`}
              className={fieldCls}
              required={char.is_required}
            />
          )}
        </div>
      ))}
    </div>
  );
}
