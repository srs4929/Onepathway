import { useState } from "react";
const states = [
  ["can_do", "I can do this"],
  ["tried", "I've tried this"],
  ["learn", "I want to learn this"],
];
export default function SkillDiscovery({ categories, selected, onChange }) {
  const [search, setSearch] = useState("");
  function choose(skill, status) {
    onChange([
      ...selected.filter((row) => row.skill !== skill),
      { skill, status },
    ]);
  }
  return (
    <section className="skill-discovery">
      <p className="discovery-hint">
        Learning wishes never count as demonstrated skills. It is completely
        fine to skip this stage.
      </p>
      <label className="discovery-search">
        Search skills
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Try writing, Python, planning..."
        />
      </label>
      <div className="skill-selected">
        <h3>{selected.length} skills in your profile</h3>
        {selected.map((row) => (
          <div className="skill-status-row" key={row.skill}>
            <strong>{row.skill}</strong>
            <select
              aria-label={`Status for ${row.skill}`}
              value={row.status}
              onChange={(e) => choose(row.skill, e.target.value)}
            >
              {states.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-label={`Remove ${row.skill}`}
              onClick={() =>
                onChange(selected.filter((item) => item.skill !== row.skill))
              }
            >
              Remove
            </button>
          </div>
        ))}
      </div>
      <div className="skill-categories">
        {Object.entries(categories).map(([category, skills]) => {
          const visible = skills.filter((skill) =>
            skill.toLowerCase().includes(search.toLowerCase()),
          );
          return (
            visible.length > 0 && (
              <section key={category}>
                <h3>{category}</h3>
                <div>
                  {visible.map((skill) => (
                    <button
                      type="button"
                      key={skill}
                      className="skill-pick"
                      disabled={
                        selected.some((row) => row.skill === skill) ||
                        selected.length >= 30
                      }
                      onClick={() => choose(skill, "learn")}
                    >
                      {selected.some((row) => row.skill === skill)
                        ? "Selected: "
                        : "+ "}
                      {skill}
                    </button>
                  ))}
                </div>
              </section>
            )
          );
        })}
      </div>
      <p className="discovery-hint">
        New selections start as "I want to learn this." Change their status
        above if you have tried or can already do the skill.
      </p>
    </section>
  );
}
