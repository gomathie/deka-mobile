export type OrderStatus = 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
export type InvoiceStatus = 'paid' | 'partial' | 'overdue' | 'draft';
export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';
export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed';
export type EmployeeStatus = 'active' | 'on_leave' | 'inactive';
export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  department: string;
  phone: string;
  initials: string;
  location: string;
}

export interface DashboardStats {
  revenueMonth: number;
  revenueChangePct: number;
  ordersToday: number;
  ordersChangePct: number;
  lowStockCount: number;
  pendingInvoicesCount: number;
  pendingInvoicesAmount: number;
  activeProjects: number;
  headcount: number;
  monthlyRevenue: { label: string; value: number }[];
  salesByCategory: { label: string; value: number; color: string }[];
  recentOrderIds: string[];
}

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  quantity: number;
  reorderLevel: number;
  unit: string;
  unitCost: number;
  location: string;
  updatedAt: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  date: string;
  status: OrderStatus;
  currency: string;
  paymentMethod: string;
  items: OrderItem[];
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  amount: number;
  amountPaid: number;
  currency: string;
}

export interface Customer {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  city: string;
  country: string;
  segment: 'Enterprise' | 'SME' | 'Government' | 'Startup';
  totalSpent: number;
  openBalance: number;
  lastOrderDate: string;
}

export interface Employee {
  id: string;
  name: string;
  role: string;
  department: string;
  email: string;
  phone: string;
  status: EmployeeStatus;
  hireDate: string;
  location: string;
  initials: string;
}

export interface Task {
  id: string;
  title: string;
  assignee: string;
  status: TaskStatus;
  dueDate: string;
  priority: Priority;
}

export interface Project {
  id: string;
  name: string;
  client: string;
  status: ProjectStatus;
  progress: number;
  startDate: string;
  dueDate: string;
  manager: string;
  team: string[];
  budget: number;
  spent: number;
  tasks: Task[];
}

export interface ReportSummary {
  id: string;
  title: string;
  description: string;
  period: string;
  value: number;
  valueKind: 'currency' | 'number' | 'percent';
  changePct: number;
  trend: 'up' | 'down' | 'flat';
  icon: string;
  breakdown: { label: string; value: number }[];
}
