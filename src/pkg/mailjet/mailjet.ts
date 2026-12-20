import mailjet from "node-mailjet";
import type { Client } from "node-mailjet";
import type { IMailProvider } from "../mail/mail.provider.js";

const { Client: MailjetClient } = mailjet;

export interface MailjetConfig {
  apiKey: string;
  secretKey: string;
  fromEmail: string;
  fromName: string;
}

export class MailjetProvider implements IMailProvider {
  private readonly client: Client;
  private readonly fromEmail: string;
  private readonly fromName: string;

  constructor(config: MailjetConfig) {
    this.client = new MailjetClient({
      apiKey: config.apiKey,
      apiSecret: config.secretKey,
    });
    this.fromEmail = config.fromEmail;
    this.fromName = config.fromName;
  }

  async sendMail(to: string, subject: string, html: string): Promise<void> {
    await this.client.post("send", { version: "v3.1" }).request({
      Messages: [
        {
          From: { Email: this.fromEmail, Name: this.fromName },
          To: [{ Email: to, Name: "You" }],
          Subject: subject,
          HTMLPart: html,
        },
      ],
    });
  }
}