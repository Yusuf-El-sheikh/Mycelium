export interface IMailProvider {
  sendMail(to: string, subject: string, html: string): Promise<void>;
}
