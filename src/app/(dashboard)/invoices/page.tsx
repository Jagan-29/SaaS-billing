'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { FileText, Download, ExternalLink, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatCurrency, formatDate } from '@/lib/utils';

const STATUS_COLORS: Record<string, string> = {
  PAID: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
  OPEN: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300',
  VOID: 'bg-gray-100 text-gray-600 dark:bg-gray-800',
  UNCOLLECTIBLE: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300',
  DRAFT: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
};

export default function InvoicesPage() {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['invoices', statusFilter, page],
    queryFn: () =>
      axios
        .get('/api/invoices', {
          params: {
            status: statusFilter !== 'ALL' ? statusFilter : undefined,
            page,
            pageSize: 15,
          },
        })
        .then((r) => r.data),
  });

  const invoices = data?.data || [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Invoices</h1>
        <p className="text-muted-foreground">View and download your billing history</p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle>Invoice History</CardTitle>
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All</SelectItem>
                <SelectItem value="PAID">Paid</SelectItem>
                <SelectItem value="OPEN">Open</SelectItem>
                <SelectItem value="VOID">Void</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : invoices.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <FileText className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p>No invoices found</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-muted-foreground">
                      <th className="text-left py-3 pr-4 font-medium">Invoice</th>
                      <th className="text-left py-3 pr-4 font-medium hidden md:table-cell">Date</th>
                      <th className="text-left py-3 pr-4 font-medium hidden lg:table-cell">Plan</th>
                      <th className="text-right py-3 pr-4 font-medium">Amount</th>
                      <th className="text-left py-3 pr-4 font-medium">Status</th>
                      <th className="text-right py-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {invoices.map((invoice: any) => (
                      <tr key={invoice.id} className="hover:bg-muted/30 transition-colors">
                        <td className="py-3 pr-4">
                          <p className="font-medium">{invoice.number || `INV-${invoice.id.slice(0, 8)}`}</p>
                          <p className="text-xs text-muted-foreground">{invoice.description}</p>
                        </td>
                        <td className="py-3 pr-4 hidden md:table-cell text-muted-foreground">
                          {formatDate(invoice.createdAt)}
                        </td>
                        <td className="py-3 pr-4 hidden lg:table-cell text-muted-foreground">
                          {invoice.subscription?.plan?.name || '—'}
                        </td>
                        <td className="py-3 pr-4 text-right font-medium">
                          {formatCurrency(invoice.amount)}
                          {invoice.tax > 0 && (
                            <p className="text-xs text-muted-foreground">
                              +{formatCurrency(invoice.tax)} tax
                            </p>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_COLORS[invoice.status] || STATUS_COLORS.DRAFT}`}
                          >
                            {invoice.status}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {invoice.invoiceUrl && (
                              <Button variant="ghost" size="icon" className="h-7 w-7" asChild>
                                <a href={invoice.invoiceUrl} target="_blank" rel="noopener noreferrer">
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              </Button>
                            )}
                            {invoice.invoicePdf && (
                              <Button variant="ghost" size="icon" className="h-7 w-7" asChild>
                                <a href={invoice.invoicePdf} target="_blank" rel="noopener noreferrer">
                                  <Download className="h-3.5 w-3.5" />
                                </a>
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {pagination && pagination.totalPages > 1 && (
                <div className="flex items-center justify-between pt-4 border-t mt-4">
                  <p className="text-sm text-muted-foreground">
                    {pagination.total} invoices
                  </p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setPage((p) => p - 1)} disabled={!pagination.hasPrev}>
                      Previous
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} disabled={!pagination.hasNext}>
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
