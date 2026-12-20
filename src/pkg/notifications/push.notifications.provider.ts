export interface INotificationProvider {
  sendPush(to: string, title: string, body: string): Promise<boolean>;
}
