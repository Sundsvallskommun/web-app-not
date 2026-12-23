/* eslint-disable */
/* tslint:disable */
// @ts-nocheck
/*
 * ---------------------------------------------------------------
 * ## THIS FILE WAS GENERATED VIA SWAGGER-TYPESCRIPT-API        ##
 * ##                                                           ##
 * ## AUTHOR: acacode                                           ##
 * ## SOURCE: https://github.com/acacode/swagger-typescript-api ##
 * ---------------------------------------------------------------
 */

export interface AdUser {
  displayName?: string;
  name?: string;
  guid?: string;
}

export interface AdUsersApiResponse {
  data: AdUser[];
  message: string;
}

export interface CaseStatusSearchQuery {
  /**
   * A whole errand number or property designation, e.g. NOT-26120001 or SUNDSVALL GRANLO 1:53
   * @minLength 2
   * @maxLength 255
   * @pattern ^(?=.*\S)[^*\p{Cc}]+$
   */
  query: string;
}

export interface CaseStatus {
  caseId?: string;
  externalCaseId?: string;
  caseType?: string;
  status?: string;
  allowMessages?: boolean;
  externalStatus?: string;
  firstSubmitted?: string;
  lastStatusChange?: string;
  system?: string;
  namespace?: string;
  errandNumber?: string;
  propertyDesignations?: string[];
}

export interface CaseStatusListApiResponse {
  data: CaseStatus[];
  message: string;
}

export interface PersonNumberDto {
  /**
   * Personal number, YYYYMMDDNNNN
   * @pattern ^(19|20)\d{10}$
   */
  personNumber: string;
}

export interface CitizenAddressResponse {
  status?: string;
  nrDate?: string;
  realEstateDescription?: string;
  co?: string;
  address?: string;
  addressArea?: string;
  addressNumber?: string;
  addressLetter?: string;
  appartmentNumber?: string;
  postalCode?: string;
  city?: string;
  county?: string;
  municipality?: string;
  country?: string;
  emigrated?: boolean;
  addressType?: string;
  xCoordLocal?: number;
  yCoordLocal?: number;
}

export interface PersonSearchResult {
  partyId: string;
  givenname?: string;
  lastname?: string;
  /** The person has protected personal data; addresses is then always empty */
  protectedIdentity: boolean;
  addresses: CitizenAddressResponse[];
}

export interface PersonSearchApiResponse {
  data: PersonSearchResult;
  message: string;
}

export interface PropertySearchQuery {
  /**
   * All or the start of a property designation, with or without the municipality, e.g. GRANLO 1:53
   * @minLength 2
   * @maxLength 255
   * @pattern \S
   */
  designation?: string;
  /**
   * All or the start of a street address
   * @minLength 2
   * @maxLength 255
   * @pattern \S
   */
  address?: string;
}

export interface PropertyHit {
  /** With the municipality, e.g. SUNDSVALL GRANLO 1:53 */
  designation?: string;
  /** Street address */
  address?: string;
  districtname?: string;
}

export interface PropertyHitsApiResponse {
  data: PropertyHit[];
  message: string;
}

export interface OrganizationNumberDto {
  /**
   * Organization number, NNNNNN-NNNN or NNNNNNNNNN; a sole trader's may also be YYYYMMDD-NNNN or YYYYMMDDNNNN
   * @pattern ^((19|20)\d{6}|\d{6})-?\d{4}$
   */
  organizationNumber: string;
}

export interface LegalEntityPostAddress {
  address1?: string;
  postalCode?: string;
  city?: string;
}

export interface LegalEntityEmployeeSize {
  name?: string;
}

export interface LegalEntityProfile {
  partyId: string;
  name?: string;
  organizationNumber?: string;
  form?: string;
  acountingPeriodStart?: string;
  acountingPeriodEnded?: string;
  postAddress?: LegalEntityPostAddress;
  employeeSize?: LegalEntityEmployeeSize;
  businessDescription?: string;
}

export interface LegalEntityProfileApiResponse {
  data: LegalEntityProfile;
  message: string;
}

export interface LegalEntityIdentity {
  code?: string;
  type?: string;
}

export interface LegalEntityEngagementRelation {
  description?: string;
  code?: string;
  type?: string;
}

export interface LegalEntityEngagement {
  name?: string;
  identity?: LegalEntityIdentity;
  relations?: LegalEntityEngagementRelation[];
  source?: string;
}

export interface LegalEntityEngagements {
  engagements?: LegalEntityEngagement[];
  beneficialOwnershipMarking?: number;
}

export interface LegalEntityEngagementsApiResponse {
  data: LegalEntityEngagements;
  message: string;
}

export interface LegalEntityRole {
  description?: string;
  code?: string;
}

export interface LegalEntityPersonEngagement {
  organizationNumber?: string;
  name?: string;
  form?: string;
  roles: LegalEntityRole[];
}

export interface LegalEntityPersonEngagementsApiResponse {
  data: LegalEntityPersonEngagement[];
  message: string;
}

export interface NewErrandRelationInput {
  /**
   * The errandNumber of the CaseStatus hit
   * @maxLength 255
   * @pattern \S
   */
  errandNumber: string;
  /**
   * The caseId of the CaseStatus hit
   * @maxLength 255
   * @pattern \S
   */
  caseId: string;
}

export interface RelationResource {
  resourceId: string;
  type: string;
  service: string;
  namespace?: string;
}

