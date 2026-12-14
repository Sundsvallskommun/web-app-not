import { PropertyHit, PropertyHitsApiResponse } from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

/** Properties whose designation is, or begins with, `designation`, with or without the municipality. */
export const searchPropertiesByDesignation = (designation: string): Promise<PropertyHit[]> =>
  apiService.get<PropertyHitsApiResponse>('properties', { params: { designation } }).then((res) => res.data.data);
