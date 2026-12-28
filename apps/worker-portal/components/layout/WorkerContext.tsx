'use client';

import { createContext, useContext } from 'react';

export interface WorkerSession {
  id: string;
  employeeCode: string;
  email: string;
  fullName: string;
  department: string;
  status: string;
  roles: Array<{ id: string; name: string }>;
  permissions: string[];
}

interface WorkerContextValue {
  worker: WorkerSession;
  csrfToken: string;
  logout: () => Promise<void>;
}

const WorkerContext = createContext<WorkerContextValue | null>(null);

export function useWorker() {
  const context = useContext(WorkerContext);
  if (!context) {
    throw new Error('useWorker must be used within a WorkerShell / WorkerProvider');
  }
  return context;
}

export const WorkerProvider = WorkerContext.Provider;
