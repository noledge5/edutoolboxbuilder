import { createContext } from 'react';

/** The grade of what is being edited (for the default picture style); set by the app. */
export const AiGradeContext = createContext<number | undefined>(undefined);
