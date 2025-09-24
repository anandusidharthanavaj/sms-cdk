#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { SmsLambdaStack } from "../lib/sms-cdk-stack";

const app = new cdk.App();
const config = require("config");

const envName = app.node.tryGetContext("env") || "dev";
const envConfig = config.util.toObject(config);
console.log("ENV CONFIG:", envName);
console.log("ENV CONFIG:", envConfig);
new SmsLambdaStack(app, `SmsLambdaStack-${envName}`, {
  envName: envName,
  stackName: `sms-${envName}`,
  env: { account: envConfig.account, region: envConfig.region },
});

app.synth();
