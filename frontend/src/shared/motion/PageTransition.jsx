import { useLocation } from 'react-router-dom';

export default function PageTransition({ children }) {
  const { pathname } = useLocation();
  // one key for every BOM id, so moving between BOMs does not remount the page
  const key = pathname.replace(/^\/bom\/[^/]+$/, '/bom/:id');
  return (
    <div
      key={key}
      className="flex min-h-0 flex-1 flex-col"
    >
      {children}
    </div>
  );
}
