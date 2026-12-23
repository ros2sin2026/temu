import React, { useEffect, useRef, useState } from "react";
import { counts } from "./Charts";
import { statusKeys } from "./model";

export default function Filters({
  rows,
  matching,
  labels,
  sel,
  setSel,
  filter,
  L,
}) {
  const [opened, setOpened] = useState(null);
  const root = useRef(null);
  useEffect(() => {
    if (!opened) return;
    function outside(e) {
      if (!root.current.contains(e.target)) setOpened(null);
    }
    function escape(e) {
      if (e.key === "Escape") {
        root.current.querySelector('[aria-expanded="true"]')?.focus();
        setOpened(null);
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [opened]);
  return (
    <div className="filters" ref={root}>
      {Object.entries({ s: L.thS, a: L.thA, t: L.thT }).map(
        ([field, title]) => {
          const options =
            field === "s"
              ? statusKeys(counts(rows, field))
              : field === "a"
                ? Object.keys(labels.a)
                : Object.keys(counts(rows, field));
          const selected = sel[field] || [];
          const expanded = opened === field;
          const group = matching(field);
          const amounts = counts(group, field);
          const label = (value) => labels[field][value] || value;
          return (
            <div className="facet" key={field} data-field={field}>
              <button
                type="button"
                className="facet-toggle"
                aria-expanded={expanded}
                aria-controls={"options-" + field}
                data-selected={!!selected.length}
                onClick={() => setOpened(expanded ? null : field)}
              >
                {title}
                <span title={selected.map(label).join(", ")}>
                  {selected.length ? selected.map(label).join(", ") : L.all}
                </span>
                <svg
                  width="12"
                  height="8"
                  viewBox="0 0 12 8"
                  aria-hidden="true"
                >
                  <path
                    d="M1 1L6 6L11 1"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                </svg>
              </button>
              {expanded && (
                <div
                  className="facet-options"
                  role="group"
                  aria-label={title}
                  id={"options-" + field}
                >
                  <button
                    type="button"
                    aria-pressed={!selected.length}
                    onClick={() => setSel((prev) => ({ ...prev, [field]: [] }))}
                  >
                    {L.all}
                    <small>{group.length}</small>
                  </button>
                  {options.map((value) => (
                    <label key={value}>
                      <input
                        type="checkbox"
                        checked={selected.includes(value)}
                        onChange={filter(field, value).onClick}
                      />
                      <span>{label(value)}</span>
                      <small>{amounts[value] || 0}</small>
                    </label>
                  ))}
                </div>
              )}
            </div>
          );
        },
      )}
    </div>
  );
}
