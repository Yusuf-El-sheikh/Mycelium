import { getMessaging } from "firebase-admin/messaging";
import type { INotificationProvider } from "../notifications/push.notifications.provider.js";
import { App, initializeApp, cert } from "firebase-admin/app";

const DEAD_TOKEN_CODES = [
    "messaging/registration-token-not-registered",
    "messaging/invalid-registration-token",
];


export interface FirebaseConfig {
    projectId: string
    clientEmail: string
    privateKey: string
}

export class FirebaseProvider implements INotificationProvider {
    private readonly client: App;
    constructor(config: FirebaseConfig) {
        this.client = initializeApp({
            credential: cert(config)
        });
    }

    async sendPush(to: string, title: string, body: string): Promise<boolean> {
        const message = {
            token: to,
            notification: {
                title,
                body
            }
        };

        try {
            await getMessaging(this.client).send(message);
            return true;
        } catch (error) {
            if (
                typeof error === "object" &&
                error !== null &&
                "code" in error &&
                typeof error.code === "string"
                && DEAD_TOKEN_CODES.includes(error.code)
            ) {
                return false;
            }

            throw error;
        }
    }
}