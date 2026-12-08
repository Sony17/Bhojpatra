# Moving Bhojpatra to AWS

Run Bhojpatra entirely on the company AWS account (ECS Fargate + CloudFront + RDS PostgreSQL + S3, Mumbai), deploy every push to main in minutes, then remove every Vercel, Neon and Vercel Blob dependency.

This file is generated from `e2e/aws-migration/steps.json`. The same steps are checked live in the harness dashboard's **AWS migration** tab (`npm run dashboard`), where automatic steps verify themselves and manual steps are ticked off.

**Order:** M0 and M1 first (in parallel) → M2 database and M3 files (in parallel) → M4 app on AWS → M5 cutover → M6 remove the old services. Vercel + Neon stay live and untouched until M5, so rolling back before then is free; after M5 it means pointing DNS back.

**Data scripts** (dry run unless `--apply`; the source is only read):
- `scripts/aws/copy-db.mjs`: Neon → RDS, every table, verified by row count; re-run to top up.
- `scripts/aws/copy-blobs.mjs`: Vercel Blob → S3 for vendor/review photos, KYC and enquiry PDFs, then repoints each row.

## M0 · Code is cloud-neutral

The app talks to Postgres and object storage through one adapter each, so switching is a config change.

- [ ] **M0.1** Only the two adapters import @neondatabase or @vercel/blob _(checked automatically)_

  ```
  src/lib/store.ts (database) and src/lib/objectStore.ts (files) are the only files allowed to import them.
  ```

- [ ] **M0.2** Database driver switch present (pg pool for RDS, Neon until cutover) _(checked automatically)_

  ```
  store.ts picks node-postgres for any non-neon.tech host; DB_DRIVER=pg|neon forces one.
  ```

- [ ] **M0.3** Uploads write to S3 when S3_BUCKET is set _(checked automatically)_

  ```
  objectStore.ts: S3_BUCKET set means S3. Old Vercel Blob URLs still read until copy-blobs repoints them.
  ```

- [ ] **M0.4** /api/health reports database driver + storage backend _(checked automatically)_

  ```
  GET /api/health returns the host, the database driver and the storage backend. Lanes M4/M5 rely on it.
  ```

- [ ] **M0.5** Docker image bundles the Amazon RDS CA certificate _(checked automatically)_

  ```
  Dockerfile ADDs global-bundle.pem to /app/certs, the store.ts default DB_SSL_CA_FILE.
  ```

- [ ] **M0.6** IP city hint reads CloudFront headers (no Vercel-only geo) _(checked automatically)_

  ```
  src/app/api/geo/hint/route.ts reads cloudfront-viewer-city first.
  ```

- [ ] **M0.7** Migration code merged to main (ready-check, then Sony pushes) _(checked automatically)_

  ```
  node harness-dashboard/ready-check.mjs aws-migration
  git push origin ready/aws-migration:main   # Sony runs this
  Vercel keeps working: with no S3_BUCKET and a neon.tech URL nothing changes.
  ```


## M1 · AWS account & access

The CLI is signed in to the company account with an admin IAM user, and ECS Fargate is available there.

- [ ] **M1.1** AWS CLI v2 installed _(checked automatically)_

  ```
  brew install awscli
  ```

- [ ] **M1.2** CLI is signed in _(checked automatically)_

  ```
  aws login        # sessions last ~1 h; re-run when a check says 'not signed in'
  aws sts get-caller-identity
  ```

- [ ] **M1.3** Signed in to the company account (<account>) _(checked automatically)_

  ```
  Put the 12-digit account id in Settings (accountId).
  ```

- [ ] **M1.4** Not using the root user day to day _(checked automatically)_

  ```
  Console (as root) → IAM → Users → Create user 'bhojpatra-admin', console access, AdministratorAccess, then add MFA.
  Sign out, then: aws login   (as bhojpatra-admin)
  ```

- [ ] **M1.5** Root password rotated + MFA on root _(you)_

  ```
  The root password was once shared in a screenshot: change it, then add an MFA device (Security credentials page).
  ```

- [ ] **M1.6** Monthly budget alert exists _(checked automatically)_

  ```
  Set budgetEmail (and budgetUsd, default 80) in ~/.bhojpatra-aws/migration.json; the stack creates the budget with 50% / 80% / forecast-100% email alerts.
  ```

- [ ] **M1.7** ECS Fargate usable in ap-south-1 on this account _(checked automatically)_

  ```
  App Runner was the first choice, but AWS refused it ('can't create new App Runner services', closed to new accounts in 2026), so the website runs on ECS Fargate behind a load balancer and CloudFront.
  ```


## M2 · Infrastructure (one stack) _(after M1)_

One CloudFormation stack 'bhojpatra': private network with a $7 NAT instance, RDS PostgreSQL 17, private S3 bucket, ECR, IAM roles. Previewed first, rolled back automatically on failure.

