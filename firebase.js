
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyDQ3rZpLLhyoxhPQXyr09JSRi-T8dtZ4Vk",
  authDomain: "vybora-11958.firebaseapp.com",
  projectId: "vybora-11958",
  storageBucket: "vybora-11958.firebasestorage.app",
  messagingSenderId: "958963396290",
  appId: "1:958963396290:web:8f7542c1f29a4dee84d55b",
  measurementId: "G-4Y3LJ8TLW7"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export default app;
