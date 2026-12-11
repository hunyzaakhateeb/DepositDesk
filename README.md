# DepositDesk — Smart Rental Deposit & Property Handover System

## Abstract

DepositDesk gives landlords and tenants a shared record of rental inspections and deposit settlement. It records room conditions and photographs at move-in and move-out, supports review and dispute resolution, calculates the refundable balance and produces a downloadable handover report. Landlords can record payments made externally.

## Problem statement

Rental condition records, photographs and payment references often sit in separate chats, documents or spreadsheets. When a deduction is proposed, the two parties may have different records of the property's prior condition and whether a charge was agreed to.

## Proposed solution and objectives

- Document the initial and final condition of each room using dated inspection records and photos.
- Require the other party to review inspections and the tenant to review deductions.
- Preserve the original deposit and calculate the balance from accepted deductions.
- Keep each tenancy's documents, photos and contact information accessible only to its landlord and tenant.
- Record the final refund and give both parties a portable PDF of the settlement.

## Target users

| User | Typical actions |
| --- | --- |
| Landlord | Manage properties, assign registered tenants, record the deposit, participate in inspections, propose or withdraw deductions and record external refunds |
| Tenant | View assigned rentals, participate in inspections, accept or dispute deductions and follow settlement progress |
| Both | Update personal details, view evidence and download accessible handover reports |

## Features

- Separate Home, Login, Registration, Dashboard, Properties, Property Details, Tenancies, Move-in, Move-out, Deposits, Refunds, Reports and Profile pages.
- Role-aware navigation and dashboards backed by MongoDB, with property occupancy and recent activity.
- Property CRUD with tenancy history, occupancy, rental information and links to related inspections.
- Inspections with up to five photos per room, previews, enlarged evidence and side-by-side room comparisons.
- Deduction proposals with optional photographic evidence and a reason recorded when the tenant disputes a charge.
- Provisional and completed PDF reports with tenancy details, each inspection, evidence, deduction decisions, the refund record and page numbers.

## Technology stack and architecture

React, Vite and React Router provide the web interface. Axios calls the Express JSON and multipart API with a JWT bearer token. The API uses Mongoose to access local MongoDB. Bcrypt hashes passwords. Multer accepts uploads and Sharp decodes and normalizes photos before file storage. The browser generates PDFs using jsPDF and jsPDF-AutoTable.

```mermaid
flowchart LR
    UI["React pages and reusable components"] -->|"JWT, JSON and multipart"| API["Express routes and controllers"]
    API -->|"Mongoose models"| DB[("Local MongoDB")]
    API -->|"Authenticated photo retrieval"| Files["Local photo directory"]
    UI -->|"Reports with authenticated photos"| PDF["Downloaded PDF"]
```

```text
DepositDesk/
├── frontend/
│   ├── public/
│   └── src/
│       ├── App.jsx        Routes and application providers
│       ├── assets/        Local visual assets
│       ├── pages/         Route-level screens
│       ├── components/    Shared forms, cards, tables and evidence UI
│       ├── context/       Sign-in state
│       ├── services/      Axios, resource loading and tenancy selection
│       ├── styles/        Shared responsive interface styles
│       └── utils/         Formatting, condition comparison and PDF generation
├── server/
│   ├── app.js             Express application
│   ├── server.js          Environment, database connection and HTTP startup
│   ├── config/           MongoDB connection
│   ├── routes/           API route registration
│   ├── controllers/      Request handlers and workflow rules
│   ├── middleware/       Authorization, tenancy access and uploads
│   ├── models/           MongoDB schemas
│   ├── utils/            Validation, photo storage and write coordination
│   ├── test/             Integration suite
│   └── uploads/          Private local photo storage
└── README.md
```

## MongoDB collections

All collections have creation and update timestamps.

