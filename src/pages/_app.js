import '@/styles/globals.css';
import { useRouter } from 'next/router';
import { CartProvider } from '@/context/CartContext';
import { AuthProvider } from '@/context/AuthContext';
import Head from 'next/head';

export default function App({ Component, pageProps }) {
  const router = useRouter();

  return (
    <AuthProvider>
      <CartProvider>
        <Head>
          <title>Foodly — Mazali taomlar yetkazish</title>
          <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
          <meta name="description" content="Toshkentda 30 daqiqada yangi taomlar yetkazish xizmati" />
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="true" />
          <link
            href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
            rel="stylesheet"
          />
        </Head>
        <div key={router.asPath} className="min-h-screen flex flex-col bg-white animate-page-enter">
          <Component {...pageProps} />
        </div>
      </CartProvider>
    </AuthProvider>
  );
}
