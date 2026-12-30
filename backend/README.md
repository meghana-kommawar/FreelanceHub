# Backend setup

The API requires `MONGO_URI` and a `JWT_SECRET` of at least 32 bytes. Set
`FRONTEND_ORIGIN` to the URL serving the frontend when it is not
`http://localhost:5173`.

## Create an administrator

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the environment (optionally set
`ADMIN_NAME`), then run:

```powershell
npm run create:admin
```

The administrator signs in at `/admin/login`. Account review routes require
the resulting administrator session token.

## Account approval

Clients and freelancers must verify their email before their account is
created. New accounts then remain `pending` until an administrator approves
or rejects them from **Admin → Verify Accounts**. Only approved accounts can
sign in or use protected client/freelancer APIs. Rejected accounts remain
blocked; an administrator can review them again and approve them if
appropriate.

## Password recovery

Clients, freelancers, and administrators can request a password-reset code
from their role-specific login page. The code is emailed to the account address,
expires after 10 minutes, and allows up to five attempts. Configure
`EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASSWORD`, and `EMAIL_FROM` for
SMTP delivery. Reset requests and submissions are rate limited; successful
resets invalidate existing sessions.

## Freelancer workspace

Approved freelancers can edit their professional profile at
`GET/PATCH /api/freelancers/auth/profile`. Profiles include a professional
title, skills, experience, introduction, portfolio and social links,
certifications, work samples, hourly rate, availability, and workspace
notification preferences. A phone number is optional contact information;
the app does not verify it by SMS. The client talent directory shows the
professional profile but never exposes the freelancer's phone number.

Freelancer project recommendations are available at
`GET /api/freelancers/projects/matches` and use the same backend
`GEMINI_API_KEY` configuration as client-side matching. Applications,
contracts, recent workspace notifications, and freelancer-submitted reports
are available under `/api/freelancers/workspace`.

The approval queue is available at `GET /api/admin/verification/accounts` with
`type=clients|freelancers` and optional `status=pending|approved|rejected|all`.
Update a decision with
`PATCH /api/admin/verification/accounts/:type/:accountId` and a JSON body
containing `{"status":"approved"}` or `{"status":"rejected"}`.

## AI freelancer matching

Set `GEMINI_API_KEY` on the backend to enable project-specific recommendations.
The app sends project title/category/requirements and approved freelancer skill
text to Gemini Embeddings to calculate semantic similarity; names, email
addresses and contact details are not sent. `GEMINI_EMBEDDING_MODEL` defaults
to `gemini-embedding-2`. Matching is available to signed-in clients at
`GET /api/clients/matches/:projectId`.

## Client workspace

Client accounts are ready to use after email OTP verification; phone numbers
are required and format-checked, but SMS verification is not configured.
Administrators can still block a client account. Client project forms support
required skills, deadline, experience level, HTTPS document links, and the
requested number of freelancers. Project budgets are shared across all
freelancer milestone plans.

The client workspace exposes contracts, notifications, reviews, and reports
under `/api/clients/workspace`. Notifications refresh in the client dashboard
every 30 seconds. Client reports are private to the submitting client.

For databases created before multiple freelancers per project were supported,
run `npm run migrate:multiple-client-hires` once from `backend` before using
the updated contract flow. It drops only the legacy unique index on the
contract `project` field; each conversation remains unique per contract.

## Direct UPI payments and reviews

Freelancers can upload a PNG or JPEG UPI QR image (maximum 5 MB) from their
profile settings. The image is served only to the client on that contract, and
only after all earlier milestones are approved and the final milestone has
been submitted. Clients pay the freelancer directly, then mark the payment as
sent. The freelancer must check their account and confirm receipt before the
contract is completed and a review is enabled.

Direct UPI transfers happen outside FreelanceHub. The app does not process,
hold, or independently verify payment; the client and freelancer are
responsible for confirming the transfer.
