import { useState } from 'react';

// Keep an editable search field in sync when navigation supplies a new query.
export default function useUrlSearchState(searchParams) {
  const query = searchParams.get('search');
  const [previousQuery, setPreviousQuery] = useState(query);
  const [value, setValue] = useState(() => query ?? new URLSearchParams(window.location.search).get('search') ?? '');

  if (query !== previousQuery) {
    setPreviousQuery(query);
    if (query !== null) setValue(query);
  }

  return [value, setValue];
}
