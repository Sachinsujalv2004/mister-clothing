# Mister Clothing · G2W

Private production stock, image and catalogue portal for Mister Clothing.

## Architecture

- Next.js 16 and strict TypeScript on Vercel Mumbai (`bom1`).
- DynamoDB Standard in AWS Mumbai (`ap-south-1`) with workspace-scoped keys, conditional writes, PITR and deletion protection.
- Private versioned S3 with public access blocked, signed five-minute uploads/reads and quarantine processing.
- Protected owner Milan Singal (`milan`), manager and salesperson authorization enforced server-side.
- Owner-only infrastructure health and dynamic monthly budget controls; USD 20 default.

No sample inventory is created. No product data is stored in the browser.

## Local development

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

AWS-backed functions require development table and bucket variables. See [deployment runbook](docs/deployment.md).

## Quality gate

```powershell
npm test
npm run typecheck
npm run build
npm run cdk:synth -- -c environment=test
```

## Security

Report suspected credential or data exposure privately to the repository owner. Never open a public issue containing secrets, signed URLs, customer data or AWS identifiers.
