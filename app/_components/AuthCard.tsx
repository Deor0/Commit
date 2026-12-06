/** The centred card around the sign-in and sign-up forms. */
export function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="auth-page">
      <div className="auth-card card">
        <p className="wordmark">
          <span className="wordmark-mark" aria-hidden="true" />
          commit
        </p>
        <h1>{title}</h1>
        <p className="muted">{subtitle}</p>
        {children}
        <p className="auth-foot code muted">
          <span aria-hidden="true">🔒</span> private · single owner
        </p>
      </div>
    </main>
  );
}
