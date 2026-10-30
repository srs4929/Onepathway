import Brand from "../Brand";

export default function SiteFooter() {
  return (
    <footer className="site-footer section-shell">
      <Brand />
      <p>Changing direction is part of finding your way.</p>
      <span>Built for possibilities.</span>
      <small>
        Hackathon prototype · Email identification is not authentication. Use
        demo information only.
      </small>
    </footer>
  );
}
