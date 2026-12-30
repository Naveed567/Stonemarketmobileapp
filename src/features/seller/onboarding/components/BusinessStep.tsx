import type { PhoneKind } from '@/lib/phone';
import { Input, PhoneInput, Select } from '@/ui';
import { COUNTRIES, flagEmoji } from '@shared/seller-schema';

import { Section } from '../../kit';
import { BUSINESS_LIMITS, type BusinessErrors, type BusinessForm } from '../model';

const COUNTRY_OPTIONS = COUNTRIES.map((c) => ({ value: c.code, label: `${flagEmoji(c.code)} ${c.name}` }));

export interface BusinessStepProps {
  form: BusinessForm;
  errors: BusinessErrors;
  disabled?: boolean;
  onChange: (patch: Partial<BusinessForm>) => void;
}

/** Step 1 — who the business is and how StoneMarket reaches it (`PUT /api/onboarding/business`). */
export function BusinessStep({ form, errors, disabled, onChange }: BusinessStepProps) {
  const editable = !disabled;
  const pk = form.country === 'PK';
  return (
    <Section>
      <Input
        label="Business name"
        value={form.businessName}
        onChangeText={(v) => onChange({ businessName: v })}
        error={errors.businessName}
        maxLength={BUSINESS_LIMITS.businessName}
        placeholder="e.g. Khan Marble Traders"
        autoComplete="organization"
        autoCapitalize="words"
        editable={editable}
      />
      <Input
        label="Contact person"
        value={form.contactName}
        onChangeText={(v) => onChange({ contactName: v })}
        error={errors.contactName}
        maxLength={BUSINESS_LIMITS.contactName}
        placeholder="Who should StoneMarket call?"
        autoComplete="name"
        autoCapitalize="words"
        editable={editable}
      />
      <Select
        label="Country"
        title="Country"
        value={form.country || null}
        options={COUNTRY_OPTIONS}
        error={errors.country}
        disabled={disabled}
        searchable
        onChange={(country) => {
          // An empty phone field follows the country: local numbers in Pakistan, "+…" elsewhere.
          const phoneKind: PhoneKind = country === 'PK' ? 'pk' : 'intl';
          onChange(form.phone.trim() ? { country } : { country, phoneKind });
        }}
      />
      <Input
        label="City"
        value={form.city}
        onChangeText={(v) => onChange({ city: v })}
        error={errors.city}
        maxLength={BUSINESS_LIMITS.city}
        placeholder="e.g. Rawalpindi"
        autoCapitalize="words"
        editable={editable}
      />
      <Input
        label="Market / area"
        optional={!pk}
        value={form.marketArea}
        onChangeText={(v) => onChange({ marketArea: v })}
        error={errors.marketArea}
        maxLength={BUSINESS_LIMITS.marketArea}
        placeholder="e.g. Misrial Road"
        autoCapitalize="words"
        editable={editable}
      />
      <PhoneInput
        label="Phone / WhatsApp"
        value={form.phone}
        kind={form.phoneKind}
        onChangeText={(v) => onChange({ phone: v })}
        onKindChange={(phoneKind) => onChange({ phoneKind })}
        error={errors.phone}
        hint="Buyers never see this — StoneMarket contacts you here."
        editable={editable}
      />
      <Input
        label="About your business"
        optional
        multiline
        value={form.description}
        onChangeText={(v) => onChange({ description: v })}
        error={errors.description}
        maxLength={BUSINESS_LIMITS.description}
        placeholder="What do you deal in? How long have you been in the trade?"
        editable={editable}
      />
      <Input
        label="Website"
        optional
        value={form.website}
        onChangeText={(v) => onChange({ website: v })}
        error={errors.website}
        maxLength={BUSINESS_LIMITS.website}
        placeholder="example.com"
        keyboardType="url"
        inputMode="url"
        autoCapitalize="none"
        autoCorrect={false}
        editable={editable}
      />
    </Section>
  );
}
