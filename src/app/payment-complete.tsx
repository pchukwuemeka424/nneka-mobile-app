import { useEffect } from 'react';
import { Redirect } from 'expo-router';

import { syncPaymentsAndRefunds } from '@/features/payments/api';

/** Flutterwave checkout returns here (nneka://payment-complete) when the browser can't intercept it. */
export default function PaymentComplete() {
  useEffect(() => {
    void syncPaymentsAndRefunds();
  }, []);
  return <Redirect href="/(tabs)/care" />;
}
