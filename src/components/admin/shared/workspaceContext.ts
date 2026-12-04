"use client";

import { createContext, useContext } from "react";

/** True inside an AdminWorkspace tab: the workspace owns the page title, so a
 *  console's own PageHeader shows only its action buttons. */
export const EmbeddedInWorkspace = createContext(false);

export function useEmbeddedInWorkspace(): boolean {
  return useContext(EmbeddedInWorkspace);
}
