import { zodResolver } from '@hookform/resolvers/zod'
import {
  useForm,
  type DefaultValues,
  type Resolver,
  type UseFormProps,
} from 'react-hook-form'
import type { z } from 'zod'

export function useAppForm<TValues extends Record<string, unknown>>(
  schema: z.ZodType<TValues>,
  options?: Omit<UseFormProps<TValues>, 'resolver'> & {
    defaultValues?: DefaultValues<TValues>
  },
) {
  const resolver = zodResolver(schema as never) as unknown as Resolver<TValues>

  return useForm<TValues>({
    ...options,
    resolver,
    mode: options?.mode ?? 'onBlur',
  })
}