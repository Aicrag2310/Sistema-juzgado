import React from 'react';

interface CatalogInputProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  options: string[];
  placeholder?: string;
  required?: boolean;
  id?: string;
}

export const CatalogInput: React.FC<CatalogInputProps> = ({
  label,
  value,
  onChange,
  options,
  placeholder,
  required,
  id,
}) => {
  const listId = id || `list-${label.replace(/\s+/g, '-').toLowerCase()}`;
  return (
    <div>
      <label className="label-field">
        {label} {required && <span className="text-rose-600">*</span>}
      </label>
      <input
        type="text"
        list={listId}
        className="input-field"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
      />
      <datalist id={listId}>
        {options.map((opt) => (
          <option key={opt} value={opt} />
        ))}
      </datalist>
    </div>
  );
};
