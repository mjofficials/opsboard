import { apiClient } from '@/lib/api/apiClient';
import { Ticket } from '../types';

export const ticketService = {
  async getTickets(projectId?: string) {
    const { data } = await apiClient.get<Ticket[]>(projectId ? `/tickets?projectId=${projectId}` : '/tickets');
    return data;
  },

  async getTicket(id: string) {
    const { data } = await apiClient.get<Ticket>(`/tickets/${id}`);
    return data;
  },

  async createTicket(ticket: Omit<Ticket, 'id' | 'createdAt' | 'updatedAt'>) {
    const { data } = await apiClient.post<Ticket>('/tickets', ticket);
    return data;
  },

  async updateTicket(id: string, updates: Partial<Ticket>) {
    const { data } = await apiClient.patch<Ticket>(`/tickets/${id}`, updates);
    return data;
  },

  async deleteTicket(id: string) {
    await apiClient.delete(`/tickets/${id}`);
  }
};
