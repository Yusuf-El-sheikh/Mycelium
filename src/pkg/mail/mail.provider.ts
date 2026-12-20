export interface INotificationProvider {
  sendMail(to: string, title: string, body: string): Promise<void>;
}
