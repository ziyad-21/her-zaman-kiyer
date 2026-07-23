export const api = {
  getMenu: async () => {
    const res = await fetch('/api/menu');
    return res.json();
  },
  getOrders: async () => {
    const res = await fetch('/api/orders');
    return res.json();
  },
  createOrder: async (data: any) => {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return res.json();
  },
  updateOrderStatus: async (id: string, status: string, paymentMethod?: string) => {
    const res = await fetch(`/api/orders/${id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, paymentMethod })
    });
    return res.json();
  },
  updateOrder: async (id: string, data: any) => {
    const res = await fetch(`/api/orders/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return res.json();
  },
  deleteOrder: async (id: string) => {
    const res = await fetch(`/api/orders/${id}`, { method: 'DELETE' });
    return res.json();
  },
  createMenuItem: async (data: any) => {
    const res = await fetch('/api/admin/menu', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return res.json();
  },
  updateMenuItem: async (id: string, data: any) => {
    const res = await fetch(`/api/admin/menu/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return res.json();
  },
  deleteMenuItem: async (id: string) => {
    const res = await fetch(`/api/admin/menu/${id}`, { method: 'DELETE' });
    return res.json();
  },
  getDbStatus: async () => {
    const res = await fetch('/api/admin/db-status');
    return res.json();
  },
  migrateToSupabase: async () => {
    const res = await fetch('/api/admin/migrate-to-supabase', { method: 'POST' });
    return res.json();
  }
};

