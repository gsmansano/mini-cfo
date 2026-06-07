import { useState, useEffect } from 'react';

export interface FinancialMetrics {
  mediaDiaria: number;
  burnRate: number;
  runway: number;
  mediaProdutiva: number;
}

export function useFinancialMetrics(role?: string) {
  const [metrics, setMetrics] = useState<FinancialMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchMetrics = async () => {
    setIsLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (role) headers['X-User-Role'] = role;

      const response = await fetch('http://localhost:8000/metrics', { headers });
      if (response.ok) {
        const data = await response.json();
        setMetrics(data);
      }
    } catch (error) {
      console.error('Failed to fetch metrics', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
  }, [role]);

  return { metrics, isLoading, refetch: fetchMetrics };
}
