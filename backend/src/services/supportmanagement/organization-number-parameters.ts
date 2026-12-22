import { Stakeholder } from '@/data-contracts/supportmanagement/data-contracts';

/** The stakeholder parameter that once held a company's organization number. It is no longer saved. */
const ORGANIZATION_NUMBER_KEY = 'organizationNumber';

const withoutOrganizationNumberParameter = <Input extends Stakeholder>(stakeholder: Input): Input =>
  stakeholder.parameters?.some(({ key }) => key === ORGANIZATION_NUMBER_KEY)
    ? { ...stakeholder, parameters: stakeholder.parameters.filter(({ key }) => key !== ORGANIZATION_NUMBER_KEY) }
    : stakeholder;

/** The organization number an errand saved before may still hold in its parameter; NOT no longer saves one. */
export const savedOrganizationNumber = ({ parameters }: Stakeholder): string | undefined =>
  parameters?.find(({ key }) => key === ORGANIZATION_NUMBER_KEY)?.values?.[0];

/**
 * Removes the organizationNumber parameter that errands saved before may still hold, and that the client sends back as
 * it read it. An organization's number is never saved: like a person's, it is looked up by party id on every read.
 */
export const withoutOrganizationNumberParameters = <Input extends Stakeholder>(stakeholders: Input[]): Input[] =>
  stakeholders.map(withoutOrganizationNumberParameter);
