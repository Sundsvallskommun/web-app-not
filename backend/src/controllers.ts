import { CitizenController } from './controllers/citizen/citizen.controller';
import { HealthController } from './controllers/health.controller';
import { IndexController } from './controllers/index.controller';
import { SupportErrandController } from './controllers/supportmanagement/support-errand.controller';
import { SupportMetadataController } from './controllers/supportmanagement/support-metadata.controller';
import { UserController } from './controllers/user.controller';

export const CONTROLLERS = [IndexController, UserController, HealthController, SupportErrandController, SupportMetadataController, CitizenController];
