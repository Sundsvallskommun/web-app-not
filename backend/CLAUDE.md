## Architecture

Express + routing-controllers BFF between the NOT frontend and Sundsvall's microservices (via the API gateway).

For requests that mostly proxies data between microservices and frontend, use:

FE - controller -> microservice

For more complex interactions that involve business logic, data processing, or orchestration of multiple services, use:

FE - controller -> service layer -> microservice

Conventions:

- One service file per microservice, named after it, exporting functions that take `apiService` (no classes). A controller or service composes them.
- URLs come from path helpers in `src/config/` (`supportErrandsPath`, `namespaceErrandsPath`, `citizenPath`, `legalEntityPath`, `activeDirectoryPath`, `estateInfoPath`, `relationsPath`, `caseStatusPath`); subscribed API versions are in `config/api-config.ts`. ActiveDirectory has no `api-docs` on the gateway, so `generate:contracts` fails for it and its contracts are copied from draken.
- Inputs are class-validator DTOs in `src/dtos/`, bodies validated with `STRICT_VALIDATION`. Responses are hand-written classes in `src/responses/` that `implements` the generated contracts in `src/data-contracts/` (generated, never edited).
- Every route requires `authMiddleware` + `hasPermissions(['canEditSupportManagement'])` at class level; path ids are checked with `assertUuid`.
- `ApiService` passes upstream 400/404/409/412 on and turns anything else into 500. Check its errors with `isUpstreamStatus` (not `instanceof HttpException`, which is always false). Use `logUrl` when a url carries a personal number.
- Enum fields in query classes must be declared as an inline template literal (`` `${MyEnum}` ``), see `SupportNoteTypeValue`.

## Errand versions (optimistic locking)

Several handlers can have the same errand open. Every write that changes an errand must be checked against the version the client read, or the last save silently overwrites the others.

- Writes take the errand version in an `If-Match` header, required and checked with `assertIfMatch` (missing → 428, malformed → 400), and forward it to SupportManagement, which answers a stale version with 412. See `PATCH /supportmanagement/errands/:errandId`.
- SupportManagement only accepts a quoted version (`"3"`); a bare `3` counts as a mismatch and `W/"3"` is rejected.
- Read `If-Match` with `req.get('if-match')`, not `@HeaderParam`: routing-controllers JSON-parses it and turns `"3"` into `3`.
- SupportManagement's PATCH answer carries the version from _before_ the write, and every write bumps it, even one that changes nothing. Read the errand again after writing and return that, so the client's next write is not refused as stale.
- Writes to errand sub-resources that bump the errand version (e.g. errand parameters, written by `PUT /places`, and every measure write) must also return the new errand version: return the re-read errand (`getEnrichedErrand`), or for measures the new `errandVersion`. Notes do not bump it.
- Frontend side: `useSaveErrand` sends the stored errand's version and, on 409/412, marks the errand stale so the view offers "Ladda om ärendet". New errand writes should go through it.

## Controllers and services

