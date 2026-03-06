import Link from 'next/link';

export default function TopNav() {
  return (
    <header style={{ position: 'sticky', top: 0, zIndex: 20, backdropFilter: 'blur(10px)' }}>
      <div
        style={{
          borderBottom: '1px solid var(--border)',
          background: 'rgba(15,15,18,0.85)',
        }}
      >
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
          <Link href="/" style={{ fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.02em' }}>
            Workout Tracker
          </Link>
          <div style={{ flex: 1 }} />
          <span className="badge badge-accent">Local</span>
        </div>
      </div>
    </header>
  );
}
