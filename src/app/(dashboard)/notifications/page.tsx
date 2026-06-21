'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { Bell, Check, CheckCheck, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const TYPE_COLORS: Record<string, string> = {
  PAYMENT_FAILED: 'border-l-red-500',
  BILLING_ALERT: 'border-l-orange-500',
  SUBSCRIPTION_EXPIRY: 'border-l-yellow-500',
  PLAN_UPGRADED: 'border-l-green-500',
  PLAN_DOWNGRADED: 'border-l-blue-500',
  USER_INVITED: 'border-l-purple-500',
  USER_REMOVED: 'border-l-red-500',
  GENERAL: 'border-l-gray-400',
};

export default function NotificationsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: () =>
      axios.get('/api/notifications?pageSize=50').then((r) => r.data.data),
  });

  const markAllMutation = useMutation({
    mutationFn: () => axios.patch('/api/notifications', { markAll: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-count'] });
      toast({ title: 'All notifications marked as read' });
    },
  });

  const markOneMutation = useMutation({
    mutationFn: (id: string) => axios.patch('/api/notifications', { ids: [id] }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-count'] });
    },
  });

  const notifications = data?.notifications || [];
  const unreadCount = data?.unreadCount || 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Notifications</h1>
          <p className="text-muted-foreground">
            {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}` : 'All caught up!'}
          </p>
        </div>
        {unreadCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => markAllMutation.mutate()}
            disabled={markAllMutation.isPending}
          >
            {markAllMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <CheckCheck className="h-4 w-4 mr-2" />
            )}
            Mark all read
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="pt-4">
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : notifications.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Bell className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p className="text-lg font-medium">No notifications yet</p>
              <p className="text-sm mt-1">You&apos;ll see billing alerts and updates here.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {notifications.map((n: any) => (
                <div
                  key={n.id}
                  className={cn(
                    'flex items-start gap-4 p-4 rounded-lg border-l-4 transition-colors',
                    TYPE_COLORS[n.type] || TYPE_COLORS.GENERAL,
                    n.isRead ? 'bg-muted/20' : 'bg-muted/50'
                  )}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={cn('text-sm font-medium', n.isRead && 'text-muted-foreground')}>
                        {n.title}
                      </p>
                      <span className="text-xs text-muted-foreground shrink-0">
                        {formatDate(n.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-0.5">{n.message}</p>
                  </div>
                  {!n.isRead && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 shrink-0"
                      onClick={() => markOneMutation.mutate(n.id)}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