export interface ErrandRelation {
  id: string;
  /** LINK for one a handler made; others, such as REFERRED_FROM or HANDOVER, come from the systems */
  type: string;
  direction: ErrandRelationDirectionEnum;
  /** Only a LINK this errand made can be removed here */
  removable: boolean;
  created?: string;
  /** The errand at the other end */
  related: RelationResource;
  /** The other errand as CaseStatus shows it; left out when it cannot be read or is not one NOT shows */
  relatedErrand?: CaseStatus;
  /** The other errand's title, when it is a SupportManagement or Casedata errand NOT shows; a Casedata errand's caseMeaning */
  relatedTitle?: string;
  /** The other errand's status code in its namespace (e.g. NEW), when it is a SupportManagement errand NOT shows; NEW for a Casedata errand that has just come in */
  relatedStatus?: string;
  /** The display name of a Casedata errand's case type (e.g. Övrigt), or its code when Casedata has none */
  relatedCaseType?: string;
}

export interface ErrandRelationListApiResponse {
  data: ErrandRelation[];
  message: string;
}

export interface ErrandRelationApiResponse {
  data: ErrandRelation;
  message: string;
}

export interface NewSupportAttachmentInput {
  channel: NewSupportAttachmentInputChannelEnum;
  /** @format uuid */
  purposeId?: string;
}

export interface SupportAttachmentPurposeInput {
  /** @format uuid */
  purposeId: string;
}

export interface SupportAttachmentPurpose {
  id?: string;
  name?: string;
  displayName?: string;
}

export interface SupportErrandAttachment {
  id?: string;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  channel?: SupportErrandAttachmentChannelEnum;
  sequenceNumber?: number;
  received?: string;
  created?: string;
  modified?: string;
  hash?: string;
  purpose?: SupportAttachmentPurpose;
}

export interface SupportAttachmentApiResponse {
  data: SupportErrandAttachment;
  message: string;
}

export interface SupportAttachmentListApiResponse {
  data: SupportErrandAttachment[];
  message: string;
}

export interface SupportAttachmentCreated {
  id: string;
}

export interface SupportAttachmentCreatedApiResponse {
  data: SupportAttachmentCreated;
  message: string;
}

export interface SupportEmailInput {
  /**
   * Repeat the field for each recipient
   * @minItems 1
   */
  recipients: string[];
  cc?: string[];
  /**
   * @minLength 1
   * @maxLength 255
   */
  subject: string;
  /** @minLength 1 */
  htmlMessage: string;
  /**
   * The message as plain text, for mail clients that do not show HTML
   * @minLength 1
   */
  message: string;
  /** Ids of attachments already on the errand to send along. Repeat the field for each */
  attachmentIds?: string[];
  /**
   * The id of the errand's email this one answers, so that it lands in the same thread
   * @format uuid
   */
  replyTo?: string;
}

export interface SupportMessageViewedInput {
  viewed: boolean;
}

export interface SupportSmsInput {
  /**
   * @pattern ^\+467[02369]\d{7}$
   * @example "+46701740605"
   */
  recipient: string;
  /** @minLength 1 */
  message: string;
}

export interface SupportWebMessageInput {
  /** @minLength 1 */
  message: string;
  /** Ids of attachments already on the errand to send along. Repeat the field for each */
  attachmentIds?: string[];
}

export interface SupportConversationParticipantInput {
  type: SupportConversationParticipantInputTypeEnum;
  /**
   * An AD account name, or a partyId
   * @minLength 1
   * @maxLength 255
   */
  value: string;
}

export interface SupportConversationInput {
  /** @minLength 1 */
  topic: string;
  type: SupportConversationInputTypeEnum;
  participants?: SupportConversationParticipantInput[];
  /**
   * Ids of the relations the conversation is about, such as one to a linked errand; unique, and at least one for INTERNAL
   * @minItems 1
   * @uniqueItems true
   */
  relationIds?: string[];
}

export interface SupportConversationMessageInput {
  /** @minLength 1 */
  content: string;
  /** @format uuid */
  inReplyToMessageId?: string;
  /** Ids of attachments already on the errand to send along. Repeat the field for each */
  attachmentIds?: string[];
}

export interface MarkConversationMessagesReadInput {
  /** @minItems 1 */
  messageIds: string[];
}

export interface SupportConversationMessageListQuery {
  /**
   * From 0; defaults to 0
   * @min 0
   */
  page?: number;
  /**
   * Defaults to SupportManagement's page size
   * @min 1
   * @max 100
   */
  size?: number;
  /** By when the message was written; defaults to desc, newest first */
  direction?: SupportConversationMessageListQueryDirectionEnum;
}

export interface SupportConversationReadCountQuery {
  /** Count system messages too; defaults to false */
  includeSystemMessages?: boolean;
  /**
   * Only this conversation
   * @format uuid
   */
  conversationId?: string;
}

export interface SupportConversationIdentifier {
  type: SupportConversationIdentifierTypeEnum;
  value: string;
}

export interface SupportConversationMetadata {
  key?: string;
  values?: string[];
}

export interface SupportConversation {
  id?: string;
  topic?: string;
  type?: SupportConversationTypeEnum;
  relationIds?: string[];
  participants?: SupportConversationIdentifier[];
  metadata?: SupportConversationMetadata[];
}

export interface SupportConversationListApiResponse {
  data: SupportConversation[];
  message: string;
}

export interface SupportConversationApiResponse {
  data: SupportConversation;
  message: string;
}

export interface SupportConversationCreated {
  id: string;
}

export interface SupportConversationCreatedApiResponse {
  data: SupportConversationCreated;
  message: string;
}

export interface SupportConversationReadBy {
  identifier?: SupportConversationIdentifier;
  readAt?: string;
}

export interface SupportConversationAttachment {
  id?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  hash?: string;
  created?: string;
}

