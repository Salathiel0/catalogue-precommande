import { useEffect, useState } from 'react';

// Retarde la valeur (ex. recherche) pour éviter un appel API à chaque frappe
export default function useDebounce(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}
