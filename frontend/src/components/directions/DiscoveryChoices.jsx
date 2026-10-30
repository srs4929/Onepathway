import { useState } from "react";
export default function DiscoveryChoices({
  label,
  options,
  selected,
  onChange,
  limit,
  searchable = false,
}) {
  const [search, setSearch] = useState("");
  function toggle(id) {
    if (selected.includes(id))
      onChange(selected.filter((value) => value !== id));
    else if (id === "unsure") onChange(["unsure"]);
    else if (selected.filter((value) => value !== "unsure").length < limit)
      onChange([...selected.filter((value) => value !== "unsure"), id]);
  }
  return (
    <fieldset className="discovery-choices">
      <legend>
        {label}
        <span>
          {selected.length}/{limit} selected
        </span>
      </legend>
      {searchable && (
        <label className="discovery-search">
          Search {label.toLowerCase()}
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search, or browse below"
          />
        </label>
      )}
      <div className="discovery-choice-grid">
        {options
          .filter((option) =>
            option.label.toLowerCase().includes(search.toLowerCase()),
          )
          .map((option) => (
            <button
              className="discovery-choice"
              type="button"
              key={option.id}
              onClick={() => toggle(option.id)}
              aria-pressed={selected.includes(option.id)}
              disabled={
                !selected.includes(option.id) &&
                !selected.includes("unsure") &&
                selected.length >= limit
              }
            >
              <span>{option.label}</span>
              <i aria-hidden="true">
                {selected.includes(option.id) ? "Selected" : "+"}
              </i>
            </button>
          ))}
      </div>
      {!options.some((option) =>
        option.label.toLowerCase().includes(search.toLowerCase()),
      ) && (
        <p className="discovery-hint">
          No match. Use the custom answer below if you need to.
        </p>
      )}
    </fieldset>
  );
}