export interface SupportConversationMessage {
  id?: string;
  inReplyToMessageId?: string;
  created?: string;
  createdBy?: SupportConversationIdentifier;
  content?: string;
  readBy?: SupportConversationReadBy[];
  attachments?: SupportConversationAttachment[];
  type?: SupportConversationMessageTypeEnum;
  /** The writer's name from Citizen, when written by a person (partyId) who is not a stakeholder, such as one writing for an organization, or from Employee, when written by another handler (adAccount) than the signed-in one; left out for a stakeholder, the signed-in handler, a protected identity, and when not found */
  senderName?: string;
}

export interface SupportConversationMessagePage {
  content?: SupportConversationMessage[];
  number?: number;
  size?: number;
  numberOfElements?: number;
  totalElements?: number;
  totalPages?: number;
  first?: boolean;
  last?: boolean;
  empty?: boolean;
}

export interface SupportConversationMessagePageApiResponse {
  data: SupportConversationMessagePage;
  message: string;
}

export interface SupportReadByCountEntry {
  identifier?: SupportConversationIdentifier;
  count?: number;
}

export interface SupportPartReadByCountEntry {
  part?: string;
  count?: number;
}

export interface SupportConversationReadCount {
  conversationId?: string;
  messageCount?: number;
  readByCount?: SupportReadByCountEntry[];
  readByPartCount?: SupportPartReadByCountEntry[];
}

export interface SupportConversationReadCountListApiResponse {
  data: SupportConversationReadCount[];
  message: string;
}

export interface ErrandFilterQuery {
  /**
   * Free text, matched against errand and stakeholder fields
   * @maxLength 100
   */
  query?: string;
  /**
   * Username: errands assigned to the user, or unassigned errands reported by the user
   * @pattern ^[A-Za-z0-9_.-]+$
   */
  assignee?: string;
  /** Comma-separated usernames: errands assigned to any of them */
  assignedTo?: string[];
  /** Only errands with a customer (a PRIMARY stakeholder) */
  hasCustomer?: boolean;
  /** Comma-separated list */
  priority?: ErrandFilterQueryPriorityEnum[];
  /** Comma-separated list */
  status?: string[];
  /** Comma-separated list */
  channel?: string[];
  /** @pattern ^[A-Za-z0-9_.-]+$ */
  resolution?: string;
  /** Comma-separated classification categories */
  category?: string[];
  /** Comma-separated classification types */
  type?: string[];
  /** Comma-separated label resource paths, first level */
  labelCategory?: string[];
  /** Comma-separated label resource paths, second level */
  labelType?: string[];
  /** Comma-separated label resource paths, third level */
  labelSubType?: string[];
  /**
   * Created after, ISO 8601 with offset, e.g. 2026-11-01T00:00:00.000+01:00
   * @pattern ^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$
   */
  createdFrom?: string;
  /**
   * Created before, ISO 8601 with offset
   * @pattern ^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$
   */
  createdTo?: string;
}

export interface ErrandListQuery {
  /** @min 0 */
  page?: number;
  /**
   * @min 1
   * @max 100
   */
  size?: number;
  /**
   * Property and direction, e.g. modified,desc
   * @pattern ^[A-Za-z.]+,(asc|desc)$
   */
  sort?: string;
  /**
   * Free text, matched against errand and stakeholder fields
   * @maxLength 100
   */
  query?: string;
  /**
   * Username: errands assigned to the user, or unassigned errands reported by the user
   * @pattern ^[A-Za-z0-9_.-]+$
   */
  assignee?: string;
  /** Comma-separated usernames: errands assigned to any of them */
  assignedTo?: string[];
  /** Only errands with a customer (a PRIMARY stakeholder) */
  hasCustomer?: boolean;
  /** Comma-separated list */
  priority?: ErrandListQueryPriorityEnum[];
  /** Comma-separated list */
  status?: string[];
  /** Comma-separated list */
  channel?: string[];
  /** @pattern ^[A-Za-z0-9_.-]+$ */
  resolution?: string;
  /** Comma-separated classification categories */
  category?: string[];
  /** Comma-separated classification types */
  type?: string[];
  /** Comma-separated label resource paths, first level */
  labelCategory?: string[];
  /** Comma-separated label resource paths, second level */
  labelType?: string[];
  /** Comma-separated label resource paths, third level */
  labelSubType?: string[];
  /**
   * Created after, ISO 8601 with offset, e.g. 2026-11-01T00:00:00.000+01:00
   * @pattern ^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$
   */
  createdFrom?: string;
  /**
   * Created before, ISO 8601 with offset
   * @pattern ^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$
   */
  createdTo?: string;
}

export interface SupportJsonParameterInput {
  /** @pattern ^[A-Za-z0-9_-]+$ */
  key: string;
  /** Any JSON value, valid according to the JSON schema referenced by schemaId */
  value: any;
  schemaId: string;
}

export interface SupportLabelInput {
  /** @format uuid */
  id: string;
  version?: number;
}

export interface SupportContactChannel {
  type?: string;
  value?: string;
}

export interface SupportParameterInput {
  /** @maxLength 255 */
  key: string;
  /** @maxLength 255 */
  displayName?: string;
  /** @maxLength 255 */
  group?: string;
  values?: string[];
}

export interface SupportStakeholderInput {
  externalId?: string;
  externalIdType?: string;
  role?: string;
  city?: string;
  organizationName?: string;
  firstName?: string;
  lastName?: string;
  address?: string;
  careOf?: string;
  zipCode?: string;
  country?: string;
  contactChannels?: SupportContactChannel[];
  parameters?: SupportParameterInput[];
}

