import { SupportMetadata, SupportMetadataApiResponse } from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

/** Fetches the namespace's metadata: categories, labels, statuses, roles, phases and more. */
export const getSupportMetadata = (): Promise<SupportMetadata> =>
  apiService.get<SupportMetadataApiResponse>('supportmanagement/metadata').then((res) => res.data.data);
