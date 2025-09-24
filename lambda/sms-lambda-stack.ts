// lambda/sms-lambda-stack.ts
import twilio from "twilio";
import AWS from "aws-sdk";
import axios from "axios";

// normalize response type
interface NormalizedResponse {
  provider: string;
  status: string;
  externalId?: string;
  raw?: any;
}

interface SmsProvider {
  send: (to: string, message: string) => Promise<NormalizedResponse>;
  supportedCountries?: string[];
}

type ProviderName = "MSG91" | "TWILIO" | "SNS";

// --- Providers ---
const providers: Record<ProviderName, SmsProvider> = {
  TWILIO: {
    send: async (to: string, message: string) => {
      console.log("📨 TWILIO SMS Provider called");
      const client = twilio(
        process.env.TWILIO_ACCOUNT_SID!,
        process.env.TWILIO_AUTH_TOKEN!
      );
      try {
        const result = await client.messages.create({
          body: message,
          from: process.env.TWILIO_PHONE_NUMBER!,
          to,
        });
        console.log("Twilio response:", result);
        return {
          provider: "TWILIO",
          status: result.status || "success",
          externalId: result.sid,
          raw: result,
        };
      } catch (err) {
        console.error("Twilio error:", err);
        throw err;
      }
    },
    supportedCountries: ["ALL"],
  },

  SNS: {
    send: async (to: string, message: string) => {
      console.log("📨 AWS SNS SMS Provider called");
      const sns = new AWS.SNS({ region: process.env.AWS_REGION });
      try {
        const result = await sns
          .publish({ PhoneNumber: to, Message: message })
          .promise();
        console.log("SNS response:", result);
        return {
          provider: "SNS",
          status: "success",
          externalId: result.MessageId,
          raw: result,
        };
      } catch (err) {
        console.error("SNS error:", err);
        throw err;
      }
    },
    supportedCountries: ["ALL"],
  },

  MSG91: {
    send: async (to: string, message: string) => {
      console.log("📨 MSG91 OTP Provider called");
      try {
        const response = await axios.post(
          "https://api.msg91.com/api/v5/otp",
          {
            template_id: "68d2b9e82595854365745b92",
            mobile: to.replace("+", ""), // MSG91 expects without '+'
            // Optional: you can pass "otp" if your template has ##OTP##
            // otp: message,
          },
          {
            headers: {
              accept: "application/json",
              authkey: process.env.MSG91_AUTH_KEY!,
              "content-type": "application/json",
            },
          }
        );
        console.log("MSG91 response:", response.data);
        return {
          provider: "MSG91",
          status: "success",
          externalId: response.data?.request_id || undefined,
          raw: response.data,
        };
      } catch (err: any) {
        console.error("MSG91 error:", err.response?.data || err.message || err);
        throw err;
      }
    },
    supportedCountries: ["91"], // India only
  },
};

function validateNumber(to: string, provider: SmsProvider) {
  const normalized = to.replace(/\D/g, "");
  if (normalized.length < 10) {
    throw new Error(
      "Phone number must include country code, e.g., +919876543210"
    );
  }
  const countryCode = normalized.slice(0, normalized.length - 10);
  if (
    provider.supportedCountries &&
    !provider.supportedCountries.includes("ALL") &&
    !provider.supportedCountries.includes(countryCode)
  ) {
    throw new Error(
      `Selected provider does not support country code +${countryCode}`
    );
  }
}

interface SmsEvent {
  to: string;
  message: string;
  provider?: ProviderName;
}

exports.handler = async (event: SmsEvent) => {
  const { to, message, provider } = event;

  const selectedProvider: ProviderName =
    provider || (process.env.DEFAULT_PROVIDER as ProviderName) || "TWILIO";

  const providerObj = providers[selectedProvider];
  if (!providerObj) {
    console.error("Invalid SMS provider:", selectedProvider);
    return { statusCode: 400, message: "Invalid SMS provider" };
  }

  try {
    validateNumber(to, providerObj);
    const response = await providerObj.send(to, message);
    return { statusCode: 200, message: "SMS sent successfully", response };
  } catch (error: any) {
    console.error("Failed to send SMS:", error.message || error);
    return {
      statusCode: 500,
      message: `Failed to send SMS: ${error.message || error}`,
    };
  }
};