export interface NewSupportErrandDto {
  description?: string;
  /** @maxLength 255 */
  channel?: string;
  labels?: SupportLabelInput[];
  stakeholders?: SupportStakeholderInput[];
  jsonParameters?: SupportJsonParameterInput[];
}

export interface SupportClassification {
  category?: string;
  type?: string;
}

export interface SupportExternalTag {
  key?: string;
  value?: string;
}

export interface SupportSuspension {
  suspendedFrom?: string;
  suspendedTo?: string;
}

export interface UpdateSupportErrandDto {
  /** @maxLength 255 */
  title?: string;
  priority?: UpdateSupportErrandDtoPriorityEnum;
  status?: string;
  resolution?: string;
  description?: string;
  /** @maxLength 255 */
  channel?: string;
  reporterUserId?: string;
  assignedUserId?: string;
  assignedGroupId?: string;
  escalationEmail?: string;
  contactReason?: string;
  contactReasonDescription?: string;
  businessRelated?: boolean;
  classification?: SupportClassification;
  suspension?: SupportSuspension;
  externalTags?: SupportExternalTag[];
  labels?: SupportLabelInput[];
  stakeholders?: SupportStakeholderInput[];
  /** Replaces the errand's parameters, except its places: those are saved through /places and may not be sent here */
  parameters?: SupportParameterInput[];
  jsonParameters?: SupportJsonParameterInput[];
}

export interface SupportErrandAction {
  id?: string;
  actionName?: string;
  executeAfter?: string;
  actionConfigId?: string;
  displayValue?: string;
}

export interface SupportJsonParameter {
  key: string;
  /** Any JSON value, valid according to the JSON schema referenced by schemaId */
  value: any;
  schemaId: string;
  version?: number;
}

export interface SupportLabelAttribute {
  key: string;
  value: string;
}

export interface SupportErrandLabel {
  id?: string;
  version?: number;
  classification?: string;
  classificationDisplayName?: string;
  displayName?: string;
  resourcePath?: string;
  resourceName?: string;
  attributes?: SupportLabelAttribute[];
}

export interface SupportMeasure {
  id?: string;
  responsibleUser?: string;
  type?: string;
  plannedStart?: string;
  plannedComplete?: string;
  executed?: string;
  addedByUser?: string;
  addedByRole?: string;
  goal?: string;
  description?: string;
  accept?: string | null;
  acceptMotivation?: string;
  created?: string;
  modified?: string;
  status?: string;
  title?: string;
  dueAt?: string;
  completedAt?: string;
  result?: string | null;
  resultText?: string;
  decisionId?: string | null;
  statementId?: string | null;
  attachments?: SupportErrandAttachment[];
  createdBy?: string;
  modifiedBy?: string;
  version?: number;
}

export interface SupportMeasureListApiResponse {
  data: SupportMeasure[];
  message: string;
}

export interface SupportErrandVersion {
  errandVersion: number;
}

export interface SupportErrandVersionApiResponse {
  data: SupportErrandVersion;
  message: string;
}

export interface SupportMeasureWritten {
  measure: SupportMeasure;
  errandVersion: number;
}

export interface SupportMeasureWrittenApiResponse {
  data: SupportMeasureWritten;
  message: string;
}

export interface SupportMeasureAttachmentCreated {
  id: string;
  errandVersion: number;
}

export interface SupportMeasureAttachmentCreatedApiResponse {
  data: SupportMeasureAttachmentCreated;
  message: string;
}

export interface SupportNotification {
  id?: string;
  created?: string;
  modified?: string;
  ownerFullName?: string;
  ownerId?: string;
  createdBy?: string;
  createdByFullName?: string;
  type?: string;
  subtype?: string;
  description?: string;
  content?: string;
  expires?: string;
  globalAcknowledged?: boolean;
  acknowledged?: boolean;
  errandId?: string;
  errandNumber?: string;
}

export interface SupportParameter {
  key: string;
  displayName?: string;
  group?: string;
  values?: string[];
  version?: number;
}

export interface SupportErrandPhase {
  phaseId?: string;
  name?: string;
  displayName?: string;
  started?: string;
  ended?: string;
}

export interface SupportProcessError {
  code?: string;
  message?: string;
}

export interface SupportProcessSignal {
  name: string;
  label?: string;
}

export interface SupportErrandProcess {
  id?: string;
  processService?: string;
  processKey?: string;
  processInstanceId?: string;
  processStatus?: string;
  currentActivityId?: string;
  currentActivityName?: string;
  started?: string;
  ended?: string;
  error?: SupportProcessError;
  awaitingSignals?: SupportProcessSignal[];
  created?: string;
  modified?: string;
}

export interface SupportStakeholder {
  externalId?: string;
  externalIdType?: string;
  role?: string;
  city?: string;
  organizationName?: string;
  firstName?: string;
  lastName?: string;
  address?: string;
  careOf?: string;
  zipCode?: string;
  country?: string;
  contactChannels?: SupportContactChannel[];
  parameters?: SupportParameter[];
}

export interface SupportErrand {
  id?: string;
  errandNumber?: string;
  title?: string;
  priority?: SupportErrandPriorityEnum;
  stakeholders?: SupportStakeholder[];
  externalTags?: SupportExternalTag[];
  parameters?: SupportParameter[];
  jsonParameters?: SupportJsonParameter[];
  classification?: SupportClassification;
  status?: string;
  lifecycle?: SupportErrandLifecycleEnum;
  resolution?: string;
  description?: string;
  channel?: string;
  reporterUserId?: string;
  assignedUserId?: string;
  assignedGroupId?: string;
  escalationEmail?: string;
  contactReason?: string;
  contactReasonDescription?: string;
  suspension?: SupportSuspension;
  businessRelated?: boolean;
  labels?: SupportErrandLabel[];
  phases?: SupportErrandPhase[];
  activePhaseId?: string;
  activeNotifications?: SupportNotification[];
  actions?: SupportErrandAction[];
  process?: SupportErrandProcess;
  measures?: SupportMeasure[];
  created?: string;
  modified?: string;
  touched?: string;
  deleted?: string;
  deletedBy?: string;
  version?: number;
}