| Collection | Fields and purpose |
| --- | --- |
| `users` | Name, unique normalized email, phone, bcrypt password hash and landlord or tenant role |
| `properties` | Landlord ID, name, address, type, bedrooms, monthly rent, description and occupancy status |
| `tenancies` | Property ID, tenant ID, start and optional end dates, and Active or Completed status. A partial unique index permits one active tenancy per property |
| `inspections` | Tenancy ID, move-in or move-out type, creator, review status and dispute note. Embedded rooms contain name, condition, description and photo filenames |
| `deposits` | Tenancy ID, original deposit, embedded deductions, refund status, payment reference and refund date. Each deduction stores a reason, amount, evidence filenames, status and dispute note |

MongoDB stores evidence filenames. The files themselves live in the local uploads directory. An evidence request must pass tenancy authorization and match a filename associated with that tenancy.

## API

Except for sign-up, sign-in and the server health endpoint, requests use `Authorization: Bearer <token>`. Landlord mutations require both the role and ownership of the property where applicable.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/` | API and MongoDB connection status |
| POST | `/api/auth/register` | Create a landlord or tenant account |
| POST | `/api/auth/login` | Authenticate and receive a JWT |
| GET, PATCH | `/api/auth/profile` | Read account details or update name and phone |
| GET, POST | `/api/properties` | List accessible properties or add a landlord property |
| GET, PUT, DELETE | `/api/properties/:id` | View details or manage a landlord-owned property |
| GET, POST | `/api/tenants` | List accessible tenancies or assign a tenant and record a deposit |
| GET | `/api/tenants/:tenancyId/report` | Fetch the authorized report data bundle |
| GET | `/api/dashboard` | Fetch scoped totals and recent activity |
| GET, POST | `/api/inspections/:tenancyId` | List inspections or save a room and optional multipart `photos` |
| PATCH | `/api/inspections/:tenancyId/:id/review` | Approve or dispute an inspection created by the other party |
| GET | `/api/inspections/:tenancyId/photo/:filename` | Retrieve a private inspection or deduction photo |
| GET | `/api/deposits/:tenancyId` | Read the deposit, accepted deductions and refund balance |
| POST | `/api/deposits/:tenancyId/deductions` | Propose a deduction and optionally attach multipart `photos` |
| PATCH, DELETE | `/api/deposits/:tenancyId/deductions/:id` | Accept or dispute a deduction as the tenant, or withdraw an unaccepted deduction as the landlord |
| PATCH | `/api/deposits/:tenancyId/refund` | Advance the landlord's external refund record |

## Application workflow

1. Create landlord and tenant accounts with distinct email addresses. Sign in separately, or use a private browser window for the second session.
2. As the landlord, add a property. Assign the tenant using their registered email and record a ₹50,000 security deposit.
3. Record the move-in condition and attach photos. The other party approves the inspection. If disputed, the creator can correct a room and reopen the inspection for review.
4. Record and review the move-out inspection. Use matching room names to compare entries side by side.
5. Propose a ₹4,000 deduction with a reason and optional photos. The tenant may accept it immediately or dispute it with a reason. A disputed deduction can be accepted by the tenant or withdrawn and reproposed by the landlord.
6. Confirm the refund amount from the deposit summary. The ₹4,000 accepted deduction leaves ₹46,000. Pending and disputed deductions have no effect on the displayed balance and block refund processing.
7. Start processing. Record an external payment reference such as `EXPO-46000` when completing the refund. This closes the tenancy and releases the property. A zero balance can be settled without a payment reference.
8. From Handover reports, select the tenancy and download the completed report. A report generated earlier carries a provisional settlement label.

**Refundable amount = original security deposit − total accepted deductions.**

## Local installation

Use a version of Node.js supported by the installed Vite package and start local MongoDB before launching the API. This project was verified with Node.js 26.

From the DepositDesk folder, install from the existing lockfiles when setting up a fresh copy.

```sh
npm --prefix server ci
npm --prefix frontend ci
```

In separate terminals from the DepositDesk folder, run the API and frontend.

```sh
npm --prefix server run dev
```

```sh
npm --prefix frontend run dev
```

Open [the frontend](http://localhost:5173) and check the API's [local health endpoint](http://localhost:5005). For a run without the Node development watcher, use `npm --prefix server start`.

### Environment variables

| File | Variable | Purpose |
| --- | --- | --- |
| `server/.env` | `PORT` | Existing API port, 5005 |
| `server/.env` | `MONGO_URI` | Local MongoDB URI pointing to the application's database |
| `server/.env` | `JWT_SECRET` | Private signing secret for one-day login tokens |
| `server/.env` | `CLIENT_URL` | Exact frontend origin, currently `http://localhost:5173` |
| `server/.env` | `UPLOAD_DIR` | Optional absolute photo directory. Defaults to `server/uploads` |
| `frontend/.env` | `VITE_API_URL` | Existing API prefix, `http://localhost:5005/api` |
| Test environment | `TEST_MONGO_URI` | Optional MongoDB server URI for the suite. Defaults to loopback on port 27017 |

