import {useEffect} from 'react';
import type {RefObject} from 'react';

const useOutsideClick = (ref: RefObject<HTMLElement>, onOutside: () => void): void => {
  useEffect(() => {
    function handleMousedownEvent(event: MouseEvent) {
      if (!ref.current?.contains(event.target as Node)) {
        // the target of a mouse event on the document is always a Node
        onOutside();
      }
    }

    document.addEventListener('mousedown', handleMousedownEvent);
    return () => document.removeEventListener('mousedown', handleMousedownEvent);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- kept as is: only re-register if the ref changes
  }, [ref]);
};

export default useOutsideClick;
