import './globals.css';

export const metadata = {
  title: 'RetailOS — Unified Commerce Platform',
  description: 'Experience seamless shopping across online and physical stores. Real-time inventory, consistent pricing, and personalized promotions everywhere.',
  keywords: 'retail, omnichannel, e-commerce, shopping, inventory',
  openGraph: {
    title: 'RetailOS — Unified Commerce Platform',
    description: 'Seamless shopping across online and physical stores.',
    type: 'website',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