| Route | Controller | Service / helpers | Upstream |
|---|---|---|---|
| `/me`, `/`, `/health/up` | `user`, `index`, `health` | - (groups and permissions are set at login in `app.ts` via `authorization.service`) | - |
| `/citizen/search` | `citizen/citizen.controller` | `citizen/citizen.service`, `protected-identity`, `audit-person-lookup` | Citizen |
| `/legalentity/…` (search, profile, engagements) | `legalentity/legal-entity.controller` | `legalentity/legal-entity.service` (search goes through `/{number}/guid`, which also finds a sole trader by the owner's personal number) | LegalEntity, Citizen |
| `/users/admins` | `activedirectory/active-directory.controller` | - (members cached in memory for an hour; group is `ADMIN_GROUP` in `DOMAIN`) | ActiveDirectory |
| `/supportmanagement/errands` (list, count, by number, get, create, update) | `supportmanagement/support-errand.controller` | `errand-filter.service`, `new-errand.service`, `stakeholder-numbers` (on every read, person numbers from Citizen and organization numbers from LegalEntity, both by party id and never saved; every personal number looked up, a sole trader's included, is audited), `organization-number-parameters` (on create and update, drops the `organizationNumber` stakeholder parameter that errands saved before may still hold), `enriched-errand.service` (on every read, through `withMeasureFiles` in `support-measure.service`, the measures' files from the measure resource, as SupportManagement leaves them out of the errand). Anyone may change any field, whoever the handler is | SupportManagement, Citizen, LegalEntity |
| `/supportmanagement/metadata` | `supportmanagement/support-metadata.controller` | `utils/categorization-labels` (the label tree below `CATEGORIZATION_ROOT`) | SupportManagement |
| `…/errands/:errandId/attachments` | `supportmanagement/support-attachment.controller` | `support-attachment.service` (upload + purpose), `utils/file-upload` (allowed types, safe download headers) | SupportManagement |
| `…/errands/:errandId/notes` | `supportmanagement/support-note.controller` | `support-note.service`, `support-note-rules` (write rules: open errand, tjänsteanteckning is read-only) | SupportManagement |
| `…/errands/:errandId/messages` (email, sms, webmessage) | `supportmanagement/support-message.controller` | `support-message.service`, `support-message-rules` (open errand, whoever its handler is; web messages only on e-service errands). Senders from `SUPPORTMANAGEMENT_SENDER_EMAIL` / `_SMS` | SupportManagement |
| `…/errands/:errandId/conversations` (list, get, find or create, messages, mark as read, read counts, attachment download) | `supportmanagement/support-conversation.controller` | `support-conversation.service`; writes (new conversation, message) follow `assertConversationAllowed` in `support-message-rules` (as messages; EXTERNAL only with a PRIMARY stakeholder with a partyId and not on `ESERVICE_INTERNAL`, as in Draken). Reading and marking as read are open to all. Messages are always sorted by `created`. `POST` finds or creates, as Draken's frontend does: one EXTERNAL per errand, one INTERNAL per set of `relationIds` (200 found, 201 new). INTERNAL needs at least one relation, as in Draken, where it is always held with a linked errand; `relationIds` must be unique | SupportManagement (MessageExchange behind it) |
| `…/errands/:errandId/measures` (list, create, update, delete, attachment upload and removal) | `supportmanagement/support-measure.controller` | `support-measure.service`, `config/support-measures` (types `INTERNAL` = Att göra, `EXTERNAL` = Åtgärd för kunden; added by role `HANDLER`, which the namespace must have). Writes on an open errand, by anyone. Every write bumps the errand version, so every write takes the errand's version in If-Match (checked against the errand as read, 412 when changed) and answers with the new `errandVersion`; the errand version also guards the measures. A write that sets status `COMPLETED` also sets `completedAt` to now; SupportManagement cannot clear it, so it only counts while the status is `COMPLETED`. Removing a file from a measure only unlinks it, as in Draken; it stays on the errand and is deleted under Bilagor (SupportManagement can't delete a file sent in a message) | SupportManagement |
| `…/errands/:errandId/places` (PUT; read with the errand) | `supportmanagement/support-place.controller` | `support-place.service`, `place-parameters`, `enriched-errand.service` | SupportManagement |
| `…/errands/:errandId/relations` (list, link, unlink) | `relations/errand-relation.controller` | `relations/relations.service`, `config/relations`. One list of the relations the errand is at either end of, each with its `direction`; the errand at the other end is resolved to its CaseStatus entry (`relatedErrand`) only when it is a SupportManagement errand in a namespace NOT shows (CaseData and other systems stay unresolved, as does any errand whose lookup fails, so one errand cannot fail the list). A link is made to an errand found through CaseStatus: the client sends its `errandNumber` and `caseId`, the backend looks it up again and takes system and namespace from there (409 when already related either way). Service names are spelled as Draken spells them (`supportmanagement`, `case-data`, else the system in lower case), so both apps read the same relations. Only a `LINK` the errand made is removable (403 otherwise). Handover information (Draken's referred-from) is not ported yet | Relations, SupportManagement, CaseStatus |
| `/casestatus/errands` (search to link) | `casestatus/case-status.controller` | `casestatus/case-status.service`, `config/case-status` (visible namespaces: NOT's own plus the comma-separated env `RELATED_ERRAND_NAMESPACES`; systems without namespaces from `RELATED_ERRAND_SYSTEMS`; both optional, unset means NOT's own namespace only. Draken's broad list is `SBK_MEX,SBK_PARKING_PERMIT,CONTACTSUNDSVALL` and `OPEN_E_PLATFORM,BYGGR`). By errand number and property designation at once, latest submitted first | CaseStatus |
| `/properties` (search by designation or address) | `estateinfo/property.controller` | - | EstateInfo |

Places (see the glossary in the root `AGENTS.md`) are stored as errand parameters in group `facility`, five keys with values aligned by position (`config/places.ts`). Every errand read (`enriched-errand.service`) adds them as `places`. SupportManagement replaces all parameters on an update, so places are only written through `PUT /places`: one errand update against the client's `If-Match`, sending the other parameters as read along with the places. The errand update in turn re-adds the saved place parameters (`withSavedPlaceParameters`).
