import React, { createContext, useContext, useState, useCallback } from "react";

const EmbedLoadingContext = createContext(null);

export function EmbedLoadingProvider({ children }) {
  const [pendingEmbeds, setPendingEmbeds] = useState(0);

  const registerEmbedStart = useCallback(() => {
    setPendingEmbeds((prev) => prev + 1);
  }, []);

  const registerEmbedFinish = useCallback(() => {
    setPendingEmbeds((prev) => Math.max(0, prev - 1));
  }, []);

  return React.createElement(
    EmbedLoadingContext.Provider,
    { value: { pendingEmbeds, registerEmbedStart, registerEmbedFinish } },
    children
  );
}

export function useEmbedLoading() {
  const context = useContext(EmbedLoadingContext);
  if (!context) {
    return {
      pendingEmbeds: 0,
      registerEmbedStart: () => {},
      registerEmbedFinish: () => {},
    };
  }
  return context;
}