- [ ] **M2.1** Stack preview reviewed _(you)_

  ```
  node scripts/aws/stack.mjs            # preview: lists every resource it would add / change / replace
  ```

- [ ] **M2.2** Stack 'bhojpatra' deployed _(checked automatically)_

  ```
  node scripts/aws/stack.mjs --apply    # ~15 min (RDS); RDS reachable only from your IP until M5.9
  ```

- [ ] **M2.3** NAT instance running with auto-recovery _(checked automatically)_

  ```
  t4g.nano in a public subnet; the private subnets (the ECS app containers) reach the internet through it. S3 traffic uses the free gateway endpoint.
  ```

- [ ] **M2.4** RDS 'bhojpatra-db' available: PostgreSQL 17, encrypted, 7-day backups, deletion protection _(checked automatically)_

  ```
  Created by the stack (db.t4g.micro, gp3 20→100 GB autoscaling, snapshot on delete).
  ```

- [ ] **M2.5** Bucket '<bucket>': private, encrypted, versioned, TLS-only _(checked automatically)_

  ```
  Created by the stack.
  ```

- [ ] **M2.6** S3 write → read → delete round-trip works _(checked automatically)_

  ```
  Uses your signed-in identity; the app uses its instance role.
  ```


## M3 · Secrets & data copy _(after M2)_

Production secrets in SSM Parameter Store, the app's own database user, every row and file copied and verified.

