import { useState, useEffect } from 'react';

export interface Category {
  id: string;
  name: string;
  direction: 'inflow' | 'outflow';
  macro_group: string;
}

export function useCategories(role: string) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        setIsLoading(true);
        const res = await fetch('http://localhost:8000/categories', {
          headers: { 'X-User-Role': role }
        });
        if (res.ok) {
          const data = await res.json();
          setCategories(data);
        }
      } catch (err) {
        console.error("Failed to fetch categories", err);
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, [role]);

  return { categories, isLoading };
}
