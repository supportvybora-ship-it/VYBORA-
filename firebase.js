// VYBORA Firebase project configuration supplied from the Firebase console.
// Firebase Web API keys identify the project; protect data with Authentication and Firestore Rules.
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyAaO9nOR1z7VH-caTXpwGcWzVzYEmSl91o',
  authDomain: 'vybora-62370.firebaseapp.com',
  projectId: 'vybora-62370',
  storageBucket: 'vybora-62370.firebasestorage.app',
  messagingSenderId: '580873637046',
  appId: '1:580873637046:web:1a88257486fa3e734a2a17',
  measurementId: 'G-EYCK64DLFT'
};

export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
export { firebaseConfig };
