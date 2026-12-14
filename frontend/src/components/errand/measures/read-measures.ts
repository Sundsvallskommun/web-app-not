import { getSupportMeasures } from '@services/supportmanagement/support-measure-service';
import { useErrandStore } from '@stores/index';

/**
 * Reads the errand's measures again into the errand held. A file removed from the errand is gone from its measures
 * too, which the errand held does not know.
 */
export const readMeasures = (errandId: string): void => {
  getSupportMeasures(errandId)
    .then((measures) => {
      useErrandStore.getState().setMeasures(errandId, measures);
    })
    .catch((error: unknown) => {
      console.error('Failed to read the to-dos again.', error);
    });
};
