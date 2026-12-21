import { FirebaseProvider } from "../../pkg/firebase/firebase.js";
import type { INotificationProvider } from "../../pkg/notifications/push.notifications.provider.js";
import { env } from "../config/env.js";

export const pushNotificationProvider: INotificationProvider = new FirebaseProvider(env.firebase.pushNotification)