export interface SupportErrandApiResponse {
  data: SupportErrand;
  message: string;
}

export interface SupportPlace {
  propertyDesignation?: string;
  street?: string;
  districtName?: string;
  lat?: number;
  lon?: number;
}

export interface EnrichedSupportStakeholder {
  /** Resolved from Citizen for PRIVATE and EMPLOYEE stakeholders; missing when the lookup fails */
  personNumber?: string;
  /** COMPANY and ENTERPRISE stakeholders: looked up in LegalEntity by party id on every read, and never saved. A sole trader's is the owner's personal number. Missing for one without party id, or when the lookup fails */
  organizationNumber?: string;
  /** Identifies the stakeholder across reads of the errand, as SupportManagement gives stakeholders no id: made from the stakeholder as stored, so it changes when the stakeholder does. Identical stakeholders share a key */
  stakeholderKey: string;
  externalId?: string;
  externalIdType?: string;
  role?: string;
  city?: string;
  organizationName?: string;
  firstName?: string;
  lastName?: string;
  address?: string;
  careOf?: string;
  zipCode?: string;
  country?: string;
  contactChannels?: SupportContactChannel[];
  parameters?: SupportParameter[];
}

export interface EnrichedSupportErrand {
  stakeholders?: EnrichedSupportStakeholder[];
  /** Read from the place parameters, always sent; change them through PUT /places */
  places?: SupportPlace[];
  id?: string;
  errandNumber?: string;
  title?: string;
  priority?: EnrichedSupportErrandPriorityEnum;
  externalTags?: SupportExternalTag[];
  parameters?: SupportParameter[];
  jsonParameters?: SupportJsonParameter[];
  classification?: SupportClassification;
  status?: string;
  lifecycle?: EnrichedSupportErrandLifecycleEnum;
  resolution?: string;
  description?: string;
  channel?: string;
  reporterUserId?: string;
  assignedUserId?: string;
  assignedGroupId?: string;
  escalationEmail?: string;
  contactReason?: string;
  contactReasonDescription?: string;
  suspension?: SupportSuspension;
  businessRelated?: boolean;
  labels?: SupportErrandLabel[];
  phases?: SupportErrandPhase[];
  activePhaseId?: string;
  activeNotifications?: SupportNotification[];
  actions?: SupportErrandAction[];
  process?: SupportErrandProcess;
  measures?: SupportMeasure[];
  created?: string;
  modified?: string;
  touched?: string;
  deleted?: string;
  deletedBy?: string;
  version?: number;
}

export interface EnrichedSupportErrandApiResponse {
  data: EnrichedSupportErrand;
  message: string;
}

export interface SupportErrandCount {
  count?: number;
}

export interface SupportErrandCountApiResponse {
  data: SupportErrandCount;
  message: string;
}

export interface SupportSort {
  empty?: boolean;
  sorted?: boolean;
  unsorted?: boolean;
}

export interface SupportPageable {
  offset?: number;
  paged?: boolean;
  pageNumber?: number;
  pageSize?: number;
  sort?: SupportSort;
  unpaged?: boolean;
}

export interface SupportErrandPage {
  totalPages?: number;
  totalElements?: number;
  size?: number;
  content?: SupportErrand[];
  number?: number;
  sort?: SupportSort;
  pageable?: SupportPageable;
  numberOfElements?: number;
  first?: boolean;
  last?: boolean;
  empty?: boolean;
}

export interface SupportErrandPageApiResponse {
  data: SupportErrandPage;
  message: string;
}

export interface SupportHandoverPreviewInput {
  /**
   * One of the namespaces from GET /supportmanagement/handover/targets
   * @maxLength 255
   * @pattern \S
   */
  targetNamespace: string;
}

export interface SupportHandoverInput {
  /** Whether NOT's errand is closed, as when it is handed over from the Mer menu, or stays open with its status, as when an uppdrag is sent. Closing takes the errand's version in If-Match */
  closeErrand: boolean;
  /** Whether the errand's attachments are copied to the new errand: all of them, or none */
  shareAttachments: boolean;
  /**
   * The new errand's title, as an uppdrag names it; left out, the errand's own is copied
   * @maxLength 255
   * @pattern \S
   */
  title?: string;
  /**
   * The new errand's description, as an uppdrag describes it; left out, the errand's own is copied
   * @pattern \S
   */
  description?: string;
  /**
   * Ids of labels in the target's labelTree from the preview, usually the one picked; SupportManagement adds their ancestors. May be empty
   * @uniqueItems true
   */
  labelIds: string[];
  /**
   * One of the preview's contactReasons
   * @maxLength 255
   * @pattern \S
   */
  contactReason?: string;
  /**
   * Written to the receiving handler, in an internal conversation on the new errand
   * @pattern \S
   */
  message?: string;
  /**
   * One of the namespaces from GET /supportmanagement/handover/targets
   * @maxLength 255
   * @pattern \S
   */
  targetNamespace: string;
}

export interface SupportMetadataLabel {
  id?: string;
  version?: number;
  classification: string;
  classificationDisplayName?: string;
  displayName?: string;
  resourcePath?: string;
  resourceName: string;
  deprecated?: boolean;
  labels?: SupportMetadataLabel[];
  attributes?: SupportLabelAttribute[];
}

