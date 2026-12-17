import { apiClient, isMockMode } from './api-client';
import * as mock from './mock-data';
import type {
  Customer,
  DashboardStats,
  Employee,
  InventoryItem,
  Invoice,
  Order,
  Project,
  ReportSummary,
  UserProfile,
} from './types';

const MOCK_LATENCY_MS = 120;

function delay(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

async function getOrMock<T>(path: string, fallback: () => T): Promise<T> {
  if (isMockMode()) {
    if (MOCK_LATENCY_MS > 0) await delay(MOCK_LATENCY_MS);
    return fallback();
  }
  return apiClient.get<T>(path);
}

export const erpService = {
  getProfile: () => getOrMock<UserProfile>('/me', () => mock.mockProfile),
  getDashboard: () => getOrMock<DashboardStats>('/dashboard', () => mock.mockDashboard),
  getInventory: () => getOrMock<InventoryItem[]>('/inventory', () => mock.mockInventory),
  getOrders: () => getOrMock<Order[]>('/orders', () => mock.mockOrders),
  getInvoices: () => getOrMock<Invoice[]>('/invoices', () => mock.mockInvoices),
  getCustomers: () => getOrMock<Customer[]>('/customers', () => mock.mockCustomers),
  getEmployees: () => getOrMock<Employee[]>('/hr/employees', () => mock.mockEmployees),
  getProjects: () => getOrMock<Project[]>('/projects', () => mock.mockProjects),
  getReports: () => getOrMock<ReportSummary[]>('/reports/summary', () => mock.mockReports),
};
