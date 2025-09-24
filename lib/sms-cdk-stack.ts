import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as path from "path";
const config = require("config");

interface SmsLambdaStackProps extends cdk.StackProps {
  envName: string;
}

export class SmsLambdaStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: SmsLambdaStackProps) {
    super(scope, id, props);

    const envConfig = config.util.toObject(config); // convert config to plain obj
    console.log("ENV CONFIG:", envConfig);
    console.log("ENV CONFIG:", envConfig.defaultProvider);
    const smsLambda = new lambda.Function(this, "SmsLambdaHandler", {
      functionName: `sms-handler-${props.envName}`,
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: "sms-lambda-stack.handler",
      code: lambda.Code.fromAsset(path.join(__dirname, "../lambda")),
      environment: {
        DEFAULT_PROVIDER: envConfig.defaultProvider || "MSG91",

        TWILIO_ACCOUNT_SID: envConfig.twilio?.accountSid || "",
        TWILIO_AUTH_TOKEN: envConfig.twilio?.authToken || "",
        TWILIO_PHONE_NUMBER: envConfig.twilio?.phoneNumber || "",

        MSG91_AUTH_KEY: envConfig.msg91?.auth_key || "",
        MSG91_SENDER_ID: envConfig.msg91?.sender_id || "",
      },
    });
  }
}