export interface SupportMetadataLabels {
  labelStructure?: SupportMetadataLabel[];
}

export interface SupportHandoverTarget {
  namespace: string;
  displayName: string;
}

export interface SupportHandoverTargetListApiResponse {
  data: SupportHandoverTarget[];
  message: string;
}

export interface SupportHandoverLabelSuggestion {
  id: string;
  matchReason?: SupportHandoverLabelSuggestionMatchReasonEnum;
}

export interface SupportHandoverNearestLabel {
  id: string;
  /** Display names from the top of the labelTree down to the label */
  displayNames: string[];
}

export interface SupportHandoverCopied {
  title?: string;
  priority?: SupportHandoverCopiedPriorityEnum;
  stakeholderCount: number;
  externalTagCount: number;
  attachmentCount: number;
}

export interface SupportHandoverNotCopyable {
  field?: string;
  reason?: string;
}

export interface SupportHandoverWarning {
  type: SupportHandoverWarningTypeEnum;
  key?: string;
  detail?: string;
  value?: string;
}

export interface SupportHandoverPreview {
  /** The target namespace's categorization, below its root label if it has one */
  labelTree: SupportMetadataLabel[];
  /** The label in labelTree that matches the errand, to preselect; left out when none does */
  suggestedLabel?: SupportHandoverLabelSuggestion;
  /** When no label matches: the nearest labels in labelTree, nearest first. Empty when one matches */
  nearestLabels: SupportHandoverNearestLabel[];
  /** The target namespace's contact reasons; choosing one is optional */
  contactReasons: string[];
  suggestedContactReason?: string;
  copied: SupportHandoverCopied;
  notCopyable: SupportHandoverNotCopyable[];
  warnings: SupportHandoverWarning[];
}

export interface SupportHandoverPreviewApiResponse {
  data: SupportHandoverPreview;
  message: string;
}

export interface SupportHandoverResult {
  errandId: string;
  errandNumber: string;
  namespace: string;
  relationId?: string;
  /** Whether the message was written on the new errand; false when there was none or it failed */
  messageSent: boolean;
  /** NOT's errand as it is once closed, with its new version; only when closeErrand was set */
  closedErrand?: EnrichedSupportErrand;
}

export interface SupportHandoverResultApiResponse {
  data: SupportHandoverResult;
  message: string;
}

export interface NewSupportMeasureInput {
  type: NewSupportMeasureInputTypeEnum;
  /**
   * @maxLength 255
   * @pattern \S
   */
  title: string;
  /** @maxLength 3000 */
  description?: string;
  /** Defaults to ACTIVE */
  status?: NewSupportMeasureInputStatusEnum;
  /** @pattern T\d{2}:\d{2}.*(Z|[+-]\d{2}:\d{2})$ */
  dueAt?: string;
  /** @maxLength 255 */
  responsibleUser?: string;
}

export interface UpdateSupportMeasureInput {
  /**
   * @maxLength 255
   * @pattern \S
   */
  title?: string;
  /** @maxLength 3000 */
  description?: string;
  status?: UpdateSupportMeasureInputStatusEnum;
  /** @pattern T\d{2}:\d{2}.*(Z|[+-]\d{2}:\d{2})$ */
  dueAt?: string;
  /** @maxLength 255 */
  responsibleUser?: string;
}

export interface SupportCommunicationAttachment {
  id?: string;
  fileName?: string;
  mimeType?: string;
}

export interface SupportCommunication {
  communicationID?: string;
  sender?: string;
  errandNumber?: string;
  direction?: SupportCommunicationDirectionEnum;
  messageBody?: string;
  htmlMessageBody?: string;
  sent?: string;
  subject?: string;
  communicationType?: SupportCommunicationCommunicationTypeEnum;
  target?: string;
  recipients?: string[];
  ccRecipients?: string[];
  internal?: boolean;
  viewed?: boolean;
  /** Email headers by name (MESSAGE_ID, IN_REPLY_TO, REFERENCES), which tie an email thread together */
  emailHeaders?: Record<string, string[]>;
  communicationAttachments?: SupportCommunicationAttachment[];
}

export interface SupportCommunicationListApiResponse {
  data: SupportCommunication[];
  message: string;
}

export interface SupportMetadataCategoryType {
  name: string;
  displayName?: string;
  escalationEmail?: string;
  deprecated?: boolean;
  created?: string;
  modified?: string;
}

export interface SupportMetadataCategory {
  id?: string;
  name?: string;
  displayName?: string;
  sortOrder?: number | null;
  deprecated?: boolean;
  types?: SupportMetadataCategoryType[];
  created?: string;
  modified?: string;
}

export interface SupportMetadataContactReason {
  id?: string;
  reason: string;
  displayName?: string | null;
  sortOrder?: number | null;
  deprecated?: boolean;
  created?: string;
  modified?: string;
}

export interface SupportMetadataOption {
  id?: string;
  name: string;
  displayName?: string | null;
  sortOrder?: number | null;
  deprecated?: boolean;
  created?: string;
  modified?: string;
}

export interface SupportMetadataStatus {
  externalDisplayName?: string | null;
  id?: string;
  name: string;
  displayName?: string | null;
  sortOrder?: number | null;
  deprecated?: boolean;
  created?: string;
  modified?: string;
}

export interface SupportMetadataStatementOutcome {
  responded?: boolean;
  id?: string;
  name: string;
  displayName?: string | null;
  sortOrder?: number | null;
  deprecated?: boolean;
  created?: string;
  modified?: string;
}

