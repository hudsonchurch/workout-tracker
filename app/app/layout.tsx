import type { ReactNode } from 'react';
import './globals.css';
import TopNav from '../components/TopNav';

export const metadata = {
  title: 'Workout Tracker',
  description: 'Local workout tracker from CSV',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="starfield" aria-hidden="true">
          <div className="stars stars-1" />
          <div className="stars stars-2" />
          <div className="stars stars-3" />
        </div>
        <TopNav />
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '18px', position: 'relative', zIndex: 1 }}>{children}</div>
      </body>
    </html>
  );
}
