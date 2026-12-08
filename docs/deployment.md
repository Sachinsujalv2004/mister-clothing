# MisterClothing deployment runbook

Never put credentials in Git. Use a dedicated AWS deployment identity for CDK and a separate least-privilege runtime identity for Vercel. Prefer Vercel OIDC federation. If the current Vercel plan cannot federate, create a runtime access key limited to the exact production tables, bucket prefixes and budget-control Lambda, store it only in encrypted Vercel environment variables, and rotate it after initial setup.

## AWS deployment

1. Sign in to the intended AWS account and select Mumbai (`ap-south-1`).
2. Review: `npm run cdk:synth -- -c environment=production`.
3. Bootstrap once: `npx cdk bootstrap aws://ACCOUNT_ID/ap-south-1`.
4. Deploy: `npx cdk deploy MisterClothing-production -c environment=production`.
5. Copy stack outputs into Vercel using `.env.example` as the checklist.
6. Generate `SESSION_SECRET` with at least 32 random bytes and configure `OWNER_RECOVERY_KEY`.
7. Confirm S3 CORS allows `https://mister-clothing.vercel.app` and `https://mister-clothing.vercel.app`. The CDK stack sets both origins.
8. Grant the Vercel runtime identity `s3:DeleteObject` on the image object prefix `workspaces/*/items/*/images/*` in the app bucket. Photo deletion uses S3 versioning and the bucket's existing lifecycle rule for noncurrent versions.

Add this statement to the Vercel runtime identity's policy, using the production stack's `BucketName` output in place of `BUCKET_NAME`.

```json
{
  "Effect": "Allow",
  "Action": "s3:DeleteObject",
  "Resource": "arn:aws:s3:::BUCKET_NAME/workspaces/*/items/*/images/*"
}
```

## First access

Open `/bootstrap`, enter the recovery key, and choose a strong owner password. The protected identity is Milan Singal / `milan`. Bootstrap closes after success.

## Production checks

- Confirm DynamoDB and S3 show Connected in owner Settings.
- Confirm the budget defaults to USD 20 and exercise an authenticated update.
- Upload JPEG, PNG and WebP; reject SVG and files over 8 MB.
- Delete a test photo as an owner or manager and confirm its active S3 objects and stock entry are removed.
- Confirm managers cannot target Milan Singal and salespeople cannot mutate stock.
- Confirm PITR, S3 Block Public Access, versioning and lifecycle rules in AWS.
- Perform a DynamoDB restore rehearsal before customer onboarding.

The Vercel application can be deployed before AWS variables exist. Public pages render, but authentication and portal data operations require AWS resources and environment variables.
