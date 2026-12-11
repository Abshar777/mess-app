import './globals.css';
import Nav from '@/components/Nav';
import SWRegister from '@/components/SWRegister';
import InstallHint from '@/components/InstallHint';
import Intro from '@/components/Intro';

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
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Hide the intro before first paint if it was already shown in this launch. */}
        <script dangerouslySetInnerHTML={{ __html: "try{if(sessionStorage.getItem('introSeen'))document.documentElement.setAttribute('data-intro-seen','')}catch(e){}" }} />
      </head>
      <body>
        <Intro />
        <main className="shell">{children}</main>
        <InstallHint />
        <Nav />
        <SWRegister />
      </body>
    </html>
  );
}