export interface SupportMetadataNoteCategory {
  id?: string;
  name?: string;
  displayName?: string | null;
  sortOrder?: number | null;
  deprecated?: boolean;
  created?: string;
  modified?: string;
}

export interface SupportMetadataMeasureType {
  measureGroups?: string[];
  id?: string;
  name: string;
  displayName?: string | null;
  sortOrder?: number | null;
  deprecated?: boolean;
  created?: string;
  modified?: string;
}

export interface SupportMetadataPhaseTransition {
  id?: string;
  targetPhaseId: string;
  targetPhaseName?: string;
  targetPhaseDisplayName?: string;
  description?: string;
  deprecated?: boolean;
}

export interface SupportMetadataPhase {
  id?: string;
  name: string;
  displayName?: string;
  description?: string;
  phaseOrder?: number;
  allowedStatuses?: string[];
  transitions?: SupportMetadataPhaseTransition[];
  deprecated?: boolean;
  created?: string;
  modified?: string;
}

export interface SupportMetadata {
  categories?: SupportMetadataCategory[];
  externalIdTypes?: SupportMetadataOption[];
  labels?: SupportMetadataLabels;
  statuses?: SupportMetadataStatus[];
  roles?: SupportMetadataOption[];
  attachmentPurposes?: SupportMetadataOption[];
  measureTypes?: SupportMetadataMeasureType[];
  noteCategories?: SupportMetadataNoteCategory[];
  decisionOutcomes?: SupportMetadataOption[];
  statementOutcomes?: SupportMetadataStatementOutcome[];
  contactReasons?: SupportMetadataContactReason[];
  phases?: SupportMetadataPhase[];
}

export interface SupportMetadataApiResponse {
  data: SupportMetadata;
  message: string;
}

export interface SupportNoteParticipantInput {
  /**
   * @maxLength 255
   * @pattern \S
   */
  name: string;
}

export interface NewSupportNoteInput {
  /**
   * One of the namespace's note categories, by name
   * @maxLength 255
   * @pattern \S
   */
  category: string;
  /**
   * @maxLength 255
   * @pattern \S
   */
  subject: string;
  /** @pattern \S */
  body: string;
  /** @maxItems 100 */
  participants?: SupportNoteParticipantInput[];
}

export interface UpdateSupportNoteInput {
  /**
   * @maxLength 255
   * @pattern \S
   */
  category?: string;
  /**
   * @maxLength 255
   * @pattern \S
   */
  subject?: string;
  /** @pattern \S */
  body?: string;
  /** @maxItems 100 */
  participants?: SupportNoteParticipantInput[];
}

export interface SupportNoteListQuery {
  /** Only notes of this category */
  category?: string;
  /**
   * From 1; defaults to 1
   * @min 1
   */
  page?: number;
  /**
   * Defaults to 100
   * @min 1
   * @max 100
   */
  limit?: number;
}

export interface SupportNoteParticipant {
  name: string;
  organizationName?: string;
  externalIdType?: string;
  externalId?: string;
  role?: string;
}

export interface SupportNote {
  id?: string;
  role?: string;
  subject?: string;
  body?: string;
  category?: string;
  participants?: SupportNoteParticipant[];
  attachments?: SupportErrandAttachment[];
  createdBy?: string;
  modifiedBy?: string;
  created?: string;
  modified?: string;
  version?: number;
}

export interface SupportNotesMeta {
  page?: number;
  limit?: number;
  count?: number;
  totalRecords?: number;
  totalPages?: number;
}

export interface SupportNotePage {
  notes?: SupportNote[];
  _meta?: SupportNotesMeta;
}

export interface SupportNotePageApiResponse {
  data: SupportNotePage;
  message: string;
}

export interface SupportNoteApiResponse {
  data: SupportNote;
  message: string;
}

export interface SupportNoteCreated {
  id: string;
}

export interface SupportNoteCreatedApiResponse {
  data: SupportNoteCreated;
  message: string;
}

export interface SupportPlaceInput {
  /**
   * @maxLength 3000
   * @pattern \S
   */
  propertyDesignation?: any;
  /** @maxLength 3000 */
  street?: string;
  /** @maxLength 3000 */
  districtName?: string;
  /**
   * WGS84 latitude, decimal degrees
   * @min -90
   * @max 90
   */
  lat?: any;
  /**
   * WGS84 longitude, decimal degrees
   * @min -180
   * @max 180
   */
  lon?: any;
}

export interface SupportPlacesInput {
  /** @maxItems 100 */
  places: SupportPlaceInput[];
}

export interface SupportRequestInput {
  /**
   * The new errand's title, naming what the verksamhet should do. A Casedata errand keeps it in the extra parameter caseMeaning
   * @maxLength 255
   * @pattern \S
   */
  title: string;
  /**
   * The new errand's description; left out, the errand's own is copied
   * @pattern \S
   */
  description?: string;
  /**
   * One of the target's contactReasons from GET /supportmanagement/support-requests/targets
   * @maxLength 255
   * @pattern \S
   */
  contactReason?: string;
  /**
   * The stakeholderKey of each of the errand's stakeholders copied to the new errand
   * @uniqueItems true
   */
  stakeholderKeys: string[];
  /** Whether the errand's places go with it, as they are in the errand version sent in If-Match */
  includePlaces: boolean;
  /**
   * Ids of the errand's attachments copied to the new errand
   * @uniqueItems true
   */
  attachmentIds: string[];
  /**
   * Written to the receiving handler, in an internal conversation on the new errand held with the relation
   * @pattern \S
   */
  message?: string;
  /**
   * One of the namespaces from GET /supportmanagement/handover/targets
   * @maxLength 255
   * @pattern \S
   */
  targetNamespace: string;
}

