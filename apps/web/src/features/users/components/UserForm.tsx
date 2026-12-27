'use client';

import { AppForm } from '@/components/form/AppForm';
import { SubmitButton } from '@/components/form/SubmitButton';
import { AppInput } from '@/components/form/inputs/AppInput';
import { AppSelect } from '@/components/form/inputs/AppSelect';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { useAuthStore } from '@/store/useAuthStore';
import { z } from 'zod';
import { USER_ROLE_OPTIONS, USER_STATUS_OPTIONS } from '../enums';

export const userSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  role: z.string(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED'] as const),
});

export type UserFormValues = z.infer<typeof userSchema>;

interface UserFormProps {
  initialData?: UserFormValues;
  onSubmit: (data: UserFormValues) => Promise<void>;
  onCancel?: () => void;
  title?: string;
  description?: string;
  submitText?: string;
  /** On your own account: you can change your email, but not your role or status. */
  isSelf?: boolean;
  isReadOnly?: boolean;
}

export function UserForm({
  initialData,
  onSubmit,
  onCancel,
  title = 'User Details',
  description = 'Enter the details for this user.',
  submitText = 'Submit User',
  isReadOnly = false,
  isSelf = false,
}: UserFormProps) {
  const handleCancel = () => onCancel?.();

  // Only an owner can make someone an owner
  const isOwner = useAuthStore((state) => state.user?.role === 'OWNER');
  const roleOptions = USER_ROLE_OPTIONS.filter(
    ({ value }) => value !== 'OWNER' || isOwner || initialData?.role === 'OWNER'
  );

  return (
    <Card className="border-0 shadow-sm dark:border-zinc-800 sm:border">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>

      <AppForm<UserFormValues>
        schema={userSchema}
        onSubmit={onSubmit}
        defaultValues={
          initialData || {
            name: '',
            email: '',
            role: 'ADMIN',
            status: 'ACTIVE',
          }
        }
      >
        <CardContent className="space-y-4">
          <AppInput
            name="name"
            label="Name"
            placeholder="E.g. John Doe"
            disabled={isReadOnly}
            required
          />

          <AppInput
            type="email"
            name="email"
            label="Email Address"
            placeholder="E.g. john@example.com"
            disabled={isReadOnly || !isSelf}
            description={
              isReadOnly ? undefined
                : isSelf ? "We'll send a link to the new address. The current one stays in use until you open it."
                  : "Only the person themselves can change this."
            }
            required
          />

          {(!isSelf || isReadOnly) && (
            <>
              <AppSelect
                name="role"
                label="Role"
                options={roleOptions}
                placeholder="Select Role"
                disabled={isReadOnly}
                required
              />

              <AppSelect
                name="status"
                label="Status"
                options={USER_STATUS_OPTIONS}
                placeholder="Select Status"
                disabled={isReadOnly}
                required
              />
            </>
          )}
        </CardContent>
        <CardFooter className="flex justify-end mt-5">
          <Button
            type="button"
            variant={isReadOnly ? 'default' : 'outline'}
            className={isReadOnly ? '' : 'mr-4'}
            onClick={handleCancel}
          >
            {isReadOnly ? 'Close' : 'Cancel'}
          </Button>
          {!isReadOnly && <SubmitButton>{submitText}</SubmitButton>}
        </CardFooter>
      </AppForm>
    </Card>
  );
}
