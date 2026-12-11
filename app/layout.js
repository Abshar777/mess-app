import './globals.css';
import Nav from '@/components/Nav';
import SWRegister from '@/components/SWRegister';
import InstallHint from '@/components/InstallHint';

export const metadata = {
  title: 'Mess',
  description: 'Monthly mess deposits and expenses, open to everyone',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, title: 'Mess', statusBarStyle: 'default' },
  icons: { icon: '/icon.svg', apple: '/icon-192.png' },
};

export const viewport = { themeColor: '#f2f2f7', width: 'device-width', initialScale: 1, viewportFit: 'cover', colorScheme: 'light', interactiveWidget: 'overlays-content' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <main className="shell">{children}</main>
        <InstallHint />
        <Nav />
        <SWRegister />
      </body>
    </html>
  );
}