export interface SupportRequestTarget {
  /** Where the errand is created. Casedata has no contact reasons */
  system: SupportRequestTargetSystemEnum;
  /** The namespace's contact reasons; choosing one is optional. Always empty for Casedata */
  contactReasons: string[];
  namespace: string;
  displayName: string;
}

export interface SupportRequestTargetListApiResponse {
  data: SupportRequestTarget[];
  message: string;
}

export interface SupportRequestResult {
  errandId: string;
  /** Left out when the errand was created but could not be read back for its number */
  errandNumber?: string;
  namespace: string;
  /** Left out when the errand was created but could not be related to this one, so it is not listed here */
  relationId?: string;
  /** Ids of the chosen attachments that could not be copied; the errand was created without them */
  failedAttachmentIds: string[];
  /** Whether the message was written on the new errand; false when there was none or it failed */
  messageSent: boolean;
}

export interface SupportRequestResultApiResponse {
  data: SupportRequestResult;
  message: string;
}

export interface SupportTodo {
  measure: SupportMeasure;
  errandId: string;
  errandNumber?: string;
  errandTitle?: string;
  /** The errand's version as read, for If-Match on a write to the to-do */
  errandVersion: number;
}

export interface SupportTodoListApiResponse {
  data: SupportTodo[];
  message: string;
}

export interface Permissions {
  canEditSupportManagement: boolean;
}

export interface User {
  name: string;
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  permissions: Permissions;
}

export interface UserApiResponse {
  data: User;
  message: string;
}

export enum ErrandRelationDirectionEnum {
  OUTGOING = "OUTGOING",
  INCOMING = "INCOMING",
}

export enum NewSupportAttachmentInputChannelEnum {
  EMAIL = "EMAIL",
  ESERVICE = "ESERVICE",
  WEB_UI = "WEB_UI",
  MY_PAGES = "MY_PAGES",
}

export enum SupportErrandAttachmentChannelEnum {
  EMAIL = "EMAIL",
  ESERVICE = "ESERVICE",
  WEB_UI = "WEB_UI",
  MY_PAGES = "MY_PAGES",
}

export enum SupportConversationParticipantInputTypeEnum {
  AdAccount = "adAccount",
  PartyId = "partyId",
}

export enum SupportConversationInputTypeEnum {
  INTERNAL = "INTERNAL",
  EXTERNAL = "EXTERNAL",
}

/** By when the message was written; defaults to desc, newest first */
export enum SupportConversationMessageListQueryDirectionEnum {
  Asc = "asc",
  Desc = "desc",
}

export enum SupportConversationIdentifierTypeEnum {
  AdAccount = "adAccount",
  PartyId = "partyId",
}

export enum SupportConversationTypeEnum {
  INTERNAL = "INTERNAL",
  EXTERNAL = "EXTERNAL",
}

export enum SupportConversationMessageTypeEnum {
  USER_CREATED = "USER_CREATED",
  SYSTEM_CREATED = "SYSTEM_CREATED",
}

export enum ErrandFilterQueryPriorityEnum {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
}

export enum ErrandListQueryPriorityEnum {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
}

export enum UpdateSupportErrandDtoPriorityEnum {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
}

export enum SupportErrandPriorityEnum {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
}

export enum SupportErrandLifecycleEnum {
  DRAFT = "DRAFT",
  ACTIVE = "ACTIVE",
}

export enum EnrichedSupportErrandPriorityEnum {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
}

export enum EnrichedSupportErrandLifecycleEnum {
  DRAFT = "DRAFT",
  ACTIVE = "ACTIVE",
}

export enum SupportHandoverLabelSuggestionMatchReasonEnum {
  NAME_EXACT = "NAME_EXACT",
  DISPLAY_NAME_EXACT = "DISPLAY_NAME_EXACT",
  RESOURCE_PATH_MATCH = "RESOURCE_PATH_MATCH",
  BEST_EFFORT = "BEST_EFFORT",
}

export enum SupportHandoverCopiedPriorityEnum {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
}

export enum SupportHandoverWarningTypeEnum {
  PARAMETER_SCHEMA_MISMATCH = "PARAMETER_SCHEMA_MISMATCH",
  ROLE_NOT_IN_TARGET = "ROLE_NOT_IN_TARGET",
}

export enum NewSupportMeasureInputTypeEnum {
  INTERNAL = "INTERNAL",
  EXTERNAL = "EXTERNAL",
}

/** Defaults to ACTIVE */
export enum NewSupportMeasureInputStatusEnum {
  DRAFT = "DRAFT",
  ACTIVE = "ACTIVE",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
}

export enum UpdateSupportMeasureInputStatusEnum {
  DRAFT = "DRAFT",
  ACTIVE = "ACTIVE",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
}

export enum SupportCommunicationDirectionEnum {
  INBOUND = "INBOUND",
  OUTBOUND = "OUTBOUND",
}

export enum SupportCommunicationCommunicationTypeEnum {
  SMS = "SMS",
  EMAIL = "EMAIL",
  WEB_MESSAGE = "WEB_MESSAGE",
}

/** Where the errand is created. Casedata has no contact reasons */
export enum SupportRequestTargetSystemEnum {
  SUPPORT_MANAGEMENT = "SUPPORT_MANAGEMENT",
  CASE_DATA = "CASE_DATA",
}

/** By when the message was written; defaults to desc, newest first */
export enum SupportConversationControllerMessagesParamsDirectionEnum {
  Asc = "asc",
  Desc = "desc",
}

export enum SupportErrandControllerGetErrandsParamsPriorityEnum {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
}

export enum SupportErrandControllerCountErrandsParamsPriorityEnum {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
}
