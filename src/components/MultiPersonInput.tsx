import React from 'react';
import { UserPlus, X } from 'lucide-react';

interface MultiPersonInputProps {
  label: string;
  value: string;
  onChange: (joinedValue: string) => void;
  placeholder?: string;
  addButtonLabel?: string;
  badgeTone?: 'amber' | 'emerald';
}

function splitPeople(raw: string): string[] {
  const parts = (raw || '')
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [''];
}

export const MultiPersonInput: React.FC<MultiPersonInputProps> = ({
  label,
  value,
  onChange,
  placeholder = 'Nombre completo',
  addButtonLabel = '+ Agregar',
  badgeTone = 'amber',
}) => {
  const people = splitPeople(value);

  const emit = (next: string[]) => {
    const cleaned = next.map((s) => s.trim()).filter(Boolean);
    onChange(cleaned.join('; '));
  };

  const handleItemChange = (idx: number, text: string) => {
    const next = [...people];
    next[idx] = text;
    // Preservar espacios mientras escribe; unir con "; " solo los elementos
    onChange(next.join('; '));
  };

  const handleAdd = () => {
    const next = [...people, ''];
    onChange(next.join('; '));
  };

  const handleRemove = (idx: number) => {
    const next = people.filter((_, i) => i !== idx);
    emit(next);
  };

  const badgeCls =
    badgeTone === 'emerald'
      ? 'bg-emerald-100 text-emerald-800'
      : 'bg-amber-100 text-amber-800';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="label-field mb-0 flex items-center gap-2">
          <span>{label}</span>
          {people.filter((p) => p.trim()).length > 1 && (
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeCls}`}>
              {people.filter((p) => p.trim()).length} registrados
            </span>
          )}
        </label>
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-brand-700 hover:bg-brand-50"
        >
          <UserPlus className="h-3 w-3" /> {addButtonLabel}
        </button>
      </div>

      <div className="space-y-1.5">
        {people.map((person, idx) => (
          <div key={idx} className="flex items-center gap-1.5">
            {people.length > 1 && (
              <span className={`shrink-0 rounded-md px-1.5 py-1 text-[10px] font-bold ${badgeCls}`}>
                #{idx + 1}
              </span>
            )}
            <input
              type="text"
              className="input-field flex-1"
              placeholder={people.length > 1 ? `${placeholder} #${idx + 1}` : placeholder}
              value={person}
              onChange={(e) => handleItemChange(idx, e.target.value)}
            />
            {people.length > 1 && (
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                title="Quitar persona"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
