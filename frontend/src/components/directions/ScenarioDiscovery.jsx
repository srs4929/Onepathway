import DashboardIcon from "../dashboard/DashboardIcon";
export default function ScenarioDiscovery({
  options,
  selected,
  mode,
  onChange,
  onModeChange,
}) {
  function toggle(id) {
    if (selected.includes(id))
      onChange(selected.filter((value) => value !== id));
    else if (selected.length < 3) {
      onModeChange(mode === "none" ? "ranked" : mode);
      onChange([...selected, id]);
    }
  }
  function move(index, offset) {
    const next = [...selected];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    onChange(next);
  }
  return (
    <section className="scenario-discovery">
      <div className="scenario-heading">
        <div>
          <span className="discovery-overline">FOLLOW YOUR CURIOSITY</span>
          <h3>Which challenge would you want to explore?</h3>
          <p>
            You do not need to know how to solve it. Pick up to three, then put
            them in order.
          </p>
        </div>
        <span className="scenario-count">{selected.length}/3</span>
      </div>
      <div className="scenario-card-grid">
        {options.map((scenario, index) => (
          <button
            type="button"
            key={scenario.id}
            className={`scenario-card ${selected.includes(scenario.id) ? "is-picked" : ""}`}
            aria-pressed={selected.includes(scenario.id)}
            onClick={() => toggle(scenario.id)}
            disabled={selected.length >= 3 && !selected.includes(scenario.id)}
          >
            <span className="scenario-card-top">
              <DashboardIcon name={scenario.icon} size={23} />
              <span>
                {selected.includes(scenario.id)
                  ? mode === "equal"
                    ? "Selected"
                    : `#${selected.indexOf(scenario.id) + 1}`
                  : String.fromCharCode(65 + index)}
              </span>
            </span>
            <strong>{scenario.title}</strong>
            <span className="scenario-description">{scenario.description}</span>
            <span className="scenario-card-action">
              {selected.includes(scenario.id)
                ? "Selected - click to remove"
                : "I would explore this"}
            </span>
          </button>
        ))}
      </div>
      <div className="scenario-mode">
        <button
          type="button"
          className={mode === "equal" ? "selected" : ""}
          aria-pressed={mode === "equal"}
          onClick={() => onModeChange(mode === "equal" ? "ranked" : "equal")}
        >
          Several interest me equally
        </button>
        <button
          type="button"
          className={mode === "none" ? "selected" : ""}
          aria-pressed={mode === "none"}
          onClick={() => {
            onModeChange("none");
            onChange([]);
          }}
        >
          None of these
        </button>
      </div>
      {selected.length > 0 && (
        <div className="scenario-ranking">
          <h4>
            {mode === "equal"
              ? "Equally interesting to you"
              : "Your order of curiosity"}
          </h4>
          {selected.map((id, index) => (
            <div className="scenario-rank-row" key={id}>
              <span className="scenario-rank-number">
                {mode === "equal" ? "=" : index + 1}
              </span>
              <strong>
                {options.find((option) => option.id === id)?.title}
              </strong>
              {mode !== "equal" && (
                <span>
                  <button
                    type="button"
                    aria-label={`Move ${options.find((o) => o.id === id)?.title} up`}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    Up
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${options.find((o) => o.id === id)?.title} down`}
                    disabled={index === selected.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    Down
                  </button>
                </span>
              )}
            </div>
          ))}
        </div>
      )}
      <p className="discovery-hint">
        You can change these choices. One or two selections are useful too;
        three are never required.
      </p>
    </section>
  );
}
