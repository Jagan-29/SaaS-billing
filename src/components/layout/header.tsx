'use client';

import { Bell, Moon, Sun, Search } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';

export function Header() {
  const { theme, setTheme } = useTheme();

  const { data: notifData } = useQuery({
    queryKey: ['notifications-count'],
    queryFn: () => axios.get('/api/notifications?unread=true&pageSize=1').then((r) => r.data),
    refetchInterval: 30_000,
  });

  const unreadCount = notifData?.data?.unreadCount || 0;

  return (
    <header className="h-14 border-b border-border bg-background px-6 flex items-center justify-between shrink-0">
      <div className="flex items-center gap-3 max-w-md w-full">
        <Search className="h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search..." className="h-8 border-0 bg-muted/50 focus-visible:ring-0" />
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
        <Button variant="ghost" size="icon" className="relative" asChild>
          <a href="/notifications">
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <Badge
                variant="destructive"
                className="absolute -top-1 -right-1 h-4 w-4 p-0 text-xs flex items-center justify-center"
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </Badge>
            )}
          </a>
        </Button>
      </div>
    </header>
  );
}
