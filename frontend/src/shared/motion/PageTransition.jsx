import { motion as Motion } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import { page } from './motion';

export default function PageTransition({ children }) {
  const { pathname } = useLocation();
  // one key for every BOM id, so moving between BOMs does not remount the page
  const key = pathname.replace(/^\/bom\/[^/]+$/, '/bom/:id');
  return (
    <Motion.div
      key={key}
      variants={page}
      initial="hidden"
      animate="visible"
      className="flex min-h-0 flex-1 flex-col"
    >
      {children}
    </Motion.div>
  );
}
