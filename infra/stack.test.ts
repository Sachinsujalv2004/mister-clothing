import { describe, expect, it } from "vitest";
import { App } from "aws-cdk-lib";
import { Template, Match } from "aws-cdk-lib/assertions";
import { G2WStack } from "./stack";

describe("G2W infrastructure", () => {
  const app=new App(), stack=new G2WStack(app,"Test",{environmentName:"test",monthlyBudget:20,env:{account:"123456789012",region:"ap-south-1"}}), template=Template.fromStack(stack);
  it("blocks every form of public S3 access and requires TLS",()=>{template.hasResourceProperties("AWS::S3::Bucket",{PublicAccessBlockConfiguration:{BlockPublicAcls:true,BlockPublicPolicy:true,IgnorePublicAcls:true,RestrictPublicBuckets:true},BucketEncryption:{ServerSideEncryptionConfiguration:Match.anyValue()},VersioningConfiguration:{Status:"Enabled"}});template.hasResourceProperties("AWS::S3::BucketPolicy",{PolicyDocument:{Statement:Match.arrayWith([Match.objectLike({Effect:"Deny",Principal:{AWS:"*"},Condition:{Bool:{"aws:SecureTransport":"false"}}})])}});});
  it("allows direct S3 uploads from both production hostnames", () => {
    const production = new G2WStack(new App(), "Production", {
      environmentName: "production", monthlyBudget: 20, env: { account: "123456789012", region: "ap-south-1" },
    });
    Template.fromStack(production).hasResourceProperties("AWS::S3::Bucket", {
      CorsConfiguration: {
        CorsRules: [Match.objectLike({
          AllowedOrigins: ["https://mister-clothing.vercel.app", "https://mister-clothing.vercel.app"],
          AllowedMethods: Match.arrayWith(["POST"]),
        })],
      },
    });
  });
  it("enables point-in-time recovery and bounded provisioned capacity on DynamoDB tables",()=>template.allResourcesProperties("AWS::DynamoDB::Table",Match.objectLike({PointInTimeRecoverySpecification:{PointInTimeRecoveryEnabled:true,RecoveryPeriodInDays:35},DeletionProtectionEnabled:true,ProvisionedThroughput:{ReadCapacityUnits:Match.anyValue(),WriteCapacityUnits:Match.anyValue()}})));
  it("creates a monthly cost budget",()=>template.hasResourceProperties("AWS::Budgets::Budget",{Budget:{BudgetLimit:{Amount:20,Unit:"USD"},TimeUnit:"MONTHLY",BudgetType:"COST"}}));
  it("gives the budget control function the owning AWS account",()=>template.hasResourceProperties("AWS::Lambda::Function",{Environment:{Variables:Match.objectLike({AWS_ACCOUNT_ID:"123456789012",BUDGET_NAME:"MisterClothing-test"})}}));
  it("remains deployable in accounts with the minimum Lambda concurrency quota",()=>{
    template.hasResourceProperties("AWS::Lambda::Function",{Handler:"image-processor.handler",ReservedConcurrentExecutions:Match.absent()});
    template.hasResourceProperties("AWS::Lambda::Function",{Environment:{Variables:Match.objectLike({BUDGET_NAME:"MisterClothing-test"})},ReservedConcurrentExecutions:Match.absent()});
  });
  it("creates an encrypted export queue with a dead-letter queue",()=>template.hasResourceProperties("AWS::SQS::Queue",Match.objectLike({SqsManagedSseEnabled:true,RedrivePolicy:Match.objectLike({maxReceiveCount:3})})));
});
