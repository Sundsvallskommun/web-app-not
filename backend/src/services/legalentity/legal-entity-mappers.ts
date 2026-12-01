import { LegalEntity2, PersonEngagement } from '@/data-contracts/legalentity/data-contracts';
import { LegalEntityPersonEngagement, LegalEntityProfile } from '@/responses/legalentity/legal-entity.response';

/** Only what a handler needs leaves the BFF: contact details, officers and workplaces stay behind. */
export const toLegalEntityProfile = (partyId: string, legalEntity: LegalEntity2): LegalEntityProfile => ({
  partyId,
  name: legalEntity.name,
  organizationNumber: legalEntity.organizationNumber,
  form: legalEntity.form,
  acountingPeriodStart: legalEntity.acountingPeriodStart,
  acountingPeriodEnded: legalEntity.acountingPeriodEnded,
  ...(legalEntity.postAddress && {
    postAddress: {
      address1: legalEntity.postAddress.address1,
      postalCode: legalEntity.postAddress.postalCode,
      city: legalEntity.postAddress.city,
    },
  }),
  ...(legalEntity.employeeSize && { employeeSize: { name: legalEntity.employeeSize.name } }),
  businessDescription: legalEntity.businessDescription,
});

export const toLegalEntityPersonEngagement = (engagement: PersonEngagement): LegalEntityPersonEngagement => ({
  organizationNumber: engagement.organizationNumber,
  name: engagement.name,
  form: engagement.form,
  roles: (engagement.roles ?? []).map(role => ({ description: role.description, code: role.code })),
});
