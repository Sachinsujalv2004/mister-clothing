import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from "aws-cdk-lib";
import path from "node:path";
import { Construct } from "constructs";
import { AttributeType, BillingMode, Table } from "aws-cdk-lib/aws-dynamodb";
import { BlockPublicAccess, Bucket, BucketEncryption, EventType, HttpMethods } from "aws-cdk-lib/aws-s3";
import { BucketDeployment, Source } from "aws-cdk-lib/aws-s3-deployment";
import { Code, Function as LambdaFunction, Runtime } from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import { Queue,QueueEncryption } from "aws-cdk-lib/aws-sqs";
import { SqsEventSource } from "aws-cdk-lib/aws-lambda-event-sources";
import { LambdaDestination } from "aws-cdk-lib/aws-s3-notifications";
import { Effect, PolicyStatement } from "aws-cdk-lib/aws-iam";
import { CfnBudget } from "aws-cdk-lib/aws-budgets";

export interface G2WStackProps extends StackProps { environmentName:"development"|"preview"|"production"|"test"; monthlyBudget:number }

export class G2WStack extends Stack {
  constructor(scope:Construct,id:string,props:G2WStackProps){super(scope,id,props);const suffix=props.environmentName;
    const capacity:{[name:string]:[number,number]}={identities:[4,4],workspaces:[4,4],inventory:[8,8],catalogues:[3,3],audit:[2,2],rateLimits:[3,3]};
    const tables=Object.fromEntries(Object.entries(capacity).map(([name,[read,write]])=>[name,new Table(this,`${name}Table`,{tableName:`mister-clothing-${name}-${suffix}`,partitionKey:{name:"pk",type:AttributeType.STRING},sortKey:{name:"sk",type:AttributeType.STRING},billingMode:BillingMode.PROVISIONED,readCapacity:read,writeCapacity:write,pointInTimeRecoverySpecification:{pointInTimeRecoveryEnabled:true,recoveryPeriodInDays:35},deletionProtection:true,removalPolicy:RemovalPolicy.RETAIN,timeToLiveAttribute:name==="identities"||name==="audit"||name==="rateLimits"?"ttl":undefined})]));
    const bucket=new Bucket(this,"Images",{bucketName:undefined,blockPublicAccess:BlockPublicAccess.BLOCK_ALL,encryption:BucketEncryption.S3_MANAGED,enforceSSL:true,versioned:true,removalPolicy:RemovalPolicy.RETAIN,autoDeleteObjects:false,cors:[{allowedMethods:[HttpMethods.POST,HttpMethods.GET,HttpMethods.HEAD],allowedOrigins:props.environmentName==="production"?["https://mister-clothing.vercel.app","https://mister-clothing.vercel.app"]:["http://localhost:3000"],allowedHeaders:["content-type"],maxAge:300}],lifecycleRules:[{id:"quarantine",prefix:"quarantine/",expiration:Duration.days(1)},{id:"exports",prefix:"exports/",expiration:Duration.days(7)},{id:"old-versions",noncurrentVersionExpiration:Duration.days(7)}]});
    new BucketDeployment(this,"HealthObject",{sources:[Source.data("ready","ok")],destinationBucket:bucket,destinationKeyPrefix:"health",prune:false});
    const processor=new LambdaFunction(this,"ImageProcessor",{runtime:Runtime.NODEJS_22_X,handler:"image-processor.handler",timeout:Duration.seconds(30),memorySize:1024,environment:{BUCKET:bucket.bucketName,INVENTORY_TABLE:tables.inventory.tableName,WORKSPACES_TABLE:tables.workspaces.tableName},code:Code.fromAsset(path.join(import.meta.dirname,"lambda"))});
    bucket.grantReadWrite(processor);tables.inventory.grantWriteData(processor);tables.workspaces.grantWriteData(processor);bucket.addEventNotification(EventType.OBJECT_CREATED,new LambdaDestination(processor),{prefix:"quarantine/"});
    const exportDlq=new Queue(this,"ExportDeadLetterQueue",{encryption:QueueEncryption.SQS_MANAGED,retentionPeriod:Duration.days(14)}),exportQueue=new Queue(this,"ExportQueue",{encryption:QueueEncryption.SQS_MANAGED,visibilityTimeout:Duration.minutes(3),deadLetterQueue:{queue:exportDlq,maxReceiveCount:3}});
    const exportProcessor=new NodejsFunction(this,"ExportProcessor",{runtime:Runtime.NODEJS_22_X,entry:path.join(import.meta.dirname,"lambda","export-processor.ts"),handler:"handler",timeout:Duration.minutes(2),memorySize:1024,environment:{BUCKET:bucket.bucketName,CATALOGUES_TABLE:tables.catalogues.tableName},bundling:{minify:true,sourceMap:false}});exportProcessor.addEventSource(new SqsEventSource(exportQueue,{batchSize:1}));bucket.grantReadWrite(exportProcessor);tables.catalogues.grantReadWriteData(exportProcessor);
    const budgetControl=new LambdaFunction(this,"BudgetControl",{runtime:Runtime.NODEJS_22_X,handler:"index.handler",timeout:Duration.seconds(10),memorySize:256,environment:{AWS_ACCOUNT_ID:this.account,BUDGET_NAME:`MisterClothing-${suffix}`},code:Code.fromInline(`const {BudgetsClient,DescribeBudgetCommand,UpdateBudgetCommand}=require('@aws-sdk/client-budgets');const c=new BudgetsClient({region:'us-east-1'});exports.handler=async(e)=>{const n=Number(e.budgetUsd);if(!Number.isInteger(n)||n<5||n>500)throw new Error('Invalid budget');const a=(await c.send(new DescribeBudgetCommand({AccountId:process.env.AWS_ACCOUNT_ID,BudgetName:process.env.BUDGET_NAME}))).Budget;a.BudgetLimit={Amount:String(n),Unit:'USD'};await c.send(new UpdateBudgetCommand({AccountId:process.env.AWS_ACCOUNT_ID,NewBudget:a}));return{budgetUsd:n};};`)});
    budgetControl.addToRolePolicy(new PolicyStatement({effect:Effect.ALLOW,actions:["budgets:ViewBudget","budgets:ModifyBudget"],resources:["*"]}));
    new CfnBudget(this,"MonthlyBudget",{budget:{budgetName:`MisterClothing-${suffix}`,budgetType:"COST",timeUnit:"MONTHLY",budgetLimit:{amount:props.monthlyBudget,unit:"USD"}}});
    for(const[name,table]of Object.entries(tables))new CfnOutput(this,`${name}TableName`,{value:table.tableName});new CfnOutput(this,"BucketName",{value:bucket.bucketName});new CfnOutput(this,"BudgetFunctionName",{value:budgetControl.functionName});new CfnOutput(this,"ExportQueueUrl",{value:exportQueue.queueUrl});
  }
}
