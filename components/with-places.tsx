"use client";

import { MapPin, Plus, X } from "lucide-react";
import { useState } from "react";

type Place = { id: number; title: string };

/** "at The park + place": chips for where it happens, and a search to add more. Tapping a chip removes it. */
export function WithPlaces({
  places,
  chosen,
  onChange,
}: {
  places: Place[];
  chosen: number[];
  onChange: (ids: number[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const byId = new Map(places.map((p) => [p.id, p]));
  const matches = places
    .filter(
      (p) =>
        !chosen.includes(p.id) &&
        p.title.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .slice(0, 6);
  const add = (id: number) => {
    onChange([...chosen, id]);
    setQuery("");
    setOpen(false);
  };

  return (
    <div className="relative flex flex-wrap items-center gap-1.5 text-[0.8125rem]">
      <span className="text-muted">at</span>
      {chosen.map((id) => {
        const p = byId.get(id);
        if (!p) return null;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(chosen.filter((x) => x !== id))}
            aria-label={`Remove ${p.title}`}
            className="group flex items-center gap-1 rounded-md bg-surface px-2 py-0.5 font-medium transition-[filter] hover:brightness-95"
          >
            <MapPin size="0.875rem" />
            {p.title}
            <X size="0.75rem" className="opacity-50 group-hover:opacity-100" />
          </button>
        );
      })}

      {open ? (
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (matches[0]) add(matches[0].id);
            }
            if (e.key === "Escape") setOpen(false);
          }}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder="Search places"
          className="w-36 border-b border-line bg-transparent py-0.5 outline-none focus:border-ink"
        />
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-accent hover:bg-surface"
        >
          <Plus size="0.8125rem" />
          place
        </button>
      )}

      {open && (
        <ul className="absolute top-full left-0 z-10 mt-2 w-64 overflow-hidden rounded-xl border border-line bg-raised py-1 shadow-(--shadow-pop)">
          {matches.length === 0 ? (
            <li className="px-3 py-2 text-muted">
              {places.length ? "No place matches" : "Add places first"}
            </li>
          ) : (
            matches.map((p, i) => (
              <li key={p.id}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => add(p.id)}
                  className={`flex w-full items-center gap-2.5 px-3 py-1.5 text-left hover:bg-surface ${i === 0 ? "bg-surface/60" : ""}`}
                >
                  <MapPin size="1rem" />
                  {p.title}
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
