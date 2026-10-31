import RecoveryGuide from "./progress/RecoveryGuide";
import "../styles/onepath-guide.css";

export default function OnePathGuide({ message, id }) {
  return <aside className="onepath-guide" aria-label="OnePath guide" id={id}>
    <RecoveryGuide />
    <div><strong>OnePath guide</strong><p aria-live="polite">{message}</p></div>
  </aside>;
}
