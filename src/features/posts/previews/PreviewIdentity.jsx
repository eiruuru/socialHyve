import { createContext } from 'react';

/**
 * Name shown on previews where there is no login to look the pages up with,
 * such as a client's review link. Leaves out the tools meant for the team.
 */
export const PreviewIdentity = createContext(null);
