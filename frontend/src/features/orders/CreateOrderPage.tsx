import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useFieldArray, useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';
import { usePlatformStore } from '../../api/PlatformStoreContext';
import { useAuth } from '../../auth/AuthContext';
import { formatCurrencyVnd } from '../../utils/format';
import { CustomerWorkspaceShell } from '../../components/shared/WorkspaceShell';
import { SpatialCard } from '../../components/spatial/SpatialCard';
import { FormatSelectorDeck } from '../../components/spatial/FormatSelectorDeck';

const orderFormSchema = z
  .object({
    labId: z.string().min(1),
    deliveryMethod: z.enum(['DROP_OFF', 'PICKUP']),
    pickupAddress: z.string().optional(),
    notes: z.string().max(1000).optional(),
    items: z
      .array(
        z.object({
          labServiceId: z.string().min(1),
          filmStock: z.string().min(1),
          quantity: z.number().int().min(1).max(20),
        }),
      )
      .min(1),
  })
  .superRefine((data, ctx) => {
    if (data.deliveryMethod === 'PICKUP' && !data.pickupAddress?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['pickupAddress'],
        message: 'pickupAddressRequired',
      });
    }
  });

type OrderFormValues = z.infer<typeof orderFormSchema>;

export function CreateOrderPage() {
  const { t, i18n } = useTranslation(['orders', 'common', 'errors']);
  const { labs, createOrder } = usePlatformStore();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [successCode, setSuccessCode] = useState<string | null>(null);

  const approvedLabs = labs.filter((l) => l.status === 'APPROVED' && l.directoryType !== 'DIRECTORY_ONLY');
  const initialLab = approvedLabs.find((l) => l.id === searchParams.get('labId')) ?? approvedLabs[0];

  const {
    register,
    control,
    watch,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<OrderFormValues>({
    resolver: zodResolver(orderFormSchema),
    defaultValues: {
      labId: initialLab?.id ?? '',
      deliveryMethod: 'DROP_OFF',
      pickupAddress: '',
      notes: '',
      items: [
        {
          labServiceId: initialLab?.services[0]?.id ?? '',
          filmStock: 'Kodak Portra 400',
          quantity: 1,
        },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const selectedLabId = watch('labId');
  const deliveryMethod = watch('deliveryMethod');
  const watchedItems = watch('items');

  const activeLab = approvedLabs.find((l) => l.id === selectedLabId) ?? approvedLabs[0];

  const estimatedTotal = watchedItems.reduce((sum, item) => {
    const svc = activeLab?.services.find((s) => s.id === item.labServiceId);
    return sum + (svc ? svc.priceVnd * (Number(item.quantity) || 0) : 0);
  }, 0);

  const onSubmit = (values: OrderFormValues) => {
    if (!user) return;
    const order = createOrder({
      customerId: user.id,
      labId: values.labId,
      deliveryMethod: values.deliveryMethod,
      pickupAddress: values.pickupAddress,
      notes: values.notes,
      items: values.items,
    });
    setSuccessCode(order.orderCode);
    setTimeout(() => navigate('/customer/orders'), 700);
  };

  return (
    <CustomerWorkspaceShell>
    <div style={{ maxWidth: '820px', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <span className="fl-eyebrow">{t('orders:eyebrow')}</span>
      <h2 style={{ margin: 0, fontSize: '1.55rem' }}>{t('orders:createTitle')}</h2>

      {successCode && (
        <div
          role="status"
          style={{
            padding: '0.9rem 1rem',
            borderRadius: 'var(--fl-radius-sm)',
            backgroundColor: 'var(--fl-status-success-bg)',
            color: 'var(--fl-status-success)',
            fontWeight: 600,
          }}
        >
          {t('orders:orderCreatedSuccess', { code: successCode })}
        </div>
      )}

      <SpatialCard
        as="section"
        variant="canvas"
        style={{ padding: '1.5rem' }}
      >
      <form
        onSubmit={handleSubmit(onSubmit)}
        style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}
      >
        <div>
          <label htmlFor="labId" style={{ display: 'block', fontWeight: 600, marginBottom: '0.4rem', fontSize: '0.875rem' }}>
            {t('orders:selectLab')}
          </label>
          <select
            id="labId"
            className="fl-select"
            {...register('labId', {
              onChange: (e) => {
                const nextLab = approvedLabs.find((l) => l.id === e.target.value);
                if (nextLab?.services[0]) {
                  setValue('items.0.labServiceId', nextLab.services[0].id);
                }
              },
            })}
          >
            {approvedLabs.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.city})
              </option>
            ))}
          </select>
        </div>

        {/* Dynamic Film Rolls */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '0.9375rem' }}>{t('orders:selectService')}</strong>
            <button
              type="button"
              className="fl-btn-secondary"
              style={{ padding: '0.3rem 0.75rem', fontSize: '0.8125rem' }}
              onClick={() =>
                append({
                  labServiceId: activeLab?.services[0]?.id ?? '',
                  filmStock: '',
                  quantity: 1,
                })
              }
            >
              <Plus size={14} /> {t('orders:addRoll')}
            </button>
          </div>

          {fields.map((field, index) => (
            <div
              key={field.id}
              className="fl-card"
              style={{
                padding: '1rem',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '0.75rem',
                alignItems: 'end',
              }}
            >
              <FormatSelectorDeck
                services={activeLab?.services ?? []}
                selectedServiceId={watchedItems[index]?.labServiceId ?? ''}
                namePrefix={`roll-${index}`}
                onSelect={(serviceId) =>
                  setValue(`items.${index}.labServiceId`, serviceId, {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }
              />
              <div>
                <label
                  htmlFor={`items-${index}-labServiceId`}
                  style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '4px' }}
                >
                  {t('orders:selectService')}
                </label>
                <select
                  id={`items-${index}-labServiceId`}
                  className="fl-select"
                  {...register(`items.${index}.labServiceId`)}
                >
                  {activeLab?.services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} — {formatCurrencyVnd(s.priceVnd, i18n.language)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor={`items-${index}-filmStock`}
                  style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '4px' }}
                >
                  {t('orders:filmStock')}
                </label>
                <input
                  id={`items-${index}-filmStock`}
                  className="fl-input"
                  placeholder={t('orders:filmStockPlaceholder')}
                  {...register(`items.${index}.filmStock`)}
                />
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'end' }}>
                <div style={{ flex: 1 }}>
                  <label
                    htmlFor={`items-${index}-quantity`}
                    style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '4px' }}
                  >
                    {t('orders:quantity')}
                  </label>
                  <input
                    id={`items-${index}-quantity`}
                    type="number"
                    min={1}
                    max={20}
                    className="fl-input"
                    {...register(`items.${index}.quantity`, { valueAsNumber: true })}
                  />
                </div>
                {fields.length > 1 && (
                  <button
                    type="button"
                    className="fl-btn-secondary"
                    aria-label={t('orders:removeRoll')}
                    onClick={() => remove(index)}
                    style={{ padding: '0.6rem' }}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Delivery Method */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
          <div>
            <label htmlFor="deliveryMethod" style={{ display: 'block', fontWeight: 600, marginBottom: '0.4rem', fontSize: '0.875rem' }}>
              {t('orders:deliveryMethod')}
            </label>
            <select id="deliveryMethod" className="fl-select" {...register('deliveryMethod')}>
              <option value="DROP_OFF">{t('orders:dropOff')}</option>
              <option value="PICKUP">{t('orders:pickup')}</option>
            </select>
          </div>
          {deliveryMethod === 'PICKUP' && (
            <div>
              <label htmlFor="pickupAddress" style={{ display: 'block', fontWeight: 600, marginBottom: '0.4rem', fontSize: '0.875rem' }}>
                {t('orders:pickupAddress')}
              </label>
              <input id="pickupAddress" className="fl-input" {...register('pickupAddress')} />
              {errors.pickupAddress && (
                <p style={{ color: 'var(--fl-status-danger)', fontSize: '0.8125rem', margin: '4px 0 0' }}>
                  {t('errors:validation.pickupAddressRequired')}
                </p>
              )}
            </div>
          )}
        </div>

        <div>
          <label htmlFor="notes" style={{ display: 'block', fontWeight: 600, marginBottom: '0.4rem', fontSize: '0.875rem' }}>
            {t('orders:notes')}
          </label>
          <textarea id="notes" rows={3} className="fl-textarea" {...register('notes')} />
        </div>

        <div
          style={{
            paddingTop: '1rem',
            borderTop: '1px solid var(--fl-border-hairline)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div>
            <div style={{ fontSize: '0.8125rem', color: 'var(--fl-text-muted)' }}>
              {t('orders:estimatedTotal')}
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--fl-brand-primary)' }}>
              {formatCurrencyVnd(estimatedTotal, i18n.language)}
            </div>
          </div>
          <button type="submit" className="fl-btn-primary">
            {t('orders:submitOrder')}
          </button>
        </div>
      </form>
      </SpatialCard>
    </div>
    </CustomerWorkspaceShell>
  );
}
