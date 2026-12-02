## Architecture

Express + routing-controllers BFF between the NOT frontend and Sundsvall's microservices (via the API gateway).

For requests that mostly proxies data between microservices and frontend, use:

FE - controller -> microservice

For more complex interactions that involve business logic, data processing, or orchestration of multiple services, use:

FE - controller -> service layer -> microservice

Conventions:

- One service file per microservice, named after it, exporting functions that take `apiService` (no classes). A controller or service composes them.
- URLs come from path helpers in `src/config/` (`supportErrandsPath`, `citizenPath`, `legalEntityPath`, `partyPath`, `activeDirectoryPath`); subscribed API versions are in `config/api-config.ts`. ActiveDirectory has no `api-docs` on the gateway, so `generate:contracts` fails for it and its contracts are copied from draken.
- Inputs are class-validator DTOs in `src/dtos/`, bodies validated with `STRICT_VALIDATION`. Responses are hand-written classes in `src/responses/` that `implements` the generated contracts in `src/data-contracts/` (generated, never edited).
- Every route requires `authMiddleware` + `hasPermissions(['canEditSupportManagement'])` at class level; path ids are checked with `assertUuid`.
- `ApiService` passes upstream 400/404/409/412 on and turns anything else into 500. Check its errors with `isUpstreamStatus` (not `instanceof HttpException`, which is always false). Use `logUrl` when a url carries a personal number.
- Enum fields in query classes must be declared as an inline template literal (`` `${MyEnum}` ``), see `SupportNoteTypeValue`.

## Controllers and services

| Route | Controller | Service / helpers | Upstream |
|---|---|---|---|
| `/me`, `/`, `/health/up` | `user`, `index`, `health` | - (groups and permissions are set at login in `app.ts` via `authorization.service`) | - |
| `/citizen/search` | `citizen/citizen.controller` | `citizen/citizen.service`, `protected-identity`, `audit-person-lookup` | Citizen |
| `/legalentity/…` (search, profile, engagements) | `legalentity/legal-entity.controller` | `legalentity/legal-entity.service`, `party/party.service` | LegalEntity, Party, Citizen |
| `/users/admins` | `activedirectory/active-directory.controller` | - (members cached in memory for an hour; group is `ADMIN_GROUP` in `DOMAIN`) | ActiveDirectory |
| `/supportmanagement/errands` (list, count, by number, get, create, update) | `supportmanagement/support-errand.controller` | `errand-filter.service`, `new-errand.service`, `stakeholder-person-numbers` | SupportManagement |
| `/supportmanagement/metadata` | `supportmanagement/support-metadata.controller` | - | SupportManagement |
| `…/errands/:errandId/attachments` | `supportmanagement/support-attachment.controller` | `support-attachment.service` (upload + purpose), `utils/file-upload` (allowed types, safe download headers) | SupportManagement |
| `…/errands/:errandId/notes` | `supportmanagement/support-note.controller` | `support-note.service`, `support-note-rules` (write rules: open errand, tjänsteanteckning is read-only) | SupportManagement |
| `…/errands/:errandId/facilities` | `supportmanagement/support-facility.controller` | `support-facility.service`, `facility-parameters` | SupportManagement |

Facilities (properties) are stored as errand parameters in group `facility`, five keys with values aligned by position (`config/facilities.ts`). SupportManagement replaces all parameters on a whole-list write, so facilities are only written through `/facilities`, and the errand update re-adds saved facility parameters (`withSavedFacilityParameters`).
