'use client';
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// One query cache per browser tab. Pages seed it from server data (initialData),
// changes update it instantly with setQueryData, then refetch to confirm.
export default function Providers({ children }) {
  const [client] = useState(() => new QueryClient({
    // staleTime 0: every screen open and every return to the app checks for other people's changes.
    defaultOptions: { queries: { staleTime: 0, refetchOnMount: true, refetchOnWindowFocus: true, refetchOnReconnect: true, retry: 1 } },
  }));
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
