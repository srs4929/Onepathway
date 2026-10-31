import DashboardIcon from "../dashboard/DashboardIcon";
import "../../styles/step-resources.css";

function firstSentence(text) {
  const value = (text || "").trim();
  if (!value) return "Use this resource to practise the work in this step.";
  if (typeof Intl.Segmenter === "function") {
    return [...new Intl.Segmenter("en", { granularity: "sentence" }).segment(value)][0].segment.trim();
  }
  return value.match(/^.*?[.!?](?:\s|$)/)?.[0].trim() || value;
}

export default function StepResources({ resourceIds = [], resources = {} }) {
  const selected = resourceIds.map(id => resources[id]).filter(Boolean);
  return <section className="step-resources" aria-label="Resources for this step">
    <h4>Resources for this step</h4>
    {selected.map(resource => <div className="step-resource" key={resource.id || resource.url}>
      <div className="step-resource-title"><strong>{resource.title}</strong>{resource.type && resource.type.toLowerCase() !== "learning resource" && <span className="step-resource-type">{resource.type}</span>}</div>
      <p>{firstSentence(resource.usage)}</p>
      <a href={resource.url} target="_blank" rel="noopener noreferrer" aria-label={`Open resource: ${resource.title} (opens in a new tab)`}>Open resource <DashboardIcon name="external" size={17} /></a>
    </div>)}
    <p className="step-resources-own">{selected.length ? "You can use your own resources too." : "No resource is attached yet. You can use your own resources."}</p>
  </section>;
}
