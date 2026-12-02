import { useCallback, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

/** Krótki komunikat u góry ekranu. Zwraca [element do wyrenderowania, funkcję pokazującą]. */
export function useToast(): [JSX.Element, (text: string) => void] {
  const [text, setText] = useState<string | null>(null);
  const t = useRef<number | null>(null);

  const show = useCallback((s: string) => {
    setText(s);
    if (t.current) window.clearTimeout(t.current);
    t.current = window.setTimeout(() => setText(null), 2200);
  }, []);

  const node = (
    <AnimatePresence>
      {text && (
        <motion.div
          key={text}
          className="toast"
          role="status"
          initial={{ y: -30, opacity: 0, x: '-50%' }}
          animate={{ y: 0, opacity: 1, x: '-50%' }}
          exit={{ y: -20, opacity: 0, x: '-50%' }}
          transition={{ type: 'spring', stiffness: 200, damping: 20 }}
        >
          {text}
        </motion.div>
      )}
    </AnimatePresence>
  );
  return [node, show];
}