- [ ] **M3.1** Production secrets in SSM (/bhojpatra/prod/*) _(checked automatically)_

  ```
  npx vercel env pull ~/.bhojpatra-aws/runtime.env --environment=production   # or fill it by hand
  node scripts/aws/params.mjs           # preview (never prints values)
  node scripts/aws/params.mjs --apply
  ```

- [ ] **M3.2** App database user 'bhojpatra_app' connects over verified TLS _(checked automatically)_

  ```
  node scripts/aws/db-user.mjs --apply  # stable password in SSM DATABASE_URL + ~/.bhojpatra-aws/target.env
  ```

- [ ] **M3.3** First full copy done (copy-db --apply) _(you)_

  ```
  set -a; . ~/.bhojpatra-aws/target.env; set +a
  SOURCE_DATABASE_URL=<Neon URL> node scripts/aws/copy-db.mjs           # dry run
  SOURCE_DATABASE_URL=<Neon URL> node scripts/aws/copy-db.mjs --apply   # copy + verify (~20 s)
  ```

- [ ] **M3.4** Every table's row count matches Neon _(checked automatically)_

  ```
  Re-run copy-db --apply any time to top up (existing rows are skipped).
  ```

- [ ] **M3.5** Files copied (copy-blobs --apply) _(you)_

  ```
  DATABASE_URL=$TARGET_DATABASE_URL S3_BUCKET=<bucket> AWS_REGION=ap-south-1 BLOB_READ_WRITE_TOKEN=<from .env.local> node scripts/aws/copy-blobs.mjs --apply
  ```

- [ ] **M3.6** No database row still points at Vercel Blob _(checked automatically)_

  ```
  Re-run copy-blobs --apply after each copy-db top-up.
  ```


## M4 · App on ECS Fargate + fast deploys _(after M3)_

The image runs on ECS Fargate (behind a load balancer and CloudFront) against RDS + S3; every push to main builds (cached, amd64, no secrets) and rolls out with zero downtime, rolling back by itself if the new version fails its health check.

- [ ] **M4.1** First image in ECR 'bhojpatra' (built by GitHub, no local Docker) _(checked automatically)_

  ```
  gh variable set AWS_DEPLOY_ROLE_ARN --body "$(node scripts/aws/stack.mjs --outputs | awk '/DeployRoleArn/{print $2}')"
  gh workflow run deploy-aws.yml   # needs the workflow on main (M0.7); builds + pushes :latest
  ```

- [ ] **M4.2** ECS service 'bhojpatra' stable behind the load balancer + CloudFront _(checked automatically)_

  ```
  node scripts/aws/stack.mjs --service            # preview
  node scripts/aws/stack.mjs --service --apply    # ECS cluster/service, ALB (CloudFront-only), CloudFront, autoscaling 1-3
  ```

- [ ] **M4.3** Service health: host aws, db pg, storage s3 _(checked automatically)_

  ```
  Settings → App URL = the stack output ServiceUrl.
  ```

- [ ] **M4.4** Key pages and APIs answer on the CloudFront URL _(checked automatically)_

  ```
  /, /venues, /catering, /baina-gifts, /api/vendors, /api/menu
  ```

- [ ] **M4.5** GitHub deploy pipeline fully wired (role + service variables) _(checked automatically)_

  ```
  gh variable set ECS_SERVICE --body bhojpatra
  gh variable set APP_URL --body "$(node scripts/aws/stack.mjs --outputs | awk '/ServiceUrl/{print $2}')"
  ```

- [ ] **M4.6** Latest 'Deploy to AWS' run succeeded _(checked automatically)_

  ```
  gh workflow run deploy-aws.yml   # or just push to main
  ```

- [ ] **M4.7** Upload test: a vendor photo lands in S3 and displays _(you)_

  ```
  Partner dashboard on the CloudFront URL → upload a photo → aws s3 ls s3://<bucket>/vendor-photos/
  ```

- [ ] **M4.8** Full booking + payment test on the CloudFront URL _(you)_

  ```
  Book the e2e test caterer, pay with a test UPI reference, admin verifies. Launch test tab with E2E_BASE_URL=<appUrl>.
  ```


## M5 · Cutover _(after M4)_

bhojpatra.co.in moves to Route 53 and CloudFront; email DNS and payments keep working; RDS goes private.

- [ ] **M5.1** Route 53 zone for bhojpatra.co.in holds every record (incl. Resend + Zoho) _(checked automatically)_

  ```
  node scripts/aws/dns.mjs            # preview vs ~/.bhojpatra-aws/godaddy-zone.txt
  node scripts/aws/dns.mjs --apply    # create zone, copy every record
  node scripts/aws/dns.mjs --compare  # every record answers the same on GoDaddy and Route 53
  ```

- [ ] **M5.2** HTTPS certificate for bhojpatra.co.in + www issued and attached to CloudFront _(checked automatically)_

  ```
  node scripts/aws/stack.mjs --service --domain --apply   # ACM certificate in us-east-1 (validated through Route 53), then CloudFront serves bhojpatra.co.in and www.bhojpatra.co.in
  Needs the GoDaddy nameservers on Route 53 (M5.4) so the validation records are visible.
  ```

- [ ] **M5.3** Freeze: final copy-db + copy-blobs top-up _(you)_

  ```
  Quiet hour → copy-db --apply → copy-blobs --apply → M3.4/M3.6 green.
  ```

- [ ] **M5.4** GoDaddy nameservers point at Route 53 _(checked automatically)_

  ```
  GoDaddy → Domain → Nameservers → Change → 'I'll use my own' → the 4 awsdns servers printed by dns.mjs --apply.
  Records are identical, so nothing changes for visitors or e-mail; Vercel keeps serving until M5.5.
  ```

- [ ] **M5.5** https://bhojpatra.co.in served by AWS (host aws, db pg, storage s3) _(checked automatically)_
- [ ] **M5.6** https://www.bhojpatra.co.in served by AWS _(checked automatically)_
- [ ] **M5.7** Email DNS intact (Resend DKIM + send MX, Zoho MX) _(checked automatically)_

  ```
  Never drop resend._domainkey, the 'send' MX/TXT or the Zoho MX.
  ```

- [ ] **M5.8** Razorpay webhook → https://bhojpatra.co.in/api/payments/razorpay/webhook, one real payment seen _(you)_

  ```
  Razorpay Dashboard → Settings → Webhooks.
  ```

- [ ] **M5.9** RDS no longer publicly accessible _(checked automatically)_

  ```
  node scripts/aws/stack.mjs --service --db-private --apply
  ```


## M6 · Remove old dependencies _(after M5)_

Nothing left on Vercel, Neon or Vercel Blob: code, packages, env and accounts.

- [ ] **M6.1** @neondatabase/serverless and @vercel/blob removed from package.json _(checked automatically)_

  ```
  Delete the neon branch in store.ts and the vercel-blob branch in objectStore.ts, then npm uninstall @neondatabase/serverless @vercel/blob and sync pnpm-lock.yaml.
  ```

- [ ] **M6.2** No Vercel-only code left (VERCEL_* env, x-vercel headers, vercel.json) _(checked automatically)_

  ```
  grep -rn 'VERCEL\|x-vercel' src; keep SITE_URL as the only base-URL source.
  ```

- [ ] **M6.3** Local .env.local no longer points at Neon or holds a Blob token _(checked automatically)_

  ```
  DATABASE_URL → RDS (or a local Postgres for dev). Remove BLOB_READ_WRITE_TOKEN.
  ```

- [ ] **M6.4** Final Neon snapshot saved to S3, then Neon project deleted _(you)_

  ```
  pg_dump "$NEON_URL" -Fc -f neon-final.dump && aws s3 cp neon-final.dump s3://<bucket>/archive/
  Neon console → Project settings → Delete.
  ```

- [ ] **M6.5** Vercel Blob store deleted _(you)_

  ```
  Only after M3.6 has been green for 7+ days.
  ```

- [ ] **M6.6** Vercel project: domains removed, project deleted, billing off _(you)_

  ```
  Keep it paused for 7 days after cutover as rollback, then delete.
  ```

- [ ] **M6.7** Clean-up: old App Runner (ap-southeast-1), stray ECR repos, docs updated _(you)_

  ```
  The 2026-09 test service in ap-southeast-1 and the unused ap-south-1 ECR repo from that time. Update AWS-DEPLOY.md / README.
  ```

