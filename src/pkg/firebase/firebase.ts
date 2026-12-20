import { getMessaging } from "firebase-admin/messaging";
import { INotificationProvider } from "../mail/mail.provider.js";
import { App, initializeApp, cert } from "firebase-admin/app";
export interface FirebaseConfig {

}

export class FirebaseProvider implements INotificationProvider {
    private readonly client: App;
    constructor(config: FirebaseConfig) {
        this.client = initializeApp({
            credential: cert(config)
        });
    }

    async sendMail(to: string, title: string, body: string): Promise<void> {
        const message = {
            token: to,
            notification: {
                title,
                body
            }
        };

        await getMessaging(this.client).send(message);
    }
}