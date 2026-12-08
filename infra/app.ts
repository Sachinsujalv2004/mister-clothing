#!/usr/bin/env node
import { App } from "aws-cdk-lib";
import { G2WStack } from "./stack";
const app=new App();const environment=(app.node.tryGetContext("environment")??"development") as "development"|"preview"|"production";new G2WStack(app,`MisterClothing-${environment}`,{environmentName:environment,monthlyBudget:20,env:{account:process.env.CDK_DEFAULT_ACCOUNT,region:"ap-south-1"}});
