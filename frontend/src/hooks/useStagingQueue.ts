import { useState, useEffect } from 'react';

export interface LedgerEntry {
  id: string;
  business_id: string;
  category_id: string;
  description: string;
  amount: number;
  entry_type: 'inflow' | 'outflow';
  payment_method: string;
  competence_date: string;
  payment_date: string | null;
  source: string;
  external_id: string | null;
  approval_status: 'pending' | 'approved' | 'rejected';
}

export function useStagingQueue(role: string) {
  const [pendingEntries, setPendingEntries] = useState<LedgerEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchPending = async () => {
    if (role !== 'owner') {
      setPendingEntries([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('http://localhost:8000/ledgers', {
        headers: { 'X-User-Role': role }
      });
      if (response.ok) {
        const data = await response.json();
        setPendingEntries(data);
      }
    } catch (error) {
      console.error('Failed to fetch staging queue', error);
    } finally {
      setIsLoading(false);
    }
  };

  const submitEntry = async (entry: Partial<LedgerEntry>) => {
    try {
      const response = await fetch('http://localhost:8000/ledgers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Role': role
        },
        body: JSON.stringify(entry)
      });
      if (response.ok) {
        await fetchPending();
        return await response.json();
      }
    } catch (error) {
      console.error('Failed to submit entry', error);
    }
    return null;
  };

  const reviewEntry = async (id: string, status: 'approved' | 'rejected', updatedAt: string) => {
    try {
      const response = await fetch(`http://localhost:8000/ledgers/${id}/review`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Role': role
        },
        body: JSON.stringify({ status, updated_at: updatedAt })
      });
      if (response.ok) {
        await fetchPending();
        return true;
      }
    } catch (error) {
      console.error('Failed to review entry', error);
    }
    return false;
  };

  useEffect(() => {
    fetchPending();
  }, [role]);

  return { pendingEntries, isLoading, submitEntry, reviewEntry, refetchQueue: fetchPending };
}
