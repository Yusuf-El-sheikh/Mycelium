import { MailjetProvider } from "../../pkg/mailjet/mailjet.js";
import type { INotificationProvider } from "../../pkg/mail/mail.provider.js";
import { env } from "../config/env.js";

export const mailProvider: INotificationProvider = new MailjetProvider({
  apiKey: env.mailjet.apiKey,
  secretKey: env.mailjet.secretKey,
  fromEmail: env.mailjet.fromEmail,
  fromName: env.mailjet.appName,
});
