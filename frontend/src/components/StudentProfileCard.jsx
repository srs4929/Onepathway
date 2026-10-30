export default function StudentProfileCard({ profile, isExample }) {
  return (
    <aside className="profile-card">
      <span className="eyebrow">
        {isExample ? "EXAMPLE PROFILE" : "STUDENT PROFILE"}
      </span>
      <div className="avatar" aria-hidden="true">
        {profile.full_name.charAt(0).toUpperCase()}
      </div>
      <h2>{profile.full_name}</h2>
      <dl>
        <dt>Email</dt>
        <dd>{profile.email}</dd>
        <dt>University</dt>
        <dd>{profile.university || "Not provided"}</dd>
        <dt>Academic year</dt>
        <dd>
          {profile.academic_year
            ? `Year ${profile.academic_year}`
            : "Not provided"}
        </dd>
      </dl>
      <span className="profile-tag">
        {isExample ? "Illustrative example" : "Profile ready"}
      </span>
    </aside>
  );
}
