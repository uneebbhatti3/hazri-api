# File storage decision

| Field        | Value                                                                                   |
| ------------ | --------------------------------------------------------------------------------------- |
| **Status**   | Decided 2026-12-05                                                                      |
| **Decision** | **AWS S3**, private buckets, presigned URLs, accessed through the S3 API                |
| **Stores**   | Student and staff photos, school logos, receipts and report card PDFs, document uploads |

## 1. Options compared

| Criterion                        | AWS S3                                         | Neon Object Storage                                        | Vercel Blob                                             |
| -------------------------------- | ---------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------- |
| Maturity                         | The reference object store, very mature        | New and still evolving; implements only part of the S3 API | Mature, but built around Vercel-hosted apps             |
| Fits our backend (Render)        | Yes, standard SDK                              | Yes, S3-compatible endpoint                                | Works through a token, but ties the API to the web host |
| Private files + signed URLs      | Yes, fine-grained IAM                          | Yes (credential-based only, no network controls)           | Yes                                                     |
| Region near Pakistan             | Mumbai (`ap-south-1`) and others               | Limited regions (Singapore among them)                     | Managed by Vercel                                       |
| Branches with the database       | No (one bucket per environment)                | **Yes**, files fork with Neon branches                     | No                                                      |
| CDN, lifecycle rules, versioning | CloudFront, lifecycle, versioning, Object Lock | No CDN, no replication; throttles heavy use                | CDN included                                            |
| Lock-in                          | Low: S3 API is the industry standard           | Low: S3 API                                                | Higher: its own SDK and billing                         |

## 2. Why S3

1. **School records need a store you can trust for years.** Receipts and report cards are records. S3's durability, versioning and lifecycle rules are proven, and Object Lock can make backups tamper-proof.
2. **Neon Object Storage is the most interesting option but too new for production records.** Its branch-aware storage would be ideal for staging, but it implements only a subset of the S3 API, has no CDN or replication, and is still evolving. Revisit it in 2027.
3. **Vercel Blob belongs to the frontend host.** Our files are written and authorised by the API on Render, so a Vercel-specific store adds a cross-platform dependency for no benefit.
4. **No lock-in either way.** The API uses the standard S3 API (`@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`). Moving to Neon Object Storage or Cloudflare R2 later is a change of endpoint and credentials, not of code.

## 3. Setup (when the first upload feature is built)

- Buckets: `hazri-production-files` and `hazri-staging-files`, region `ap-south-1`, **Block Public Access on**, default encryption on, versioning on for production.
- One IAM user (or role) per environment, allowed only `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject` on its own bucket.
- Object keys always start with the school: `schools/<schoolId>/students/<studentId>/photo.webp`. The API checks the tenant before issuing any URL.
- Uploads: the client asks the API for a **presigned PUT URL** (short expiry, fixed content type and maximum size), uploads directly to S3, then confirms to the API, which stores the key in Postgres. Files never pass through the API or the Vercel proxy.
- Downloads: the API returns short-lived **presigned GET URLs**. Nothing is public.
- Environment variables (add to `env.schema.ts`, `.env.example`, Render): `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and optional `S3_ENDPOINT` (empty for AWS; set it to move to R2 or Neon).
- Code: a `StorageModule` in `src/storage/` wrapping the S3 client. Nest also has a first-party `@nestjs/storage` package with an S3 driver; check it first, as `AGENTS.md` asks.
- Local development: use the staging bucket with a separate `local/` key prefix, or run MinIO in Docker if you need offline work.

## 4. Change log

| Date       | Change                                             |
| ---------- | -------------------------------------------------- |
| 2026-12-05 | S3 chosen over Neon Object Storage and Vercel Blob |
