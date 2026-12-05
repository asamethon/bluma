import { createContext, useContext } from 'react';

/**
 * Kart Teoriler sayfasında mı? Oradaki her kart zaten teori olduğu için
 * "Teori" çipi gizlenir ve künye aynı sayfayı yeniden açmaz.
 */
export const InTheoriesContext = createContext(false);
export const useInTheories = () => useContext(InTheoriesContext);
