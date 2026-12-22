import { ActiveDirectoryController } from './controllers/activedirectory/active-directory.controller';
import { CaseStatusController } from './controllers/casestatus/case-status.controller';
import { CitizenController } from './controllers/citizen/citizen.controller';
import { PropertyController } from './controllers/estateinfo/property.controller';
import { HealthController } from './controllers/health.controller';
import { IndexController } from './controllers/index.controller';
import { LegalEntityController } from './controllers/legalentity/legal-entity.controller';
import { ErrandRelationController } from './controllers/relations/errand-relation.controller';
import { SupportAttachmentController } from './controllers/supportmanagement/support-attachment.controller';
import { SupportConversationController } from './controllers/supportmanagement/support-conversation.controller';
import { SupportErrandController } from './controllers/supportmanagement/support-errand.controller';
import { SupportHandoverController } from './controllers/supportmanagement/support-handover.controller';
import { SupportMeasureController } from './controllers/supportmanagement/support-measure.controller';
import { SupportMessageController } from './controllers/supportmanagement/support-message.controller';
import { SupportMetadataController } from './controllers/supportmanagement/support-metadata.controller';
import { SupportNoteController } from './controllers/supportmanagement/support-note.controller';
import { SupportPlaceController } from './controllers/supportmanagement/support-place.controller';
import { SupportRequestController } from './controllers/supportmanagement/support-request.controller';
import { SupportTodoController } from './controllers/supportmanagement/support-todo.controller';
import { UserController } from './controllers/user.controller';

export const CONTROLLERS = [
  IndexController,
  UserController,
  HealthController,
  SupportErrandController,
  SupportMetadataController,
  CitizenController,
  LegalEntityController,
  SupportAttachmentController,
  SupportNoteController,
  SupportMessageController,
  SupportConversationController,
  SupportMeasureController,
  SupportTodoController,
  SupportPlaceController,
  PropertyController,
  ActiveDirectoryController,
  ErrandRelationController,
  SupportHandoverController,
  SupportRequestController,
  CaseStatusController,
];
