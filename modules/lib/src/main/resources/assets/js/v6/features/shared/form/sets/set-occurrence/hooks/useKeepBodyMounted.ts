import { useRef } from 'react';

/**
 * Whether a collapsed occurrence keeps its body in the DOM. A field holds its
 * own record of what was touched, so the body of an occurrence that shows only
 * those errors must survive a collapse once it has been opened.
 */
export const useKeepBodyMounted = (shown: boolean, keepMounted: boolean): boolean => {
    const wasShown = useRef(false);
    wasShown.current = shown || (keepMounted && wasShown.current);

    return keepMounted && wasShown.current;
};
