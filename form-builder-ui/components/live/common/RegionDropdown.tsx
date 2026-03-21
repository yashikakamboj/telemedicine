import { useEffect, useRef, useState } from "react";

interface RegionDropdownProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

interface StateOption {
  name: string;
  code: string;
}

export const US_STATES: StateOption[] = [
  { name: "Alabama", code: "AL" },
  { name: "Alaska", code: "AK" },
  { name: "Arizona", code: "AZ" },
  { name: "Arkansas", code: "AR" },
  { name: "California", code: "CA" },
  { name: "Colorado", code: "CO" },
  { name: "Connecticut", code: "CT" },
  { name: "Delaware", code: "DE" },
  { name: "Florida", code: "FL" },
  { name: "Georgia", code: "GA" },
  { name: "Hawaii", code: "HI" },
  { name: "Idaho", code: "ID" },
  { name: "Illinois", code: "IL" },
  { name: "Indiana", code: "IN" },
  { name: "Iowa", code: "IA" },
  { name: "Kansas", code: "KS" },
  { name: "Kentucky", code: "KY" },
  { name: "Louisiana", code: "LA" },
  { name: "Maine", code: "ME" },
  { name: "Maryland", code: "MD" },
  { name: "Massachusetts", code: "MA" },
  { name: "Michigan", code: "MI" },
  { name: "Minnesota", code: "MN" },
  { name: "Mississippi", code: "MS" },
  { name: "Missouri", code: "MO" },
  { name: "Montana", code: "MT" },
  { name: "Nebraska", code: "NE" },
  { name: "Nevada", code: "NV" },
  { name: "New Hampshire", code: "NH" },
  { name: "New Jersey", code: "NJ" },
  { name: "New Mexico", code: "NM" },
  { name: "New York", code: "NY" },
  { name: "North Carolina", code: "NC" },
  { name: "North Dakota", code: "ND" },
  { name: "Ohio", code: "OH" },
  { name: "Oklahoma", code: "OK" },
  { name: "Oregon", code: "OR" },
  { name: "Pennsylvania", code: "PA" },
  { name: "Rhode Island", code: "RI" },
  { name: "South Carolina", code: "SC" },
  { name: "South Dakota", code: "SD" },
  { name: "Tennessee", code: "TN" },
  { name: "Texas", code: "TX" },
  { name: "Utah", code: "UT" },
  { name: "Vermont", code: "VT" },
  { name: "Virginia", code: "VA" },
  { name: "Washington", code: "WA" },
  { name: "West Virginia", code: "WV" },
  { name: "Wisconsin", code: "WI" },
  { name: "Wyoming", code: "WY" },
  { name: "District of Columbia", code: "DC" }
];

export default function RegionDropdown({
  value,
  onChange,
  placeholder = "Search states...",
  disabled = false
}: RegionDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!value) {
      setSearchTerm("");
      return;
    }
    const selected = US_STATES.find((state) => state.code.toUpperCase() === value.toUpperCase());
    if (selected) setSearchTerm(selected.name);
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!dropdownRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filtered = US_STATES.filter((state) => {
    const normalizedTerm = searchTerm.trim().toLowerCase();
    if (!normalizedTerm) return true;
    return (
      state.name.toLowerCase().includes(normalizedTerm) || state.code.toLowerCase().includes(normalizedTerm)
    );
  });

  const selectState = (entry: StateOption) => {
    onChange(entry.code);
    setSearchTerm(entry.name);
    setIsOpen(false);
  };

  return (
    <div ref={dropdownRef} className="space-y-3 relative">
      <input
        type="text"
        value={searchTerm}
        placeholder={placeholder}
        onChange={(event) => {
          const term = event.target.value;
          setSearchTerm(term);
          setIsOpen(true);
          if (!term) onChange("");
        }}
        onFocus={() => setIsOpen(true)}
        onKeyDown={(event) => {
          switch (event.key) {
            case "ArrowDown":
              event.preventDefault();
              setHighlightedIndex((prev) => (prev < filtered.length - 1 ? prev + 1 : 0));
              break;
            case "ArrowUp":
              event.preventDefault();
              setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : filtered.length - 1));
              break;
            case "Enter":
              event.preventDefault();
              if (highlightedIndex >= 0 && filtered[highlightedIndex]) {
                selectState(filtered[highlightedIndex]);
              }
              break;
            case "Escape":
              setIsOpen(false);
              setHighlightedIndex(-1);
              break;
          }
        }}
        disabled={disabled}
        className="live-input px-4 py-3 rounded-xl disabled:bg-neutral-100 text-neutral-900"
      />

      {isOpen && filtered.length > 0 ? (
        <div className="absolute top-11 left-0 w-full bg-white border border-[var(--live-border)] rounded-xl shadow-[0_14px_30px_rgba(15,23,42,0.12)] max-h-60 overflow-y-auto z-20">
          {filtered.map((entry, index) => {
            const isSelected = value === entry.code;

            return (
              <button
                key={entry.code}
                type="button"
                onClick={() => selectState(entry)}
                className={`w-full text-left px-4 py-3 transition-colors flex items-center justify-between ${
                  isSelected
                    ? "bg-[var(--live-surface-muted)] text-[var(--live-primary)]"
                    : index === highlightedIndex
                      ? "bg-[var(--live-surface-muted)] text-[var(--live-primary)]"
                      : "hover:bg-stone-100"
                }`}
              >
                <span className={`font-medium ${isSelected ? "text-[var(--live-primary)]" : "text-[var(--live-text)]"}`}>
                  {entry.name}
                </span>
                <span className={`text-sm ${isSelected ? "text-[var(--live-primary)]" : "text-[var(--live-muted)]"}`}>
                  {entry.code}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