For a fresh setup without environment files, use `server/.env.example` as a starting point and choose a private JWT signing secret.

## Testing

```sh
npm --prefix server test
npm --prefix frontend run lint
npm --prefix frontend run build
```

The backend suite generates a unique MongoDB database name and temporary photo directory for every run. It checks registration, password hashing, profile updates, invalid and expired credentials, property CRUD, concurrent assignment, date and amount validation, inspection disputes, invalid and oversized photos, evidence access, accepted and disputed deductions, refund ordering, the final ₹46,000 balance, recovery after injected write failures and persistence after reconnecting. Cleanup is scoped to that run's generated database and directory.

For an expo rehearsal, start in two browser sessions and follow the workflow above. Compare room photographs, open one at full size, confirm the property becomes Available, then reload the report and download it from each account. The mobile menu and horizontally scrollable records support narrow screens.

### Local verification

The integration suite recorded 8 passes. Frontend lint and the production build succeeded. A separate Chrome check exercised the landlord and tenant workflow, API error recovery, expired-session handling and responsive navigation at 1,440, 820 and 390 pixels. Chrome also verified a provisional PDF with the original ₹50,000 balance. Both parties downloaded the completed three-page PDF. The export was checked for the ₹46,000 refund, payment reference and three embedded evidence photos.

## Limitations and future enhancements

- Payments are recorded externally. The application stores their references and dates.
- Evidence is stored on the local disk. Back up the database and photo directory together. Photos are normalized to a maximum of 2,400 pixels on the longest side. PDFs mark inaccessible photos as unavailable.
- Recent activity shows each record's latest change. An append-only event history would retain all review decisions and edits.
- The bundled PDF font supports Latin script. For multilingual contract details, future work should add fonts and shaping support for the required scripts.
- Lifecycle writes are coordinated within one Express process for local standalone MongoDB. Assignment compensates for ordinary write failures. Refund completion can resume with the saved payment reference. Multi-process operation would benefit from transactional persistence and independent recovery of interrupted operations.
- Future improvements include reminders when reviews are due, a dedicated inspection draft/submit stage, and additional automated browser coverage.

## Evaluation coverage

| Criterion | Rubric marks | Demonstration |
| --- | ---: | --- |
| Prototype and project planning | 15 | Problem, objectives, roles, architecture, workflow and expo walkthrough |
| React frontend | 20 | Modular pages, reusable components, role-aware responsive navigation, report preview and PDF |
| Node.js backend | 20 | REST controllers, access checks, profile updates, upload validation and guarded settlement transitions |
| MongoDB integration | 15 | Referenced collections, embedded rooms and deductions, unique active tenancy and persistence |
| Testing and functionality | 15 | Isolated workflow tests, validation cases and frontend build checks |

The implementation addresses the first five criteria, worth **85 marks**.


## Landing photograph

The landing page uses `frontend/src/assets/rental-handover.webp`, generated with built-in ImageGen.

> Photorealistic editorial landing-page image for DepositDesk, a rental handover web app. Warm afternoon light in a contemporary Indian rental apartment entryway, spare brass keys and a plain sage-green notebook on a pale oak console, soft-focus olive door and cream plaster wall behind. Portrait-oriented 4:5 crop, composed for a standalone panel, tactile natural materials and realistic shadows. No people, legible text, logos, or watermark.
