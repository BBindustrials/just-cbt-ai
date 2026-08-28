import React, { createContext, useContext, ReactNode, useState } from 'react';

interface CreditsContextType {
  balance: number;
  deductCredits: (amount: number, description: string) => Promise<boolean>;
  addCredits: (amount: number, description: string) => Promise<void>;
}

const CreditsContext = createContext<CreditsContextType | undefined>(undefined);

interface CreditsProviderProps {
  children: ReactNode;
}

export const CreditsProvider: React.FC<CreditsProviderProps> = ({ children }) => {
  const [balance, setBalance] = useState(0);

  const deductCredits = async (amount: number, description: string): Promise<boolean> => {
    // TODO: Implement credit deduction logic with Supabase
    console.log(`Deducting ${amount} credits for ${description}`);
    setBalance(prev => prev - amount);
    return true;
  };

  const addCredits = async (amount: number, description: string) => {
    // TODO: Implement credit addition logic with Supabase
    console.log(`Adding ${amount} credits for ${description}`);
    setBalance(prev => prev + amount);
  };

  const value = {
    balance,
    deductCredits,
    addCredits,
  };

  return <CreditsContext.Provider value={value}>{children}</CreditsContext.Provider>;
};

export const useCredits = () => {
  const context = useContext(CreditsContext);
  if (context === undefined) {
    throw new Error('useCredits must be used within a CreditsProvider');
  }
  return context;
};