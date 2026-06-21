'use client';

import { useState } from 'react';
import * as React from 'react';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { Save, Loader2, Building2, User, CreditCard } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';

export default function SettingsPage() {
  const { data: session, update } = useSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const userId = session?.user?.id;
  const orgId = (session?.user as any)?.organizationId;

  const [profileName, setProfileName] = useState(session?.user?.name || '');
  const [orgForm, setOrgForm] = useState({ name: '', website: '', industry: '' });
  const [billingForm, setBillingForm] = useState({
    billingEmail: '', billingName: '', addressLine1: '', city: '', state: '', postalCode: '', taxId: ''
  });

  const { data: orgData } = useQuery({
    queryKey: ['org-settings', orgId],
    queryFn: () => orgId ? axios.get(`/api/organizations/${orgId}`).then((r) => r.data.data) : null,
    enabled: !!orgId,
  });

  React.useEffect(() => {
    if (orgData) {
      setOrgForm({ name: orgData.name || '', website: orgData.website || '', industry: orgData.industry || '' });
      if (orgData.billingSettings) {
        setBillingForm({
          billingEmail: orgData.billingSettings.billingEmail || '',
          billingName: orgData.billingSettings.billingName || '',
          addressLine1: orgData.billingSettings.addressLine1 || '',
          city: orgData.billingSettings.city || '',
          state: orgData.billingSettings.state || '',
          postalCode: orgData.billingSettings.postalCode || '',
          taxId: orgData.billingSettings.taxId || '',
        });
      }
    }
  }, [orgData]);

  const profileMutation = useMutation({
    mutationFn: () => axios.patch(`/api/users/${userId}`, { name: profileName }),
    onSuccess: () => {
      toast({ title: 'Profile updated' });
      update({ name: profileName });
    },
    onError: (err: any) => toast({ title: 'Error', description: err.response?.data?.message, variant: 'destructive' }),
  });

  const orgMutation = useMutation({
    mutationFn: () => axios.patch(`/api/organizations/${orgId}`, orgForm),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org-settings'] });
      toast({ title: 'Organization updated' });
    },
    onError: (err: any) => toast({ title: 'Error', description: err.response?.data?.message, variant: 'destructive' }),
  });

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground">Manage your account and organization settings</p>
      </div>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile" className="flex items-center gap-2">
            <User className="h-4 w-4" /> Profile
          </TabsTrigger>
          {orgId && (
            <>
              <TabsTrigger value="organization" className="flex items-center gap-2">
                <Building2 className="h-4 w-4" /> Organization
              </TabsTrigger>
            </>
          )}
        </TabsList>

        <TabsContent value="profile" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Profile Settings</CardTitle>
              <CardDescription>Update your personal information</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Full Name</Label>
                <Input value={profileName} onChange={(e) => setProfileName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Email Address</Label>
                <Input value={session?.user?.email || ''} disabled className="bg-muted" />
                <p className="text-xs text-muted-foreground">Email cannot be changed</p>
              </div>
              <div className="space-y-2">
                <Label>Role</Label>
                <Input value={(session?.user as any)?.role?.replace('_', ' ') || ''} disabled className="bg-muted" />
              </div>
              <Button onClick={() => profileMutation.mutate()} disabled={profileMutation.isPending}>
                {profileMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                <Save className="h-4 w-4 mr-2" /> Save Profile
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {orgId && (
          <TabsContent value="organization" className="mt-6 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Organization Details</CardTitle>
                <CardDescription>Update your organization information</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Organization Name</Label>
                  <Input
                    value={orgForm.name}
                    onChange={(e) => setOrgForm({ ...orgForm, name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Website</Label>
                  <Input
                    placeholder="https://yourcompany.com"
                    value={orgForm.website}
                    onChange={(e) => setOrgForm({ ...orgForm, website: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Industry</Label>
                  <Input
                    placeholder="Technology"
                    value={orgForm.industry}
                    onChange={(e) => setOrgForm({ ...orgForm, industry: e.target.value })}
                  />
                </div>
                <Button onClick={() => orgMutation.mutate()} disabled={orgMutation.isPending}>
                  {orgMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  <Save className="h-4 w-4 mr-2" /> Save Organization
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
