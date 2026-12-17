import type {
  EmployeeStatus,
  InventoryItem,
  InvoiceStatus,
  OrderStatus,
  Priority,
  ProjectStatus,
  StockStatus,
  TaskStatus,
} from './types';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'primary';

export interface StatusMeta {
  label: string;
  tone: BadgeTone;
}

export function orderStatusMeta(status: OrderStatus): StatusMeta {
  switch (status) {
    case 'pending':
      return { label: 'Pending', tone: 'warning' };
    case 'processing':
      return { label: 'Processing', tone: 'info' };
    case 'shipped':
      return { label: 'Shipped', tone: 'primary' };
    case 'delivered':
      return { label: 'Delivered', tone: 'success' };
    case 'cancelled':
      return { label: 'Cancelled', tone: 'danger' };
  }
}

export function invoiceStatusMeta(status: InvoiceStatus): StatusMeta {
  switch (status) {
    case 'paid':
      return { label: 'Paid', tone: 'success' };
    case 'partial':
      return { label: 'Partial', tone: 'warning' };
    case 'overdue':
      return { label: 'Overdue', tone: 'danger' };
    case 'draft':
      return { label: 'Draft', tone: 'neutral' };
  }
}

export function getStockStatus(item: Pick<InventoryItem, 'quantity' | 'reorderLevel'>): StockStatus {
  if (item.quantity <= 0) return 'out_of_stock';
  if (item.quantity <= item.reorderLevel) return 'low_stock';
  return 'in_stock';
}

export function stockStatusMeta(status: StockStatus): StatusMeta {
  switch (status) {
    case 'in_stock':
      return { label: 'In stock', tone: 'success' };
    case 'low_stock':
      return { label: 'Low stock', tone: 'warning' };
    case 'out_of_stock':
      return { label: 'Out of stock', tone: 'danger' };
  }
}

export function projectStatusMeta(status: ProjectStatus): StatusMeta {
  switch (status) {
    case 'planning':
      return { label: 'Planning', tone: 'info' };
    case 'active':
      return { label: 'Active', tone: 'primary' };
    case 'on_hold':
      return { label: 'On hold', tone: 'warning' };
    case 'completed':
      return { label: 'Completed', tone: 'success' };
  }
}

export function employeeStatusMeta(status: EmployeeStatus): StatusMeta {
  switch (status) {
    case 'active':
      return { label: 'Active', tone: 'success' };
    case 'on_leave':
      return { label: 'On leave', tone: 'warning' };
    case 'inactive':
      return { label: 'Inactive', tone: 'neutral' };
  }
}

export function taskStatusMeta(status: TaskStatus): StatusMeta {
  switch (status) {
    case 'todo':
      return { label: 'To do', tone: 'neutral' };
    case 'in_progress':
      return { label: 'In progress', tone: 'info' };
    case 'done':
      return { label: 'Done', tone: 'success' };
  }
}

export function priorityMeta(priority: Priority): StatusMeta {
  switch (priority) {
    case 'low':
      return { label: 'Low', tone: 'neutral' };
    case 'medium':
      return { label: 'Medium', tone: 'info' };
    case 'high':
      return { label: 'High', tone: 'warning' };
    case 'urgent':
      return { label: 'Urgent', tone: 'danger' };
  }
}
